"""Trade & Money Manager backend. Run: uvicorn app:app --reload  ->  http://127.0.0.1:8000
Scans Nifty stocks on 15-min data, backtests a VWAP/EMA/volume breakout on the last ~60 days,
and returns REAL historical win rates. Educational only; not investment advice."""
import datetime, hashlib, hmac, json, math, os, time, urllib.request
import numpy as np, pandas as pd, yfinance as yf
from fastapi import FastAPI, Request
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse

TICKERS = ["RELIANCE","TCS","HDFCBANK","INFY","ICICIBANK","SBIN","BHARTIARTL","ITC","LT","AXISBANK",
           "KOTAKBANK","HINDUNILVR","MARUTI","SUNPHARMA","TATAMOTORS","TATASTEEL","WIPRO","ONGC","NTPC","BAJFINANCE"]
ATR_MULT, CACHE_SEC = 1.5, 900
OWNER_EMAIL = "sangireddyshashankr@gmail.com"
MIN_AMOUNT_PAISE = 39900  # ₹399.00
app, _cache = FastAPI(), {}

def indicators(df):
    d = df.copy(); d["day"] = d.index.date
    tp = (d.High + d.Low + d.Close) / 3
    d["vwap"] = (tp * d.Volume).groupby(d.day).cumsum() / d.Volume.groupby(d.day).cumsum()
    d["e9"], d["e21"] = d.Close.ewm(span=9).mean(), d.Close.ewm(span=21).mean()
    pc = d.Close.shift()
    tr = pd.concat([d.High - d.Low, (d.High - pc).abs(), (d.Low - pc).abs()], axis=1).max(axis=1)
    d["atr"] = tr.rolling(14).mean()
    d["vr"] = d.Volume / d.Volume.rolling(20).mean()
    d["sig"] = (d.Close > d.vwap) & (d.e9 > d.e21) & (d.vr > 1.3) & (pc <= d.vwap.shift())
    return d.dropna()

def backtest(d, rr):
    rs = []
    for _, g in d.groupby("day"):
        idx = np.flatnonzero(g.sig.values)
        idx = idx[idx < len(g) - 4]
        if not len(idx): continue
        i = idx[0]; e = g.Close.iloc[i]; risk = ATR_MULT * g.atr.iloc[i]
        if risk <= 0: continue
        stop, tgt, r = e - risk, e + rr * risk, None
        for j in range(i + 1, len(g)):
            if g.Low.iloc[j] <= stop: r = -1.0; break      # stop checked first (conservative)
            if g.High.iloc[j] >= tgt: r = float(rr); break
        if r is None: r = (g.Close.iloc[-1] - e) / risk    # square off at close
        rs.append(r - 0.05)                                 # ~0.05R for brokerage/slippage
    return rs

def scan(rr):
    key = ("scan", rr)
    if key in _cache and time.time() - _cache[key][0] < CACHE_SEC: return _cache[key][1]
    syms = [t + ".NS" for t in TICKERS]
    raw = yf.download(syms, period="60d", interval="15m", group_by="ticker", progress=False, threads=True)
    out = []
    for t in TICKERS:
        try:
            d = indicators(raw[t + ".NS"].dropna())
        except Exception:
            continue
        rs = backtest(d, rr)
        if len(rs) < 10: continue
        last = d.iloc[-1]
        out.append(dict(symbol=t, trades=len(rs), win_rate=round(100 * np.mean([x > 0 for x in rs]), 1),
                        expectancy_r=round(float(np.mean(rs)), 3), signal_now=bool(last.sig),
                        entry=float(last.Close), atr=float(last.atr)))
    _cache[key] = (time.time(), out)
    return out

@app.get("/api/suggest")
def suggest(capital: float = 50000, risk_pct: float = 1.0, rr: float = 2.0, max_daily_loss: float = 1500):
    budget = min(capital * risk_pct / 100, max_daily_loss)
    res = []
    for s in scan(rr):
        if s["expectancy_r"] <= 0: continue          # only strategies with a positive historical edge
        risk = ATR_MULT * s["atr"]
        qty = min(math.floor(budget / risk), math.floor(capital / s["entry"]))
        if qty < 1: continue
        res.append({**s, "stop": round(s["entry"] - risk, 2), "target": round(s["entry"] + rr * risk, 2),
                    "qty": qty, "max_loss": round(qty * risk), "gain_if_target": round(qty * risk * rr)})
    res.sort(key=lambda x: (x["signal_now"], x["expectancy_r"]), reverse=True)
    return {"note": "Historical results on the last ~60 days; past performance does not predict future returns.",
            "suggestions": res[:8]}

@app.post("/api/razorpay-webhook")
async def razorpay_webhook(request: Request):
    """Automatically upgrades a buyer to Premium (1 year) in Supabase when Razorpay confirms payment."""
    webhook_secret = os.environ.get("RAZORPAY_WEBHOOK_SECRET", "").strip()
    sb_url = os.environ.get("SUPABASE_URL", "").strip().rstrip("/")
    sb_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "").strip()
    if not webhook_secret or not sb_url or not sb_key:
        return JSONResponse({"ok": False, "error": "Server env vars not configured"}, status_code=500)

    raw_body = await request.body()
    sig = request.headers.get("x-razorpay-signature", "").strip()
    expected = hmac.new(webhook_secret.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
    if not sig or not hmac.compare_digest(expected, sig):
        return JSONResponse({"ok": False, "error": "Invalid signature"}, status_code=400)

    try:
        data = json.loads(raw_body.decode("utf-8"))
    except Exception:
        return JSONResponse({"ok": False, "error": "Invalid JSON"}, status_code=400)

    event = data.get("event", "")
    if event not in ("payment.captured", "order.paid"):
        return {"ok": True, "ignored": event}

    pay = ((data.get("payload") or {}).get("payment") or {}).get("entity") or {}
    email = str(pay.get("email") or "").strip().lower()
    amount = int(pay.get("amount") or 0)
    status = str(pay.get("status") or "").lower()

    if status != "captured" or amount < MIN_AMOUNT_PAISE or not email:
        return {"ok": True, "skipped": True}
    if email == OWNER_EMAIL:
        return {"ok": True, "owner": True}

    paid_until = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=365)).isoformat()
    row = json.dumps({"email": email, "plan": "pro", "paid_until": paid_until}).encode("utf-8")
    req = urllib.request.Request(
        f"{sb_url}/rest/v1/user_emails?on_conflict=email",
        data=row,
        method="POST",
        headers={
            "apikey": sb_key,
            "Authorization": f"Bearer {sb_key}",
            "Content-Type": "application/json",
            "Prefer": "resolution=merge-duplicates,return=minimal",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            if resp.status not in (200, 201, 204):
                return JSONResponse({"ok": False, "error": f"Supabase HTTP {resp.status}"}, status_code=500)
    except Exception as e:
        return JSONResponse({"ok": False, "error": str(e)}, status_code=500)

    return {"ok": True, "upgraded": email, "paid_until": paid_until}

app.mount("/static", StaticFiles(directory="static"), name="static")

@app.head("/")
def home_head():
    return JSONResponse({"status": "ok"})

@app.get("/health")
def health():
    return {"status": "ok"}

@app.get("/")
def home():
    return FileResponse("static/index.html")

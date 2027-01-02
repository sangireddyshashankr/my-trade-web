"""Trade & Money Manager backend. Run: uvicorn app:app --reload  ->  http://127.0.0.1:8000
Scans Nifty stocks on 15-min data, backtests a VWAP/EMA/volume breakout on the last ~60 days,
and returns REAL historical win rates. Educational only; not investment advice."""
import datetime, hashlib, hmac, json, math, os, re, time, urllib.error, urllib.parse, urllib.request
import base64
import html
import re
import urllib.parse
import secrets
import zlib
import numpy as np, pandas as pd, yfinance as yf
from fastapi import FastAPI, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse

TICKERS = [
    "RELIANCE","TCS","HDFCBANK","INFY","ICICIBANK","SBIN","BHARTIARTL","ITC","LT","AXISBANK",
    "KOTAKBANK","HINDUNILVR","MARUTI","SUNPHARMA","TMPV","TATASTEEL","WIPRO","ONGC","NTPC","BAJFINANCE",
    "BAJAJFINSV","HCLTECH","TECHM","M&M","BAJAJ-AUTO","HEROMOTOCO","EICHERMOT","TITAN","ASIANPAINT","ULTRACEMCO",
    "ADANIENT","ADANIPORTS","COALINDIA","POWERGRID","JSWSTEEL","HINDALCO","GRASIM","CIPLA","DRREDDY","DIVISLAB",
    "NESTLEIND","BRITANNIA","INDUSINDBK","APOLLOHOSP","SBILIFE","HDFCLIFE","TATACONSUM","TRENT","BEL","ANGELONE"
]
ATR_MULT, CACHE_SEC = 1.5, 900
OWNER_EMAIL = "tradezentrade@gmail.com"  # Official web / support email
OWNER_EMAILS = {"tradezentrade@gmail.com", "sangireddyshashankr@gmail.com"}  # Official + CEO owners


# ---- Phase 1 Security: JWT Verification, Server-Side Paywall & Rate Limiter ----
_RATE_BUCKETS = {}  # {(scope, client_key): [timestamps]}


class _SyncResp:
    def __init__(self, status: int, body: bytes):
        self.status = status
        self._body = body
    def read(self) -> bytes:
        return self._body
    def __enter__(self):
        return self
    def __exit__(self, *args):
        return False

async def _aurlopen(req, timeout: int = 15):
    def _do():
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return _SyncResp(r.status, r.read())
    return await run_in_threadpool(_do)

def _safe_float(val, default: float = 0.0) -> float:
    try:
        x = float(val)
        return x if math.isfinite(x) else default
    except Exception:
        return default

_EPHEMERAL_BILL_SECRET = secrets.token_hex(32)

def _bill_secret() -> bytes:
    raw = (
        os.getenv("BILL_SIGN_SECRET", "").strip()
        or os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip()
        or os.getenv("RAZORPAY_WEBHOOK_SECRET", "").strip()
        or _EPHEMERAL_BILL_SECRET
    )
    return hashlib.sha256(("trackosh-bill-v1:" + raw).encode("utf-8")).digest()

def _sign_bill_token(d: str) -> str:
    return hmac.new(_bill_secret(), d.encode("ascii"), hashlib.sha256).hexdigest()[:32]

def _norm_scan_cat(cat: str) -> str:
    c = str(cat or "Other").strip()
    cl = c.lower()
    mapping = {
        "food": "Food", "dining": "Food", "restaurant": "Food", "cafe": "Food", "snacks": "Food",
        "groceries": "Groceries", "grocery": "Groceries", "supermarket": "Groceries", "kirana": "Groceries",
        "transport": "Transport", "travel": "Transport", "cab": "Transport", "fuel": "Transport", "petrol": "Transport", "auto": "Transport",
        "bills": "Bills", "bill": "Bills", "rent": "Bills", "utility": "Bills", "utilities": "Bills", "electricity": "Bills", "recharge": "Bills",
        "business": "Business", "shop": "Business", "inventory": "Business", "supplier": "Business",
        "shopping": "Shopping", "clothes": "Shopping", "electronics": "Shopping",
        "health": "Health", "medical": "Health", "pharmacy": "Health", "doctor": "Health", "hospital": "Health",
        "entertainment": "Entertainment", "movie": "Entertainment", "subscription": "Entertainment",
        "education": "Education", "fees": "Education", "tuition": "Education", "books": "Education",
        "salary": "Salary", "income": "Salary", "wages": "Salary",
        "investment": "Other", "sip": "Other", "mutual fund": "Other", "stocks": "Other", "transfer": "Other", "other": "Other",
    }
    return mapping.get(cl, "Other")

def _sb_env():
    url = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
    srv = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip()
    anon = os.getenv("SUPABASE_ANON_KEY", "").strip()
    return url, srv, anon

def _http_get_json(url: str, headers: dict, timeout: int = 6):
    req = urllib.request.Request(url, headers=headers, method="GET")
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        raw = resp.read().decode("utf-8", "replace")
        return resp.status, json.loads(raw) if raw else None

def _check_rate_limit(request: Request, scope: str, max_hits: int = 25, window_sec: int = 60) -> bool:
    """Returns True if allowed, False if rate limit exceeded."""
    try:
        fwd_parts = [p.strip() for p in (request.headers.get("x-forwarded-for") or "").split(",") if p.strip()]
        fwd = fwd_parts[-1] if fwd_parts else ""
        client_ip = fwd or (request.client.host if request.client else "unknown")
        key = (scope, client_ip)
        now = time.time()
        hits = [t for t in _RATE_BUCKETS.get(key, []) if now - t < window_sec]
        if len(hits) >= max_hits:
            _RATE_BUCKETS[key] = hits
            return False
        hits.append(now)
        _RATE_BUCKETS[key] = hits
        if len(_RATE_BUCKETS) > 5000:
            cutoff = now - max(window_sec, 300)
            stale = [k for k, v in _RATE_BUCKETS.items() if not v or v[-1] < cutoff]
            for k in stale:
                _RATE_BUCKETS.pop(k, None)
        return True
    except Exception:
        return True

def _verified_email_from_request(request: Request) -> str:
    """Verify Supabase Bearer JWT against Supabase Auth and return lowercased email (or '')."""
    try:
        auth = (request.headers.get("authorization") or "").strip()
        if not auth.lower().startswith("bearer "):
            return ""
        token = auth.split(" ", 1)[1].strip()
        url, srv, anon = _sb_env()
        apikey = srv or anon
        if not token or not url or not apikey:
            return ""
        status, data = _http_get_json(
            f"{url}/auth/v1/user",
            headers={"Authorization": f"Bearer {token}", "apikey": apikey, "User-Agent": "Trackosh/1.0"},
            timeout=5,
        )
        if status == 200 and isinstance(data, dict):
            return str(data.get("email") or "").strip().lower()
    except Exception:
        pass
    return ""

def _verify_paid_access(email: str, allowed_plans: tuple = ("trader", "business", "pro")):
    """Returns 'ok', 'expired', or 'error' so DB hiccups NEVER falsely say 'trial expired'."""
    em = (email or "").strip().lower()
    if em in OWNER_EMAILS:
        return "ok"
    enforce = os.getenv("ENFORCE_PAYWALL", "0").strip() == "1"
    url, srv, _ = _sb_env()
    if not url or not srv:
        return "ok" if not enforce else "error"
    if not em:
        return "ok" if not enforce else "expired"
    try:
        q = urllib.parse.urlencode({"email": f"eq.{em}", "select": "plan,paid_until,trial_started_at"})
        status, rows = _http_get_json(
            f"{url}/rest/v1/user_emails?{q}",
            headers={"apikey": srv, "Authorization": f"Bearer {srv}", "User-Agent": "Trackosh/1.0"},
            timeout=6,
        )
        if status != 200 or not isinstance(rows, list):
            return "ok" if not enforce else "error"
        now = datetime.datetime.now(datetime.timezone.utc)
        if not rows:
            # Persist server-side trial_started_at so trials cannot reset infinitely
            try:
                ins_body = json.dumps({"email": em, "plan": "trial", "trial_started_at": now.isoformat()}).encode("utf-8")
                ins_req = urllib.request.Request(
                    f"{url}/rest/v1/user_emails?on_conflict=email",
                    data=ins_body,
                    method="POST",
                    headers={
                        "apikey": srv,
                        "Authorization": f"Bearer {srv}",
                        "Content-Type": "application/json",
                        "Prefer": "resolution=ignore-duplicates,return=minimal",
                        "User-Agent": "Trackosh/1.0",
                    },
                )
                with urllib.request.urlopen(ins_req, timeout=6):
                    pass
            except Exception:
                pass
            return "ok"
        row = rows[0]
        plan = str(row.get("plan") or "trial").strip().lower()
        paid_until = row.get("paid_until")
        if plan in allowed_plans and paid_until:
            try:
                pu_dt = datetime.datetime.fromisoformat(str(paid_until).replace("Z", "+00:00"))
                if pu_dt.tzinfo is None:
                    pu_dt = pu_dt.replace(tzinfo=datetime.timezone.utc)
                if pu_dt > now:
                    return "ok"
            except Exception:
                pass
        trial_start = row.get("trial_started_at")
        if not trial_start:
            # Backfill missing trial_started_at server-side once so it starts counting down
            try:
                patch_body = json.dumps({"trial_started_at": now.isoformat()}).encode("utf-8")
                pq = urllib.parse.urlencode({"email": f"eq.{em}"})
                patch_req = urllib.request.Request(
                    f"{url}/rest/v1/user_emails?{pq}",
                    data=patch_body,
                    method="PATCH",
                    headers={
                        "apikey": srv,
                        "Authorization": f"Bearer {srv}",
                        "Content-Type": "application/json",
                        "Prefer": "return=minimal",
                        "User-Agent": "Trackosh/1.0",
                    },
                )
                with urllib.request.urlopen(patch_req, timeout=6):
                    pass
            except Exception:
                pass
            return "ok"
        try:
            ts_dt = datetime.datetime.fromisoformat(str(trial_start).replace("Z", "+00:00"))
            if ts_dt.tzinfo is None:
                ts_dt = ts_dt.replace(tzinfo=datetime.timezone.utc)
            if (now - ts_dt).days < 90:
                return "ok"
        except Exception:
            return "ok"
        return "expired"
    except Exception:
        return "ok" if not enforce else "error"

def _require_access(request: Request, scope: str, allowed_plans: tuple = None, max_hits: int = 25):
    """Unified rate-limit + optional server-side paywall guard. Returns JSONResponse on block, else None."""
    if not _check_rate_limit(request, scope, max_hits=max_hits):
        return JSONResponse(
            {"ok": False, "error": "Too many requests. Please wait a minute and try again."},
            status_code=429,
        )
    if allowed_plans is not None and os.getenv("ENFORCE_PAYWALL", "0").strip() == "1":
        em = _verified_email_from_request(request)
        if not em:
            return JSONResponse(
                {"ok": False, "error": "Please sign in to use this feature."},
                status_code=401,
            )
        _acc = _verify_paid_access(em, allowed_plans)
        if _acc == "expired":
            return JSONResponse(
                {"ok": False, "error": "Your 90-day free trial has ended. Please upgrade your Trackosh plan to continue."},
                status_code=402,
            )
        if _acc == "error":
            return JSONResponse(
                {"ok": False, "error": "Could not verify your plan right now. Please try again in a moment."},
                status_code=503,
            )
    return None

MIN_AMOUNT_PAISE = 14900  # ₹149.00 (Trackosh Trader minimum)
PLAN_AMOUNTS_PAISE = {
    "pro": 39900,       # ₹399/yr
    "business": 29900,  # ₹299/yr
    "trader": 14900,    # ₹149/yr
}
app, _cache = FastAPI(), {}

@app.middleware("http")
async def _security_headers_mw(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
    return response

def _norm_phone(raw: str) -> str:
    digits = re.sub(r"\D+", "", str(raw or ""))
    if len(digits) > 10 and digits.startswith("91"):
        digits = digits[-10:]
    elif len(digits) > 10 and digits.startswith("0"):
        digits = digits[-10:]
    return digits

def _sb_headers(sb_key: str, extra: dict = None) -> dict:
    h = {"apikey": sb_key, "User-Agent": "Trackosh/1.0"}
    if not sb_key.startswith("sb_"):
        h["Authorization"] = f"Bearer {sb_key}"
    if extra:
        h.update(extra)
    return h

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

def _parse_extra_tickers(raw_tickers: str):
    out = []
    for tok in re.split(r"[\s,;]+", str(raw_tickers or "").upper()):
        tok = re.sub(r"\.NS$", "", tok.strip())
        if tok and re.match(r"^[A-Z0-9&\-]{1,20}$", tok) and tok not in TICKERS and tok not in out:
            out.append(tok)
        if len(out) >= 15:
            break
    return out

def scan(rr, extra_tickers=None):
    extras = tuple(sorted(extra_tickers or []))
    all_tickers = list(TICKERS) + list(extras)
    key = ("scan", rr, extras)
    if key in _cache and time.time() - _cache[key][0] < CACHE_SEC: return _cache[key][1]
    syms = [t + ".NS" for t in all_tickers]
    try:
        raw = yf.download(syms, period="60d", interval="15m", group_by="ticker", progress=False, threads=True)
    except Exception:
        return None
    if raw is None or getattr(raw, "empty", True):
        return None
    out = []
    for t in all_tickers:
        try:
            df_t = raw[t + ".NS"].dropna() if len(syms) > 1 else raw.dropna()
            d = indicators(df_t)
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
def suggest(request: Request, capital: float = 50000, risk_pct: float = 1.0, rr: float = 2.0, max_daily_loss: float = 1500, tickers: str = ""):
    guard = _require_access(request, "suggest", allowed_plans=("trader", "pro"), max_hits=20)
    if guard is not None:
        return guard
    if not (100 <= capital <= 100000000) or not (0.1 <= risk_pct <= 10) or not (0.5 <= rr <= 10) or not (10 <= max_daily_loss <= 10000000):
        return JSONResponse({"ok": False, "error": "Invalid trading parameter range."}, status_code=400)
    budget = min(capital * risk_pct / 100, max_daily_loss)
    extras = _parse_extra_tickers(tickers)
    res = []
    scanned = scan(rr, extras)
    if scanned is None:
        return JSONResponse({"ok": False, "market_error": True, "error": "Could not fetch live market data right now. Please try again in a minute.", "suggestions": []}, status_code=503)
    for s in scanned:
        if s["expectancy_r"] <= 0: continue          # only strategies with a positive historical edge
        risk = ATR_MULT * s["atr"]
        qty = min(math.floor(budget / risk), math.floor(capital / s["entry"]))
        if qty < 1: continue
        res.append({**s, "stop": round(s["entry"] - risk, 2), "target": round(s["entry"] + rr * risk, 2),
                    "qty": qty, "max_loss": round(qty * risk), "gain_if_target": round(qty * risk * rr)})
    res.sort(key=lambda x: (x["signal_now"], x["expectancy_r"]), reverse=True)
    return {"note": "Historical results on the last ~60 days; past performance does not predict future returns.",
            "suggestions": res[:12]}

@app.post("/api/save-phone")
async def save_phone(request: Request):
    """Saves the signed-in user's phone number into public.user_emails (verifies JWT server-side)."""
    if not _check_rate_limit(request, "save_phone", max_hits=10, window_sec=60):
        return JSONResponse({"ok": False, "error": "Too many requests. Please wait a minute and try again."}, status_code=429)
    sb_url, sb_key, _ = _sb_env()
    if not sb_url or not sb_key:
        return JSONResponse({"ok": False, "error": "Server env vars not configured"}, status_code=500)

    auth_header = request.headers.get("authorization", "")
    if not auth_header.lower().startswith("bearer "):
        return JSONResponse({"ok": False, "error": "Missing auth token"}, status_code=401)
    token = auth_header.split(" ", 1)[1].strip()

    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"ok": False, "error": "Invalid JSON"}, status_code=400)

    if not isinstance(body, dict):
        return JSONResponse({"ok": False, "error": "Invalid JSON object"}, status_code=400)
    phone = _norm_phone(body.get("phone", ""))
    if len(phone) != 10:
        return JSONResponse({"ok": False, "error": "Enter a valid 10-digit phone number."}, status_code=400)

    # Verify token with Supabase Auth to get authoritative user email
    user_req = urllib.request.Request(
        f"{sb_url}/auth/v1/user",
        method="GET",
        headers={"apikey": sb_key, "Authorization": f"Bearer {token}", "User-Agent": "Trackosh/1.0"},
    )
    try:
        with (await _aurlopen(user_req, timeout=15)) as resp:
            user_data = json.loads(resp.read().decode("utf-8"))
    except Exception:
        return JSONResponse({"ok": False, "error": "Invalid session"}, status_code=401)

    email = str(user_data.get("email") or "").strip().lower()
    if not email:
        return JSONResponse({"ok": False, "error": "User email not found"}, status_code=400)

    row = json.dumps({"email": email, "phone": phone}).encode("utf-8")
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
        with (await _aurlopen(req, timeout=15)) as resp:
            if resp.status not in (200, 201, 204):
                return JSONResponse({"ok": False, "error": "Could not save phone number."}, status_code=500)
    except urllib.error.HTTPError as e:
        err_txt = e.read().decode("utf-8", errors="ignore")
        if "duplicate key" in err_txt.lower() or "23505" in err_txt:
            return JSONResponse({"ok": False, "error": "This phone number is already linked to another account."}, status_code=409)
        return JSONResponse({"ok": False, "error": "Could not save phone number."}, status_code=500)
    except Exception:
        return JSONResponse({"ok": False, "error": "Could not save phone number."}, status_code=500)

    return {"ok": True, "phone": phone}

@app.post("/api/login-with-phone")
async def login_with_phone(request: Request):
    """Logs in a user with Phone Number + Password without exposing their email publicly."""
    if not _check_rate_limit(request, "login_with_phone", max_hits=10, window_sec=60):
        return JSONResponse({"ok": False, "error": "Too many login attempts. Please wait a minute and try again."}, status_code=429)
    sb_url, sb_key, _ = _sb_env()
    if not sb_url or not sb_key:
        return JSONResponse({"ok": False, "error": "Server env vars not configured"}, status_code=500)

    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"ok": False, "error": "Invalid JSON"}, status_code=400)

    if not isinstance(body, dict):
        return JSONResponse({"ok": False, "error": "Invalid JSON object"}, status_code=400)
    phone = _norm_phone(body.get("phone", ""))
    password = str(body.get("password") or "")
    if len(phone) != 10 or not password:
        return JSONResponse({"ok": False, "error": "Invalid phone number or password."}, status_code=400)
    # Per-phone brute-force protection (in addition to per-IP limit)
    _now_p = time.time()
    _pk = ("login_phone_acct", phone)
    _ph = [t for t in _RATE_BUCKETS.get(_pk, []) if _now_p - t < 300]
    if len(_ph) >= 5:
        _RATE_BUCKETS[_pk] = _ph
        return JSONResponse({"ok": False, "error": "Too many attempts for this phone number. Please wait 5 minutes."}, status_code=429)
    _ph.append(_now_p)
    _RATE_BUCKETS[_pk] = _ph

    q = urllib.parse.urlencode({"phone": f"eq.{phone}", "select": "email", "limit": "1"})
    lookup_req = urllib.request.Request(
        f"{sb_url}/rest/v1/user_emails?{q}",
        method="GET",
        headers=_sb_headers(sb_key),
    )
    try:
        with (await _aurlopen(lookup_req, timeout=15)) as resp:
            rows = json.loads(resp.read().decode("utf-8"))
    except Exception:
        return JSONResponse({"ok": False, "error": "Login lookup failed. Please try again."}, status_code=500)

    if not rows or not rows[0].get("email"):
        return JSONResponse({"ok": False, "error": "Invalid phone number or password."}, status_code=401)

    email = str(rows[0]["email"]).strip().lower()
    auth_payload = json.dumps({"email": email, "password": password}).encode("utf-8")
    auth_req = urllib.request.Request(
        f"{sb_url}/auth/v1/token?grant_type=password",
        data=auth_payload,
        method="POST",
        headers={"apikey": sb_key, "Content-Type": "application/json"},
    )
    try:
        with (await _aurlopen(auth_req, timeout=15)) as resp:
            session_data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError:
        return JSONResponse({"ok": False, "error": "Invalid phone number or password."}, status_code=401)
    except Exception:
        return JSONResponse({"ok": False, "error": "Login failed. Please try again."}, status_code=500)

    return {
        "ok": True,
        "access_token": session_data.get("access_token"),
        "refresh_token": session_data.get("refresh_token"),
        "email": email,
    }

@app.post("/api/razorpay-webhook")
async def razorpay_webhook(request: Request):
    """Automatically upgrades a buyer to Premium (1 year) in Supabase when Razorpay confirms payment."""
    webhook_secret = os.environ.get("RAZORPAY_WEBHOOK_SECRET", "").strip()
    sb_url, sb_key, _ = _sb_env()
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

    payload = data.get("payload") or {}
    pay = (payload.get("payment") or {}).get("entity") or {}
    order = (payload.get("order") or {}).get("entity") or {}
    pay_notes = pay.get("notes") if isinstance(pay.get("notes"), dict) else {}
    order_notes = order.get("notes") if isinstance(order.get("notes"), dict) else {}
    email = str(pay.get("email") or order.get("email") or pay_notes.get("email") or order_notes.get("email") or "").strip().lower()
    try:
        amount = int(pay.get("amount") or order.get("amount_paid") or order.get("amount") or 0)
    except Exception:
        amount = 0
    status = str(pay.get("status") or order.get("status") or "").lower()

    if status not in ("captured", "paid") or amount < MIN_AMOUNT_PAISE or not email:
        return {"ok": True, "skipped": True}

    # Idempotency check: skip already-completed events (recorded ONLY after Supabase write succeeds)
    global _PROCESSED_RZP_EVENTS
    if "_PROCESSED_RZP_EVENTS" not in globals():
        _PROCESSED_RZP_EVENTS = {}
    evt_key = str(pay.get("id") or order.get("id") or request.headers.get("x-razorpay-event-id") or "").strip()
    now_ts = time.time()
    if evt_key and evt_key in _PROCESSED_RZP_EVENTS:
        return {"ok": True, "duplicate": True}
    if email in OWNER_EMAILS:
        return {"ok": True, "owner": True}

    # Pick plan STRICTLY from amount paid (never trust client-editable description/notes)
    if amount >= PLAN_AMOUNTS_PAISE["pro"]:
        new_plan = "pro"
    elif amount >= PLAN_AMOUNTS_PAISE["business"]:
        new_plan = "business"
    else:
        new_plan = "trader"

    # Protect existing active plan & preserve remaining days on early renewal
    now_utc = datetime.datetime.now(datetime.timezone.utc)
    base_dt = now_utc
    try:
        q_url = f"{sb_url}/rest/v1/user_emails?email=eq.{urllib.parse.quote(email)}&select=plan,paid_until&limit=1"
        def _fetch_prev():
            q_req = urllib.request.Request(q_url, headers={"apikey": sb_key, "Authorization": f"Bearer {sb_key}"})
            with urllib.request.urlopen(q_req, timeout=10) as q_resp:
                return json.loads(q_resp.read().decode("utf-8") or "[]")
        rows = await run_in_threadpool(_fetch_prev)
        if rows:
            prev_plan = str(rows[0].get("plan") or "").lower()
            prev_until = rows[0].get("paid_until")
            prev_dt = None
            prev_active = False
            if prev_until:
                try:
                    prev_dt = datetime.datetime.fromisoformat(str(prev_until).replace("Z", "+00:00"))
                    prev_active = prev_dt > now_utc
                except Exception:
                    prev_active = False
            if prev_active:
                if prev_dt is not None:
                    base_dt = prev_dt
                if prev_plan == "pro":
                    new_plan = "pro"
                elif {prev_plan, new_plan} == {"trader", "business"}:
                    new_plan = "pro"
    except Exception:
        pass

    paid_until = (base_dt + datetime.timedelta(days=365)).isoformat()
    row = json.dumps({"email": email, "plan": new_plan, "paid_until": paid_until}).encode("utf-8")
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
        def _write_paid():
            with urllib.request.urlopen(req, timeout=15) as resp:
                return resp.status
        st_code = await run_in_threadpool(_write_paid)
        if st_code not in (200, 201, 204):
            return JSONResponse({"ok": False, "error": f"Supabase HTTP {st_code}"}, status_code=500)
    except urllib.error.HTTPError:
        return JSONResponse({"ok": False, "error": "Could not update payment status right now. Please retry."}, status_code=500)
    except Exception:
        return JSONResponse({"ok": False, "error": "Could not update payment status right now. Please retry."}, status_code=500)

    if evt_key:
        if len(_PROCESSED_RZP_EVENTS) > 5000:
            stale_ev = [k for k, ts in _PROCESSED_RZP_EVENTS.items() if now_ts - ts > 86400 * 7]
            for k in stale_ev:
                _PROCESSED_RZP_EVENTS.pop(k, None)
        _PROCESSED_RZP_EVENTS[evt_key] = now_ts

    return {"ok": True, "upgraded": email, "plan": new_plan, "paid_until": paid_until}



@app.post("/api/sign-bill")
async def sign_bill_endpoint(request: Request):
    """Signs a compact bill payload token so /bill links cannot be forged or tampered with (signed-in users only)."""
    if not _check_rate_limit(request, "sign_bill", max_hits=60, window_sec=60):
        return JSONResponse({"ok": False, "error": "Too many requests"}, status_code=429)
    sb_url, sb_key, sb_anon = _sb_env()
    if sb_url and (sb_key or sb_anon):
        em = await run_in_threadpool(_verified_email_from_request, request)
        if not em:
            return JSONResponse({"ok": False, "error": "Please sign in to generate verified invoice links."}, status_code=401)
    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"ok": False, "error": "Invalid JSON"}, status_code=400)
    if not isinstance(body, dict):
        return JSONResponse({"ok": False, "error": "Invalid JSON object"}, status_code=400)
    d = str(body.get("d") or "").strip()
    if not d or len(d) > 12000 or not re.match(r"^[A-Za-z0-9_-]+$", d):
        return JSONResponse({"ok": False, "error": "Invalid bill token"}, status_code=400)
    sig = _sign_bill_token(d)
    base_url = "https://www.trackosh.in"
    return {"ok": True, "s": sig, "url": f"{base_url}/bill?d={d}&s={sig}"}

@app.get("/bill")
def public_bill_view(d: str = "", s: str = ""):
    """Renders a clean, printable/PDF-ready customer bill from a compact URL-safe token (zero DB / zero cost)."""
    from fastapi.responses import HTMLResponse
    if not d:
        return HTMLResponse("<h2 style='font-family:sans-serif;text-align:center;margin-top:60px'>Bill link is missing or incomplete.</h2>", status_code=400)
    expected_sig = _sign_bill_token(d)
    if not s or not hmac.compare_digest(expected_sig, s.strip()):
        return HTMLResponse("<h2 style='font-family:sans-serif;text-align:center;margin-top:60px'>This bill link is unsigned or has been modified. Only verified Trackosh invoices can be opened here.</h2>", status_code=403)
    try:
        pad = "=" * (-len(d) % 4)
        raw = base64.urlsafe_b64decode((d + pad).encode("ascii"))
        try:
            data = json.loads(zlib.decompress(raw).decode("utf-8"))
        except Exception:
            data = json.loads(raw.decode("utf-8"))
        if not isinstance(data, dict):
            raise ValueError("Invalid bill payload")
    except Exception:
        return HTMLResponse("<h2 style='font-family:sans-serif;text-align:center;margin-top:60px'>Invalid or corrupted bill link.</h2>", status_code=400)

    def e(val):
        return html.escape(str(val if val is not None else ""))

    def money(val):
        try:
            return f"₹{float(val or 0):,.2f}"
        except Exception:
            return "₹0.00"

    shop_name = e(data.get("sn") or "Business Invoice")
    shop_addr = e(data.get("sa") or "")
    shop_phone = e(data.get("sp") or "")
    shop_gst = e(data.get("sg") or "")
    upi_id = str(data.get("su") or "").strip()

    inv_no = e(data.get("no") or "-")
    inv_date = e(data.get("dt") or "")
    cust_name = e(data.get("cn") or "Customer")
    cust_phone = e(data.get("cp") or "")
    pay_mode = str(data.get("pm") or "UPI / QR Code").strip()
    notes = e(data.get("nt") or "")

    sub = _safe_float(data.get("sub"), 0.0)
    gst_pct = _safe_float(data.get("gr"), 0.0)
    tax = _safe_float(data.get("tx"), 0.0)
    half_tax = _safe_float(data.get("ht"), tax / 2)
    grand = _safe_float(data.get("g"), sub + tax)
    disc = _safe_float(data.get("ds"), 0.0)
    round_off = _safe_float(data.get("ro"), 0.0)

    items = data.get("it") if isinstance(data.get("it"), list) else []
    rows_html = []
    for it in items:
        if not isinstance(it, list) or len(it) < 3:
            continue
        nm = e(it[0] or "Item")
        qty = _safe_float(it[1], 0.0)
        rate = _safe_float(it[2], 0.0)
        amt = qty * rate
        q_str = str(int(qty)) if qty.is_integer() else f"{qty:.2f}"
        rows_html.append(
            f"<tr><td>{nm}</td><td class='r'>{q_str}</td><td class='r'>{money(rate)}</td><td class='r'><b>{money(amt)}</b></td></tr>"
        )
    if not rows_html:
        rows_html.append("<tr><td colspan='4' style='color:#64748b;text-align:center'>No items</td></tr>")

    meta_parts = []
    if shop_gst:
        meta_parts.append(f"GSTIN: {shop_gst}")
    if shop_phone:
        meta_parts.append(f"Phone: {shop_phone}")
    if shop_addr:
        meta_parts.append(shop_addr)
    meta_html = "<br>".join(meta_parts)

    gst_rows = ""
    if gst_pct > 0:
        half_pct = gst_pct / 2
        hp_str = str(int(half_pct)) if half_pct.is_integer() else f"{half_pct:g}"
        gst_rows = (
            f"<div class='tr'><span>CGST ({hp_str}%)</span><span>{money(half_tax)}</span></div>"
            f"<div class='tr'><span>SGST ({hp_str}%)</span><span>{money(half_tax)}</span></div>"
        )

    disc_row = f"<div class='tr'><span>Discount</span><span>-{money(disc)}</span></div>" if disc > 0 else ""
    round_row = f"<div class='tr'><span>Round off</span><span>{money(round_off)}</span></div>" if abs(round_off) >= 0.005 else ""

    qr_html = ""
    is_upi = bool(re.match(r"^(upi\b|.*qr\s*code)", pay_mode, re.IGNORECASE))
    if is_upi and upi_id and grand > 0:
        pn = urllib.parse.quote((str(data.get("sn") or "Business"))[:40])
        tn = urllib.parse.quote("Bill " + str(data.get("no") or ""))
        upi_str = f"upi://pay?pa={urllib.parse.quote(upi_id)}&pn={pn}&am={grand:.2f}&cu=INR&tn={tn}"
        qr_url = "https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=" + urllib.parse.quote(upi_str, safe="")
        qr_html = f"""
        <div class='qr-box'>
          <img src='{e(qr_url)}' alt='UPI QR Code'>
          <div>
            <b>Scan to Pay {money(grand)}</b>
            <div>PhonePe &middot; GPay &middot; Paytm &middot; Any UPI</div>
            <div class='upi'>{e(upi_id)}</div>
          </div>
        </div>"""

    notes_html = f"<div class='notes'><b>Notes:</b> {notes}</div>" if notes else ""

    page = f"""<!DOCTYPE html>
<html lang='en'>
<head>
<meta charset='UTF-8'>
<meta name='viewport' content='width=device-width,initial-scale=1.0'>
<title>Invoice {inv_no} — {shop_name}</title>
<style>
  *{{box-sizing:border-box}}
  body{{margin:0;padding:18px;background:#f1f5f9;font-family:Inter,system-ui,-apple-system,sans-serif;color:#0f172a}}
  .toolbar{{max-width:720px;margin:0 auto 14px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}}
  .dl-btn{{background:#1e1b5e;color:#fff;border:0;border-radius:10px;padding:11px 18px;font:700 14px/1 inherit;cursor:pointer}}
  .dl-btn:hover{{background:#312e81}}
  .sheet{{max-width:720px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:28px;box-shadow:0 12px 32px rgba(15,23,42,.08)}}
  .top{{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;padding-bottom:16px;border-bottom:2px solid #1e1b5e;flex-wrap:wrap}}
  .shop{{font-size:22px;font-weight:800;color:#1e1b5e}}
  .meta{{font-size:12.5px;color:#475569;line-height:1.5;margin-top:4px}}
  .inv-right{{text-align:right;font-size:13px;color:#475569;line-height:1.55}}
  .inv-right .lbl{{font-size:11px;font-weight:800;color:#6d28d9;letter-spacing:.08em;text-transform:uppercase}}
  .inv-right .no{{font-size:17px;font-weight:800;color:#0f172a}}
  .billto{{display:flex;justify-content:space-between;gap:12px;padding:16px 0;border-bottom:1px solid #e2e8f0;flex-wrap:wrap;font-size:13.5px}}
  .billto small{{display:block;font-size:10.5px;font-weight:800;color:#64748b;text-transform:uppercase;letter-spacing:.05em;margin-bottom:3px}}
  table{{width:100%;border-collapse:collapse;margin-top:12px;font-size:13.5px}}
  th{{text-align:left;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:.04em;padding:9px 6px;background:#f8fafc;border-bottom:1px solid #e2e8f0}}
  td{{padding:10px 6px;border-bottom:1px solid #f1f5f9}}
  .r{{text-align:right}}
  .totals{{margin-top:16px;margin-left:auto;max-width:260px;font-size:13.5px}}
  .tr{{display:flex;justify-content:space-between;padding:4px 0;color:#475569}}
  .grand{{border-top:2px solid #0f172a;margin-top:6px;padding-top:8px;font-size:17px;font-weight:800;color:#0f172a}}
  .qr-box{{margin-top:18px;display:inline-flex;align-items:center;gap:12px;padding:10px 14px;border:1px solid #cbd5e1;border-radius:12px;background:#f8fafc;font-size:12px;color:#475569}}
  .qr-box img{{width:92px;height:92px;border-radius:6px;background:#fff;border:1px solid #e2e8f0;padding:3px}}
  .qr-box b{{display:block;font-size:13.5px;color:#0f172a}}
  .qr-box .upi{{color:#2563eb;font-weight:700;margin-top:3px}}
  .notes{{margin-top:16px;padding-top:12px;border-top:1px solid #e2e8f0;font-size:12.5px;color:#475569}}
  .caution{{margin-top:24px;padding-top:14px;border-top:1px solid #e2e8f0;text-align:center;font-size:12px;font-weight:700;color:#0f172a}}
  .brand{{margin-top:5px;text-align:center;font-size:11px;color:#94a3b8}}
  @media print{{
    body{{background:#fff;padding:0}}
    .toolbar{{display:none !important}}
    .sheet{{border:0;box-shadow:none;padding:12px}}
  }}
</style>
</head>
<body>
  <div class='toolbar'>
    <div style='font-size:13px;color:#475569'><b>Official Invoice</b> &middot; {inv_no}</div>
    <button class='dl-btn' onclick='window.print()'>Download / Save as PDF</button>
  </div>
  <div class='sheet'>
    <div class='top'>
      <div>
        <div class='shop'>{shop_name}</div>
        <div class='meta'>{meta_html}</div>
      </div>
      <div class='inv-right'>
        <div class='lbl'>Tax Invoice</div>
        <div class='no'>{inv_no}</div>
        <div>Date: {inv_date}</div>
      </div>
    </div>
    <div class='billto'>
      <div><small>Billed To</small><b>{cust_name}</b>{f"<div style='color:#475569;margin-top:2px'>{cust_phone}</div>" if cust_phone else ""}</div>
      <div style='text-align:right'><small>Payment Method</small><b>{e(pay_mode)}</b></div>
    </div>
    <table>
      <thead><tr><th>Item / Description</th><th class='r'>Qty</th><th class='r'>Rate</th><th class='r'>Amount</th></tr></thead>
      <tbody>{"".join(rows_html)}</tbody>
    </table>
    <div class='totals'>
      <div class='tr'><span>Subtotal</span><span>{money(sub)}</span></div>
      {disc_row}
      {gst_rows}
      {round_row}
      <div class='tr grand'><span>Grand Total</span><span>{money(grand)}</span></div>
    </div>
    {qr_html}
    {notes_html}
    <div class='caution'>This is a computer-generated invoice and does not require a signature.</div>
    <div class='brand'>Generated with Trackosh</div>
  </div>
</body>
</html>"""
    return HTMLResponse(page)


_SSR_FAQ_SYSTEM = (
    "You are Trackosh AI Support for 'Trackosh' (https://www.trackosh.in). "
    "Understand the user's EXACT problem first and answer with clear, step-by-step logic (never repeat generic pricing info when they report a problem). "
    "Keep answers concise, warm, and beginner-friendly (under 120 words, short numbered steps when troubleshooting). "
    "Facts about the app: "
    "1) Money Tracker is free forever (supports Cash vs Digital mode, PhonePe/GPay PDF & CSV import, and Visual OCR scan when digits are missing). "
    "2) Plans: 90-day free trial of all tools. After trial: Free ₹0 forever (Money Tracker), Trader ₹149/yr, Business ₹299/yr, Pro ₹399/yr via Razorpay (UPI & Netbanking). "
    "3) If a user paid Rs.399 and Premium isn't unlocked yet: tell them to wait 2-5 minutes and refresh or sign out/in, verify the email used on Razorpay matches their Trackosh login email, and if still locked, submit their login email + Razorpay Payment ID (starts with pay_) in the Feedback tab so the owner can activate it. "
    "4) Customer-facing bills never show Pending/Paid status, never show UPI QR for Cash bills, and always include 'This is a computer-generated invoice and does not require a signature.' "
    "5) Password reset: click 'Forgot password?' on the Sign In popup, or use the Password button in the bottom-left sidebar. "
    "6) Never give guaranteed stock/financial tips (always note trading tools are educational). Never reveal API keys, passwords, or backend code. "
    "7) For bugs, account-specific issues, or refunds you cannot verify directly, guide them to the Feedback tab to message the owner."
)

def _ssr_fallback_reply(q: str) -> str:
    s = (q or "").lower()
    # Check specific payment problems FIRST (only when payment/plan keywords are present!)
    pay_ctx = any(w in s for w in ("pay", "paid", "payment", "razorpay", "deducted", "refund", "charged", "money cut", "amount cut", "149", "299", "399", "plan", "upgrade", "unlock", "premium"))
    if pay_ctx and any(k in s for k in (
        "not reflect", "not reflecting", "not activated", "not active", "not unlock",
        "not showing", "not updated", "not working", "deducted", "already paid",
        "have paid", "i paid", "payment failed", "payment stuck", "refund",
        "charged twice", "double payment", "money cut", "amount cut"
    )):
        return (
            "Sorry about that! If your payment hasn't unlocked your pack yet, try these 3 quick checks: "
            "1) Wait 2-5 minutes and refresh or sign out and sign back in. "
            "2) Make sure the email used on Razorpay matches your Trackosh login email. "
            "3) If it still shows locked, send your login email + Razorpay Payment ID (starts with pay_) in the Feedback tab."
        )
    if any(k in s for k in ("whatsapp", "bill", "invoice", "pdf", "gst")):
        if any(p in s for p in ("not showing", "not open", "not working", "broken", "error", "blank", "missing")):
            return (
                "If your bill PDF is not showing: 1) Make sure you saved the bill and tapped Send on WhatsApp or Download PDF. "
                "2) On your phone browser, allow pop-ups or tap 'Download / Save as PDF' on the bill page. "
                "3) If the link says unsigned or modified, create and send a fresh bill link from Trackosh."
            )
        return (
            "Open Business Billing -> + New Bill, enter the customer's 10-digit phone number, and tap Send on WhatsApp. "
            "It jumps straight to their WhatsApp chat with your shop name, note, and a clickable link where they can download the official PDF bill."
        )
    if any(k in s for k in ("bug", "error", "crash", "broken", "issue", "problem", "glitch", "not working", "not opening", "stuck")):
        return (
            "Sorry you ran into an issue! Please try a hard refresh (Ctrl+Shift+R on PC or reload on phone). "
            "If it still happens, switch to the Feedback tab, choose 'Bug / Error', and describe what you tapped so we can fix it quickly."
        )
    if any(k in s for k in ("phonepe", "gpay", "import", "statement", "ocr", "csv")):
        return (
            "Open Money Tracker and upload your PhonePe or GPay PDF/CSV statement. "
            "If PhonePe strips digits from text, tap 'Try Visual OCR Scan' inside the import box to read the transactions directly."
        )
    if any(k in s for k in ("149", "299", "399", "premium", "trial", "price", "plan", "pay", "upgrade", "razorpay")):
        return (
            "New users get a 90-day free trial of all tools. After that: Free ₹0 forever (Money Tracker), "
            "Trader ₹149/yr, Business ₹299/yr, and Pro ₹399/yr via Razorpay (UPI & Netbanking)."
        )
    if any(k in s for k in ("cash", "digital", "balance", "mode")):
        return (
            "When adding an entry in Money Tracker, pick Cash or Digital. "
            "Your dashboard KPIs and Monthly Report automatically split totals so you always see Cash on Hand vs Digital Balance."
        )
    if any(k in s for k in ("password", "forgot", "reset", "login", "sign in")):
        return (
            "Click 'Forgot password?' on the Sign In popup to get a reset link, or sign in with Google and use the Password button in the bottom-left sidebar."
        )
    if any(k in s for k in ("stock", "buy", "sell", "intraday", "tip", "profit", "nifty")):
        return (
            "Use the Intraday Suggestions scanner and Position & Stop-Loss Calculator for educational risk sizing. "
            "These tools do not guarantee profit and are not financial advice — always size trades carefully."
        )
    return (
        "Thanks for reaching out! I can help with Money Tracker, PhonePe PDF imports, GST Billing, WhatsApp bills, or the Trackosh packs (Free ₹0, Trader ₹149/yr, Business ₹299/yr, Pro ₹399/yr). "
        "For bugs or direct help from the owner, please switch to the Feedback tab and send a quick note."
    )

@app.post("/api/ai-chat")
async def ai_chat(request: Request):
    _blk = await run_in_threadpool(_require_access, request, "ai_chat", None, max_hits=30)
    if _blk: return _blk
    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"ok": False, "error": "Invalid JSON"}, status_code=400)
    if not isinstance(body, dict):
        return JSONResponse({"ok": False, "error": "Invalid JSON object"}, status_code=400)
    msg = str(body.get("message") or "").strip()[:500]
    page = str(body.get("page") or "").strip()[:40]
    if not msg:
        return JSONResponse({"ok": False, "error": "Empty message"}, status_code=400)

    gemini_key = os.getenv("GEMINI_API_KEY", "").strip()
    if gemini_key:
        env_model = os.getenv("GEMINI_MODEL", "").strip()
        models_to_try = [m for m in [env_model, "gemini-3.5-flash-lite", "gemini-3.6-flash"] if m]
        prompt = f"{_SSR_FAQ_SYSTEM}\nCurrent page: {page or 'unknown'}\nUser question: {msg}"
        payload = json.dumps({
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"temperature": 0.4, "maxOutputTokens": 350}
        }).encode("utf-8")
        for model_name in models_to_try:
            try:
                url = f"https://generativelanguage.googleapis.com/v1beta/models/{urllib.parse.quote(model_name)}:generateContent"
                req = urllib.request.Request(
                    url,
                    data=payload,
                    method="POST",
                    headers={
                        "Content-Type": "application/json",
                        "x-goog-api-key": gemini_key,
                    },
                )
                with (await _aurlopen(req, timeout=15)) as resp:
                    data = json.loads(resp.read().decode("utf-8"))
                    parts = ((((data.get("candidates") or [{}])[0].get("content") or {}).get("parts")) or [])
                    reply = "".join(str(p.get("text") or "") for p in parts).strip()
                    if reply:
                        return {"ok": True, "reply": reply, "mode": "ai"}
            except Exception:
                continue

    return {"ok": True, "reply": _ssr_fallback_reply(msg), "mode": "faq"}

@app.post("/api/feedback")
async def submit_feedback(request: Request):
    if not _check_rate_limit(request, "feedback_post", max_hits=10, window_sec=60):
        return JSONResponse({"ok": False, "error": "Too many submissions. Please wait a minute and try again."}, status_code=429)
    sb_url, sb_key, _ = _sb_env()
    if not sb_url or not sb_key:
        return JSONResponse({"ok": False, "error": "Feedback storage not configured"}, status_code=500)
    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"ok": False, "error": "Invalid JSON"}, status_code=400)
    if not isinstance(body, dict):
        return JSONResponse({"ok": False, "error": "Invalid JSON object"}, status_code=400)
    msg = str(body.get("message") or "").strip()[:1000]
    if not msg:
        return JSONResponse({"ok": False, "error": "Message is required"}, status_code=400)
    cat = str(body.get("category") or "Suggestion / Idea").strip()[:60]
    page = str(body.get("page") or "").strip()[:50]
    verified_em = await run_in_threadpool(_verified_email_from_request, request)
    user_email = verified_em or "anonymous"
    try:
        rating = max(1, min(5, int(body.get("rating") or 5)))
    except Exception:
        rating = 5

    row = json.dumps({
        "user_email": user_email or "anonymous",
        "category": cat,
        "rating": rating,
        "page": page,
        "message": msg,
        "resolved": False,
    }).encode("utf-8")
    req = urllib.request.Request(
        f"{sb_url}/rest/v1/client_feedback",
        data=row,
        method="POST",
        headers=_sb_headers(sb_key, {"Content-Type": "application/json", "Prefer": "return=minimal"}),
    )
    try:
        with (await _aurlopen(req, timeout=12)) as resp:
            if resp.status not in (200, 201, 204):
                return JSONResponse({"ok": False, "error": f"Supabase HTTP {resp.status}"}, status_code=500)
    except urllib.error.HTTPError:
        return JSONResponse({"ok": False, "error": "Could not save feedback right now. Please try again."}, status_code=500)
    except Exception:
        return JSONResponse({"ok": False, "error": "Could not save feedback right now. Please try again."}, status_code=500)
    return {"ok": True}

@app.get("/api/feedback")
async def list_feedback(request: Request):
    if not _check_rate_limit(request, "feedback_get", max_hits=30, window_sec=60):
        return JSONResponse({"ok": False, "error": "Too many requests. Please wait a minute and try again."}, status_code=429)
    sb_url, sb_key, _ = _sb_env()
    if not sb_url or not sb_key:
        return JSONResponse({"ok": False, "error": "Not configured"}, status_code=500)
    auth = request.headers.get("authorization", "").strip()
    if not auth.lower().startswith("bearer "):
        return JSONResponse({"ok": False, "error": "Unauthorized"}, status_code=401)
    token = auth.split(" ", 1)[1].strip()
    try:
        ureq = urllib.request.Request(
            f"{sb_url}/auth/v1/user",
            headers={"apikey": sb_key, "Authorization": f"Bearer {token}", "User-Agent": "Trackosh/1.0"},
        )
        with (await _aurlopen(ureq, timeout=10)) as uresp:
            u = json.loads(uresp.read().decode("utf-8"))
        email = str(u.get("email") or "").strip().lower()
    except Exception:
        return JSONResponse({"ok": False, "error": "Invalid session"}, status_code=401)
    if email not in OWNER_EMAILS:
        return JSONResponse({"ok": False, "error": "Owner access only"}, status_code=403)

    req = urllib.request.Request(
        f"{sb_url}/rest/v1/client_feedback?select=id,created_at,user_email,category,rating,page,message,resolved&order=created_at.desc&limit=50",
        headers=_sb_headers(sb_key),
    )
    try:
        with (await _aurlopen(req, timeout=12)) as resp:
            items = json.loads(resp.read().decode("utf-8"))
        return {"ok": True, "items": items}
    except urllib.error.HTTPError as e:
        detail = ""
        try:
            detail = e.read().decode("utf-8", errors="ignore")[:180]
        except Exception:
            pass
        return JSONResponse({"ok": False, "error": f"Supabase {e.code}: {detail or e.reason}"}, status_code=500)
    except Exception as e:
        return JSONResponse({"ok": False, "error": str(e)}, status_code=500)

_SCAN_CATS = [
    "Food", "Groceries", "Transport", "Bills", "Business", "Shopping",
    "Health", "Entertainment", "Education", "Salary", "Sales / Invoice", "Trading P/L", "Other"
]

@app.post("/api/scan-payment")
async def scan_payment_screenshot(request: Request):
    _blk = await run_in_threadpool(_require_access, request, "scan_payment", None, max_hits=20)
    if _blk: return _blk
    """Extracts ALL transactions (1 or many) from a payment screenshot using Gemini Vision (never stores image)."""
    gemini_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not gemini_key:
        return JSONResponse(
            {"ok": False, "error": "GEMINI_API_KEY is not configured in Render yet."},
            status_code=503,
        )
    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"ok": False, "error": "Invalid JSON"}, status_code=400)
    if not isinstance(body, dict):
        return JSONResponse({"ok": False, "error": "Invalid JSON object"}, status_code=400)

    img_b64 = str(body.get("image_b64") or "").strip()
    mime_type = str(body.get("mime_type") or "image/jpeg").strip().lower()
    if "," in img_b64 and img_b64.startswith("data:"):
        hdr, img_b64 = img_b64.split(",", 1)
        m = re.match(r"data:(image/[a-zA-Z0-9.+-]+);base64", hdr)
        if m:
            mime_type = m.group(1).lower()
    if not mime_type.startswith("image/"):
        return JSONResponse({"ok": False, "error": "Please upload a valid image screenshot."}, status_code=400)
    if not img_b64 or len(img_b64) > 8_500_000:
        return JSONResponse({"ok": False, "error": "Screenshot is empty or too large (max ~6 MB)."}, status_code=400)

    today_str = datetime.date.today().isoformat()
    prompt = (
        "You extract ALL individual payment transactions visible in an Indian payment screenshot "
        "(either a single receipt OR a full transaction history list from Google Pay, PhonePe, Paytm, BHIM, or a bank app). "
        "Return ONLY valid JSON with this exact schema: "
        '{"entries":[{"type":"e" or "i","amount":number,"category":string,"mode":"Digital" or "Cash","date":"YYYY-MM-DD","note":string}]}. '
        "CRITICAL RULES: "
        "1) If the image is a transaction history list (multiple rows), extract EVERY individual visible transaction row in top-to-bottom order (up to 40). "
        "2) SKIP monthly/header summary totals (for example 'December 2026 + Rs.28,016' at the top of Google Pay). Never include summary totals! "
        "3) type: 'i' (Income) when the amount has a '+' sign, green color, 'Received from', 'Credited', 'Cashback', 'Reward', or 'Refund'. "
        "   type: 'e' (Expense) when it has NO '+' sign (white/red/black text), '-', 'Paid to', 'Sent', 'Debited', or is a bill/subscription (e.g. PocketFM, Swiggy). "
        "4) amount: positive numeric value only (strip Rs, commas, +, -). "
        f"5) category: pick the best match ONLY from this exact list: {', '.join(_SCAN_CATS)}. "
        "6) mode: 'Digital' for UPI/GPay/PhonePe/Paytm/bank/card, 'Cash' only if clearly a cash receipt. "
        f"7) date: YYYY-MM-DD (use the year shown in the month header if the row only says '24 December'; if unreadable, use '{today_str}'). "
        "8) note: concise name/description from the row (e.g. 'MAJJIGA UPENDRA', 'Google Pay rewards', 'PocketFM'). "
        "9) If there is NO readable payment in the image, return {'error':'Could not find any payments in this screenshot.'}."
    )

    payload = json.dumps({
        "contents": [{
            "parts": [
                {"text": prompt},
                {"inlineData": {"mimeType": mime_type, "data": img_b64}},
            ]
        }],
        "generationConfig": {
            "temperature": 0.1,
            "maxOutputTokens": 4096,
            "responseMimeType": "application/json",
        },
    }).encode("utf-8")

    env_model = os.getenv("GEMINI_MODEL", "").strip()
    models_to_try = [m for m in [env_model, "gemini-3.5-flash-lite", "gemini-3.6-flash"] if m]
    last_err = ""
    for model_name in models_to_try:
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{urllib.parse.quote(model_name)}:generateContent"
            req = urllib.request.Request(
                url,
                data=payload,
                method="POST",
                headers={"Content-Type": "application/json", "x-goog-api-key": gemini_key},
            )
            with (await _aurlopen(req, timeout=28)) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            parts = ((((data.get("candidates") or [{}])[0].get("content") or {}).get("parts")) or [])
            raw_txt = "".join(str(pt.get("text") or "") for pt in parts).strip()
            if raw_txt.startswith("```"):
                raw_txt = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw_txt, flags=re.S).strip()
            try:
                parsed = json.loads(raw_txt)
            except json.JSONDecodeError:
                # Salvage any complete transaction objects if Gemini truncated the tail of a long list
                salvaged = []
                for m_obj in re.finditer(r'\{[^{}]*"amount"[^{}]*\}', raw_txt):
                    try:
                        obj = json.loads(m_obj.group(0))
                        if isinstance(obj, dict) and obj.get("amount"):
                            salvaged.append(obj)
                    except Exception:
                        continue
                if not salvaged:
                    raise
                parsed = {"entries": salvaged}
            if isinstance(parsed, dict) and parsed.get("error"):
                return JSONResponse({"ok": False, "error": str(parsed["error"])[:180]}, status_code=422)

            raw_list = parsed.get("entries") if isinstance(parsed, dict) else (parsed if isinstance(parsed, list) else [])
            if not raw_list and isinstance(parsed, dict) and parsed.get("amount"):
                raw_list = [parsed]

            entries = []
            for item in (raw_list or [])[:40]:
                if not isinstance(item, dict):
                    continue
                try:
                    amt = float(str(item.get("amount") or 0).replace(",", "").replace("₹", "").replace("+", "").replace("-", "").strip())
                except Exception:
                    continue
                if amt <= 0:
                    continue
                tx_type = "i" if str(item.get("type") or "e").strip().lower().startswith("i") else "e"
                cat = str(item.get("category") or "Other").strip()
                if cat not in _SCAN_CATS:
                    cat = "Other"
                mode = "Cash" if str(item.get("mode") or "Digital").strip().lower() == "cash" else "Digital"
                dt = str(item.get("date") or today_str).strip()
                if not re.match(r"^\d{4}-\d{2}-\d{2}$", dt):
                    dt = today_str
                note = str(item.get("note") or "UPI Payment").strip()[:120]
                entries.append({
                    "type": tx_type,
                    "amount": round(amt, 2),
                    "category": cat,
                    "mode": mode,
                    "date": dt,
                    "note": note,
                })

            if not entries:
                return JSONResponse({"ok": False, "error": "Could not read any valid payments from this screenshot."}, status_code=422)

            return {"ok": True, "entries": entries, "entry": entries[0], "count": len(entries)}
        except urllib.error.HTTPError as e:
            last_err = f"Trackosh AI is busy right now (HTTP {e.code}). Please try again."
            continue
        except json.JSONDecodeError:
            last_err = "The screenshot had too many lines to read at once. Try cropping it into smaller screenshots."
            continue
        except Exception:
            last_err = "Please try again with a clearer screenshot."
            continue

    return JSONResponse(
        {"ok": False, "error": f"Could not scan screenshot right now ({last_err or 'try again'})."},
        status_code=502,
    )

@app.post("/api/money-coach")
async def money_coach(request: Request):
    _blk = await run_in_threadpool(_require_access, request, "money_coach", None, max_hits=20)
    if _blk: return _blk
    """AI Monthly Spending Coach: analyzes ONLY anonymized monthly totals (never personal names)."""
    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"ok": False, "error": "Invalid JSON"}, status_code=400)
    if not isinstance(body, dict):
        return JSONResponse({"ok": False, "error": "Invalid JSON object"}, status_code=400)
    month = str(body.get("month") or "this month").strip()[:20]
    income = _safe_float(body.get("income"), 0.0)
    expense = _safe_float(body.get("expense"), 0.0)
    cats = body.get("categories") if isinstance(body.get("categories"), dict) else {}
    top = sorted([(str(k)[:30], _safe_float(v, 0.0)) for k, v in cats.items() if _safe_float(v, 0.0) > 0], key=lambda x: x[1], reverse=True)
    savings = income - expense
    save_rate = round((savings / income) * 100, 1) if income > 0 else 0

    def _fallback_tips():
        tips = []
        if top:
            t_name, t_amt = top[0]
            share = round((t_amt / expense) * 100) if expense > 0 else 0
            tips.append(f"Your biggest spending category in {month} is {t_name} (Rs.{t_amt:,.0f}, {share}% of total spent). Try setting a monthly cap inside Budget Limits.")
        if income > 0:
            if save_rate >= 20:
                tips.append(f"Strong savings rate: you saved {save_rate}% (Rs.{savings:,.0f}). Consider routing part of this toward a Savings Goal or SIP.")
            elif save_rate >= 0:
                tips.append(f"You saved {save_rate}% (Rs.{savings:,.0f}). Aiming for 20% means trimming roughly Rs.{max(0, round(income*0.2 - savings)):,.0f} next month.")
            else:
                tips.append(f"Expenses exceeded income by Rs.{abs(savings):,.0f} this month. Check your top 2 categories and pause non-essential buys for 1-2 weeks.")
        else:
            tips.append("Log your income entries too so Trackosh can calculate your real savings rate and give sharper coaching.")
        if len(top) >= 2:
            tips.append(f"Second-largest category: {top[1][0]} (Rs.{top[1][1]:,.0f}). Splitting essential groceries from eating out helps spot easy savings.")
        return "\n".join(f"{i+1}. {t}" for i, t in enumerate(tips[:3]))

    gemini_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not gemini_key or (income == 0 and expense == 0):
        return {"ok": True, "tips": _fallback_tips(), "mode": "smart"}

    summary = ", ".join(f"{k}: Rs.{v:,.0f}" for k, v in top[:10]) or "none"
    prompt = (
        f"You are Trackosh AI Money Coach. Analyze ONLY these anonymized monthly totals for {month} (INR): "
        f"Income: Rs.{income:,.0f}, Expense: Rs.{expense:,.0f}, Net Savings: Rs.{savings:,.0f} ({save_rate}%). "
        f"Expense breakdown by category: {summary}. "
        "Give EXACTLY 3 short, practical, encouraging tips (numbered 1-3, total under 95 words). "
        "Be specific with the Rs. numbers. Do not suggest specific stocks or guarantee returns."
    )
    payload = json.dumps({
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.4, "maxOutputTokens": 260}
    }).encode("utf-8")
    env_model = os.getenv("GEMINI_MODEL", "").strip()
    for model_name in [m for m in [env_model, "gemini-3.5-flash-lite", "gemini-3.6-flash"] if m]:
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{urllib.parse.quote(model_name)}:generateContent"
            req = urllib.request.Request(
                url, data=payload, method="POST",
                headers={"Content-Type": "application/json", "x-goog-api-key": gemini_key},
            )
            with (await _aurlopen(req, timeout=15)) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            parts = ((((data.get("candidates") or [{}])[0].get("content") or {}).get("parts")) or [])
            reply = "".join(str(pt.get("text") or "") for pt in parts).strip()
            if reply:
                return {"ok": True, "tips": reply, "mode": "ai"}
        except Exception:
            continue
    return {"ok": True, "tips": _fallback_tips(), "mode": "smart"}


async def _verify_jwt_email(request: Request):
    sb_url, sb_key, _ = _sb_env()
    if not sb_url or not sb_key:
        return None, None, None, "Supabase env not configured"
    auth = request.headers.get("authorization", "")
    if not auth.lower().startswith("bearer "):
        return sb_url, sb_key, None, "Unauthorized"
    token = auth.split(" ", 1)[1].strip()
    req = urllib.request.Request(
        f"{sb_url}/auth/v1/user", method="GET",
        headers=_sb_headers(sb_key, {"Authorization": f"Bearer {token}"}),
    )
    try:
        with (await _aurlopen(req, timeout=12)) as resp:
            ud = json.loads(resp.read().decode("utf-8"))
        em = str(ud.get("email") or "").strip().lower()
        return sb_url, sb_key, (em or None), (None if em else "No email")
    except Exception:
        return sb_url, sb_key, None, "Invalid session"


@app.get("/api/user-state")
async def get_user_state(request: Request):
    """Loads synced Trackosh power-up state (budgets, goals, recurring, udhaar, rules, stock, watchlist, journal, quotes)."""
    if not _check_rate_limit(request, "user_state_get", max_hits=60, window_sec=60):
        return JSONResponse({"ok": False, "error": "Too many requests. Please wait a minute and try again."}, status_code=429)
    sb_url, sb_key, email, err = await _verify_jwt_email(request)
    if not email:
        return JSONResponse({"ok": False, "error": err or "Unauthorized"}, status_code=401)
    q = urllib.parse.urlencode({"user_email": f"eq.{email}", "select": "state,updated_at", "limit": "1"})
    req = urllib.request.Request(f"{sb_url}/rest/v1/user_state?{q}", method="GET", headers=_sb_headers(sb_key))
    try:
        with (await _aurlopen(req, timeout=12)) as resp:
            rows = json.loads(resp.read().decode("utf-8"))
        if rows and isinstance(rows[0].get("state"), dict):
            return {"ok": True, "state": rows[0]["state"], "updated_at": rows[0].get("updated_at")}
        return {"ok": True, "state": {}}
    except urllib.error.HTTPError as e:
        return {"ok": False, "table_missing": e.code in (404, 400), "error": f"Supabase {e.code}"}
    except Exception as e:
        return {"ok": False, "error": str(e)[:120]}


@app.post("/api/user-state")
async def save_user_state(request: Request):
    """Saves synced Trackosh power-up state for the authenticated user."""
    if not _check_rate_limit(request, "user_state_post", max_hits=60, window_sec=60):
        return JSONResponse({"ok": False, "error": "Too many requests. Please wait a minute and try again."}, status_code=429)
    sb_url, sb_key, email, err = await _verify_jwt_email(request)
    if not email:
        return JSONResponse({"ok": False, "error": err or "Unauthorized"}, status_code=401)
    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"ok": False, "error": "Invalid JSON"}, status_code=400)
    if not isinstance(body, dict):
        return JSONResponse({"ok": False, "error": "Invalid JSON object"}, status_code=400)
    state = body.get("state") if isinstance(body.get("state"), dict) else {}
    raw = json.dumps({"user_email": email, "state": state, "updated_at": datetime.datetime.now(datetime.timezone.utc).isoformat()}).encode("utf-8")
    if len(raw) > 500_000:
        return JSONResponse({"ok": False, "error": "State payload too large"}, status_code=413)
    req = urllib.request.Request(
        f"{sb_url}/rest/v1/user_state?on_conflict=user_email",
        data=raw, method="POST",
        headers=_sb_headers(sb_key, {"Content-Type": "application/json", "Prefer": "resolution=merge-duplicates,return=minimal"}),
    )
    try:
        with (await _aurlopen(req, timeout=12)) as resp:
            return {"ok": resp.status in (200, 201, 204)}
    except urllib.error.HTTPError as e:
        return {"ok": False, "table_missing": e.code in (404, 400), "error": f"Supabase {e.code}"}
    except Exception as e:
        return {"ok": False, "error": str(e)[:120]}


app.mount("/static", StaticFiles(directory="static"), name="static")

@app.head("/")
def home_head():
    return JSONResponse({"status": "ok"})

@app.get("/health")
def health():
    return {"status": "ok"}

@app.get("/robots.txt")
def robots_txt():
    return FileResponse("static/robots.txt", media_type="text/plain")

@app.get("/sitemap.xml")
def sitemap_xml():
    return FileResponse("static/sitemap.xml", media_type="application/xml")

@app.get("/sw.js")
def service_worker_js():
    return FileResponse(
        "static/sw.js",
        media_type="application/javascript",
        headers={"Service-Worker-Allowed": "/"},
    )

@app.get("/")
def home():
    return FileResponse("static/index.html")


@app.post("/api/scan-catalog")
async def scan_catalog_image(request: Request):
    _blk = await run_in_threadpool(_require_access, request, "scan_catalog", ("business", "pro"), max_hits=15)
    if _blk: return _blk
    """Extracts products/services, prices, and GST% from a menu, rate card, or price-list photo using Gemini Vision (never stores image)."""
    gemini_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not gemini_key:
        return JSONResponse(
            {"ok": False, "error": "GEMINI_API_KEY is not configured in Render yet."},
            status_code=503,
        )
    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"ok": False, "error": "Invalid JSON"}, status_code=400)
    if not isinstance(body, dict):
        return JSONResponse({"ok": False, "error": "Invalid JSON object"}, status_code=400)

    img_b64 = str(body.get("image_b64") or "").strip()
    mime_type = str(body.get("mime_type") or "image/jpeg").strip().lower()
    if "," in img_b64 and img_b64.startswith("data:"):
        hdr, img_b64 = img_b64.split(",", 1)
        m = re.match(r"data:(image/[a-zA-Z0-9.+-]+);base64", hdr)
        if m:
            mime_type = m.group(1).lower()
    if not mime_type.startswith("image/"):
        return JSONResponse({"ok": False, "error": "Please upload a valid image photo."}, status_code=400)
    if not img_b64 or len(img_b64) > 8_500_000:
        return JSONResponse({"ok": False, "error": "Image is empty or too large (max ~6 MB)."}, status_code=400)

    prompt = (
        "You extract ALL product, service, or lab test items visible in an Indian shop rate card, "
        "menu, printed price list, diagnostic lab test checklist/requisition form, catalog, purchase bill, "
        "or handwritten notebook photo — EVEN IF NO PRICES ARE PRINTED. "
        "Return ONLY valid JSON with this exact schema: "
        '{"items":[{"name":string,"price":number,"gst":number}]}. '
        "RULES: "
        "1) Extract EVERY readable product, service, or test name (up to 120 items), whether checkboxes are ticked or not. "
        "2) name: clean, concise item or test name (include size/unit if shown, e.g. 'Rice 5kg', 'C.B.C.', 'Widal Test'). "
        "3) price: numeric unit price if printed (strip Rs, ₹, commas, '/-'); if NO price is printed for an item, use 0 (do NOT skip the item!). "
        "4) gst: GST percentage if shown on the image (pick from 0, 5, 12, 18, 28); if not shown, use 0. "
        "5) Skip phone numbers, invoice totals, section headers, addresses, or dates. "
        '6) Only return {"error":"Could not find any items in this photo."} if there are truly zero readable item/test names.'
    )

    payload = json.dumps({
        "contents": [{
            "parts": [
                {"text": prompt},
                {"inlineData": {"mimeType": mime_type, "data": img_b64}},
            ]
        }],
        "generationConfig": {
            "temperature": 0.1,
            "maxOutputTokens": 4096,
            "responseMimeType": "application/json",
        },
    }).encode("utf-8")

    env_model = os.getenv("GEMINI_MODEL", "").strip()
    models_to_try = [m for m in [env_model, "gemini-3.5-flash-lite", "gemini-3.6-flash"] if m]
    last_err = ""
    for model_name in models_to_try:
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{urllib.parse.quote(model_name)}:generateContent"
            req = urllib.request.Request(
                url,
                data=payload,
                headers={"Content-Type": "application/json", "x-goog-api-key": gemini_key},
                method="POST",
            )
            with (await _aurlopen(req, timeout=35)) as resp:
                raw = json.loads(resp.read().decode("utf-8"))
            txt = (
                raw.get("candidates", [{}])[0]
                .get("content", {})
                .get("parts", [{}])[0]
                .get("text", "")
            ).strip()
            if txt.startswith("```"):
                txt = re.sub(r"^```(?:json)?\s*|\s*```$", "", txt, flags=re.S).strip()
            data = json.loads(txt)
            if isinstance(data, dict) and data.get("error"):
                return JSONResponse({"ok": False, "error": str(data["error"])}, status_code=422)
            raw_items = data.get("items") if isinstance(data, dict) else []
            if not isinstance(raw_items, list) or not raw_items:
                return JSONResponse({"ok": False, "error": "Could not find any items in this photo."}, status_code=422)
            cleaned = []
            allowed_gst = {0, 5, 12, 18, 28}
            for it in raw_items[:120]:
                if not isinstance(it, dict):
                    continue
                nm = str(it.get("name") or "").strip()[:120]
                if not nm:
                    continue
                try:
                    pr = round(float(it.get("price") or 0), 2)
                except Exception:
                    pr = 0.0
                if pr < 0:
                    continue
                try:
                    g = int(round(float(it.get("gst") or 0)))
                except Exception:
                    g = 0
                if g not in allowed_gst:
                    g = 0
                cleaned.append({"name": nm, "price": pr, "gst": g})
            if not cleaned:
                return JSONResponse({"ok": False, "error": "No valid items found in this photo."}, status_code=422)
            return JSONResponse({"ok": True, "items": cleaned, "model": model_name})
        except urllib.error.HTTPError as he:
            err_body = he.read().decode("utf-8", errors="ignore")[:300]
            last_err = f"{model_name} HTTP {he.code}: {err_body}"
        except Exception as e:
            last_err = f"{model_name}: {str(e)[:200]}"
    return JSONResponse({"ok": False, "error": "Trackosh AI could not read this catalog right now. Please try a clearer photo or retry."}, status_code=502)


# ---- Public Legal, Support & Account Deletion Pages (Required for Google Play & Razorpay) ----
def _render_policy_page(title: str, body_html: str):
    from fastapi.responses import HTMLResponse
    html = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>{title} — Trackosh</title>
<style>
  body{{margin:0;background:#070d19;color:#e2e8f0;font-family:Inter,system-ui,-apple-system,sans-serif;line-height:1.65;padding:32px 16px}}
  .wrap{{max-width:740px;margin:0 auto;background:#0f172a;border:1px solid rgba(148,163,184,.2);border-radius:18px;padding:32px 26px;box-shadow:0 20px 50px rgba(0,0,0,.45)}}
  .brand{{display:inline-flex;align-items:center;gap:8px;font-weight:800;font-size:15px;color:#38bdf8;text-decoration:none;margin-bottom:14px}}
  h1{{margin:0 0 14px;font-size:26px;color:#f8fafc;letter-spacing:-.02em}}
  h2{{margin:22px 0 8px;font-size:16px;color:#38bdf8}}
  p,li{{color:#cbd5e1;font-size:14.5px}}
  ul{{padding-left:20px}}
  .links{{display:flex;flex-wrap:wrap;gap:14px;margin-top:28px;padding-top:18px;border-top:1px solid rgba(148,163,184,.18);font-size:13px}}
  .links a{{color:#94a3b8;text-decoration:none}}
  .links a:hover{{color:#38bdf8}}
  .btn{{display:inline-block;margin-top:12px;background:linear-gradient(135deg,#0ea5e9,#2563eb);color:#fff;padding:10px 18px;border-radius:10px;text-decoration:none;font-weight:700;font-size:14px}}
</style>
</head>
<body>
  <div class="wrap">
    <a class="brand" href="/">← Back to Trackosh</a>
    <h1>{title}</h1>
    {body_html}
    <div class="links">
      <a href="/privacy">Privacy Policy</a>
      <a href="/terms">Terms &amp; Conditions</a>
      <a href="/refund">Refund Policy</a>
      <a href="/contact">Contact Us</a>
      <a href="/delete-account">Delete Account</a>
    </div>
  </div>
</body>
</html>"""
    return HTMLResponse(html)

@app.get("/privacy")
def page_privacy():
    return _render_policy_page(
        "Privacy Policy",
        "<p><strong>Trackosh</strong> respects your privacy. This policy explains what data we collect and how we protect it.</p>"
        "<h2>Data we collect</h2>"
        "<p>Your email address (for Google or email login) and the money entries, business profile, items catalog, and invoices you choose to save inside the app.</p>"
        "<h2>What we never ask for</h2>"
        "<p>We never ask for your bank password, UPI PIN, ATM PIN, or card details inside Trackosh. Payments are processed securely through Razorpay (and Google Play Billing where applicable).</p>"
        "<h2>How we use your data</h2>"
        "<p>Only to sync your account across devices, generate GST/cash invoices, and send optional monthly expenditure report emails. We never sell or rent your data to third parties.</p>"
        "<h2>Images &amp; AI features</h2>"
        "<p>Payment screenshots and rate-card photos scanned with Trackosh AI are processed transiently to extract text and are not permanently stored.</p>"
        "<h2>Account &amp; data deletion</h2>"
        "<p>You can request permanent deletion of your account and all saved data anytime via our <a href='/delete-account' style='color:#38bdf8'>Account Deletion page</a> or by emailing <strong>tradezentrade@gmail.com</strong>.</p>"
    )

@app.get("/terms")
def page_terms():
    return _render_policy_page(
        "Terms &amp; Conditions",
        "<p>By using <strong>Trackosh</strong>, you agree to the following terms:</p>"
        "<h2>Educational use only</h2>"
        "<p>Intraday stock scan outputs and historical backtests are strictly for educational and informational purposes. They are <strong>not</strong> SEBI-registered investment advice or guaranteed returns.</p>"
        "<h2>Free trial &amp; product packs</h2>"
        "<p>New users receive a <strong>3-month free trial (90 days)</strong> of all features. Afterwards, <strong>Trackosh Free (Money Tracker)</strong> remains ₹0 forever, while paid annual packs are available as:</p>"
        "<ul>"
        "<li><strong>Trackosh Trader:</strong> ₹149 / year (flat yearly price)</li>"
        "<li><strong>Trackosh Business:</strong> ₹299 / year (flat yearly price)</li>"
        "<li><strong>Trackosh Pro (All-in-One):</strong> ₹399 / year (flat yearly price)</li>"
        "</ul>"
        "<h2>Fair use</h2>"
        "<p>Users are responsible for verifying GST rates, taxes, and invoice details before sharing bills with customers.</p>"
    )

@app.get("/refund")
def page_refund():
    return _render_policy_page(
        "Refund &amp; Cancellation Policy",
        "<p>Because every new user receives a full <strong>3-month free trial (90 days)</strong> before paying, we encourage testing all features thoroughly before upgrading.</p>"
        "<h2>Duplicate or failed payments</h2>"
        "<p>If money is deducted twice or a payment fails to activate your plan, email <strong>tradezentrade@gmail.com</strong> within <strong>7 days</strong> with your payment reference ID. Verified duplicate charges are refunded within 5–7 business days to your original payment method.</p>"
        "<h2>Cancellation</h2>"
        "<p>Annual Trackosh packs do not auto-renew unexpectedly. You may choose whether to renew at the end of your 12-month term.</p>"
    )

@app.get("/contact")
def page_contact():
    return _render_policy_page(
        "Contact Us",
        "<p>Need help with your account, plan activation, billing, or feedback?</p>"
        "<ul>"
        "<li><strong>Service:</strong> Trackosh</li>"
        "<li><strong>Operated by:</strong> Sangireddy Shashank Reddy</li>"
        "<li><strong>Email:</strong> <a href='mailto:tradezentrade@gmail.com' style='color:#38bdf8'>tradezentrade@gmail.com</a></li>"
        "<li><strong>Location:</strong> India</li>"
        "<li><strong>Response time:</strong> Usually within 24–48 hours</li>"
        "</ul>"
        "<a class='btn' href='mailto:tradezentrade@gmail.com?subject=Trackosh%20Support'>Email Support</a>"
    )

@app.get("/delete-account")
def page_delete_account():
    return _render_policy_page(
        "Delete Your Trackosh Account &amp; Data",
        "<p>We make it easy to permanently delete your <strong>Trackosh</strong> account and all associated data.</p>"
        "<h2>How to request deletion</h2>"
        "<ul>"
        "<li>Send an email from your registered Trackosh email address to <strong>tradezentrade@gmail.com</strong> with the subject <em>Delete My Trackosh Account</em>.</li>"
        "<li>We verify ownership and permanently remove your profile, money entries, business profile, items catalog, invoices, and synced state within <strong>7 days</strong>.</li>"
        "</ul>"
        "<h2>What gets deleted</h2>"
        "<p>All saved app records linked to your email address are deleted from our database. Payment transaction records required by law/tax regulations may be retained by the payment processor (Razorpay).</p>"
        "<a class='btn' href='mailto:tradezentrade@gmail.com?subject=Delete%20My%20Trackosh%20Account'>Request Account Deletion</a>"
    )


@app.post("/api/analyze-trade")
async def analyze_trade(request: Request):
    _blk = await run_in_threadpool(_require_access, request, "analyze_trade", ("trader", "pro"), max_hits=15)
    if _blk: return _blk
    """Educational trade review using optional yfinance candles + Gemini Vision (never stores image)."""
    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"ok": False, "error": "Invalid JSON body"}, status_code=400)
    if not isinstance(body, dict):
        return JSONResponse({"ok": False, "error": "Invalid JSON object"}, status_code=400)

    sym = re.sub(r"[^A-Z0-9.&-]", "", str(body.get("symbol") or "").strip().upper())[:20]
    direction = str(body.get("direction") or "LONG").strip().upper()
    if direction not in ("LONG", "SHORT", "PLAN"):
        direction = "LONG"
    try:
        entry = _safe_float(body.get("entry_price"), 0.0)
    except Exception:
        entry = 0.0
    try:
        qty = max(1, int(float(body.get("qty") or 1)))
    except Exception:
        qty = 1

    img_b64 = str(body.get("image_base64") or "").strip()
    img_mime = str(body.get("image_mime") or "image/png").strip()
    if img_b64.startswith("data:") and "," in img_b64:
        header, img_b64 = img_b64.split(",", 1)
        m_mime = re.search(r"data:([^;]+);", header)
        if m_mime:
            img_mime = m_mime.group(1)
    if len(img_b64) > 7_000_000:
        return JSONResponse({"ok": False, "error": "Image too large (max ~5 MB)."}, status_code=400)
    if not sym and not img_b64:
        return JSONResponse({"ok": False, "error": "Please enter a stock symbol or upload a chart screenshot."}, status_code=400)

    # Pull lightweight recent candle stats via yfinance if symbol provided
    mkt_info = {}
    if sym:
        yf_sym = sym if ("." in sym or "^" in sym) else f"{sym}.NS"
        try:
            df = await run_in_threadpool(yf.download, yf_sym, period="5d", interval="15m", progress=False)
            if df is not None:
                df = df.dropna()
            if df is not None and not df.empty:
                close_s = df["Close"].squeeze()
                high_s = df["High"].squeeze()
                low_s = df["Low"].squeeze()
                last_p = float(close_s.iloc[-1])
                hi_5d = float(high_s.tail(32).max())
                lo_5d = float(low_s.tail(32).min())
                atr_est = float((high_s - low_s).squeeze().tail(14).mean())
                mkt_info = {
                    "yf_symbol": yf_sym,
                    "last_price": round(last_p, 2),
                    "recent_high": round(hi_5d, 2),
                    "recent_low": round(lo_5d, 2),
                    "avg_15m_range": round(atr_est, 2),
                }
                if entry <= 0:
                    entry = round(last_p, 2)
        except Exception:
            mkt_info = {}

    # Compute deterministic educational fallback levels
    base = entry if entry > 0 else float(mkt_info.get("last_price") or 100.0)
    step = float(mkt_info.get("avg_15m_range") or 0) * 1.5
    if step <= 0 or step > base * 0.05:
        step = base * 0.01
    if direction == "SHORT":
        sl = round(base + step, 2)
        t1 = round(base - step * 1.5, 2)
        t2 = round(base - step * 2.5, 2)
    else:
        sl = round(max(0.05, base - step), 2)
        t1 = round(base + step * 1.5, 2)
        t2 = round(base + step * 2.5, 2)
    risk_unit = abs(base - sl) or 1.0
    fallback = {
        "symbol": sym or "CHART",
        "direction": direction,
        "last_price": mkt_info.get("last_price"),
        "start_zone": f"₹{round(base - step*0.25, 2)} – ₹{round(base + step*0.25, 2)}",
        "stop_loss": sl,
        "target_1": t1,
        "target_2": t2,
        "risk_rupees": round(risk_unit * qty, 2),
        "reward_t1_rupees": round(abs(t1 - base) * qty, 2),
        "risk_reward": f"1 : {round(abs(t1 - base) / risk_unit, 1)} (T1) · 1 : {round(abs(t2 - base) / risk_unit, 1)} (T2)",
        "trend_note": "Educational levels estimated from recent volatility" + (f" (last ₹{mkt_info['last_price']}, high ₹{mkt_info['recent_high']}, low ₹{mkt_info['recent_low']})." if mkt_info else "."),
        "action_note": "Protect capital first: consider trailing your stop-loss toward entry once price moves past Target 1.",
        "risk_tip": f"At qty {qty}, estimated max risk to SL is ~₹{round(risk_unit * qty, 2)}. Confirm live prices on your broker before acting.",
        "source": "Market Math",
        "disclaimer": "Educational chart analysis only — not SEBI-registered investment advice or guaranteed returns.",
    }

    gemini_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not gemini_key:
        return {"ok": True, "analysis": fallback}

    prompt = (
        "You are Trackosh AI, an educational Indian stock market chart & risk-planning assistant. "
        "Analyze the user's open/planned intraday or swing trade (and screenshot if attached). "
        "NEVER promise profits or claim to be a SEBI-registered advisor. Frame levels as educational support/resistance & risk zones. "
        f"Context: symbol={sym or 'detect from image'}, direction={direction}, entry={entry or 'detect from image'}, qty={qty}, "
        f"market_stats={json.dumps(mkt_info)}. "
        "Return ONLY valid JSON with these exact keys: "
        '{"symbol":"...","direction":"LONG|SHORT|PLAN","start_zone":"₹X – ₹Y","stop_loss":0,"target_1":0,"target_2":0,'
        '"trend_note":"1-2 crisp plain-English sentences","action_note":"1-2 crisp educational risk-management sentences",'
        '"risk_tip":"1 short sentence about position sizing/discipline"}'
    )
    parts = [{"text": prompt}]
    if img_b64:
        parts.append({"inline_data": {"mime_type": img_mime, "data": img_b64}})

    models = [os.environ.get("GEMINI_MODEL", "").strip() or "gemini-3.5-flash-lite", "gemini-3.6-flash"]
    for model_name in models:
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent"
            payload = json.dumps({
                "contents": [{"parts": parts}],
                "generationConfig": {"temperature": 0.25, "responseMimeType": "application/json"},
            }).encode("utf-8")
            req = urllib.request.Request(
                url,
                data=payload,
                method="POST",
                headers={"Content-Type": "application/json", "x-goog-api-key": gemini_key},
            )
            with (await _aurlopen(req, timeout=25)) as resp:
                raw = json.loads(resp.read().decode("utf-8"))
            txt = (
                (((raw.get("candidates") or [{}])[0].get("content") or {}).get("parts") or [{}])[0].get("text") or ""
            ).strip()
            txt = re.sub(r"^```(?:json)?|```$", "", txt, flags=re.M).strip()
            parsed = json.loads(txt)
            p_sl = float(parsed.get("stop_loss") or sl)
            p_t1 = float(parsed.get("target_1") or t1)
            p_t2 = float(parsed.get("target_2") or t2)
            p_risk = abs(base - p_sl) or risk_unit
            out = {
                "symbol": str(parsed.get("symbol") or fallback["symbol"]).upper()[:20],
                "direction": str(parsed.get("direction") or direction).upper(),
                "last_price": mkt_info.get("last_price"),
                "start_zone": str(parsed.get("start_zone") or fallback["start_zone"]),
                "stop_loss": round(p_sl, 2),
                "target_1": round(p_t1, 2),
                "target_2": round(p_t2, 2),
                "risk_rupees": round(p_risk * qty, 2),
                "reward_t1_rupees": round(abs(p_t1 - base) * qty, 2),
                "risk_reward": f"1 : {round(abs(p_t1 - base) / p_risk, 1)} (T1) · 1 : {round(abs(p_t2 - base) / p_risk, 1)} (T2)",
                "trend_note": str(parsed.get("trend_note") or fallback["trend_note"]),
                "action_note": str(parsed.get("action_note") or fallback["action_note"]),
                "risk_tip": str(parsed.get("risk_tip") or fallback["risk_tip"]),
                "source": "Trackosh AI",
                "disclaimer": fallback["disclaimer"],
            }
            return {"ok": True, "analysis": out}
        except Exception:
            continue

    return {"ok": True, "analysis": fallback}


@app.post("/api/smart-scan")
async def smart_scan(request: Request):
    _blk = await run_in_threadpool(_require_access, request, "smart_scan", None, max_hits=20)
    if _blk: return _blk
    """Unified AI scanner: detects payment/receipt vs stock/trade image (in-memory only, never stored)."""
    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"ok": False, "error": "Invalid JSON body"}, status_code=400)
    if not isinstance(body, dict):
        return JSONResponse({"ok": False, "error": "Invalid JSON object"}, status_code=400)

    hint = str(body.get("hint") or "auto").strip().lower()
    if hint not in ("auto", "money", "trade"):
        hint = "auto"

    img_b64 = str(body.get("image_base64") or body.get("image_b64") or "").strip()
    img_mime = str(body.get("mime_type") or body.get("image_mime") or "image/jpeg").strip()
    if img_b64.startswith("data:") and "," in img_b64:
        header, img_b64 = img_b64.split(",", 1)
        m_mime = re.search(r"data:([^;]+);", header)
        if m_mime:
            img_mime = m_mime.group(1)

    if not img_b64:
        return JSONResponse({"ok": False, "error": "Please capture a photo or upload an image first."}, status_code=400)
    if len(img_b64) > 7_000_000:
        return JSONResponse({"ok": False, "error": "Image too large (max ~5 MB)."}, status_code=400)

    gemini_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not gemini_key:
        return JSONResponse({
            "ok": False,
            "error": "AI scanner requires GEMINI_API_KEY on the server. Please configure it in Render environment variables."
        }, status_code=503)

    today_ist = (datetime.datetime.utcnow() + datetime.timedelta(hours=5, minutes=30)).strftime("%Y-%m-%d")
    hint_line = (
        "The user specifically asked to parse this as a PAYMENT / RECEIPT / BILL for Money Tracker."
        if hint == "money" else
        "The user specifically asked to parse this as a STOCK CHART / BROKER ORDER / POSITION for Intraday Trade Review."
        if hint == "trade" else
        "Auto-detect whether this image is a PAYMENT/RECEIPT/BILL (kind='money') or a STOCK CHART/BROKER ORDER/POSITION (kind='trade'). If neither clearly fits, return kind='unknown'."
    )

    prompt = (
        "You are Trackosh Smart Scanner, an AI assistant for an Indian finance & trading app. "
        f"Today's date (IST) is {today_ist}. "
        f"{hint_line}\n"
        "NEVER promise stock profits or claim to be a SEBI-registered advisor.\n"
        "Return ONLY valid JSON with these exact top-level keys:\n"
        '{\n'
        '  "kind": "money" | "trade" | "unknown",\n'
        '  "confidence": "high" | "medium" | "low",\n'
        '  "summary": "1 short plain-English line describing what you see",\n'
        '  "entries": [\n'
        '    {"type": "e" | "i", "amount": 0, "category": "Food|Groceries|Transport|Bills|Business|Shopping|Health|Entertainment|Education|Salary|Other", "mode": "Digital" | "Cash", "date": "YYYY-MM-DD", "note": "Merchant or short description"}\n'
        '  ],\n'
        '  "stock_items": [\n'
        '    {"name": "Product name", "qty": 1, "cost": 0, "price": 0}\n'
        '  ],\n'
        '  "trade": {\n'
        '    "symbol": "NSE ticker e.g. RELIANCE", "direction": "LONG" | "SHORT" | "PLAN", "entry_price": 0, "qty": 1,\n'
        '    "start_zone": "₹X – ₹Y", "stop_loss": 0, "target_1": 0, "target_2": 0,\n'
        '    "trend_note": "1-2 crisp plain-English sentences", "action_note": "1-2 crisp educational risk-management sentences", "risk_tip": "1 short sentence"\n'
        '  }\n'
        '}\n'
        "Rules:\n"
        "- If kind='money', populate 'entries' with every clearly visible payment/transaction (use 'e' for paid/debit/expense, 'i' for received/credit/income; default date to " + today_ist + " if unclear; positive numbers only).\n"        "- If the bill lists purchased products/stock items with quantities and rates, ALSO populate 'stock_items' with each item's name, qty received, cost per unit (purchase rate), and selling price (0 if not shown).\n"
        "- If kind='trade', populate 'trade' accurately from the chart or broker screen (clean NSE ticker without .NS if Indian stock; positive numbers).\n"
        "- Leave the unused section empty ([] or {}). Return raw JSON only."
    )

    parts = [
        {"text": prompt},
        {"inline_data": {"mime_type": img_mime, "data": img_b64}},
    ]

    models = [os.environ.get("GEMINI_MODEL", "").strip() or "gemini-3.5-flash-lite", "gemini-3.6-flash"]
    parsed = None
    for model_name in models:
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent"
            payload = json.dumps({
                "contents": [{"parts": parts}],
                "generationConfig": {"temperature": 0.15, "responseMimeType": "application/json"},
            }).encode("utf-8")
            req = urllib.request.Request(
                url,
                data=payload,
                method="POST",
                headers={"Content-Type": "application/json", "x-goog-api-key": gemini_key},
            )
            with (await _aurlopen(req, timeout=28)) as resp:
                raw = json.loads(resp.read().decode("utf-8"))
            txt = (
                (((raw.get("candidates") or [{}])[0].get("content") or {}).get("parts") or [{}])[0].get("text") or ""
            ).strip()
            txt = re.sub(r"^```(?:json)?|```$", "", txt, flags=re.M).strip()
            parsed = json.loads(txt)
            break
        except Exception:
            continue

    if not isinstance(parsed, dict):
        return JSONResponse({"ok": False, "error": "Could not read this image right now. Try a clearer photo or retry."}, status_code=502)

    kind = str(parsed.get("kind") or "unknown").strip().lower()
    if hint in ("money", "trade"):
        kind = hint

    result = {
        "ok": True,
        "kind": kind if kind in ("money", "trade") else "unknown",
        "confidence": str(parsed.get("confidence") or "medium").lower(),
        "summary": str(parsed.get("summary") or "Scanned image"),
        "disclaimer": "Educational analysis only — not SEBI-registered investment advice." if kind == "trade" else "",
    }

    if result["kind"] == "money":
        clean_entries = []
        for raw_e in (parsed.get("entries") or []):
            if not isinstance(raw_e, dict):
                continue
            try:
                amt = round(abs(float(raw_e.get("amount") or 0)), 2)
            except Exception:
                amt = 0.0
            if amt <= 0:
                continue
            t_val = "i" if str(raw_e.get("type") or "e").lower().startswith("i") else "e"
            mode_val = "Cash" if str(raw_e.get("mode") or "Digital").lower().startswith("c") else "Digital"
            dt_val = str(raw_e.get("date") or today_ist).strip()
            if not re.match(r"^\d{4}-\d{2}-\d{2}$", dt_val):
                dt_val = today_ist
            clean_entries.append({
                "type": t_val,
                "amount": amt,
                "category": _norm_scan_cat(raw_e.get("category")),
                "mode": mode_val,
                "date": dt_val,
                "note": str(raw_e.get("note") or "Scanned entry").strip()[:120],
            })
        result["entries"] = clean_entries
        clean_stock = []
        for raw_si in (parsed.get("stock_items") or []):
            if not isinstance(raw_si, dict):
                continue
            s_name = str(raw_si.get("name") or "").strip()[:80]
            if not s_name:
                continue
            s_qty = _safe_float(raw_si.get("qty"), 0.0)
            s_cost = round(max(0.0, _safe_float(raw_si.get("cost"), 0.0)), 2)
            s_price = round(max(0.0, _safe_float(raw_si.get("price"), 0.0)), 2)
            if s_qty > 0:
                clean_stock.append({"name": s_name, "qty": round(s_qty, 3), "cost": s_cost, "price": s_price})
        result["stock_items"] = clean_stock

    elif result["kind"] == "trade":
        tr = parsed.get("trade") if isinstance(parsed.get("trade"), dict) else {}
        sym = re.sub(r"[^A-Z0-9.&-]", "", str(tr.get("symbol") or "").strip().upper())[:20]
        direction = str(tr.get("direction") or "LONG").strip().upper()
        if direction not in ("LONG", "SHORT", "PLAN"):
            direction = "LONG"
        try:
            entry = round(float(tr.get("entry_price") or 0), 2)
        except Exception:
            entry = 0.0
        try:
            qty = max(1, int(float(tr.get("qty") or 1)))
        except Exception:
            qty = 1

        mkt_info = {}
        if sym:
            yf_sym = sym if ("." in sym or "^" in sym) else f"{sym}.NS"
            try:
                df = yf.download(yf_sym, period="5d", interval="15m", progress=False)
                if df is not None and not df.empty:
                    close_s = df["Close"].squeeze()
                    high_s = df["High"].squeeze()
                    low_s = df["Low"].squeeze()
                    last_p = float(close_s.iloc[-1])
                    mkt_info = {
                        "last_price": round(last_p, 2),
                        "recent_high": round(float(high_s.tail(32).max()), 2),
                        "recent_low": round(float(low_s.tail(32).min()), 2),
                        "avg_15m_range": round(float((high_s - low_s).squeeze().tail(14).mean()), 2),
                    }
                    if entry <= 0:
                        entry = round(last_p, 2)
            except Exception:
                mkt_info = {}

        base = entry if entry > 0 else float(mkt_info.get("last_price") or 100.0)
        step = float(mkt_info.get("avg_15m_range") or 0) * 1.5
        if step <= 0 or step > base * 0.05:
            step = base * 0.01
        if direction == "SHORT":
            fb_sl, fb_t1, fb_t2 = round(base + step, 2), round(base - step * 1.5, 2), round(base - step * 2.5, 2)
        else:
            fb_sl, fb_t1, fb_t2 = round(max(0.05, base - step), 2), round(base + step * 1.5, 2), round(base + step * 2.5, 2)

        def _fnum(v, fb):
            try:
                x = float(v)
                return round(x, 2) if x > 0 else fb
            except Exception:
                return fb

        sl = _fnum(tr.get("stop_loss"), fb_sl)
        t1 = _fnum(tr.get("target_1"), fb_t1)
        t2 = _fnum(tr.get("target_2"), fb_t2)
        risk_unit = abs(base - sl) or 1.0

        result["analysis"] = {
            "symbol": sym or "CHART",
            "direction": direction,
            "entry_price": round(entry, 2) if entry > 0 else None,
            "qty": qty,
            "last_price": mkt_info.get("last_price"),
            "start_zone": str(tr.get("start_zone") or f"₹{round(base - step*0.25, 2)} – ₹{round(base + step*0.25, 2)}"),
            "stop_loss": sl,
            "target_1": t1,
            "target_2": t2,
            "risk_rupees": round(risk_unit * qty, 2),
            "reward_t1_rupees": round(abs(t1 - base) * qty, 2),
            "risk_reward": f"1 : {round(abs(t1 - base) / risk_unit, 1)} (T1) · 1 : {round(abs(t2 - base) / risk_unit, 1)} (T2)",
            "trend_note": str(tr.get("trend_note") or "Educational levels estimated from the chart & recent volatility."),
            "action_note": str(tr.get("action_note") or "Protect capital first: consider trailing your stop-loss toward entry once price moves past Target 1."),
            "risk_tip": str(tr.get("risk_tip") or f"At qty {qty}, estimated max risk to SL is ~₹{round(risk_unit * qty, 2)}. Confirm live prices on your broker before acting."),
            "source": "Trackosh AI Smart Scan",
            "disclaimer": "Educational chart analysis only — not SEBI-registered investment advice or guaranteed returns.",
        }

    return result
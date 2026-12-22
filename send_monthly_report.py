import os
import datetime as dt
from collections import defaultdict
import requests

SUPABASE_URL = os.environ["SUPABASE_URL"].strip().rstrip("/")
SUPABASE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"].strip()
RESEND_API_KEY = os.environ["RESEND_API_KEY"].strip()
FROM_EMAIL = "SSR Trade & Money <onboarding@resend.dev>"

def previous_month_range():
    today = dt.date.today()
    first_this_month = today.replace(day=1)
    last_prev_month = first_this_month - dt.timedelta(days=1)
    first_prev_month = last_prev_month.replace(day=1)
    return first_prev_month, last_prev_month

def fetch_entries(start_date, end_date):
    url = (
        f"{SUPABASE_URL}/rest/v1/money_entries"
        f"?entry_date=gte.{start_date}&entry_date=lte.{end_date}"
        f"&select=user_email,type,category,amount"
    )
    headers = {"apikey": SUPABASE_KEY}
    if not SUPABASE_KEY.startswith("sb_"):
        headers["Authorization"] = f"Bearer {SUPABASE_KEY}"
    resp = requests.get(url, headers=headers, timeout=30)
    if not resp.ok:
        print("Supabase error:", resp.status_code, resp.text)
    resp.raise_for_status()
    return resp.json()


def send_email(to_email, subject, html_body):
    resp = requests.post(
        "https://api.resend.com/emails",
        headers={
            "Authorization": f"Bearer {RESEND_API_KEY}",
            "Content-Type": "application/json",
        },
        json={"from": FROM_EMAIL, "to": [to_email], "subject": subject, "html": html_body},
        timeout=30,
    )
    resp.raise_for_status()

def main():
    start, end = previous_month_range()
    month_label = start.strftime("%B %Y")
    rows = fetch_entries(start.isoformat(), end.isoformat())

    if not rows:
        print(f"No entries found for {month_label} ({start} to {end}).")
        return

    grouped = defaultdict(lambda: {"i": 0.0, "e": 0.0, "cats": defaultdict(float)})
    for r in rows:
        email = r["user_email"]
        amt = float(r["amount"])
        if r["type"] == "i":
            grouped[email]["i"] += amt
        else:
            grouped[email]["e"] += amt
            grouped[email]["cats"][r["category"]] += amt

    for email, data in grouped.items():
        net = data["i"] - data["e"]
        rate = (net / data["i"] * 100) if data["i"] > 0 else 0
        cat_rows = "".join(
            f"<li><strong>{cat}:</strong> ₹{amt:,.2f}</li>"
            for cat, amt in sorted(data["cats"].items(), key=lambda x: x[1], reverse=True)
        ) or "<li>No expenses recorded.</li>"

        html = f"""
        <div style="font-family:Inter,Arial,sans-serif;max-width:520px;margin:0 auto;padding:20px;border:1px solid #e2e8f0;border-radius:12px">
          <h2 style="margin:0 0 12px;color:#0f172a">Monthly Expenditure Report — {month_label}</h2>
          <p style="margin:6px 0"><strong>Total earned:</strong> <span style="color:#059669">₹{data['i']:,.2f}</span></p>
          <p style="margin:6px 0"><strong>Total spent:</strong> <span style="color:#dc2626">₹{data['e']:,.2f}</span></p>
          <p style="margin:6px 0"><strong>Net savings:</strong> ₹{net:,.2f} ({rate:.1f}% savings rate)</p>
          <h3 style="margin:16px 0 8px;color:#0f172a">Spending by category</h3>
          <ul style="padding-left:18px;margin:0">{cat_rows}</ul>
          <p style="color:#64748b;font-size:12px;margin-top:20px">Sent automatically by SSR Trade &amp; Money Manager.</p>
        </div>
        """
        send_email(email, f"Monthly Expenditure Report — {month_label}", html)
        print(f"Sent report to {email}")

if __name__ == "__main__":
    main()

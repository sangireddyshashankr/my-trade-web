import datetime as dt
import html
import os
import sys
import time
from collections import defaultdict

import requests

_MISSING = [n for n in ("SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "RESEND_API_KEY") if not os.environ.get(n, "").strip()]
if _MISSING:
    sys.exit("Missing GitHub secret(s): " + ", ".join(_MISSING))
SUPABASE_URL = os.environ["SUPABASE_URL"].strip().rstrip("/")
SUPABASE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"].strip()
RESEND_API_KEY = os.environ["RESEND_API_KEY"].strip()
FROM_EMAIL = os.environ.get("REPORT_FROM_EMAIL", "Trackosh <reports@trackosh.in>").strip()
APP_URL = "https://www.trackosh.in"


def previous_month_range():
    today = dt.date.today()
    first_this_month = today.replace(day=1)
    last_prev_month = first_this_month - dt.timedelta(days=1)
    first_prev_month = last_prev_month.replace(day=1)
    return first_prev_month, last_prev_month


def format_inr(value):
    num = float(value or 0)
    sign = "-" if num < 0 else ""
    num = abs(num)
    whole, dec = f"{num:.2f}".split(".")
    if len(whole) > 3:
        last3 = whole[-3:]
        rest = whole[:-3]
        parts = []
        while len(rest) > 2:
            parts.insert(0, rest[-2:])
            rest = rest[:-2]
        if rest:
            parts.insert(0, rest)
        whole = ",".join(parts) + "," + last3
    return f"{sign}&#8377;{whole}.{dec}"


def format_date(iso_date):
    try:
        return dt.date.fromisoformat(str(iso_date)[:10]).strftime("%d %b %Y")
    except ValueError:
        return html.escape(str(iso_date or ""))


def fetch_entries(start_date, end_date):
    url = (
        f"{SUPABASE_URL}/rest/v1/money_entries"
        f"?entry_date=gte.{start_date}&entry_date=lte.{end_date}"
        f"&select=entry_date,user_email,type,category,amount"
        f"&order=entry_date.asc,id.asc"
    )
    headers = {"apikey": SUPABASE_KEY}
    if not SUPABASE_KEY.startswith("sb_"):
        headers["Authorization"] = f"Bearer {SUPABASE_KEY}"
    rows, page = [], 1000  # Supabase returns at most 1000 rows per request by default
    while True:
        resp = requests.get(f"{url}&limit={page}&offset={len(rows)}", headers=headers, timeout=30)
        if not resp.ok:
            print("Supabase error:", resp.status_code, resp.text)
        resp.raise_for_status()
        batch = resp.json()
        rows.extend(batch)
        if len(batch) < page:
            return rows


def build_report_html(month_label, user_email, rows):
    total_income = 0.0
    total_expense = 0.0
    expense_by_cat = defaultdict(float)

    for r in rows:
        amt = float(r.get("amount") or 0)
        entry_type = str(r.get("type") or "").lower()
        cat = str(r.get("category") or "Other").strip() or "Other"
        if entry_type == "i":
            total_income += amt
        else:
            total_expense += amt
            expense_by_cat[cat] += amt

    net = total_income - total_expense
    net_color = "#059669" if net >= 0 else "#dc2626"
    net_bg = "#ecfdf5" if net >= 0 else "#fef2f2"
    net_border = "#a7f3d0" if net >= 0 else "#fecaca"
    savings_rate = (net / total_income * 100) if total_income > 0 else 0.0
    savings_note = (
        f"{savings_rate:.1f}% saved" if total_income > 0 else "No income logged"
    )

    sorted_cats = sorted(expense_by_cat.items(), key=lambda x: x[1], reverse=True)

    if sorted_cats and total_expense > 0:
        top_cat, top_amt = sorted_cats[0]
        top_pct = top_amt / total_expense * 100
        insight_html = (
            f'<tr><td style="padding:0 24px 20px 24px;">'
            f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" '
            f'style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;">'
            f'<tr><td style="padding:12px 16px;font-size:13px;color:#1e3a8a;line-height:1.5;">'
            f'<strong>Top Spending Category:</strong> {html.escape(top_cat)} &mdash; '
            f'<strong>{format_inr(top_amt)}</strong> ({top_pct:.0f}% of total expenses)'
            f'</td></tr></table></td></tr>'
        )
    else:
        insight_html = ""

    # Category breakdown rows (email-safe table progress bars)
    if sorted_cats:
        cat_rows_html = []
        for idx, (cat, amt) in enumerate(sorted_cats):
            pct = (amt / total_expense * 100) if total_expense > 0 else 0
            bar_width = max(4, min(100, int(round(pct))))
            bg = "#ffffff" if idx % 2 == 0 else "#f8fafc"
            cat_rows_html.append(
                f'<tr style="background:{bg};">'
                f'<td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#0f172a;font-weight:600;">'
                f'{html.escape(cat)}</td>'
                f'<td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;width:36%;">'
                f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" '
                f'style="background:#e2e8f0;border-radius:99px;height:8px;">'
                f'<tr><td style="width:{bar_width}%;background:#2563eb;border-radius:99px;height:8px;font-size:0;line-height:0;">&nbsp;</td>'
                f'<td style="font-size:0;line-height:0;">&nbsp;</td></tr></table></td>'
                f'<td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:12px;color:#64748b;text-align:right;white-space:nowrap;">'
                f'{pct:.0f}%</td>'
                f'<td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#0f172a;font-weight:700;text-align:right;white-space:nowrap;">'
                f'{format_inr(amt)}</td>'
                f'</tr>'
            )
        cat_section = "".join(cat_rows_html)
    else:
        cat_section = (
            '<tr><td colspan="4" style="padding:14px;text-align:center;'
            'font-size:13px;color:#64748b;">No expenses recorded this month.</td></tr>'
        )

    # Transaction details rows
    tx_rows_html = []
    for idx, r in enumerate(rows):
        is_income = str(r.get("type") or "").lower() == "i"
        badge_bg = "#dcfce7" if is_income else "#fee2e2"
        badge_fg = "#166534" if is_income else "#991b1b"
        badge_txt = "Income" if is_income else "Expense"
        amt_color = "#059669" if is_income else "#dc2626"
        amt_prefix = "+" if is_income else "-"
        bg = "#ffffff" if idx % 2 == 0 else "#f8fafc"
        tx_rows_html.append(
            f'<tr style="background:{bg};">'
            f'<td style="padding:9px 10px;border-bottom:1px solid #e2e8f0;font-size:12px;color:#475569;white-space:nowrap;">'
            f'{format_date(r.get("entry_date"))}</td>'
            f'<td style="padding:9px 10px;border-bottom:1px solid #e2e8f0;white-space:nowrap;">'
            f'<span style="display:inline-block;padding:2px 8px;border-radius:99px;font-size:11px;font-weight:700;'
            f'background:{badge_bg};color:{badge_fg};">{badge_txt}</span></td>'
            f'<td style="padding:9px 10px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#0f172a;">'
            f'{html.escape(str(r.get("category") or "Other"))}</td>'
            f'<td style="padding:9px 10px;border-bottom:1px solid #e2e8f0;font-size:13px;font-weight:700;'
            f'color:{amt_color};text-align:right;white-space:nowrap;">'
            f'{amt_prefix}{format_inr(r.get("amount"))}</td>'
            f'</tr>'
        )
    tx_section = "".join(tx_rows_html)

    safe_email = html.escape(user_email)
    safe_month = html.escape(month_label)
    entry_count = len(rows)
    entry_word = "entry" if entry_count == 1 else "entries"

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1.0">
  <title>Monthly Report - {safe_month}</title>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f1f5f9;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">

          <!-- Header -->
          <tr>
            <td style="background-color:#0f172a;padding:28px 24px;color:#ffffff;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#38bdf8;margin-bottom:6px;">
                      Trackosh
                    </div>
                    <div style="font-size:24px;font-weight:800;line-height:1.2;color:#ffffff;">
                      Monthly Money Report
                    </div>
                    <div style="font-size:13px;color:#cbd5e1;margin-top:6px;">
                      {safe_month} &nbsp;&bull;&nbsp; {entry_count} {entry_word} &nbsp;&bull;&nbsp; {safe_email}
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- KPI Summary Cards -->
          <tr>
            <td style="padding:22px 24px 18px 24px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;border-spacing:8px 0;margin:0 -8px;">
                <tr>
                  <td width="33%" valign="top" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:14px 12px;text-align:center;">
                    <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#64748b;">Income</div>
                    <div style="font-size:17px;font-weight:800;color:#059669;margin-top:6px;white-space:nowrap;">{format_inr(total_income)}</div>
                  </td>
                  <td width="33%" valign="top" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:14px 12px;text-align:center;">
                    <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#64748b;">Expenses</div>
                    <div style="font-size:17px;font-weight:800;color:#dc2626;margin-top:6px;white-space:nowrap;">{format_inr(total_expense)}</div>
                  </td>
                  <td width="33%" valign="top" style="background:{net_bg};border:1px solid {net_border};border-radius:12px;padding:14px 12px;text-align:center;">
                    <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#475569;">Net Balance</div>
                    <div style="font-size:17px;font-weight:800;color:{net_color};margin-top:6px;white-space:nowrap;">{format_inr(net)}</div>
                    <div style="font-size:11px;color:#475569;margin-top:3px;">{savings_note}</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Top Spending Highlight -->
          {insight_html}

          <!-- Spending by Category -->
          <tr>
            <td style="padding:0 24px 22px 24px;">
              <div style="font-size:15px;font-weight:800;color:#0f172a;margin-bottom:10px;">
                Spending by Category
              </div>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;border-collapse:collapse;">
                <tr style="background:#f1f5f9;">
                  <th align="left" style="padding:9px 12px;font-size:11px;text-transform:uppercase;letter-spacing:0.04em;color:#475569;border-bottom:1px solid #e2e8f0;">Category</th>
                  <th align="left" style="padding:9px 12px;font-size:11px;text-transform:uppercase;letter-spacing:0.04em;color:#475569;border-bottom:1px solid #e2e8f0;">Share</th>
                  <th align="right" style="padding:9px 12px;font-size:11px;text-transform:uppercase;letter-spacing:0.04em;color:#475569;border-bottom:1px solid #e2e8f0;">%</th>
                  <th align="right" style="padding:9px 12px;font-size:11px;text-transform:uppercase;letter-spacing:0.04em;color:#475569;border-bottom:1px solid #e2e8f0;">Amount</th>
                </tr>
                {cat_section}
              </table>
            </td>
          </tr>

          <!-- All Entries -->
          <tr>
            <td style="padding:0 24px 24px 24px;">
              <div style="font-size:15px;font-weight:800;color:#0f172a;margin-bottom:10px;">
                All Entries ({entry_count})
              </div>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;border-collapse:collapse;">
                <tr style="background:#f1f5f9;">
                  <th align="left" style="padding:9px 10px;font-size:11px;text-transform:uppercase;letter-spacing:0.04em;color:#475569;border-bottom:1px solid #e2e8f0;">Date</th>
                  <th align="left" style="padding:9px 10px;font-size:11px;text-transform:uppercase;letter-spacing:0.04em;color:#475569;border-bottom:1px solid #e2e8f0;">Type</th>
                  <th align="left" style="padding:9px 10px;font-size:11px;text-transform:uppercase;letter-spacing:0.04em;color:#475569;border-bottom:1px solid #e2e8f0;">Category</th>
                  <th align="right" style="padding:9px 10px;font-size:11px;text-transform:uppercase;letter-spacing:0.04em;color:#475569;border-bottom:1px solid #e2e8f0;">Amount</th>
                </tr>
                {tx_section}
              </table>
            </td>
          </tr>

          <!-- CTA Button -->
          <tr>
            <td align="center" style="padding:0 24px 26px 24px;">
              <a href="{APP_URL}" style="display:inline-block;background-color:#2563eb;color:#ffffff;text-decoration:none;font-size:14px;font-weight:700;padding:12px 24px;border-radius:10px;">
                Open Trackosh
              </a>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#f8fafc;padding:16px 24px;border-top:1px solid #e2e8f0;text-align:center;font-size:12px;color:#64748b;line-height:1.5;">
              This report is sent automatically on the 1st of every month at 9:00 AM IST.<br>
              Powered by Trackosh
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""


def send_email(to_email, subject, html_body):
    resp = requests.post(
        "https://api.resend.com/emails",
        headers={
            "Authorization": f"Bearer {RESEND_API_KEY}",
            "Content-Type": "application/json",
        },
        json={
            "from": FROM_EMAIL,
            "to": [to_email],
            "subject": subject,
            "html": html_body,
        },
        timeout=30,
    )
    if not resp.ok:
        print("Resend error:", resp.status_code, resp.text)
    resp.raise_for_status()


def main():
    start, end = previous_month_range()
    month_label = start.strftime("%B %Y")
    rows = fetch_entries(start.isoformat(), end.isoformat())

    if not rows:
        print(f"No entries found for {month_label}.")
        return

    grouped = defaultdict(list)
    for r in rows:
        email = str(r.get("user_email") or "").strip().lower()
        if email:
            grouped[email].append(r)

    failed = 0
    for email, user_rows in grouped.items():
        subject = f"Your {month_label} Money Report - Trackosh"
        try:
            send_email(email, subject, build_report_html(month_label, email, user_rows))
            print(f"Sent a report ({len(user_rows)} entries).")
        except requests.RequestException as exc:
            failed += 1
            print(f"Could not send one report: {exc}")
        time.sleep(0.6)  # stay under the email service's rate limit

    print(f"Done: {len(grouped) - failed} sent, {failed} failed.")
    if failed:
        sys.exit(1)


if __name__ == "__main__":
    main()


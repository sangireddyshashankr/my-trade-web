# Trade & Money Manager
1. `pip install -r requirements.txt`
2. `uvicorn app:app --reload`
3. Open http://127.0.0.1:8000

Tabs: Suggestions (live scan + backtest), Calculator (stop-loss/position size), Money tracker, Monthly report.
Money entries are stored in the browser (localStorage). Monthly email reports and real order placement are not included.
Data: yfinance 15-min bars cover only ~60 days, so win rates are from a short sample. Educational use only.

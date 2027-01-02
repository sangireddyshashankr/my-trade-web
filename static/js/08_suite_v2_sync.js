(function(){
  "use strict";
  var TZ_SYNC_KEYS = [
    "tz_budgets_v1", "tz_recurring_v1", "tz_udhaar_v1", "tz_cat_rules_v1",
    "tz_stock_v1", "tz_watchlist_v1", "tz_journal_v1", "tz_goals_v1", "tz_quotes_v1", "ssr_biz_profile_v2", "ssr_biz_catalog_v1", "tz_currency_v1", "tz_settings_theme_v1", "tz_display_name_v1", "tz_name_asked_v1", "tz_hide_bal_default_v1", "tz_daily_rem_v1",
    "tz_lang_v1", "tz_onboarded_emails_v1", "tz_focus_mode_v1", "tz_tour_seen_v1"
  ];
  var TZ_BACKUP_EXTRA_KEYS = ["tm_entries_v1", "ssr_biz_profile_v2", "ssr_biz_catalog_v1", "ssr_invoices_v2"];
  var PIN_KEY = "tz_pin_hash_v1";
  var LANG_KEY = "tz_lang_v1";

  function jget(k, d){ try{ var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; }catch(e){ return d; } }
  function jset(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); localStorage.setItem("tz_state_updated_at", String(Date.now())); scheduleCloudPush(); }catch(e){} }
  function escHtml(s){ return String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
  function _cs8(){ return (window.tzGetCurrSym ? window.tzGetCurrSym() : ({"INR":"₹","USD":"$","EUR":"€","GBP":"£","AED":"د.إ "}[localStorage.getItem("tz_currency_v1")||"INR"]||"₹")); }
  function inr(n){ return _cs8() + Number(n || 0).toLocaleString((window.tzGetCurrLocale ? window.tzGetCurrLocale() : ({"INR":"en-IN","USD":"en-US","EUR":"de-DE","GBP":"en-GB","AED":"en-AE"}[localStorage.getItem("tz_currency_v1")||"INR"]||"en-IN")), { maximumFractionDigits: 2 }); }

  // ── 1. Savings Goals (#tzGoalsWrap) ──
  function renderGoals(){
    var wrap = document.getElementById("tzGoalsWrap");
    var badge = document.getElementById("tzGoalsBadge");
    if(!wrap) return;
    var goals = jget("tz_goals_v1", []);
    if(badge) badge.textContent = goals.length + (goals.length === 1 ? " goal" : " goals");
    var html = '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin-bottom:12px">' +
      '<input id="tzGName" type="text" placeholder="Goal name (e.g. Emergency Fund)">' +
      '<input id="tzGTarget" type="number" min="1" step="any" placeholder="Target ' + _cs8().trim() + '">' +
      '<input id="tzGDate" type="date" title="Target date (optional)">' +
      '<button type="button" class="btn sm" id="tzGAddBtn">+ Add Goal</button>' +
    '</div>';
    if(!goals.length){
      html += '<div class="mu" style="font-size:12.5px">No savings goals yet. Set a target for an emergency fund, gadget, or trip and track progress weekly.</div>';
    } else {
      html += goals.map(function(g, i){
        var saved = Number(g.saved) || 0;
        var target = Math.max(1, Number(g.target) || 1);
        var pct = Math.min(100, Math.round(saved / target * 100));
        var left = Math.max(0, target - saved);
        var pace = "";
        if(g.date && left > 0){
          var days = Math.ceil((new Date(g.date + "T00:00:00").getTime() - Date.now()) / 86400000);
          if(days > 0){
            var wks = Math.max(1, days / 7);
            pace = " · ~" + inr(Math.ceil(left / wks)) + "/wk";
          }
        }
        return '<div style="padding:10px 12px;border-radius:12px;border:1px solid rgba(148,163,184,0.2);background:rgba(15,23,42,0.35);margin-bottom:8px">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">' +
            '<b style="font-size:13.5px">' + escHtml(g.name) + '</b>' +
            '<span style="font-size:12px;color:#94a3b8">' + inr(saved) + ' / ' + inr(target) + ' (' + pct + '%)' + escHtml(pace) + '</span>' +
          '</div>' +
          '<div style="height:8px;border-radius:99px;background:rgba(148,163,184,0.2);overflow:hidden;margin:8px 0">' +
            '<div style="height:100%;width:' + pct + '%;background:linear-gradient(90deg,#10b981,#22d3ee);transition:width .25s"></div>' +
          '</div>' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">' +
            '<button type="button" class="btn sec sm" data-gdep="' + i + '" data-amt="500">' + "+" + _cs8() + '500</button>' +
            '<button type="button" class="btn sec sm" data-gdep="' + i + '" data-amt="1000">' + "+" + _cs8() + '1,000</button>' +
            '<button type="button" class="btn sec sm" data-gcust="' + i + '">+ Custom</button>' +
            '<button type="button" class="btn danger sm" data-gdel="' + i + '" style="margin-left:auto">Delete</button>' +
          '</div>' +
        '</div>';
      }).join("");
    }
    wrap.innerHTML = html;
    var addBtn = document.getElementById("tzGAddBtn");
    if(addBtn) addBtn.onclick = function(){
      var nm = (document.getElementById("tzGName").value || "").trim();
      var tg = Number(document.getElementById("tzGTarget").value) || 0;
      var dt = document.getElementById("tzGDate").value || "";
      if(!nm || tg <= 0){ alert("Please enter a goal name and target amount."); return; }
      var arr = jget("tz_goals_v1", []);
      arr.push({ name: nm, target: tg, saved: 0, date: dt });
      jset("tz_goals_v1", arr);
      renderGoals();
    };
    wrap.querySelectorAll("[data-gdep]").forEach(function(b){
      b.onclick = function(){
        var idx = +b.dataset.gdep, amt = Number(b.dataset.amt) || 0;
        var arr = jget("tz_goals_v1", []);
        if(arr[idx]){ arr[idx].saved = (Number(arr[idx].saved) || 0) + amt; jset("tz_goals_v1", arr); renderGoals(); }
      };
    });
    wrap.querySelectorAll("[data-gcust]").forEach(function(b){
      b.onclick = function(){
        var idx = +b.dataset.gcust;
        var raw = prompt("Enter amount to add (" + _cs8().trim() + "):", "2000");
        var amt = Number(raw);
        if(!raw || !isFinite(amt) || amt <= 0) return;
        var arr = jget("tz_goals_v1", []);
        if(arr[idx]){ arr[idx].saved = (Number(arr[idx].saved) || 0) + amt; jset("tz_goals_v1", arr); renderGoals(); }
      };
    });
    wrap.querySelectorAll("[data-gdel]").forEach(function(b){
      b.onclick = function(){
        var idx = +b.dataset.gdel;
        var arr = jget("tz_goals_v1", []);
        arr.splice(idx, 1);
        jset("tz_goals_v1", arr);
        renderGoals();
      };
    });
  }

  // ── 2. Discount & Auto Round-Off listeners ──
  ["tzDiscVal", "tzDiscType", "tzRoundOff"].forEach(function(id){
    var el = document.getElementById(id);
    if(!el) return;
    var fn = function(){ if(typeof renderBillTotals === "function") renderBillTotals(); };
    el.addEventListener("input", fn);
    el.addEventListener("change", fn);
  });

  // ── 3. Thermal Receipt Mode (58mm / 80mm + 3 Themes) ──
  var thermalBtn = document.getElementById("tzThermalBtn");
  if(thermalBtn) thermalBtn.onclick = function(){
    if(typeof calcBill !== "function") return;
    var t = calcBill();
    var items = (typeof draftItems !== "undefined" && Array.isArray(draftItems)) ? draftItems.filter(function(it){ return (it.desc || "").trim() || Number(it.rate) > 0; }) : [];
    var b = (typeof biz !== "undefined" && biz) ? biz : {};
    var cName = (document.getElementById("cName") ? document.getElementById("cName").value : "") || "Walk-in Customer";
    var cPhone = (document.getElementById("cPhone") ? document.getElementById("cPhone").value : "") || "";
    var invDate = (document.getElementById("invDate") ? document.getElementById("invDate").value : "") || (typeof today === "function" ? today() : new Date().toISOString().slice(0,10));
    var nowTime = new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
    var invNotes = (document.getElementById("invNotes") ? document.getElementById("invNotes").value : "").trim();
    var invType = t.gstPct > 0 ? "TAX INVOICE" : "CASH MEMO";
    var totalQty = items.reduce(function(a, it){ return a + (Number(it.qty) || 0); }, 0);
    var payMode = "";
    var activePayPill = document.querySelector(".bill-pay-pill.active[data-pm]");
    if(activePayPill) payMode = activePayPill.dataset.pm || "";
    var savedTheme = "modern";
    var savedSize = "80";
    try{
      savedTheme = localStorage.getItem("tz_thermal_theme") || "modern";
      savedSize = localStorage.getItem("tz_thermal_size") || "80";
    }catch(err){}

    var rowsHtml = items.length ? items.map(function(it){
      var q = Number(it.qty) || 0;
      var r = Number(it.rate) || 0;
      var amt = q * r;
      return '<tr>' +
        '<td class="item-name">' + escHtml(it.desc || "Item") + '</td>' +
        '<td class="r">' + escHtml(q) + '</td>' +
        '<td class="r">' + r.toFixed(0) + '</td>' +
        '<td class="r amt">' + amt.toFixed(2) + '</td>' +
      '</tr>';
    }).join("") : '<tr><td colspan="4" class="c mu" style="padding:10px 0">No items added</td></tr>';

    var qrHtml = "";
    var upiIdClean = String(b.upiId || "").trim();
    var qrSrc = "";
    if(upiIdClean){
      var upiUri = "upi://pay?pa=" + encodeURIComponent(upiIdClean) +
        "&pn=" + encodeURIComponent(b.name || "Trackosh Business") +
        (t.grand > 0 ? "&am=" + encodeURIComponent(t.grand.toFixed(2)) : "") +
        "&cu=INR";
      qrSrc = "https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=6&data=" + encodeURIComponent(upiUri);
    } else if(b.qrUrl){
      qrSrc = String(b.qrUrl).trim();
    }
    if(qrSrc){
      qrHtml = '<div class="qr-box">' +
        '<div class="qr-title">Scan &amp; Pay' + (t.grand > 0 ? ' ' + _cs8() + t.grand.toFixed(2) : '') + '</div>' +
        '<img class="qr-img" src="' + escHtml(qrSrc) + '" alt="UPI QR Code">' +
        (upiIdClean ? '<div class="qr-upi">UPI: ' + escHtml(upiIdClean) + '</div>' : '') +
      '</div>';
    }

    var totalsHtml =
      '<div class="trow"><span>Subtotal (' + items.length + ' item' + (items.length === 1 ? '' : 's') + ', Qty ' + totalQty + ')</span><span>' + _cs8() + t.sub.toFixed(2) + '</span></div>' +
      (t.disc > 0.004 ? '<div class="trow"><span>Discount' + (t.discType === "pct" ? ' (' + t.discVal + '%)' : '') + '</span><span>-' + _cs8() + t.disc.toFixed(2) + '</span></div>' : '') +
      (t.gstPct > 0 ? '<div class="trow"><span>CGST (' + (t.gstPct / 2) + '%)</span><span>' + _cs8() + t.halfTax.toFixed(2) + '</span></div><div class="trow"><span>SGST (' + (t.gstPct / 2) + '%)</span><span>' + _cs8() + t.halfTax.toFixed(2) + '</span></div>' : '') +
      (Math.abs(t.roundOff) > 0.004 ? '<div class="trow"><span>Round-Off</span><span>' + (t.roundOff >= 0 ? '+' : '') + _cs8() + t.roundOff.toFixed(2) + '</span></div>' : '');

    var receiptHtml =
      '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>Thermal Receipt</title>' +
      '<style>' +
        '*{box-sizing:border-box}' +
        'html,body{margin:0;padding:0;background:#e2e8f0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;color:#0f172a}' +
        '.toolbar{position:sticky;top:0;z-index:10;background:#0f172a;color:#f8fafc;padding:10px 12px;display:flex;flex-direction:column;gap:8px;box-shadow:0 4px 16px rgba(15,23,42,0.35)}' +
        '.tb-row{display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap}' +
        '.tb-label{font-size:11px;color:#94a3b8;font-weight:700;text-transform:uppercase;letter-spacing:.04em;margin-right:2px}' +
        '.tb-btn{border:1px solid rgba(148,163,184,0.35);background:rgba(30,41,59,0.9);color:#e2e8f0;padding:6px 10px;border-radius:8px;font-size:12px;font-weight:600;cursor:pointer;transition:all .15s}' +
        '.tb-btn.active{background:#6366f1;border-color:#818cf8;color:#fff}' +
        '.tb-print{background:#10b981;border-color:#10b981;color:#fff;padding:6px 14px;font-weight:700}' +
        '.stage{display:flex;justify-content:center;padding:18px 10px 28px}' +
        '.receipt{background:#fff;color:#000;width:76mm;padding:14px 12px;border-radius:6px;box-shadow:0 10px 30px rgba(15,23,42,0.18);position:relative;overflow:hidden}' +
        '.receipt.sz-58{width:54mm;padding:10px 8px;font-size:10.5px}' +
        '.c{text-align:center}.r{text-align:right}.mu{color:#475569}' +
        '.biz-name{font-size:16px;font-weight:800;letter-spacing:.02em;line-height:1.2;margin-bottom:3px}' +
        '.sz-58 .biz-name{font-size:13.5px}' +
        '.biz-meta{font-size:10.5px;line-height:1.35;color:#334155}' +
        '.sz-58 .biz-meta{font-size:9.2px}' +
        '.inv-tag{display:inline-block;margin:8px auto 0;padding:3px 10px;font-size:10px;font-weight:800;letter-spacing:.08em;border-radius:99px;border:1.5px solid #000}' +
        '.meta-grid{display:flex;justify-content:space-between;gap:6px;font-size:10.5px;margin:8px 0;line-height:1.38}' +
        '.sz-58 .meta-grid{font-size:9.2px;flex-direction:column;gap:2px}' +
        '.sep{border-top:1px dashed #64748b;margin:8px 0}' +
        '.sep-solid{border-top:1.5px solid #000;margin:8px 0}' +
        'table.items{width:100%;border-collapse:collapse;font-size:11px}' +
        '.sz-58 table.items{font-size:9.5px}' +
        'table.items thead th{font-size:9.5px;text-transform:uppercase;letter-spacing:.04em;padding:5px 2px;border-bottom:1.5px solid #000;border-top:1px solid #000;text-align:left;font-weight:800}' +
        'table.items thead th.r{text-align:right}' +
        'table.items tbody td{padding:5px 2px;border-bottom:1px dotted #cbd5e1;vertical-align:top}' +
        '.item-name{font-weight:600;word-break:break-word;padding-right:4px}' +
        '.amt{font-weight:700;white-space:nowrap}' +
        '.totals{margin-top:6px;font-size:11px}' +
        '.sz-58 .totals{font-size:9.8px}' +
        '.trow{display:flex;justify-content:space-between;padding:2.5px 0;gap:6px}' +
        '.grand-box{margin-top:7px;padding:8px 10px;display:flex;justify-content:space-between;align-items:center;font-size:14.5px;font-weight:900;border-radius:6px;border:2px solid #000}' +
        '.sz-58 .grand-box{font-size:12.5px;padding:6px 8px}' +
        '.note{margin-top:8px;font-size:10px;color:#334155;text-align:center;font-style:italic}' +
        '.footer{margin-top:10px;text-align:center;font-size:9.5px;line-height:1.4;color:#334155}' +
        '.thanks{font-weight:800;font-size:11px;color:#000;margin-top:4px;letter-spacing:.02em}' +
        '.qr-box{margin:10px auto 4px;text-align:center;padding:8px 6px;border:1px dashed #64748b;border-radius:6px;background:#fff}' +
        '.qr-title{font-size:10px;font-weight:800;color:#000;letter-spacing:.03em;margin-bottom:5px;text-transform:uppercase}' +
        '.qr-img{display:block;margin:0 auto;width:34mm;height:34mm;object-fit:contain;image-rendering:pixelated;border:1px solid #e2e8f0;background:#fff}' +
        '.sz-58 .qr-img{width:28mm;height:28mm}' +
        '.qr-upi{font-size:9px;color:#000;margin-top:4px;word-break:break-all;font-weight:600}' +
        /* THEME 1: MODERN */
        '.receipt.th-modern .hdr{background:#0f172a;color:#fff;margin:-14px -12px 10px;padding:13px 10px 11px}' +
        '.receipt.th-modern.sz-58 .hdr{margin:-10px -8px 8px;padding:10px 8px 8px}' +
        '.receipt.th-modern .hdr .biz-meta{color:#cbd5e1}' +
        '.receipt.th-modern .inv-tag{background:#fff;color:#0f172a;border-color:#fff}' +
        '.receipt.th-modern .grand-box{background:#0f172a;color:#fff;border-color:#0f172a}' +
        '.receipt.th-modern table.items thead th{background:#f1f5f9;border-top:0;border-bottom:1.5px solid #0f172a}' +
        /* THEME 2: CLASSIC */
        '.receipt.th-classic{font-family:Georgia,"Times New Roman",serif}' +
        '.receipt.th-classic .hdr{border-top:3px double #000;border-bottom:3px double #000;padding:8px 4px;margin-bottom:8px}' +
        '.receipt.th-classic .biz-name{text-transform:uppercase;letter-spacing:.05em}' +
        '.receipt.th-classic .inv-tag{border-radius:0;border-width:1px}' +
        '.receipt.th-classic .grand-box{border-radius:0;border-left:0;border-right:0;border-top:2px solid #000;border-bottom:3px double #000;padding:7px 2px}' +
        /* THEME 3: MINIMAL MONO */
        '.receipt.th-mono{font-family:"Courier New",Courier,monospace}' +
        '.receipt.th-mono .biz-name{text-transform:uppercase;letter-spacing:.04em}' +
        '.receipt.th-mono .inv-tag{border-radius:0;border-style:dashed}' +
        '.receipt.th-mono table.items thead th{border-top:1px dashed #000;border-bottom:1px dashed #000}' +
        '.receipt.th-mono table.items tbody td{border-bottom:1px dashed #94a3b8}' +
        '.receipt.th-mono .grand-box{border-radius:0;border:1.5px dashed #000;background:#fff}' +
        '@media print{' +
          'html,body{background:#fff !important}' +
          '.toolbar{display:none !important}' +
          '.stage{padding:0 !important;display:block}' +
          '.receipt{box-shadow:none !important;border-radius:0 !important;margin:0 !important}' +
          '.receipt.th-modern .hdr,.receipt.th-modern .grand-box,.receipt.th-modern table.items thead th{-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
        '}' +
      '</style></head><body>' +
      '<div class="toolbar">' +
        '<div class="tb-row">' +
          '<span class="tb-label">Theme</span>' +
          '<button type="button" class="tb-btn" data-th="modern">Modern</button>' +
          '<button type="button" class="tb-btn" data-th="classic">Classic</button>' +
          '<button type="button" class="tb-btn" data-th="mono">Minimal</button>' +
        '</div>' +
        '<div class="tb-row">' +
          '<span class="tb-label">Roll</span>' +
          '<button type="button" class="tb-btn" data-sz="58">58mm</button>' +
          '<button type="button" class="tb-btn" data-sz="80">80mm</button>' +
          '<button type="button" class="tb-btn tb-print" onclick="window.print()">&#128424; Print Receipt</button>' +
        '</div>' +
      '</div>' +
      '<div class="stage">' +
        '<div class="receipt th-' + escHtml(savedTheme) + ' sz-' + escHtml(savedSize) + '" id="rcpt">' +
          '<div class="hdr c">' +
            '<div class="biz-name">' + escHtml(b.name || "Trackosh Business") + '</div>' +
            '<div class="biz-meta">' +
              (b.addr ? escHtml(b.addr) + '<br>' : '') +
              (b.phone ? 'Ph: ' + escHtml(b.phone) : '') +
              (b.phone && (b.gstin || b.gst) ? ' · ' : '') +
              ((b.gstin || b.gst) ? 'GSTIN: ' + escHtml(b.gstin || b.gst) : '') +
            '</div>' +
            '<div class="inv-tag">' + invType + '</div>' +
          '</div>' +
          '<div class="meta-grid">' +
            '<div><b>Customer:</b> ' + escHtml(cName) + (cPhone ? '<br><b>Ph:</b> ' + escHtml(cPhone) : '') + '</div>' +
            '<div class="r"><b>Date:</b> ' + escHtml(invDate) + '<br><b>Time:</b> ' + escHtml(nowTime) + (payMode ? '<br><b>Mode:</b> ' + escHtml(payMode) : '') + '</div>' +
          '</div>' +
          '<table class="items">' +
            '<thead><tr><th>Item</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Amt</th></tr></thead>' +
            '<tbody>' + rowsHtml + '</tbody>' +
          '</table>' +
          '<div class="totals">' + totalsHtml + '</div>' +
          '<div class="grand-box"><span>GRAND TOTAL</span><span>' + _cs8() + t.grand.toFixed(2) + '</span></div>' +
          qrHtml +
          (invNotes ? '<div class="note">' + escHtml(invNotes) + '</div>' : '') +
          '<div class="sep"></div>' +
          '<div class="footer">' +
            '<div>This is a computer-generated invoice and does not require a signature.</div>' +
            '<div class="thanks">Thank you for your business!</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<script>' +
        '(function(){' +
          'var r=document.getElementById("rcpt");' +
          'var curTh="' + escHtml(savedTheme) + '",curSz="' + escHtml(savedSize) + '";' +
          'function sync(){' +
            'r.className="receipt th-"+curTh+" sz-"+curSz;' +
            'document.querySelectorAll("[data-th]").forEach(function(b){b.classList.toggle("active",b.dataset.th===curTh);});' +
            'document.querySelectorAll("[data-sz]").forEach(function(b){b.classList.toggle("active",b.dataset.sz===curSz);});' +
            'try{localStorage.setItem("tz_thermal_theme",curTh);localStorage.setItem("tz_thermal_size",curSz);}catch(e){}' +
          '}' +
          'document.querySelectorAll("[data-th]").forEach(function(b){b.onclick=function(){curTh=b.dataset.th;sync();};});' +
          'document.querySelectorAll("[data-sz]").forEach(function(b){b.onclick=function(){curSz=b.dataset.sz;sync();};});' +
          'sync();' +
        '})();' +
      '<\/script>' +
      '</body></html>';

    var w = window.open("", "_blank", "width=430,height=720");
    if(!w){ alert("Please allow popups to print the thermal receipt."); return; }
    w.document.open();
    w.document.write(receiptHtml);
    w.document.close();
  };

  // ── 4. Quotations / Estimates → 1-Tap Convert to Bill ──
  function renderQuotes(){
    var wrap = document.getElementById("tzQuotesWrap");
    var badge = document.getElementById("tzQuotesBadge");
    if(!wrap) return;
    var quotes = jget("tz_quotes_v1", []);
    if(badge) badge.textContent = quotes.length + (quotes.length === 1 ? " quote" : " quotes");
    var html = '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;align-items:center">' +
      '<button type="button" class="btn sm" id="tzSaveQuoteBtn">+ Save Current Draft as Quotation</button>' +
      '<span class="mu" style="font-size:11.5px">Saves items, customer & discount from "+ New Bill" tab.</span>' +
    '</div>';
    if(!quotes.length){
      html += '<div class="mu" style="font-size:12.5px">No saved quotations yet.</div>';
    } else {
      html += quotes.map(function(q, i){
        return '<div style="padding:10px 12px;border-radius:12px;border:1px solid rgba(148,163,184,0.2);background:rgba(15,23,42,0.35);margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">' +
          '<div><b>' + escHtml(q.no) + '</b> · ' + escHtml(q.customer || "Customer") + '<br><span class="mu" style="font-size:11.5px">' + escHtml(q.date) + ' · ' + (q.items||[]).length + ' item(s) · <b>' + inr(q.total) + '</b></span></div>' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
            '<button type="button" class="btn sm" data-qconv="' + i + '">Convert to Bill</button>' +
            '<button type="button" class="btn btn-wa sm" data-qwa="' + i + '">WhatsApp</button>' +
            '<button type="button" class="btn danger sm" data-qdel="' + i + '">Delete</button>' +
          '</div>' +
        '</div>';
      }).join("");
    }
    wrap.innerHTML = html;
    var saveBtn = document.getElementById("tzSaveQuoteBtn");
    if(saveBtn) saveBtn.onclick = function(){
      if(typeof calcBill !== "function" || typeof draftItems === "undefined") return;
      var t = calcBill();
      var items = JSON.parse(JSON.stringify(draftItems.filter(function(it){ return (it.desc||"").trim() || Number(it.rate) > 0; })));
      if(!items.length){ alert("Add at least one item in '+ New Bill' first."); return; }
      var cName = (document.getElementById("cName") ? document.getElementById("cName").value : "").trim() || "Customer";
      var cPhone = (document.getElementById("cPhone") ? document.getElementById("cPhone").value : "").trim();
      var gstPct = Number((document.getElementById("gstRate")||{}).value) || 0;
      var discVal = Number((document.getElementById("tzDiscVal")||{}).value) || 0;
      var discType = (document.getElementById("tzDiscType")||{}).value || "pct";
      var quotesArr = jget("tz_quotes_v1", []);
      quotesArr.unshift({
        no: "QT-" + String(Date.now()).slice(-5),
        date: (typeof today === "function" ? today() : new Date().toISOString().slice(0,10)),
        customer: cName,
        phone: cPhone,
        items: items,
        gstPct: gstPct,
        discVal: discVal,
        discType: discType,
        total: t.grand
      });
      jset("tz_quotes_v1", quotesArr);
      renderQuotes();
    };
    wrap.querySelectorAll("[data-qconv]").forEach(function(b){
      b.onclick = function(){
        var q = jget("tz_quotes_v1", [])[+b.dataset.qconv];
        if(!q) return;
        if(typeof draftItems !== "undefined"){
          draftItems.length = 0;
          (q.items || []).forEach(function(it){ draftItems.push(Object.assign({}, it)); });
          if(!draftItems.length) draftItems.push({desc:"", qty:1, rate:0});
        }
        if(document.getElementById("cName")) document.getElementById("cName").value = q.customer || "";
        if(document.getElementById("cPhone")) document.getElementById("cPhone").value = q.phone || "";
        if(document.getElementById("gstRate")) document.getElementById("gstRate").value = String(q.gstPct || 0);
        if(document.getElementById("tzDiscVal")) document.getElementById("tzDiscVal").value = String(q.discVal || 0);
        if(document.getElementById("tzDiscType")) document.getElementById("tzDiscType").value = q.discType || "pct";
        if(typeof renderBillItems === "function") renderBillItems();
        if(typeof renderBillTotals === "function") renderBillTotals();
        var newTab = document.querySelector('[data-btab="new"]');
        if(newTab) newTab.click();
      };
    });
    wrap.querySelectorAll("[data-qwa]").forEach(function(b){
      b.onclick = function(){
        var q = jget("tz_quotes_v1", [])[+b.dataset.qwa];
        if(!q) return;
        var ph = String(q.phone || "").replace(/\D/g, "");
        if(ph.length < 10){ alert("Add a valid 10+ digit phone number on the quotation to share via WhatsApp."); return; }
        if(ph.length === 10) ph = "91" + ph;
        var bname = (typeof biz !== "undefined" && biz && biz.name) ? biz.name : "Trackosh Business";
        var msg = "Hello " + (q.customer || "") + ",\nHere is your quotation " + q.no + " from " + bname + " dated " + q.date + ".\nEstimated Total: " + inr(q.total) + "\n\nThis is a computer-generated estimate and does not require a signature.";
        window.open("https://wa.me/" + ph + "?text=" + encodeURIComponent(msg), "_blank");
      };
    });
    wrap.querySelectorAll("[data-qdel]").forEach(function(b){
      b.onclick = function(){
        var arr = jget("tz_quotes_v1", []);
        arr.splice(+b.dataset.qdel, 1);
        jset("tz_quotes_v1", arr);
        renderQuotes();
      };
    });
  }

  // ── 5. AI Monthly Spending Coach (#tzCoachBtn) ──
  var coachBtn = document.getElementById("tzCoachBtn");
  if(coachBtn) coachBtn.onclick = async function(){
    var box = document.getElementById("tzCoachBox");
    if(!box) return;
    box.classList.remove("hide");
    box.innerHTML = '<div style="font-size:13px">&#10024; Analyzing your spending for this month...</div>';
    var mo = (document.getElementById("mo") ? document.getElementById("mo").value : "") || (typeof today === "function" ? today().slice(0,7) : new Date().toISOString().slice(0,7));
    var rows = (typeof mem !== "undefined" && Array.isArray(mem)) ? mem.filter(function(r){ return String(r.d || r.date || "").indexOf(mo) === 0; }) : [];
    var inc = 0, exp = 0, cash = 0, digital = 0, byCat = {};
    rows.forEach(function(r){
      var a = Number(r.a != null ? r.a : r.amt) || 0;
      var isInc = (r.t === "i" || r.type === "income");
      if(isInc){ inc += a; }
      else {
        exp += a;
        var c = r.c || r.cat || "Other";
        byCat[c] = (byCat[c] || 0) + a;
        var md = (typeof entryMode === "function" ? entryMode(r) : String(r.m || r.mode || "Digital"));
        if(String(md).toLowerCase() === "cash") cash += a;
        else digital += a;
      }
    });
    var topCats = Object.keys(byCat).map(function(k){ return { category: k, amount: Math.round(byCat[k]) }; })
      .sort(function(a,b){ return b.amount - a.amount; }).slice(0, 6);
    var payload = { month: mo, income: Math.round(inc), expense: Math.round(exp), cash_expense: Math.round(cash), digital_expense: Math.round(digital), top_categories: topCats, entry_count: rows.length };
    try{
      var res = await fetch("/api/money-coach", { method:"POST", headers: await window.tzAuthHeaders(), body: JSON.stringify(payload) });
      var data = await res.json();
      if(!res.ok || !data.advice){ throw new Error(data.detail || data.error || "Coach unavailable"); }
      var safe = escHtml(data.advice).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/\n/g, "<br>");
      box.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><b>&#10024; AI Spending Coach (' + escHtml(mo) + ')</b><span class="badge ac">' + escHtml(data.source || "AI") + '</span></div><div style="font-size:13px;line-height:1.55">' + safe + '</div>';
    }catch(err){
      box.innerHTML = '<div style="font-size:13px;color:#fca5a5">Could not load AI Coach right now. Make sure the latest backend is deployed.</div>';
    }
  };

  // ── 6. 1-Tap Full Backup & Restore (.json) ──
  var backupBtn = document.getElementById("tzBackupBtn");
  var restoreBtn = document.getElementById("tzRestoreBtn");
  var restoreFile = document.getElementById("tzRestoreFile");
  var backupMsg = document.getElementById("tzBackupMsg");
  if(backupBtn) backupBtn.onclick = function(){
    var data = { app: "Trackosh", version: 2, exported_at: new Date().toISOString(), storage: {} };
    TZ_SYNC_KEYS.concat(TZ_BACKUP_EXTRA_KEYS).forEach(function(k){
      var v = localStorage.getItem(k);
      if(v !== null) data.storage[k] = v;
    });
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "trackosh-backup-" + (typeof today === "function" ? today() : new Date().toISOString().slice(0,10)) + ".json";
    document.body.appendChild(a); a.click(); a.remove();
    if(backupMsg) backupMsg.textContent = "Backup downloaded (" + Object.keys(data.storage).length + " sections saved).";
  };
  if(restoreBtn && restoreFile){
    restoreBtn.onclick = function(){ restoreFile.click(); };
    restoreFile.onchange = function(){
      var f = restoreFile.files && restoreFile.files[0];
      if(!f) return;
      var reader = new FileReader();
      reader.onload = function(){
        try{
          var parsed = JSON.parse(reader.result);
          var st = parsed.storage || parsed;
          var count = 0;
          TZ_SYNC_KEYS.concat(TZ_BACKUP_EXTRA_KEYS).forEach(function(k){
            if(typeof st[k] === "string"){ localStorage.setItem(k, st[k]); count++; }
          });
          renderGoals(); renderQuotes();
          scheduleCloudPush();
          if(backupMsg) backupMsg.textContent = "Restored " + count + " sections! Refresh the page to see everything updated.";
        }catch(e){
          if(backupMsg) backupMsg.textContent = "Invalid backup file. Please choose a Trackosh .json backup.";
        }
        restoreFile.value = "";
      };
      reader.readAsText(f);
    };
  }

  // ── 7. Language Toggle (English / తెలుగు / हिन्दी) ──
  var I18N = {
    en: { sug:"Intraday Suggestions", calc:"Position Calculator", fin:"Money Tracker", bill:"Business Billing", rep:"Monthly Report" },
    te: { sug:"ఇంట్రాడే సూచనలు", calc:"పొజిషన్ కాలిక్యులేటర్", fin:"మనీ ట్రాకర్", bill:"బిజినెస్ బిల్లింగ్", rep:"నెలవారీ నివేదిక" },
    hi: { sug:"इंट्राडे सुझाव", calc:"पोज़िशन कैलकुलेटर", fin:"मनी ट्रैकर", bill:"बिज़नेस बिलिंग", rep:"मासिक रिपोर्ट" }
  };
  function applyLang(lang){
    var dict = I18N[lang] || I18N.en;
    Object.keys(dict).forEach(function(t){
      var btn = document.querySelector('nav button[data-t="' + t + '"]');
      if(!btn) return;
      var nodes = btn.childNodes;
      for(var i = nodes.length - 1; i >= 0; i--){
        if(nodes[i].nodeType === 3 && nodes[i].nodeValue.trim()){
          nodes[i].nodeValue = "\n        " + dict[t] + "\n      ";
          break;
        }
      }
    });
    var sel = document.getElementById("tzLangSel");
    if(sel && sel.value !== lang) sel.value = lang;
  }
  var langSel = document.getElementById("tzLangSel");
  if(langSel){
    var savedLang = localStorage.getItem(LANG_KEY) || "en";
    applyLang(savedLang);
    langSel.onchange = function(){
      localStorage.setItem(LANG_KEY, langSel.value);
      applyLang(langSel.value);
    };
  }

  // ── 8. 4-Digit App PIN Lock (SHA-256) ──
  async function sha256(str){
    var buf = new TextEncoder().encode("tz-pin:" + str);
    var hash = await crypto.subtle.digest("SHA-256", buf);
    return Array.prototype.map.call(new Uint8Array(hash), function(x){ return ("00" + x.toString(16)).slice(-2); }).join("");
  }
  var pinOverlay = document.getElementById("tzPinOverlay");
  var pinInput = document.getElementById("tzPinInput");
  var pinErr = document.getElementById("tzPinErr");
  var pinBtn = document.getElementById("tzPinBtn");
  var pinUnlockBtn = document.getElementById("tzPinUnlockBtn");
  var pinResetLink = document.getElementById("tzPinResetLink");
  function showPinLock(){ return; 
    if(!pinOverlay) return;
    pinOverlay.style.display = "flex";
    if(pinErr) pinErr.textContent = "";
    if(pinInput){ pinInput.value = ""; setTimeout(function(){ pinInput.focus(); }, 60); }
  }
  try{ localStorage.removeItem(PIN_KEY); }catch(_){} // App Lock PIN disabled until launch
  if(pinUnlockBtn) pinUnlockBtn.onclick = async function(){
    var v = (pinInput.value || "").replace(/\D/g, "");
    if(v.length !== 4){ pinErr.textContent = "Enter all 4 digits."; return; }
    var h = await sha256(v);
    if(h === localStorage.getItem(PIN_KEY)){
      pinOverlay.style.display = "none";
    } else {
      pinErr.textContent = "Wrong PIN. Try again.";
      pinInput.value = "";
    }
  };
  if(pinInput) pinInput.addEventListener("keydown", function(e){ if(e.key === "Enter" && pinUnlockBtn) pinUnlockBtn.click(); });
  if(pinResetLink) pinResetLink.onclick = function(){
    if(confirm("To reset your 4-digit PIN securely, you must sign out and sign in again with your account. Continue?")){
      var so = document.getElementById("switchEmailBtn");
      if(so) so.click();
    }
  };
  if(pinBtn) pinBtn.onclick = async function(){
    if(localStorage.getItem(PIN_KEY)){
      if(confirm("App Lock is ON.\nOK = Lock now\nCancel = See disable option")){
        showPinLock();
      } else if(confirm("Disable App Lock PIN on this device?")){
        localStorage.removeItem(PIN_KEY);
        alert("App Lock disabled.");
      }
      return;
    }
    var p1 = prompt("Set a 4-digit App Lock PIN:", "");
    if(!p1) return;
    p1 = p1.replace(/\D/g, "");
    if(p1.length !== 4){ alert("PIN must be exactly 4 digits."); return; }
    var p2 = prompt("Confirm your 4-digit PIN:", "");
    if(p2 !== p1){ alert("PINs did not match."); return; }
    localStorage.setItem(PIN_KEY, await sha256(p1));
    alert("4-digit App Lock PIN enabled! You can lock anytime using the PIN button.");
  };

  // ── 9. Cloud Sync (optional Supabase public.user_state via /api/user-state) ──
  var cloudTimer = null;
  function getAuthToken(){
    try{
      for(var i = 0; i < localStorage.length; i++){
        var k = localStorage.key(i);
        if(k && k.indexOf("sb-") === 0 && k.indexOf("-auth-token") > 0){
          var obj = JSON.parse(localStorage.getItem(k) || "{}");
          if(obj && obj.access_token) return obj.access_token;
        }
      }
    }catch(e){}
    return "";
  }
  async function pullCloudState(){
    var tok = getAuthToken();
    if(!tok) return;
    try{
      var res = await fetch("/api/user-state", { headers: { "Authorization": "Bearer " + tok } });
      if(!res.ok) return;
      var data = await res.json();
      if(data && data.state && typeof data.state === "object"){
        var cloudTs = Number(data.state._tz_updated_at || (data.updated_at ? Date.parse(data.updated_at) : 0)) || 0;
        var localTs = Number(localStorage.getItem("tz_state_updated_at") || 0) || 0;
        if(localTs > cloudTs && cloudTs >= 0){
          scheduleCloudPush();
          return;
        }
        var changed = false;
        TZ_SYNC_KEYS.forEach(function(k){
          if(data.state[k] !== undefined && data.state[k] !== null){
            var s = typeof data.state[k] === "string" ? data.state[k] : JSON.stringify(data.state[k]);
            if(localStorage.getItem(k) !== s){ localStorage.setItem(k, s); changed = true; }
          }
        });
        if(cloudTs) localStorage.setItem("tz_state_updated_at", String(cloudTs));
        if(changed){
          try{
            var _bp = JSON.parse(localStorage.getItem("ssr_biz_profile_v2") || "null");
            if(_bp && typeof _bp === "object" && typeof biz === "object"){
              var _isEditingBiz = !!window._tzBizEditing || (function(){
                var ef = document.getElementById("bizEditForm");
                return !!(ef && ef.style && ef.style.display === "block");
              })();
              if(!_isEditingBiz){
                var _keepUpi = (_bp.upiId || (biz && biz.upiId) || "");
                var _keepQr = (_bp.qrUrl || (biz && biz.qrUrl) || "");
                biz = Object.assign({}, biz, _bp);
                if(_keepUpi) biz.upiId = _keepUpi;
                if(_keepQr) biz.qrUrl = _keepQr;
                localStorage.setItem("ssr_biz_profile_v2", JSON.stringify(biz));
                if(typeof loadProfileUI === "function") loadProfileUI();
                if(typeof renderBizSummaryMode === "function") renderBizSummaryMode(false);
              }
            }
          }catch(_e){}
          renderGoals(); renderQuotes();
          if(typeof window.tzApplySavedLang === "function") window.tzApplySavedLang();
          if(typeof window.tzSyncDomCurrency === "function") try { window.tzSyncDomCurrency(); } catch(_e){}
          if(typeof window.tzSetBalHidden === "function"){
            try { window.tzSetBalHidden(localStorage.getItem("tz_hide_bal_default_v1") !== "0"); } catch(_e){}
          }
          if(typeof window.tzRefreshHome === "function") try { window.tzRefreshHome(); } catch(_e){}
          if(typeof renderFin === "function") try { renderFin(); } catch(_e){}
          if(typeof renderBills === "function") try { renderBills(); } catch(_e){}
          try {
            var _catCloud = JSON.parse(localStorage.getItem("ssr_biz_catalog_v1") || "null");
            if(Array.isArray(_catCloud) && typeof catalog !== "undefined"){ catalog = _catCloud; }
          } catch(_e){}
          if(!window._tzCatEditing && typeof renderCatalog === "function") try { renderCatalog(); } catch(_e){}
        }
      }
    }catch(e){}
  }
  window.tzPushCloudPrefs = function(){ try{ localStorage.setItem("tz_state_updated_at", String(Date.now())); scheduleCloudPush(); }catch(e){} };
  function scheduleCloudPush(){
    clearTimeout(cloudTimer);
    cloudTimer = setTimeout(async function(){
      var tok = getAuthToken();
      if(!tok) return;
      var st = { _tz_updated_at: Number(localStorage.getItem("tz_state_updated_at") || Date.now()) };
      TZ_SYNC_KEYS.forEach(function(k){
        var v = localStorage.getItem(k);
        if(v !== null) st[k] = v;
      });
      try{
        await fetch("/api/user-state", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": "Bearer " + tok },
          body: JSON.stringify({ state: st })
        });
      }catch(e){}
    }, 300);
  }


    // Live second-to-second cross-device sync (3s heartbeat while tab is visible + instant focus/online sync)
  var _tzPullBusy = false;
  var _tzLastDbPoll = 0;
  function getActiveEmail(){
    try {
      return (localStorage.getItem(typeof EMAIL_KEY !== "undefined" ? EMAIL_KEY : "tmm_user_email") || "").trim().toLowerCase();
    } catch(e){ return ""; }
  }
  async function runLiveSyncTick(forceDb){
    if(_tzPullBusy) return;
    if(document.visibilityState === "hidden") return;
    if(typeof navigator !== "undefined" && navigator.onLine === false) return;
    var em = getActiveEmail();
    if(!em) return;
    _tzPullBusy = true;
    try {
      var _ef = document.getElementById("bizEditForm");
      var _editingBiz = !!window._tzBizEditing || !!(_ef && _ef.style && _ef.style.display === "block");
      var _ae = document.activeElement;
      var _typingInForm = !!(_ae && (_ae.tagName === "INPUT" || _ae.tagName === "TEXTAREA" || _ae.tagName === "SELECT") && _ae.closest && _ae.closest("#bizEditForm, #catForm, #billItems, #tzNameModal"));
      await pullCloudState();
      var now = Date.now();
      if(!_editingBiz && !_typingInForm && (forceDb || (now - _tzLastDbPoll) >= 2800) && typeof syncAllFromSupabase === "function"){
        _tzLastDbPoll = now;
        await syncAllFromSupabase(em);
        if(typeof window.tzRefreshHome === "function") try { window.tzRefreshHome(); } catch(_e){}
      }
    } catch(_e){}
    _tzPullBusy = false;
  }
  window.tzForceSyncNow = function(){ return runLiveSyncTick(true); };
  setTimeout(function(){ runLiveSyncTick(true); }, 1000);
  setInterval(function(){ runLiveSyncTick(false); }, 3000);
  window.addEventListener("focus", function(){ runLiveSyncTick(true); });
  window.addEventListener("online", function(){ runLiveSyncTick(true); });
  document.addEventListener("visibilitychange", function(){
    if(document.visibilityState === "visible") runLiveSyncTick(true);
  });

  // ── 10. Cashier Searchable Product Menu on #billItems ──
  (function(){
    var menu = document.getElementById("tzProdMenu");
    var billBody = document.getElementById("billItems");
    if(!menu || !billBody) return;
    var activeInput = null;
    var activeIdx = -1;
    var filtered = [];

    function getCatalog(){
      return (typeof catalog !== "undefined" && Array.isArray(catalog)) ? catalog : [];
    }
    function getStockMap(){
      try{
        var raw = JSON.parse(localStorage.getItem("tz_stock_v1") || "[]");
        if(Array.isArray(raw)){ var m = {}; raw.forEach(function(x){ if(x && x.name) m[String(x.name).trim().toLowerCase()] = Number(x.qty)||0; }); return m; }
        return (raw && typeof raw === "object") ? raw : {};
      }catch(e){ return {}; }
    }
    function positionMenu(inp){
      var rect = inp.getBoundingClientRect();
      var vw = window.innerWidth || document.documentElement.clientWidth;
      var vh = window.innerHeight || document.documentElement.clientHeight;
      var w = Math.max(240, Math.min(rect.width + 80, vw - 16));
      var left = Math.max(8, Math.min(rect.left, vw - w - 8));
      menu.style.width = w + "px";
      menu.style.left = left + "px";
      var spaceBelow = vh - rect.bottom - 10;
      if(spaceBelow < 180 && rect.top > 180){
        menu.style.top = "auto";
        menu.style.bottom = (vh - rect.top + 4) + "px";
      } else {
        menu.style.bottom = "auto";
        menu.style.top = (rect.bottom + 4) + "px";
      }
    }
    function closeMenu(){
      menu.style.display = "none";
      activeIdx = -1;
    }
    function pickItem(it){
      if(!activeInput || !it) return;
      var rowIdx = Number(activeInput.dataset.i);
      if(typeof draftItems !== "undefined" && draftItems[rowIdx]){
        draftItems[rowIdx].desc = it.name;
        draftItems[rowIdx].rate = Number(it.price) || 0;
        if(!(Number(draftItems[rowIdx].qty) > 0)) draftItems[rowIdx].qty = 1;
      }
      activeInput.value = it.name;
      var tr = activeInput.closest("tr");
      if(tr){
        var rateInp = tr.querySelector('input[data-f="rate"]');
        var qtyInp = tr.querySelector('input[data-f="qty"]');
        var amtB = tr.querySelector("td.num b");
        if(rateInp) rateInp.value = Number(it.price) || 0;
        var q = qtyInp ? (Number(qtyInp.value) || 1) : 1;
        var r = Number(it.price) || 0;
        if(amtB && typeof fmt2 === "function") amtB.textContent = fmt2(q * r);
      }
      if(Number(it.gst) > 0 && document.getElementById("gstRate")){
        document.getElementById("gstRate").value = String(it.gst);
      }
      var nextIdx = rowIdx + 1;
      var addedBlank = false;
      if(typeof draftItems !== "undefined" && Array.isArray(draftItems)){
        if(rowIdx >= draftItems.length - 1){
          draftItems.push({ desc: "", qty: 1, rate: 0 });
          addedBlank = true;
        }
      }
      if(typeof renderBillItems === "function") renderBillItems();
      else if(typeof renderBillTotals === "function") renderBillTotals();
      closeMenu();
      setTimeout(function(){
        var nextInp = document.querySelector('#billItems input[data-i="' + nextIdx + '"][data-f="desc"]');
        if(nextInp){
          nextInp.focus();
          if(addedBlank) nextInp.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      }, 30);
    }
    function renderMenu(inp){
      activeInput = inp;
      var q = (inp.value || "").trim().toLowerCase();
      var all = getCatalog();
      var stock = getStockMap();
      filtered = all.filter(function(it){
        if(!q) return true;
        return String(it.name || "").toLowerCase().indexOf(q) !== -1;
      }).slice(0, 25);
      activeIdx = filtered.length ? 0 : -1;

      var html = '<div class="tz-pm-hdr"><span>Products &amp; Services</span><span>' + filtered.length + ' match' + (filtered.length === 1 ? '' : 'es') + '</span></div>';
      if(!all.length){
        html += '<div class="tz-pm-empty">No saved items yet. Add products in <b>Shop Setup &amp; Items</b>, or just type any item name.</div>';
      } else if(!filtered.length){
        html += '<div class="tz-pm-empty">No match for "' + escHtml(inp.value) + '" — press Tab/Enter to keep as custom item.</div>';
      } else {
        html += filtered.map(function(it, idx){
          var stVal = stock[it.name] !== undefined ? stock[it.name] : stock[String(it.name || "").toLowerCase()];
          var metaParts = [];
          if(Number(it.gst) > 0) metaParts.push("GST " + Number(it.gst) + "%");
          if(stVal !== undefined && stVal !== null && stVal !== "") metaParts.push("Stock: " + stVal);
          return '<div class="tz-pm-item' + (idx === activeIdx ? ' active' : '') + '" data-pmi="' + idx + '">' +
            '<div><div class="tz-pm-name">' + escHtml(it.name) + '</div>' +
            (metaParts.length ? '<div class="tz-pm-meta">' + escHtml(metaParts.join(" · ")) + '</div>' : '') +
            '</div>' +
            '<div class="tz-pm-price">' + _cs8() + Number(it.price || 0).toLocaleString((window.tzGetCurrLocale ? window.tzGetCurrLocale() : ({"INR":"en-IN","USD":"en-US","EUR":"de-DE","GBP":"en-GB","AED":"en-AE"}[localStorage.getItem("tz_currency_v1")||"INR"]||"en-IN")), { maximumFractionDigits: 2 }) + '</div>' +
          '</div>';
        }).join("");
      }
      menu.innerHTML = html;
      positionMenu(inp);
      menu.style.display = "block";
    }

    billBody.addEventListener("focusin", function(e){
      if(e.target && e.target.matches('input[data-f="desc"]')){
        renderMenu(e.target);
      }
    });
    billBody.addEventListener("click", function(e){
      if(e.target && e.target.matches('input[data-f="desc"]')){
        renderMenu(e.target);
      }
    });
    billBody.addEventListener("input", function(e){
      if(e.target && e.target.matches('input[data-f="desc"]')){
        renderMenu(e.target);
      }
    });
    billBody.addEventListener("keydown", function(e){
      if(!e.target || !e.target.matches('input[data-f="desc"]')) return;
      if(menu.style.display !== "block" || !filtered.length) return;
      if(e.key === "ArrowDown"){
        e.preventDefault();
        activeIdx = (activeIdx + 1) % filtered.length;
        menu.querySelectorAll(".tz-pm-item").forEach(function(el, i){ el.classList.toggle("active", i === activeIdx); });
        var cur = menu.querySelector('.tz-pm-item.active'); if(cur) cur.scrollIntoView({ block: "nearest" });
      } else if(e.key === "ArrowUp"){
        e.preventDefault();
        activeIdx = (activeIdx - 1 + filtered.length) % filtered.length;
        menu.querySelectorAll(".tz-pm-item").forEach(function(el, i){ el.classList.toggle("active", i === activeIdx); });
        var cur2 = menu.querySelector('.tz-pm-item.active'); if(cur2) cur2.scrollIntoView({ block: "nearest" });
      } else if(e.key === "Enter" && activeIdx >= 0 && filtered[activeIdx]){
        e.preventDefault();
        pickItem(filtered[activeIdx]);
      } else if(e.key === "Escape"){
        closeMenu();
      }
    });
    menu.addEventListener("mousedown", function(e){
      var row = e.target.closest(".tz-pm-item");
      if(!row) return;
      e.preventDefault();
      var idx = Number(row.dataset.pmi);
      if(filtered[idx]) pickItem(filtered[idx]);
    });
    document.addEventListener("mousedown", function(e){
      if(menu.style.display === "block" && !menu.contains(e.target) && !(e.target && e.target.matches && e.target.matches('input[data-f="desc"]'))){
        closeMenu();
      }
    });
    window.addEventListener("resize", function(){ if(menu.style.display === "block" && activeInput) positionMenu(activeInput); });
    window.addEventListener("scroll", function(){ if(menu.style.display === "block" && activeInput) positionMenu(activeInput); }, true);
  })();


  // ── 11. Easy Catalog Upload (Paste List + AI Photo Scan + Starter Packs) ──
  (function(){
    var panes = {
      paste: document.getElementById("tzCatPastePane"),
      scan: document.getElementById("tzCatScanPane"),
      packs: document.getElementById("tzCatPacksPane")
    };
    if(!panes.paste) return;
    var tabBtns = document.querySelectorAll("#tzCatToolTabs [data-ctool]");
    var revWrap = document.getElementById("tzCatReviewWrap");
    var revTitle = document.getElementById("tzCatReviewTitle");
    var revList = document.getElementById("tzCatReviewList");
    var revMsg = document.getElementById("tzCatReviewMsg");
    var pendingItems = [];

    var STARTER_PACKS = {
      grocery: {
        title: "Grocery / Kirana (15 items)",
        items: [
          {name:"Basmati Rice 5kg", price:520, gst:0},
          {name:"Toor Dal 1kg", price:165, gst:0},
          {name:"Wheat Flour (Atta) 5kg", price:240, gst:0},
          {name:"Sunflower Oil 1L", price:145, gst:5},
          {name:"Sugar 1kg", price:46, gst:5},
          {name:"Tea Powder 250g", price:110, gst:5},
          {name:"Milk Packet 500ml", price:28, gst:0},
          {name:"Curd Packet 500g", price:38, gst:5},
          {name:"Eggs (12 pcs)", price:84, gst:0},
          {name:"Bread Loaf", price:45, gst:0},
          {name:"Salt 1kg", price:28, gst:0},
          {name:"Bath Soap", price:38, gst:18},
          {name:"Dishwash Liquid 500ml", price:105, gst:18},
          {name:"Detergent Powder 1kg", price:125, gst:18},
          {name:"Instant Noodles Pack", price:15, gst:12}
        ]
      },
      clinic: {
        title: "Clinic / Diagnostic Lab (15 items)",
        items: [
          {name:"Doctor Consultation", price:300, gst:0},
          {name:"CBC (Complete Blood Count)", price:300, gst:0},
          {name:"Blood Sugar (Fasting)", price:80, gst:0},
          {name:"Blood Sugar (PP)", price:80, gst:0},
          {name:"HbA1c Test", price:450, gst:0},
          {name:"Lipid Profile", price:550, gst:0},
          {name:"Thyroid Profile (T3 T4 TSH)", price:500, gst:0},
          {name:"LFT (Liver Function Test)", price:550, gst:0},
          {name:"RFT / KFT (Kidney Function)", price:550, gst:0},
          {name:"Urine Routine Test", price:120, gst:0},
          {name:"Dengue NS1 / IgG / IgM", price:650, gst:0},
          {name:"Malaria Rapid Test", price:200, gst:0},
          {name:"Vitamin D3", price:850, gst:0},
          {name:"Vitamin B12", price:650, gst:0},
          {name:"ECG", price:300, gst:0}
        ]
      },
      cafe: {
        title: "Cafe / Bakery (14 items)",
        items: [
          {name:"Filter Coffee", price:35, gst:5},
          {name:"Masala Tea", price:20, gst:5},
          {name:"Cappuccino", price:120, gst:5},
          {name:"Cold Coffee", price:130, gst:5},
          {name:"Veg Puff", price:25, gst:5},
          {name:"Paneer Puff", price:35, gst:5},
          {name:"Veg Sandwich", price:90, gst:5},
          {name:"Cheese Grilled Sandwich", price:120, gst:5},
          {name:"French Fries", price:99, gst:5},
          {name:"Veg Burger", price:110, gst:5},
          {name:"Chocolate Pastry", price:75, gst:5},
          {name:"Birthday Cake (500g)", price:450, gst:18},
          {name:"Lemon Mint Cooler", price:80, gst:5},
          {name:"Bottled Water 1L", price:20, gst:18}
        ]
      },
      print: {
        title: "Print Shop / Stationery (12 items)",
        items: [
          {name:"B&W Print / Xerox (A4)", price:2, gst:12},
          {name:"Color Print (A4)", price:10, gst:12},
          {name:"Spiral Binding", price:40, gst:12},
          {name:"Lamination (A4)", price:25, gst:18},
          {name:"Passport Size Photos (8 pcs)", price:60, gst:18},
          {name:"A4 Paper Ream (500 sheets)", price:260, gst:12},
          {name:"Ball Pen", price:10, gst:18},
          {name:"Long Notebook (180 pgs)", price:55, gst:12},
          {name:"Permanent Marker", price:25, gst:18},
          {name:"Document Scanning (per page)", price:5, gst:18},
          {name:"Visiting Cards (100 pcs)", price:250, gst:18},
          {name:"Resume Typing & Print", price:50, gst:18}
        ]
      },
      salon: {
        title: "Salon / Grooming (12 items)",
        items: [
          {name:"Haircut (Men)", price:150, gst:18},
          {name:"Haircut (Kids)", price:100, gst:18},
          {name:"Beard Trim / Styling", price:100, gst:18},
          {name:"Clean Shave", price:80, gst:18},
          {name:"Hair Wash & Blow Dry", price:150, gst:18},
          {name:"Head Massage (20 min)", price:200, gst:18},
          {name:"Basic Facial", price:500, gst:18},
          {name:"Gold / Cleanup Facial", price:850, gst:18},
          {name:"D-Tan Pack", price:300, gst:18},
          {name:"Hair Color (Global)", price:650, gst:18},
          {name:"Threading", price:40, gst:18},
          {name:"Manicure / Pedicure", price:450, gst:18}
        ]
      }
    };

    function existingNamesSet(){
      var s = {};
      if(typeof catalog !== "undefined" && Array.isArray(catalog)){
        catalog.forEach(function(it){ s[String(it.name || "").trim().toLowerCase()] = true; });
      }
      return s;
    }

    function openTool(name){
      Object.keys(panes).forEach(function(k){
        panes[k].style.display = (k === name && panes[k].style.display === "none") ? "block" : "none";
      });
    }
    tabBtns.forEach(function(b){
      b.onclick = function(){ openTool(b.dataset.ctool); };
    });

    function showReview(items, title){
      var ex = existingNamesSet();
      pendingItems = items.map(function(it){
        var nm = String(it.name || "").trim();
        var dup = !!ex[nm.toLowerCase()];
        return { name: nm, price: Math.max(0, Number(it.price) || 0), gst: Number(it.gst) || 0, dup: dup, checked: !dup };
      }).filter(function(it){ return it.name.length > 0; });
      if(!pendingItems.length){
        revWrap.style.display = "block";
        revTitle.textContent = title || "Review Items";
        revList.innerHTML = '<div class="mu" style="font-size:12px">No valid items found.</div>';
        return;
      }
      var newCnt = pendingItems.filter(function(x){ return !x.dup; }).length;
      revTitle.textContent = (title || "Review Items") + " — " + newCnt + " new";
      revMsg.textContent = "";
      revList.innerHTML = pendingItems.map(function(it, i){
        return '<label style="display:flex;align-items:center;gap:8px;padding:7px 9px;border-radius:8px;border:1px solid rgba(148,163,184,0.2);background:' + (it.dup ? 'rgba(245,158,11,0.08)' : 'rgba(16,185,129,0.08)') + ';opacity:' + (it.dup ? '0.7' : '1') + ';cursor:pointer;margin:0">' +
          '<input type="checkbox" data-cri="' + i + '"' + (it.checked ? ' checked' : '') + ' style="width:auto;margin:0">' +
          '<span style="flex:1;font-size:12.5px;font-weight:600">' + escHtml(it.name) + '</span>' +
          '<span style="font-size:12px;color:#34d399;font-weight:700">' + _cs8() + it.price.toFixed(2).replace(/\.00$/,"") + '</span>' +
          '<span class="badge ' + (it.dup ? 'wn' : 'gr') + '" style="font-size:10px">' + (it.dup ? 'Exists' : 'NEW') + '</span>' +
          '<span class="mu" style="font-size:11px">GST ' + it.gst + '%</span>' +
        '</label>';
      }).join("");
      revList.querySelectorAll("[data-cri]").forEach(function(cb){
        cb.onchange = function(){ pendingItems[+cb.dataset.cri].checked = cb.checked; };
      });
      revWrap.style.display = "block";
    }

    document.getElementById("tzCatRevAll").onclick = function(){
      pendingItems.forEach(function(it, i){
        it.checked = !it.dup;
        var cb = revList.querySelector('[data-cri="' + i + '"]');
        if(cb) cb.checked = it.checked;
      });
    };
    document.getElementById("tzCatRevNone").onclick = function(){
      pendingItems.forEach(function(it, i){
        it.checked = false;
        var cb = revList.querySelector('[data-cri="' + i + '"]');
        if(cb) cb.checked = false;
      });
    };
    document.getElementById("tzCatCancelRevBtn").onclick = function(){ revWrap.style.display = "none"; };

    // Option 2: Smart Copy-Paste Bulk Parser
    document.getElementById("tzBulkParseBtn").onclick = function(){
      var raw = (document.getElementById("tzBulkText").value || "").trim();
      if(!raw){ alert("Paste at least one item line first."); return; }
      var allowedGst = {0:1, 5:1, 12:1, 18:1, 28:1};
      var parsed = [];
      raw.split(/\r?\n/).forEach(function(line){
        line = line.trim();
        if(!line) return;
        var name = "", price = 0, gst = 0;
        var parts = line.split(/[,|\t]+/).map(function(s){ return s.trim(); }).filter(Boolean);
        if(parts.length >= 2){
          name = parts[0];
          price = Number(parts[1].replace(/[^0-9.]/g, "")) || 0;
          if(parts[2]){
            var g = Math.round(Number(parts[2].replace(/[^0-9.]/g, "")) || 0);
            if(allowedGst[g]) gst = g;
          }
        } else {
          var m = line.match(/^(.+?)\s*(?:[-–—:@]|₹|rs\.?)\s*([0-9]+(?:\.[0-9]+)?)(?:\s*(?:gst)?\s*([0-9]{1,2})\s*%?)?$/i);
          if(m){
            name = m[1].trim();
            price = Number(m[2]) || 0;
            var g2 = m[3] ? Math.round(Number(m[3])) : 0;
            if(allowedGst[g2]) gst = g2;
          } else {
            var m2 = line.match(/^(.+?)\s+([0-9]+(?:\.[0-9]+)?)$/);
            if(m2){ name = m2[1].trim(); price = Number(m2[2]) || 0; }
          }
        }
        if(name) parsed.push({ name: name, price: price, gst: gst });
      });
      showReview(parsed, "Pasted List");
    };
    document.getElementById("tzBulkClearBtn").onclick = function(){
      document.getElementById("tzBulkText").value = "";
      revWrap.style.display = "none";
    };

    // Option 3: Photo / Rate-Card AI Scanner
    var photoInp = document.getElementById("tzCatPhotoInput");
    var scanMsg = document.getElementById("tzCatScanMsg");
    photoInp.onchange = function(){
      var f = photoInp.files && photoInp.files[0];
      if(!f) return;
      scanMsg.textContent = "Reading photo with Trackosh AI...";
      var reader = new FileReader();
      reader.onload = async function(){
        try{
          var res = await fetch("/api/scan-catalog", {
            method: "POST",
            headers: await window.tzAuthHeaders(),
            body: JSON.stringify({ image_b64: reader.result, mime_type: f.type || "image/jpeg" })
          });
          var data = await res.json();
          if(!res.ok || !data.ok || !Array.isArray(data.items)){
            throw new Error(data.error || "Could not read items from photo.");
          }
          scanMsg.textContent = "Found " + data.items.length + " item(s)! Review below.";
          showReview(data.items, "AI Photo Scan");
        }catch(err){
          scanMsg.textContent = err.message || "Scan failed. Try a clearer photo.";
        }
        photoInp.value = "";
      };
      reader.readAsDataURL(f);
    };

    // Option 5: Starter Packs
    document.querySelectorAll("#tzPackBtns [data-pack]").forEach(function(b){
      b.onclick = function(){
        var pk = STARTER_PACKS[b.dataset.pack];
        if(pk) showReview(pk.items, pk.title);
      };
    });

    // Save selected items to local catalog + Supabase business_items
    document.getElementById("tzCatSaveSelectedBtn").onclick = async function(){
      var chosen = pendingItems.filter(function(it){ return it.checked; });
      if(!chosen.length){ alert("Select at least one item to add."); return; }
      if(typeof catalog === "undefined" || !Array.isArray(catalog)){ alert("Catalog not ready."); return; }
      var baseId = Date.now();
      var toSync = [];
      chosen.forEach(function(it, idx){
        var row = { id: baseId + idx, name: it.name, price: it.price, gst: it.gst };
        catalog.unshift(row);
        toSync.push(row);
      });
      if(typeof saveCatalog === "function") saveCatalog();
      if(typeof renderCatalog === "function") renderCatalog();
      revMsg.textContent = "Added " + chosen.length + " item(s) to catalog!";

      var em = (typeof EMAIL_KEY !== "undefined") ? localStorage.getItem(EMAIL_KEY) : "";
      if(typeof sb !== "undefined" && sb && em && toSync.length){
        try{
          var payload = toSync.map(function(r){ return { id: r.id, user_email: em, item_name: r.name, unit_price: r.price, default_gst: r.gst }; });
          var sres = await sb.from("business_items").upsert(payload);
          if(typeof setBillSync === "function") setBillSync(sres.error ? "Sync issue" : "Cloud Synced", sres.error ? "wn" : "gr");
        }catch(e){}
      }
      if(typeof toast === "function") toast("Added " + chosen.length + " items to catalog!");
      setTimeout(function(){ revWrap.style.display = "none"; }, 900);
    };
  })();

  // Initial render
  renderGoals();
  renderQuotes();
  setTimeout(pullCloudState, 1200);
})();


  // Protect Edit Business form from being auto-closed by background live sync
  (function(){
    var _origBizMode = window.renderBizSummaryMode;
    if(typeof _origBizMode === "function" && !_origBizMode._tzGuarded){
      var _wrapped = function(editing){
        if(editing === true) window._tzBizEditing = true;
        else if(editing === false && window._tzBizEditing){
          // Ignore background sync calls while user is editing
          var st = new Error().stack || "";
          if(st.indexOf("syncAllFromSupabase") !== -1 || st.indexOf("pullCloudState") !== -1) return;
          window._tzBizEditing = false;
        }
        return _origBizMode.apply(this, arguments);
      };
      _wrapped._tzGuarded = true;
      window.renderBizSummaryMode = _wrapped;
    }
    var cb = document.getElementById("cancelBizEditBtn");
    if(cb) cb.addEventListener("click", function(){ window._tzBizEditing = false; }, true);
    var sbBtn = document.getElementById("saveBizBtn");
    if(sbBtn) sbBtn.addEventListener("click", function(){ window._tzBizEditing = false; }, true);
    var eb = document.getElementById("editBizBtn");
    if(eb) eb.addEventListener("click", function(){ window._tzBizEditing = true; }, true);
  })();
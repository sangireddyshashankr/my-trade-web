(function(){
  var CATS = ["Food","Groceries","Transport","Bills","Business","Shopping","Health","Entertainment","Education","Salary","Sales / Invoice","Trading P/L","Other"];
  var K_BUD = "tz_budgets_v1", K_REC = "tz_recurring_v1", K_UDH = "tz_udhaar_v1", K_STK = "tz_stock_v1", K_JR = "tz_journal_v1", K_WL = "tz_watchlist_v1", K_SYNCED_INV = "tz_synced_invs_v1";

  function ld(k, fb){ try { var v = JSON.parse(localStorage.getItem(k) || "null"); return v == null ? fb : v; } catch(_) { return fb; } }
  function sv(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch(_) {} }
  function escH(s){ return String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
  function _cs(){ return (window.tzGetCurrSym ? window.tzGetCurrSym() : ({"INR":"₹","USD":"$","EUR":"€","GBP":"£","AED":"د.إ "}[localStorage.getItem("tz_currency_v1")||"INR"]||"₹")); }
  function fmtR(n){ return _cs() + Math.round(Number(n) || 0).toLocaleString((window.tzGetCurrLocale ? window.tzGetCurrLocale() : ({"INR":"en-IN","USD":"en-US","EUR":"de-DE","GBP":"en-GB","AED":"en-AE"}[localStorage.getItem("tz_currency_v1")||"INR"]||"en-IN"))); }
  function curYM(){ return (typeof today === "function" ? today() : new Date().toISOString().slice(0,10)).slice(0,7); }

  // Watchlist query helper for /api/suggest
  window.tzGetWatchlistQuery = function(){
    var el = document.getElementById("tzWatchlist");
    var raw = el ? el.value.trim() : (localStorage.getItem(K_WL) || "");
    if (!raw) return "";
    return "tickers=" + encodeURIComponent(raw) + "&";
  };

  // --- PWA Install & Service Worker ---
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function(){
      navigator.serviceWorker.register("/sw.js?v=3", { scope: "/" }).catch(function(){});
    });
  }
  var deferredPrompt = null;
  window.addEventListener("beforeinstallprompt", function(e){
    e.preventDefault();
    deferredPrompt = e;
    var ib = document.getElementById("tzInstallBtn");
    if (ib) ib.classList.remove("hide");
  });

  document.addEventListener("DOMContentLoaded", function(){
    var ib = document.getElementById("tzInstallBtn");
    if (ib) {
      ib.addEventListener("click", async function(){
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        try { await deferredPrompt.userChoice; } catch(_) {}
        deferredPrompt = null;
        ib.classList.add("hide");
      });
    }

    // Persist watchlist
    var wlEl = document.getElementById("tzWatchlist");
    if (wlEl) {
      wlEl.value = localStorage.getItem(K_WL) || "";
      wlEl.addEventListener("input", function(){ localStorage.setItem(K_WL, wlEl.value.trim()); });
    }

    // --- 1) Money Tracker Search / Filter / Month Bar ---
    var fSearch = document.getElementById("tzFSearch");
    var fMonth  = document.getElementById("tzFMonth");
    var fType   = document.getElementById("tzFType");
    var fMode   = document.getElementById("tzFMode");
    var fCat    = document.getElementById("tzFCat");
    var fReset  = document.getElementById("tzFReset");
    var fSum    = document.getElementById("tzFSummary");

    if (fCat) {
      CATS.forEach(function(c){
        var o = document.createElement("option");
        o.value = c; o.textContent = c;
        fCat.appendChild(o);
      });
    }

    function refreshMonthOptions(){
      if (!fMonth || typeof mem === "undefined" || !Array.isArray(mem)) return;
      var curVal = fMonth.value || "all";
      var months = {};
      mem.forEach(function(x){ if (x.d && x.d.length >= 7) months[x.d.slice(0,7)] = true; });
      var list = Object.keys(months).sort().reverse();
      var html = '<option value="all">All Months</option>' + list.map(function(m){
        return '<option value="' + escH(m) + '"' + (m === curVal ? ' selected' : '') + '>' + escH(m) + '</option>';
      }).join("");
      if (fMonth.innerHTML !== html) fMonth.innerHTML = html;
    }

    function applyMtFilters(){
      if (!fSearch || typeof mem === "undefined" || !Array.isArray(mem)) return;
      refreshMonthOptions();
      var q = (fSearch.value || "").trim().toLowerCase();
      var mv = fMonth ? fMonth.value : "all";
      var tv = fType ? fType.value : "all";
      var mdv = fMode ? fMode.value : "all";
      var cv = fCat ? fCat.value : "all";
      var active = !!(q || mv !== "all" || tv !== "all" || mdv !== "all" || cv !== "all");
      var inc = 0, exp = 0, shown = 0;

      document.querySelectorAll("#list .tz-click-row").forEach(function(row){
        var id = row.getAttribute("data-row-id");
        var x = mem.find(function(it){ return String(it.id) === String(id); });
        if (!x) return;
        var mode = (typeof entryMode === "function") ? entryMode(x) : (x.m || "Digital");
        var ok = true;
        if (q && ((x.n || "") + " " + (x.c || "") + " " + (x.d || "")).toLowerCase().indexOf(q) === -1) ok = false;
        if (mv !== "all" && String(x.d || "").slice(0,7) !== mv) ok = false;
        if (tv !== "all" && x.t !== tv) ok = false;
        if (mdv !== "all" && mode !== mdv) ok = false;
        if (cv !== "all" && x.c !== cv) ok = false;
        row.style.display = ok ? "" : "none";
        if (ok) {
          shown++;
          if (x.t === "i") inc += Number(x.a) || 0;
          else exp += Number(x.a) || 0;
        }
      });

      if (fSum) {
        if (active) {
          fSum.style.display = "block";
          fSum.innerHTML = 'Showing <b>' + shown + '</b> matching entries &middot; <span class="gr">+' + fmtR(inc) + '</span> &middot; <span class="rd">-' + fmtR(exp) + '</span> &middot; Net <b>' + fmtR(inc - exp) + '</b>';
        } else {
          fSum.style.display = "none";
        }
      }
    }

    [fSearch, fMonth, fType, fMode, fCat].forEach(function(el){
      if (!el) return;
      el.addEventListener("input", applyMtFilters);
      el.addEventListener("change", applyMtFilters);
    });
    if (fReset) {
      fReset.addEventListener("click", function(){
        if (fSearch) fSearch.value = "";
        if (fMonth) fMonth.value = "all";
        if (fType) fType.value = "all";
        if (fMode) fMode.value = "all";
        if (fCat) fCat.value = "all";
        applyMtFilters();
      });
    }

    // --- 2) Monthly Budget Limits ---
    function renderBudgets(){
      var wrap = document.getElementById("tzBudgetWrap");
      var badge = document.getElementById("tzBudBadge");
      if (!wrap) return;
      var budgets = ld(K_BUD, {});
      var ym = curYM();
      var spent = {};
      if (typeof mem !== "undefined" && Array.isArray(mem)) {
        mem.forEach(function(x){
          if (x.t !== "i" && String(x.d || "").slice(0,7) === ym) {
            spent[x.c] = (spent[x.c] || 0) + (Number(x.a) || 0);
          }
        });
      }
      var keys = Object.keys(budgets).filter(function(k){ return Number(budgets[k]) > 0; });
      if (badge) badge.textContent = keys.length ? (keys.length + " active") : "Set limits";

      var bars = keys.map(function(cat){
        var lim = Number(budgets[cat]) || 1;
        var sp = spent[cat] || 0;
        var pct = Math.min(100, Math.round((sp / lim) * 100));
        var col = pct >= 100 ? "#ef4444" : (pct >= 80 ? "#f59e0b" : "#10b981");
        return '<div style="margin-bottom:10px">' +
          '<div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:3px">' +
            '<b>' + escH(cat) + (pct >= 100 ? ' <span style="color:#f87171">(Over!)</span>' : '') + '</b>' +
            '<span class="mu">' + fmtR(sp) + ' / ' + fmtR(lim) + ' (' + pct + '%) ' +
            '<a href="#" class="tzBudDel" data-c="' + escH(cat) + '" style="color:#f87171;text-decoration:none;margin-left:6px">&times;</a></span>' +
          '</div>' +
          '<div style="height:7px;border-radius:999px;background:rgba(148,163,184,0.2);overflow:hidden">' +
            '<div style="height:100%;width:' + pct + '%;background:' + col + ';border-radius:999px"></div>' +
          '</div>' +
        '</div>';
      }).join("");

      var opts = CATS.map(function(c){ return '<option>' + escH(c) + '</option>'; }).join("");
      wrap.innerHTML = (bars || '<div class="mu" style="font-size:12px;margin-bottom:10px">No monthly caps yet. Add one below (e.g. Food ' + _cs() + '5,000).</div>') +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">' +
          '<select id="tzBudCat" style="flex:1;min-width:110px;padding:7px;border-radius:8px;font-size:12px">' + opts + '</select>' +
          '<input id="tzBudAmt" type="number" min="1" placeholder="Limit ' + _cs().trim() + '" style="width:105px;padding:7px;border-radius:8px;font-size:12px">' +
          '<button type="button" class="btn sm" id="tzBudAdd">Save</button>' +
        '</div>';

      wrap.querySelectorAll(".tzBudDel").forEach(function(a){
        a.onclick = function(ev){
          ev.preventDefault();
          var b = ld(K_BUD, {}); delete b[a.getAttribute("data-c")]; sv(K_BUD, b); renderBudgets();
        };
      });
      var addB = document.getElementById("tzBudAdd");
      if (addB) addB.onclick = function(){
        var c = document.getElementById("tzBudCat").value;
        var v = Number(document.getElementById("tzBudAmt").value);
        if (!(v > 0)) return;
        var b = ld(K_BUD, {}); b[c] = v; sv(K_BUD, b); renderBudgets();
        if (typeof toast === "function") toast("Budget saved for " + c);
      };
    }

    // --- 3) Recurring Bills & SIPs ---
    function renderRecurring(){
      var wrap = document.getElementById("tzRecurWrap");
      var badge = document.getElementById("tzRecBadge");
      if (!wrap) return;
      var list = ld(K_REC, []);
      var ym = curYM();
      if (badge) badge.textContent = list.length + " saved";

      var rows = list.map(function(r, i){
        var done = r.lastAdded === ym;
        return '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid rgba(148,163,184,0.14);font-size:12.5px">' +
          '<div><b>' + escH(r.name) + '</b> <span class="mu">&middot; ' + escH(r.cat) + ' &middot; ' + escH(r.mode) + '</span></div>' +
          '<div style="display:flex;align-items:center;gap:6px">' +
            '<b class="' + (r.type === "i" ? "gr" : "rd") + '">' + fmtR(r.amt) + '</b>' +
            '<button type="button" class="btn sm ' + (done ? "sec" : "") + ' tzRecGo" data-i="' + i + '" style="padding:4px 8px;font-size:11px">' + (done ? "Added ✓" : "+ Add") + '</button>' +
            '<a href="#" class="tzRecDel" data-i="' + i + '" style="color:#f87171;text-decoration:none;font-size:14px">&times;</a>' +
          '</div>' +
        '</div>';
      }).join("");

      var opts = CATS.map(function(c){ return '<option>' + escH(c) + '</option>'; }).join("");
      wrap.innerHTML = (rows || '<div class="mu" style="font-size:12px;margin-bottom:8px">Save monthly rent, WiFi, SIP, or salary for 1-tap logging.</div>') +
        '<div style="display:grid;grid-template-columns:1fr 90px;gap:6px;margin-top:8px">' +
          '<input id="tzRecName" type="text" placeholder="e.g. Monthly SIP, WiFi Bill" style="padding:7px;border-radius:8px;font-size:12px">' +
          '<input id="tzRecAmt" type="number" min="1" placeholder="' + _cs().trim() + '" style="padding:7px;border-radius:8px;font-size:12px">' +
          '<select id="tzRecCat" style="padding:7px;border-radius:8px;font-size:12px">' + opts + '</select>' +
          '<select id="tzRecType" style="padding:7px;border-radius:8px;font-size:12px"><option value="e">Expense</option><option value="i">Income</option></select>' +
        '</div>' +
        '<button type="button" class="btn sm" id="tzRecAdd" style="margin-top:7px">Save Recurring Item</button>';

      wrap.querySelectorAll(".tzRecDel").forEach(function(a){
        a.onclick = function(ev){
          ev.preventDefault();
          var arr = ld(K_REC, []); arr.splice(Number(a.getAttribute("data-i")), 1); sv(K_REC, arr); renderRecurring();
        };
      });
      wrap.querySelectorAll(".tzRecGo").forEach(function(b){
        b.onclick = function(){
          var arr = ld(K_REC, []); var r = arr[Number(b.getAttribute("data-i"))];
          if (!r || typeof mem === "undefined") return;
          var entry = { id: Date.now(), t: r.type || "e", a: Number(r.amt), c: r.cat || "Bills", n: r.name, d: (typeof today === "function" ? today() : new Date().toISOString().slice(0,10)), m: r.mode || "Digital" };
          mem.push(entry); r.lastAdded = ym; sv(K_REC, arr);
          if (typeof save === "function") save();
          if (typeof syncEntryToSupabase === "function") syncEntryToSupabase(entry);
          if (typeof renderFin === "function") renderFin();
          renderRecurring();
          if (typeof toast === "function") toast("Added " + r.name + " to Money Tracker!");
        };
      });
      var addR = document.getElementById("tzRecAdd");
      if (addR) addR.onclick = function(){
        var nm = document.getElementById("tzRecName").value.trim();
        var am = Number(document.getElementById("tzRecAmt").value);
        if (!nm || !(am > 0)) return;
        var arr = ld(K_REC, []);
        arr.push({ name: nm, amt: am, cat: document.getElementById("tzRecCat").value, type: document.getElementById("tzRecType").value, mode: "Digital", lastAdded: "" });
        sv(K_REC, arr); renderRecurring();
      };
    }

    // --- 4) Udhaar / Who Owes Me ---
    function renderUdhaar(){
      var wrap = document.getElementById("tzUdhaarWrap");
      var badge = document.getElementById("tzUdBadge");
      if (!wrap) return;
      var list = ld(K_UDH, []);
      var recSum = 0, paySum = 0;
      list.forEach(function(u){ if (u.dir === "in") recSum += Number(u.amt) || 0; else paySum += Number(u.amt) || 0; });
      var net = recSum - paySum;
      if (badge) {
        badge.textContent = (net >= 0 ? "Get " : "Owe ") + fmtR(Math.abs(net));
        badge.className = "badge " + (net >= 0 ? "gr" : "rd");
      }

      var rows = list.map(function(u, i){
        var digits = String(u.phone || "").replace(/\D+/g, "");
        var waBtn = digits.length >= 10
          ? '<a class="btn sec sm" target="_blank" rel="noopener" style="padding:4px 8px;font-size:11px;text-decoration:none" href="https://wa.me/91' + digits.slice(-10) + '?text=' + encodeURIComponent("Hi " + u.name + ", gentle reminder for pending " + fmtR(u.amt) + (u.note ? " (" + u.note + ")" : "") + ". Thanks!") + '">WhatsApp</a>'
          : '';
        return '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid rgba(148,163,184,0.14);font-size:12.5px;flex-wrap:wrap">' +
          '<div><b>' + escH(u.name) + '</b> <span class="badge ' + (u.dir === "in" ? "gr" : "rd") + '" style="font-size:10px;padding:1px 6px">' + (u.dir === "in" ? "Owes me" : "I owe") + '</span>' +
            (u.note ? '<div class="mu" style="font-size:11px">' + escH(u.note) + '</div>' : '') + '</div>' +
          '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">' +
            '<b class="' + (u.dir === "in" ? "gr" : "rd") + '">' + fmtR(u.amt) + '</b>' +
            waBtn +
            '<button type="button" class="btn sm tzUdSettle" data-i="' + i + '" style="padding:4px 8px;font-size:11px">Settled ✓</button>' +
          '</div>' +
        '</div>';
      }).join("");

      wrap.innerHTML =
        '<div style="display:flex;gap:14px;font-size:12px;margin-bottom:8px">' +
          '<span>To Receive: <b class="gr">' + fmtR(recSum) + '</b></span>' +
          '<span>To Pay: <b class="rd">' + fmtR(paySum) + '</b></span>' +
        '</div>' +
        (rows || '<div class="mu" style="font-size:12px;margin-bottom:8px">No pending udhaar entries. Track who owes you with 1-tap WhatsApp reminders.</div>') +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:6px;margin-top:8px">' +
          '<input id="tzUdName" type="text" placeholder="Person / Shop name" style="padding:7px;border-radius:8px;font-size:12px">' +
          '<input id="tzUdPhone" type="text" placeholder="Phone (optional)" style="padding:7px;border-radius:8px;font-size:12px">' +
          '<input id="tzUdAmt" type="number" min="1" placeholder="Amount ' + _cs().trim() + '" style="padding:7px;border-radius:8px;font-size:12px">' +
          '<select id="tzUdDir" style="padding:7px;border-radius:8px;font-size:12px"><option value="in">They owe me</option><option value="out">I owe them</option></select>' +
          '<input id="tzUdNote" type="text" placeholder="Reason (optional)" style="padding:7px;border-radius:8px;font-size:12px">' +
        '</div>' +
        '<button type="button" class="btn sm" id="tzUdAdd" style="margin-top:7px">Add Udhaar Entry</button>';

      wrap.querySelectorAll(".tzUdSettle").forEach(function(b){
        b.onclick = function(){
          var arr = ld(K_UDH, []); var u = arr.splice(Number(b.getAttribute("data-i")), 1)[0]; sv(K_UDH, arr);
          if (u && typeof mem !== "undefined") {
            var entry = { id: Date.now(), t: (u.dir === "in" ? "i" : "e"), a: Number(u.amt), c: "Other", n: "Udhaar settled: " + u.name + (u.note ? " (" + u.note + ")" : ""), d: (typeof today === "function" ? today() : new Date().toISOString().slice(0,10)), m: "Digital" };
            mem.push(entry);
            if (typeof save === "function") save();
            if (typeof syncEntryToSupabase === "function") syncEntryToSupabase(entry);
            if (typeof renderFin === "function") renderFin();
          }
          renderUdhaar();
          if (typeof toast === "function") toast("Marked settled & logged to Money Tracker!");
        };
      });
      var addU = document.getElementById("tzUdAdd");
      if (addU) addU.onclick = function(){
        var nm = document.getElementById("tzUdName").value.trim();
        var am = Number(document.getElementById("tzUdAmt").value);
        if (!nm || !(am > 0)) return;
        var arr = ld(K_UDH, []);
        arr.push({ name: nm, phone: document.getElementById("tzUdPhone").value.trim(), amt: am, dir: document.getElementById("tzUdDir").value, note: document.getElementById("tzUdNote").value.trim() });
        sv(K_UDH, arr); renderUdhaar();
      };
    }

    // --- 5) Customer Directory Quick-Pick in Billing ---
    function refreshCustomerDirectory(){
      var sel = document.getElementById("tzCustPick");
      var wrap = document.getElementById("tzCustPickWrap");
      if (!sel || !wrap || typeof invoices === "undefined" || !Array.isArray(invoices)) return;
      var seen = {}, list = [];
      invoices.forEach(function(inv){
        var nm = String(inv.customer || inv.custName || inv.cName || "").trim();
        var ph = String(inv.cPhone || inv.custPhone || "").trim();
        if (!nm || nm === "Walk-in Customer") return;
        var k = nm.toLowerCase() + "|" + ph;
        if (!seen[k]) { seen[k] = true; list.push({ nm: nm, ph: ph }); }
      });
      if (!list.length) { wrap.style.display = "none"; return; }
      wrap.style.display = "block";
      sel.innerHTML = '<option value="">— Select repeat customer (' + list.length + ') —</option>' +
        list.map(function(c, i){
          return '<option value="' + i + '">' + escH(c.nm) + (c.ph ? ' (' + escH(c.ph) + ')' : '') + '</option>';
        }).join("");
      sel.onchange = function(){
        var c = list[Number(sel.value)];
        if (!c) return;
        var cn = document.getElementById("cName"), cp = document.getElementById("cPhone");
        if (cn) cn.value = c.nm;
        if (cp && c.ph) cp.value = c.ph;
      };
    }

    // --- 6) Sync Paid Bills -> Money Tracker ---
    var syncBillsBtn = document.getElementById("tzSyncBillsBtn");
    if (syncBillsBtn) {
      syncBillsBtn.addEventListener("click", function(){
        if (typeof invoices === "undefined" || !Array.isArray(invoices) || typeof mem === "undefined") return;
        var synced = ld(K_SYNCED_INV, {});
        var added = 0;
        invoices.forEach(function(inv){
          var no = String(inv.invNo || inv.no || inv.id || "");
          if (!no || synced[no] || inv.recordedInFin) return;
          if (String(inv.status || "").toLowerCase() !== "paid") return;
          var tot = Number(inv.grand || inv.total || 0);
          if (!(tot > 0)) return;
          var mode = String(inv.payMethod || inv.payMode || "Digital").toLowerCase().indexOf("cash") >= 0 ? "Cash" : "Digital";
          var entry = { id: Date.now() + added, t: "i", a: tot, c: "Sales / Invoice", n: "Bill " + no + " — " + (inv.customer || inv.custName || "Customer"), d: inv.date || (typeof today === "function" ? today() : new Date().toISOString().slice(0,10)), m: mode };
          mem.push(entry); synced[no] = true; inv.recordedInFin = true; added++;
          if (typeof syncEntryToSupabase === "function") syncEntryToSupabase(entry);
        });
        if (added > 0 && typeof saveInvoices === "function") saveInvoices();
        sv(K_SYNCED_INV, synced);
        var msgEl = document.getElementById("tzSyncBillsMsg");
        if (added > 0) {
          if (typeof save === "function") save();
          if (typeof renderFin === "function") renderFin();
          if (msgEl) msgEl.textContent = "Synced " + added + " paid bill(s) to Money Tracker!";
          if (typeof toast === "function") toast("Synced " + added + " paid bill(s)!");
        } else {
          if (msgEl) msgEl.textContent = "All paid bills are already synced.";
        }
      });
    }

    // --- 7) Optional Stock & Quantity Tracker ---
    function renderStock(){
      var wrap = document.getElementById("tzStockWrap");
      var badge = document.getElementById("tzStkBadge");
      if (!wrap) return;
      var list = ld(K_STK, []);
      if (badge) badge.textContent = list.length + " items";
      var rows = list.map(function(s, i){
        var low = Number(s.qty) <= 5;
        return '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid rgba(148,163,184,0.14);font-size:12.5px">' +
          '<b>' + escH(s.name) + '</b>' +
          '<div style="display:flex;align-items:center;gap:6px">' +
            '<span class="badge ' + (low ? "wn" : "gr") + '" style="font-size:11px">' + Number(s.qty) + ' left' + (low ? ' (Low!)' : '') + '</span>' +
            '<button type="button" class="btn sec sm tzStkMod" data-i="' + i + '" data-d="-1" style="padding:2px 8px">−</button>' +
            '<button type="button" class="btn sec sm tzStkMod" data-i="' + i + '" data-d="1" style="padding:2px 8px">+</button>' +
            '<a href="#" class="tzStkDel" data-i="' + i + '" style="color:#f87171;text-decoration:none">&times;</a>' +
          '</div>' +
        '</div>';
      }).join("");
      wrap.innerHTML = (rows || '<div class="mu" style="font-size:12px;margin-bottom:8px">Track stock counts for your shop items (low-stock warning at ≤ 5).</div>') +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">' +
          '<input id="tzStkName" type="text" placeholder="Item name" style="flex:1;min-width:120px;padding:7px;border-radius:8px;font-size:12px">' +
          '<input id="tzStkQty" type="number" min="0" placeholder="Qty" style="width:80px;padding:7px;border-radius:8px;font-size:12px">' +
          '<button type="button" class="btn sm" id="tzStkAdd">Add</button>' +
        '</div>';
      wrap.querySelectorAll(".tzStkMod").forEach(function(b){
        b.onclick = function(){
          var arr = ld(K_STK, []), i = Number(b.getAttribute("data-i")), d = Number(b.getAttribute("data-d"));
          if (!arr[i]) return;
          arr[i].qty = Math.max(0, (Number(arr[i].qty) || 0) + d);
          sv(K_STK, arr); renderStock();
        };
      });
      wrap.querySelectorAll(".tzStkDel").forEach(function(a){
        a.onclick = function(ev){ ev.preventDefault(); var arr = ld(K_STK, []); arr.splice(Number(a.getAttribute("data-i")), 1); sv(K_STK, arr); renderStock(); };
      });
      var addS = document.getElementById("tzStkAdd");
      if (addS) addS.onclick = function(){
        var nm = document.getElementById("tzStkName").value.trim();
        var q = Number(document.getElementById("tzStkQty").value);
        if (!nm || !(q >= 0)) return;
        var arr = ld(K_STK, []); arr.push({ name: nm, qty: q }); sv(K_STK, arr); renderStock();
      };
    }

    // --- 8) Paper Trade Journal ---
    function renderJournal(){
      var wrap = document.getElementById("tzJournalWrap");
      var badge = document.getElementById("tzJrBadge");
      if (!wrap) return;
      var list = ld(K_JR, []);
      var totPnl = 0, wins = 0;
      list.forEach(function(j){
        var pnl = (j.dir === "Long" ? (j.exit - j.entry) : (j.entry - j.exit)) * j.qty;
        totPnl += pnl; if (pnl > 0) wins++;
      });
      var wr = list.length ? Math.round((wins / list.length) * 100) : 0;
      if (badge) badge.textContent = list.length + " trades · " + wr + "% win";

      var rows = list.slice().reverse().map(function(j, idx){
        var realIdx = list.length - 1 - idx;
        var pnl = (j.dir === "Long" ? (j.exit - j.entry) : (j.entry - j.exit)) * j.qty;
        return '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid rgba(148,163,184,0.14);font-size:12.5px">' +
          '<div><b>' + escH(j.sym) + '</b> <span class="badge ' + (j.dir === "Long" ? "gr" : "rd") + '" style="font-size:10px;padding:1px 6px">' + escH(j.dir) + '</span> <span class="mu">&times;' + j.qty + ' (' + j.entry + '&rarr;' + j.exit + ')</span></div>' +
          '<div style="display:flex;align-items:center;gap:8px"><b class="' + (pnl >= 0 ? "gr" : "rd") + '">' + (pnl >= 0 ? "+" : "") + fmtR(pnl) + '</b>' +
          '<a href="#" class="tzJrDel" data-i="' + realIdx + '" style="color:#f87171;text-decoration:none">&times;</a></div>' +
        '</div>';
      }).join("");

      wrap.innerHTML =
        '<div style="display:flex;gap:14px;font-size:12px;margin-bottom:8px">' +
          '<span>Total P/L: <b class="' + (totPnl >= 0 ? "gr" : "rd") + '">' + (totPnl >= 0 ? "+" : "") + fmtR(totPnl) + '</b></span>' +
          '<span>Win Rate: <b>' + wr + '%</b></span>' +
        '</div>' +
        (rows || '<div class="mu" style="font-size:12px;margin-bottom:8px">Log paper or real trades to track your strategy win rate.</div>') +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(90px,1fr));gap:6px;margin-top:8px">' +
          '<input id="tzJrSym" type="text" placeholder="RELIANCE" style="padding:7px;border-radius:8px;font-size:12px">' +
          '<select id="tzJrDir" style="padding:7px;border-radius:8px;font-size:12px"><option>Long</option><option>Short</option></select>' +
          '<input id="tzJrQty" type="number" min="1" placeholder="Qty" style="padding:7px;border-radius:8px;font-size:12px">' +
          '<input id="tzJrEn" type="number" step="0.05" placeholder="Entry" style="padding:7px;border-radius:8px;font-size:12px">' +
          '<input id="tzJrEx" type="number" step="0.05" placeholder="Exit" style="padding:7px;border-radius:8px;font-size:12px">' +
        '</div>' +
        '<button type="button" class="btn sm" id="tzJrAdd" style="margin-top:7px">Log Trade</button>';

      wrap.querySelectorAll(".tzJrDel").forEach(function(a){
        a.onclick = function(ev){ ev.preventDefault(); var arr = ld(K_JR, []); arr.splice(Number(a.getAttribute("data-i")), 1); sv(K_JR, arr); renderJournal(); };
      });
      var addJ = document.getElementById("tzJrAdd");
      if (addJ) addJ.onclick = function(){
        var sym = document.getElementById("tzJrSym").value.trim().toUpperCase();
        var qty = Number(document.getElementById("tzJrQty").value);
        var en = Number(document.getElementById("tzJrEn").value);
        var ex = Number(document.getElementById("tzJrEx").value);
        if (!sym || !(qty > 0) || !(en > 0) || !(ex > 0)) return;
        var arr = ld(K_JR, []); arr.push({ sym: sym, dir: document.getElementById("tzJrDir").value, qty: qty, entry: en, exit: ex }); sv(K_JR, arr); renderJournal();
      };
    }

    // Hook into renderFin so filters, budgets, and directories stay live automatically
    // Expose stock decrement hook on saveInvoiceRecord
    if (typeof window.saveInvoiceRecord === "function" && !window._tzStockHooked) {
      window._tzStockHooked = true;
      var origSaveInv = window.saveInvoiceRecord;
      window.saveInvoiceRecord = function(inv){
        var res = origSaveInv.apply(this, arguments);
        try {
          if (inv && Array.isArray(inv.items) && !inv._tzStockDeducted) { inv._tzStockDeducted = true;
            var stArr = ld(K_STK, []), changed = false;
            inv.items.forEach(function(it){
              var nm = String(it.desc || "").trim().toLowerCase();
              var qty = Number(it.qty) || 0;
              if (!nm || qty <= 0) return;
              stArr.forEach(function(st){
                if (String(st.name || "").trim().toLowerCase() === nm) {
                  st.qty = Math.max(0, (Number(st.qty) || 0) - qty);
                  changed = true;
                }
              });
            });
            if (changed) { sv(K_STK, stArr); renderStock(); }
          }
          setTimeout(refreshCustomerDirectory, 250);
        } catch(_) {}
        return res;
      };
    }

    if (typeof window.renderFin === "function") {
      var origRenderFin = window.renderFin;
      window.renderFin = function(){
        origRenderFin.apply(this, arguments);
        try { applyMtFilters(); } catch(_) {}
        try { renderBudgets(); } catch(_) {}
      };
    }

    // Initial render
    refreshMonthOptions();
    renderBudgets();
    renderRecurring();
    renderUdhaar();
    refreshCustomerDirectory();
    renderStock();
    renderJournal();
    setTimeout(function(){ refreshMonthOptions(); refreshCustomerDirectory(); renderBudgets(); }, 1200);
    setTimeout(function(){ refreshMonthOptions(); refreshCustomerDirectory(); renderBudgets(); }, 3500);
    document.querySelectorAll("[data-t=\"bill\"], [data-btab=\"new\"]").forEach(function(el){
      el.addEventListener("click", function(){ setTimeout(refreshCustomerDirectory, 150); });
    });
  });
})();

window.addEventListener("tz:currency", function(){
  if (typeof renderFin === "function") try { renderFin(); } catch(e){}
});
/* === Trackosh Clean Clean Home + Focus Mode + Unified Scan & AI Hub === */
(function(){
  "use strict";
  if (window.__tzHomeHubInit) return;
  window.__tzHomeHubInit = true;

  function readLS(k, d){
    try{ var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; }catch(e){ return d; }
  }
  function _cs18(){ return (window.tzGetCurrSym ? window.tzGetCurrSym() : ({"INR":"₹","USD":"$","EUR":"€","GBP":"£","AED":"د.إ "}[localStorage.getItem("tz_currency_v1")||"INR"]||"₹")); }
  function inr(n){
    return _cs18() + Number(n || 0).toLocaleString((window.tzGetCurrLocale ? window.tzGetCurrLocale() : ({"INR":"en-IN","USD":"en-US","EUR":"de-DE","GBP":"en-GB","AED":"en-AE"}[localStorage.getItem("tz_currency_v1")||"INR"]||"en-IN")), { maximumFractionDigits: 0 });
  }
  var NAME_KEY = "tz_display_name_v1";
  var NAME_ASKED_KEY = "tz_name_asked_v1";

  function getSavedName(){
    try { return (localStorage.getItem(NAME_KEY) || "").trim(); } catch(e){ return ""; }
  }
  function getUserName(){
    try{
      var saved = getSavedName();
      if (saved) return saved;
      var b = (typeof biz !== "undefined" && biz && biz.name) ? biz.name.trim() : "";
      if (b) return b;
      var em = (typeof currentEmail === "string" && currentEmail)
        ? currentEmail
        : (localStorage.getItem(typeof EMAIL_KEY !== "undefined" ? EMAIL_KEY : "tmm_user_email") || localStorage.getItem("tz_last_email") || "");
      if (em && em.indexOf("@") !== -1){
        var raw = em.split("@")[0].replace(/[._0-9]+/g, " ").trim();
        if (raw) return raw.charAt(0).toUpperCase() + raw.slice(1).split(" ")[0];
      }
    }catch(e){}
    return "Friend";
  }

  function openNamePrompt(isFirstTime){
    var old = document.getElementById("tzNameModal");
    if (old) old.remove();
    var ov = document.createElement("div");
    ov.id = "tzNameModal";
    ov.style.cssText = "position:fixed;inset:0;z-index:10050;display:flex;align-items:center;justify-content:center;background:rgba(2,6,23,.74);backdrop-filter:blur(4px);padding:16px;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";
    ov.innerHTML =
      '<div style="width:100%;max-width:340px;background:#131c31;color:#f8fafc;border:1px solid rgba(167,139,250,.32);border-radius:20px;padding:20px;box-shadow:0 24px 60px rgba(0,0,0,.55)">' +
        '<div style="font-size:18px;font-weight:800;margin-bottom:6px">' + (isFirstTime ? "Welcome to Trackosh &#128075;" : "What should we call you?") + '</div>' +
        '<div style="font-size:13px;color:#94a3b8;line-height:1.45;margin-bottom:14px">Enter your name so we can greet you personally on your Home screen.</div>' +
        '<input id="tzNameInput" type="text" maxlength="30" placeholder="e.g. Shashank" style="width:100%;box-sizing:border-box;padding:11px 12px;border-radius:12px;border:1px solid rgba(148,163,184,.35);background:#0b1120;color:#f8fafc;font-size:15px;outline:none" />' +
        '<div style="display:flex;gap:8px;margin-top:14px">' +
          '<button type="button" id="tzNameSkipBtn" style="flex:1;padding:10px 12px;border-radius:12px;border:1px solid rgba(148,163,184,.28);background:transparent;color:#cbd5e1;font-weight:700;font-size:13.5px;cursor:pointer">Skip</button>' +
          '<button type="button" id="tzNameSaveBtn" style="flex:1.4;padding:10px 12px;border-radius:12px;border:0;background:linear-gradient(135deg,#7c3aed,#5b21b6);color:#fff;font-weight:800;font-size:13.5px;cursor:pointer">Save Name</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(ov);

    var inp = document.getElementById("tzNameInput");
    var cur = getSavedName();
    if (cur && inp) inp.value = cur;
    if (inp) setTimeout(function(){ try { inp.focus(); } catch(e){} }, 60);

    function finishSave(){
      var val = (inp ? inp.value : "").trim().slice(0, 30);
      if (!val) { if (inp) inp.focus(); return; }
      try {
        localStorage.setItem(NAME_KEY, val);
        localStorage.setItem(NAME_ASKED_KEY, "1");
      } catch(e){}
      if (typeof window.tzPushCloudPrefs === "function") try { window.tzPushCloudPrefs(); } catch(e){}
      refreshStats();
      ov.remove();
      if (typeof toast === "function") try { toast("Hi " + val + "! Name saved."); } catch(e){}
    }
    function skipPrompt(){
      try { localStorage.setItem(NAME_ASKED_KEY, "1"); } catch(e){}
      if (typeof window.tzPushCloudPrefs === "function") try { window.tzPushCloudPrefs(); } catch(e){}
      ov.remove();
    }

    document.getElementById("tzNameSaveBtn").onclick = finishSave;
    document.getElementById("tzNameSkipBtn").onclick = skipPrompt;
    if (inp) inp.addEventListener("keydown", function(e){ if (e.key === "Enter") finishSave(); });
  }
  window.tzOpenNamePrompt = openNamePrompt;

  function maybeAskFirstTimeName(){
    var gate = document.getElementById("emailGate");
    if (gate && gate.style.display === "flex") return;
    var hasEmail = false;
    try { hasEmail = !!localStorage.getItem(typeof EMAIL_KEY !== "undefined" ? EMAIL_KEY : "tmm_user_email"); } catch(e){}
    if (!hasEmail) return;
    // Wait if Settings currency picker is currently open
    var subM = document.getElementById("tzstSubModal");
    if (subM && subM.classList && subM.classList.contains("open")){
      setTimeout(maybeAskFirstTimeName, 3000);
      return;
    }
    var saved = getSavedName();
    var asked = false;
    try { asked = localStorage.getItem(NAME_ASKED_KEY) === "1"; } catch(e){}
    if (!saved && !asked){
      openNamePrompt(true);
    }
  }

  function computeStats(){
    var entries = (typeof mem !== "undefined" && Array.isArray(mem)) ? mem : readLS("tm_entries_v1", []);
    var invs = (typeof invoices !== "undefined" && Array.isArray(invoices)) ? invoices : readLS("ssr_invoices_v2", []);
    var cats = (typeof catalog !== "undefined" && Array.isArray(catalog)) ? catalog : readLS("ssr_biz_catalog_v1", []);
    var udh = readLS("tz_udhaar_v1", []);
    var now = new Date(), ym = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");
    var mInc = 0, mExp = 0, mSales = 0, pendUd = 0, lowStock = 0;

    (entries || []).forEach(function(e){
      var dt = String(e.date || e.created_at || "");
      if (dt.indexOf(ym) !== 0) return;
      var amt = Number(e.amount || 0);
      var tp = String(e.type || "").toLowerCase();
      if (tp === "income" || tp === "in" || tp === "credit") mInc += amt;
      else mExp += amt;
    });
    (invs || []).forEach(function(iv){
      var dt = String(iv.date || iv.created_at || "");
      if (dt.indexOf(ym) === 0 || !dt) mSales += Number(iv.grand || iv.total || 0);
    });
    (cats || []).forEach(function(c){
      if (c && c.stock !== undefined && c.stock !== "" && Number(c.stock) <= Number(c.lowAt || 5)) lowStock++;
    });
    (udh || []).forEach(function(u){
      if (u && !u.paid && Number(u.amount || 0) > 0) pendUd++;
    });

    return {
      bal: (mInc + mSales) - mExp,
      exp: mExp,
      sales: mSales,
      alerts: pendUd + lowStock
    };
  }

  var balHidden = (function(){ try { return localStorage.getItem("tz_hide_bal_default_v1") !== "0"; } catch(e){ return true; } })();

  function refreshStats(){
    var s = computeStats();
    var uEl = document.getElementById("tzyUserName");
    var bEl = document.getElementById("tzyBalVal");
    var pEl = document.getElementById("tzyBalBtn");
    var eEl = document.getElementById("tzyStatExp");
    var sEl = document.getElementById("tzyStatSales");
    var aEl = document.getElementById("tzyStatAlerts");
    if (uEl) uEl.textContent = getUserName();
    if (bEl) bEl.textContent = balHidden ? _cs18() + " ••••••" : inr(s.bal);
    if (pEl) pEl.textContent = balHidden ? "Show Balance" : "Hide Balance";
    if (eEl) eEl.textContent = balHidden ? "••••" : inr(s.exp);
    if (sEl) sEl.textContent = balHidden ? "••••" : inr(s.sales);
    if (aEl) aEl.textContent = s.alerts > 0 ? (s.alerts + " Alert" + (s.alerts === 1 ? "" : "s")) : "All Clear";
  }

  function clickTab(tabId){
    if (typeof goTab === "function"){
      goTab(tabId);
    } else {
      var btn = document.querySelector('nav button[data-t="' + tabId + '"], #tzBottomNav button[data-bt="' + tabId + '"]');
      if (btn) btn.click();
    }
  }

  var FOCUS_META = {
    sug:  { title: "Intraday Suggestions", edu: true },
    calc: { title: "Position Calculator", edu: true },
    fin:  { title: "Money Tracker", edu: false },
    bill: { title: "Business Billing", edu: false },
    rep:  { title: "Monthly Report", edu: false }
  };

  function enterFocus(tabId, customTitle, edu){
    document.body.classList.remove("tz-home-mode");
    document.body.classList.add("tz-focus-mode");
    var meta = FOCUS_META[tabId] || { title: "Trackosh", edu: false };
    var tEl = document.getElementById("tzFocusTitle");
    var cEl = document.getElementById("tzFocusSubChip");
    if (tEl) tEl.textContent = customTitle || meta.title;
    if (cEl) cEl.style.display = (edu !== undefined ? edu : meta.edu) ? "inline-block" : "none";
    clickTab(tabId);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function goHomeMode(){
    document.body.classList.remove("tz-focus-mode");
    document.body.classList.add("tz-home-mode");
    document.querySelectorAll('#tzBottomNav button[data-bt], nav button[data-t]').forEach(function(b){
      var id = b.getAttribute("data-bt") || b.getAttribute("data-t");
      b.classList.toggle("active", id === "home");
      b.classList.toggle("on", id === "home");
    });
    refreshStats();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openScanAiSheet(){
    var sh = document.getElementById("tzScanAiSheet");
    if (sh) sh.classList.add("open");
  }
  function closeScanAiSheet(){
    var sh = document.getElementById("tzScanAiSheet");
    if (sh) sh.classList.remove("open");
  }
  window.openTzScanAiHub = openScanAiSheet;

  function openAiChat(){
    closeScanAiSheet();
    var fab = document.getElementById("ssrAiFab");
    if (fab) fab.click();
  }

  function openSmartScan(){
    closeScanAiSheet();
    if (typeof window.openTzSmartScanner === "function") window.openTzSmartScanner("auto");
  }

  function openFinTool(detailsId, title){
    enterFocus("fin", title, false);
    setTimeout(function(){
      var allIds = ["tzBudgetDetails","tzRecurDetails","tzGoalsDetails","tzUdhaarDetails","tzRulesDetails"];
      var budEl = document.getElementById("tzBudgetDetails");
      var planRow = (budEl && budEl.parentNode && budEl.parentNode.classList && budEl.parentNode.classList.contains("grid-2")) ? budEl.parentNode : null;
      allIds.forEach(function(id){
        var el = document.getElementById(id);
        if(!el) return;
        var show = (id === detailsId);
        el.open = show;
        el.classList.toggle("tzv7-hide", !show);
      });
      if(planRow){
        planRow.classList.toggle("tzv7-hide", !(detailsId === "tzBudgetDetails" || detailsId === "tzRecurDetails"));
      }
      document.querySelectorAll("#tzFinQuickBar .tz-fq-btn").forEach(function(x){
        x.classList.toggle("active", x.getAttribute("data-fq") === detailsId);
      });
      var tgt = document.getElementById(detailsId);
      if(tgt && tgt.scrollIntoView) tgt.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 120);
  }

  function runAction(act){
    switch (act){
      case "money": enterFocus("fin", "Track Money", false); setTimeout(function(){ var t=document.querySelector('#tzFinTabs [data-ftv7="ov"]'); if(t) t.click(); }, 70); break;
      case "add_entry": enterFocus("fin", "Add Money Entry", false); break;
      case "budgets": openFinTool("tzBudgetDetails", "Monthly Budgets"); break;
      case "goals": openFinTool("tzGoalsDetails", "Savings Goals"); break;
      case "recurring": openFinTool("tzRecurDetails", "Recurring Bills"); break;
      case "intraday": enterFocus("sug", "Intraday Suggestions", true); setTimeout(function(){ var t=document.querySelector('#tzSugTabs [data-stv7="sig"]'); if(t) t.click(); }, 70); break;
      case "paper": enterFocus("sug", "Paper Trading (" + _cs18() + "1L Virtual)", true); setTimeout(function(){ var t=document.querySelector('#tzSugTabs [data-stv7="paper"]'); if(t) t.click(); }, 90); break;
      case "ai_trade": enterFocus("sug", "AI Trade Review", true); setTimeout(function(){ var t=document.querySelector('#tzSugTabs [data-stv7="ai"]'); if(t) t.click(); }, 90); break;
      case "calc": enterFocus("calc", "Position Calculator", true); break;
      case "journal": enterFocus("sug", "Trade Journal", true); break;
      case "watch": enterFocus("sug", "Watchlist", true); break;
      case "bill": enterFocus("bill", "Make a Bill", false); setTimeout(function(){ var t=document.querySelector('[data-btab="new"]'); if(t) t.click(); }, 70); break;
      case "products": enterFocus("bill", "Products & Stock", false); setTimeout(function(){ var t=document.querySelector('[data-btab="setup"]'); if(t) t.click(); }, 70); break;
      case "packs": enterFocus("bill", "Starter Packs", false); setTimeout(function(){ var t=document.querySelector('[data-btab="setup"]'); if(t) t.click(); setTimeout(function(){ var p=document.querySelector('[data-ctool="packs"]'); if(p) p.click(); }, 120); }, 70); break;
      case "due": openFinTool("tzUdhaarDetails", "Due / Udhaar Ledger"); break;
      case "thermal": enterFocus("bill", "Thermal Receipt", false); setTimeout(function(){ var b=document.getElementById("tzThermalBtn"); if(b) b.click(); }, 180); break;
      case "report": enterFocus("rep", "Monthly Report", false); break;
      case "future": if (typeof window.openTzFutureYou === "function") window.openTzFutureYou(); break;
      case "scan": openScanAiSheet(); break;
      case "settings": if (typeof window.openTrackoshSettings === "function") { window.openTrackoshSettings(); } else { var sb=document.querySelector('[id*="SettingsBtn"], .tz-settings-btn, button[aria-label="Settings"]'); if(sb) sb.click(); } break;
    }
  }

  function tile(ic, label, act){
    return '<button type="button" class="tzy-item" data-tzy="' + act + '">' +
      '<div class="tzy-ic">' + ic + '</div>' +
      '<span>' + label + '</span>' +
    '</button>';
  }

  function mount(){
    if (document.getElementById("tzHomeHub")) return;
    var mainEl = document.querySelector("main");
    if (!mainEl) return;

    // 1. Focus Back Bar
    var backBar = document.createElement("div");
    backBar.id = "tzFocusBackBar";
    backBar.innerHTML =
      '<button type="button" id="tzFocusBackBtn" aria-label="Back to Home">&#8592;</button>' +
      '<div id="tzFocusTitle">Trackosh</div>' +
      '<span id="tzFocusSubChip">Educational</span>';
    mainEl.insertBefore(backBar, mainEl.firstChild);
    document.getElementById("tzFocusBackBtn").onclick = goHomeMode;

    // 2. Clean Clean Home Dashboard
    var home = document.createElement("div");
    home.id = "tzHomeHub";
    home.innerHTML =
      '<div class="tzy-hero">' +
        '<div class="tzy-hero-top">' +
          '<div>' +
            '<div class="tzy-hello">Hello</div>' +
            '<div class="tzy-uname" id="tzyUserName" title="Tap to change your name" style="cursor:pointer">Friend</div>' +
          '</div>' +
          '<button type="button" class="tzy-hbtn" data-tzy="settings" title="Settings" aria-label="Settings">&#9881;</button>' +
        '</div>' +
      '</div>' +

      '<div class="tzy-card">' +
        '<div class="tzy-bal-row">' +
          '<div>' +
            '<div class="tzy-bal-lbl">This Month Balance</div>' +
            '<div class="tzy-bal-val" id="tzyBalVal">' + (balHidden ? _cs18() + " ••••••" : _cs18() + "0") + '</div>' +
          '</div>' +
          '<button type="button" class="tzy-bal-pill" id="tzyBalBtn">' + (balHidden ? "Show Balance" : "Hide Balance") + '</button>' +
        '</div>' +
        '<div class="tzy-stats">' +
          '<div class="tzy-st"><small>Expenses</small><b id="tzyStatExp">' + (balHidden ? "••••" : _cs18() + "0") + '</b></div>' +
          '<div class="tzy-st"><small>Sales</small><b id="tzyStatSales">' + (balHidden ? "••••" : _cs18() + "0") + '</b></div>' +
          '<div class="tzy-st"><small>Due / Low</small><b id="tzyStatAlerts">All Clear</b></div>' +
        '</div>' +
      '</div>' +

      '<div class="tzy-tabs" id="tzyTabs">' +
        '<button type="button" class="on" data-tzytab="quick">Quick</button>' +
        '<button type="button" data-tzytab="trade">Trading</button>' +
        '<button type="button" data-tzytab="money">Money</button>' +
        '<button type="button" data-tzytab="biz">Business</button>' +
      '</div>' +

      '<div class="tzy-grid" id="tzyGQuick">' +
        tile("&#128176;", "Track<br>Money", "money") +
        tile("&#128200;", "Intraday<br>Trade", "intraday") +
        tile("&#129534;", "Make a<br>Bill", "bill") +
        tile("&#9889;", "Future<br>You", "future") +
        tile("&#129518;", "Position<br>Calc", "calc") +
        tile("&#127919;", "Paper<br>Trading", "paper") +
        tile("&#128202;", "Monthly<br>Report", "report") +
        tile("&#128247;", "Scan &amp; AI", "scan") +
      '</div>' +

      '<div class="tzy-grid hide" id="tzyGTrade">' +
        tile("&#128200;", "Live<br>Signals", "intraday") +
        tile("&#127919;", "Paper<br>Trading", "paper") +
        tile("&#129518;", "Position<br>Calc", "calc") +
        tile("&#10024;", "AI Trade<br>Review", "ai_trade") +
        tile("&#128211;", "Trade<br>Journal", "journal") +
        tile("&#11088;", "Watch<br>List", "watch") +
      '</div>' +

      '<div class="tzy-grid hide" id="tzyGMoney">' +
        tile("&#10133;", "Add<br>Entry", "add_entry") +
        tile("&#128179;", "Budgets", "budgets") +
        tile("&#127942;", "Savings<br>Goals", "goals") +
        tile("&#128260;", "Recurring", "recurring") +
        tile("&#9889;", "Future<br>You", "future") +
        tile("&#128202;", "Monthly<br>Report", "report") +
      '</div>' +

      '<div class="tzy-grid hide" id="tzyGBiz">' +
        tile("&#129534;", "New<br>Invoice", "bill") +
        tile("&#128230;", "Products<br>&amp; Stock", "products") +
        tile("&#127873;", "Starter<br>Packs", "packs") +
        tile("&#128210;", "Due<br>Ledger", "due") +
        tile("&#128424;", "Thermal<br>Receipt", "thermal") +
        tile("&#128202;", "Sales<br>Report", "report") +
      '</div>' +

      '<div class="tzy-promo">' +
        '<div>' +
          '<b>&#10024; Trackosh AI + Smart Scan</b>' +
          '<p>Snap bills, UPI screenshots, or stock charts—or ask AI anything!</p>' +
        '</div>' +
        '<button type="button" data-tzy="scan">Open</button>' +
      '</div>';

    mainEl.insertBefore(home, backBar.nextSibling);

    // 3. Unified Scan & AI Hub Sheet
    var sheet = document.createElement("div");
    sheet.id = "tzScanAiSheet";
    sheet.innerHTML =
      '<div class="tzy-sheet">' +
        '<div class="tzy-handle"></div>' +
        '<h3>&#10024; Trackosh Scan &amp; AI</h3>' +
        '<div class="tzy-sub">AI works everywhere in Trackosh — Money, Bills &amp; Stocks.</div>' +
        '<div class="tzy-hub-grid">' +
          '<button type="button" class="tzy-hub-card primary" id="tzyHubScanBtn">' +
            '<div class="hic">&#128247;</div>' +
            '<b>Smart Scan AI</b>' +
            '<span>Snap any bill, UPI screenshot, or stock chart</span>' +
          '</button>' +
          '<button type="button" class="tzy-hub-card" id="tzyHubChatBtn">' +
            '<div class="hic">&#129302;</div>' +
            '<b>Ask Trackosh AI</b>' +
            '<span>Chat about expenses, bills, or trading rules</span>' +
          '</button>' +
        '</div>' +
        '<button type="button" class="tzy-hub-close" id="tzyHubClose">Close</button>' +
      '</div>';
    document.body.appendChild(sheet);

    sheet.addEventListener("click", function(e){ if (e.target === sheet) closeScanAiSheet(); });
    document.getElementById("tzyHubClose").onclick = closeScanAiSheet;
    document.getElementById("tzyHubScanBtn").onclick = openSmartScan;
    document.getElementById("tzyHubChatBtn").onclick = openAiChat;

    // 4. Intercept center floating Scan FAB to open the Unified Scan & AI Hub!
    var fab = document.getElementById("tzSmartScanFab");
    if (fab && !fab.dataset.tzyWired){
      fab.dataset.tzyWired = "1";
      fab.addEventListener("click", function(e){
        e.preventDefault();
        e.stopImmediatePropagation();
        openScanAiSheet();
      }, true);
    }

    // 5. Wire Home tabs & icon clicks
    document.getElementById("tzyBalBtn").onclick = function(){
      balHidden = !balHidden;
      refreshStats();
    };
    home.addEventListener("click", function(e){
      var tab = e.target.closest("button[data-tzytab]");
      if (tab){
        home.querySelectorAll(".tzy-tabs button").forEach(function(b){ b.classList.remove("on"); });
        tab.classList.add("on");
        var k = tab.getAttribute("data-tzytab");
        document.getElementById("tzyGQuick").classList.toggle("hide", k !== "quick");
        document.getElementById("tzyGTrade").classList.toggle("hide", k !== "trade");
        document.getElementById("tzyGMoney").classList.toggle("hide", k !== "money");
        document.getElementById("tzyGBiz").classList.toggle("hide", k !== "biz");
        return;
      }
      var actBtn = e.target.closest("[data-tzy]");
      if (actBtn){
        runAction(actBtn.getAttribute("data-tzy"));
      }
    });

    // 6. Add Home button into mobile bottom nav (#tzBottomNav) if missing
    var bnEl = document.getElementById("tzBottomNav");
    if (bnEl && !bnEl.querySelector('button[data-bt="home"]')){
      var hb = document.createElement("button");
      hb.type = "button";
      hb.setAttribute("data-bt", "home");
      hb.innerHTML = '<span class="bn-ic">&#127968;</span><span class="bn-lb">Home</span>';
      hb.classList.add("active");
      bnEl.insertBefore(hb, bnEl.firstChild);
    }

    // 7. Wire sidebar & bottom nav buttons to enter Focus Mode or return Home cleanly
    document.querySelectorAll("nav button[data-t], #tzBottomNav button[data-bt]").forEach(function(b){
      if (b.dataset.tzyNav) return;
      b.dataset.tzyNav = "1";
      b.addEventListener("click", function(){
        var id = b.getAttribute("data-t") || b.getAttribute("data-bt");
        if (id === "home"){
          goHomeMode();
        } else if (id){
          document.body.classList.remove("tz-home-mode");
          document.body.classList.add("tz-focus-mode");
          var meta = FOCUS_META[id] || { title: "Trackosh", edu: false };
          var tEl = document.getElementById("tzFocusTitle");
          var cEl = document.getElementById("tzFocusSubChip");
          if (tEl) tEl.textContent = meta.title;
          if (cEl) cEl.style.display = meta.edu ? "inline-block" : "none";
        }
      });
    });

    window.tzRefreshHome = refreshStats;
    window.tzSetBalHidden = function(h){ balHidden = !!h; refreshStats(); };
    var unEl = document.getElementById("tzyUserName");
    if (unEl && !unEl.dataset.tzNameTap){
      unEl.dataset.tzNameTap = "1";
      unEl.onclick = function(){ openNamePrompt(false); };
    }
    // Start in clean Home Mode & refresh numbers after cloud sync
    document.body.classList.add("tz-home-mode");
    refreshStats();
    setTimeout(refreshStats, 1500);
    setTimeout(refreshStats, 4000);
    setTimeout(maybeAskFirstTimeName, 3800);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
  setTimeout(mount, 500);
})();

window.addEventListener("tz:currency", function(){
  if (typeof window.tzRefreshHome === "function") try { window.tzRefreshHome(); } catch(e){}
});
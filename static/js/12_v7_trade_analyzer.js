(function(){
  function esc7(s){ return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
  function _cs7(){ return (window.tzGetCurrSym ? window.tzGetCurrSym() : ({"INR":"₹","USD":"$","EUR":"€","GBP":"£","AED":"د.إ "}[localStorage.getItem("tz_currency_v1")||"INR"]||"₹")); }
  function inr7(n){ var v = Math.round(Number(n)||0); return (v<0?"-":"") + _cs7() + Math.abs(v).toLocaleString((window.tzGetCurrLocale ? window.tzGetCurrLocale() : ({"INR":"en-IN","USD":"en-US","EUR":"de-DE","GBP":"en-GB","AED":"en-AE"}[localStorage.getItem("tz_currency_v1")||"INR"]||"en-IN"))); }

  // ── 1. MONEY TRACKER: 3-TAB CLEANUP (non-destructive; keeps every real ID intact) ──
  function initFinTabs(){
    var finSec = document.getElementById("fin");
    if(!finSec || document.getElementById("tzFinTabs")) return;

    var bar = document.createElement("div");
    bar.id = "tzFinTabs";
    bar.className = "tzv7-tabs";
    bar.innerHTML =
      '<button type="button" class="tzv7-tab active" data-ftv7="ov">1. Overview</button>' +
      '<button type="button" class="tzv7-tab" data-ftv7="plan">2. Plan &amp; Track</button>' +
      '<button type="button" class="tzv7-tab" data-ftv7="tools">3. Import &amp; Tools</button>' +
      '<button type="button" class="tzv7-tab" data-ftv7="all">All</button>';

    var anchor = finSec.querySelector("#finKpis") || finSec.children[1] || finSec.firstChild;
    finSec.insertBefore(bar, anchor);

    var toolsBox = document.createElement("div");
    toolsBox.id = "tzFinToolsPanel";
    toolsBox.className = "tzv7-hide";
    toolsBox.style.marginBottom = "14px";
    toolsBox.innerHTML =
      '<div class="tzv7-grid">' +
        '<div class="card"><h3>&#128196; UPI PDF / Screenshot Import</h3><p class="mu" style="font-size:12.5px;margin:0 0 10px">Import payment screenshots with Trackosh AI or add entries quickly with duplicate protection.</p>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn sm" id="tzv7GoScan">&#128247; Open Screenshot Scan</button><button type="button" class="btn sec sm" id="tzv7GoAdd">+ Manual Entry</button></div></div>' +
        '<div class="card"><h3>&#10024; AI Coach &amp; Backup</h3><p class="mu" style="font-size:12.5px;margin:0 0 10px">Analyze your monthly spending with AI or download a safe JSON backup anytime.</p>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn sm" id="tzv7GoCoach">&#10024; Run AI Coach</button><button type="button" class="btn sec sm" id="tzv7GoBackup">&#128190; Backup / Restore</button></div></div>' +
      '</div>';
    bar.parentNode.insertBefore(toolsBox, bar.nextSibling);

    function applyFinTab(tab){
      bar.querySelectorAll(".tzv7-tab").forEach(function(b){ b.classList.toggle("active", b.getAttribute("data-ftv7") === tab); });
      var bud = document.getElementById("tzBudgetDetails");
      var rec = document.getElementById("tzRecurDetails");
      var rul = document.getElementById("tzRulesDetails");
      var udh = document.getElementById("tzUdhaarDetails");
      var gol = document.getElementById("tzGoalsDetails");
      var planRow = (bud && bud.parentNode && bud.parentNode.classList && bud.parentNode.classList.contains("grid-2")) ? bud.parentNode : null;

      var kpis = document.getElementById("finKpis");
      var addBtn = document.getElementById("add");
      var addGrid = (addBtn && addBtn.closest && addBtn.closest(".grid-2")) || null;
      var listCard = (document.getElementById("list") && document.getElementById("list").closest) ? document.getElementById("list").closest(".card") : null;

      var showOv = (tab === "ov" || tab === "all");
      var showPlan = (tab === "plan" || tab === "all");
      var showTools = (tab === "tools" || tab === "all");

      if(kpis) kpis.classList.toggle("tzv7-hide", tab === "plan");
      if(addGrid) addGrid.classList.toggle("tzv7-hide", !showOv);
      if(listCard) listCard.classList.toggle("tzv7-hide", !showOv);

      if(planRow) planRow.classList.toggle("tzv7-hide", !showPlan);
      [bud, rec, udh, gol].forEach(function(el){
        if(!el) return;
        el.classList.toggle("tzv7-hide", !showPlan);
        if(tab === "plan") el.open = true;
      });
      if(rul){
        rul.classList.toggle("tzv7-hide", !showTools);
        if(tab === "tools") rul.open = true;
      }
      toolsBox.classList.toggle("tzv7-hide", tab !== "tools");
    }

    bar.querySelectorAll("[data-ftv7]").forEach(function(b){
      b.onclick = function(){ applyFinTab(b.getAttribute("data-ftv7")); };
    });
    var gs = document.getElementById("tzv7GoScan");
    if(gs) gs.onclick = function(){ applyFinTab("ov"); var sb = document.getElementById("scanPayBtn"); if(sb) sb.click(); };
    var ga = document.getElementById("tzv7GoAdd");
    if(ga) ga.onclick = function(){ applyFinTab("ov"); var am = document.getElementById("am2"); if(am) setTimeout(function(){ am.focus(); }, 80); };
    var gc = document.getElementById("tzv7GoCoach");
    if(gc) gc.onclick = function(){ var cb = document.getElementById("tzCoachBtn"); if(cb){ cb.scrollIntoView({behavior:"smooth",block:"center"}); cb.click(); } };
    var gb = document.getElementById("tzv7GoBackup");
    if(gb) gb.onclick = function(){ var bb = document.getElementById("tzExpJsonBtn") || document.getElementById("tzBackupBtn"); if(bb) bb.click(); else if(typeof toast==="function") toast("Use Backup JSON inside Money Tracker quick bar."); };

    applyFinTab("ov");
  }

  // ── 2. INTRADAY: LIVE MARKET BAR + PAPER TRADING JOURNAL + AI TRADE REVIEW ──
  function isNseOpenIST(){
    var now = new Date();
    var utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
    var ist = new Date(utcMs + 5.5 * 3600000);
    var day = ist.getDay();
    if(day === 0 || day === 6) return { open:false, label:"Market Closed (Weekend)" };
    var mins = ist.getHours() * 60 + ist.getMinutes();
    if(mins >= 555 && mins <= 930) return { open:true, label:"NSE Market Open (IST)" };
    if(mins >= 540 && mins < 555) return { open:false, label:"Pre-Open Session (IST)" };
    return { open:false, label:"NSE Market Closed (9:15 AM – 3:30 PM IST)" };
  }

  function initSugTabs(){
    var sugContent = document.getElementById("sugContent");
    if(!sugContent || document.getElementById("tzSugTabs")) return;

    var mkt = isNseOpenIST();
    var mktBar = document.createElement("div");
    mktBar.className = "tzv7-mkt";
    mktBar.innerHTML =
      '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
        '<span class="badge ' + (mkt.open ? "gr" : "wn") + '">&#9679; ' + mkt.label + '</span>' +
        '<span class="mu" style="font-size:12px">Educational signals &amp; risk tools only</span>' +
      '</div>' +
      '<span class="badge ac">Trader / Pro Suite</span>';

    var bar = document.createElement("div");
    bar.id = "tzSugTabs";
    bar.className = "tzv7-tabs";
    bar.innerHTML =
      '<button type="button" class="tzv7-tab active" data-stv7="live">1. Live Signals</button>' +
      '<button type="button" class="tzv7-tab" data-stv7="paper">2. Paper Trading (<span id="tzPtCnt">0</span>)</button>' +
      '<button type="button" class="tzv7-tab" data-stv7="ai">3. &#10024; AI Trade Review</button>';

    // Wrap existing #sugContent children inside #tzSugLiveWrap (preserving all IDs!)
    var liveWrap = document.createElement("div");
    liveWrap.id = "tzSugLiveWrap";
    while(sugContent.firstChild){ liveWrap.appendChild(sugContent.firstChild); }
    sugContent.appendChild(mktBar);
    sugContent.appendChild(bar);
    sugContent.appendChild(liveWrap);

    // Paper Trading Journal Panel
    var paperWrap = document.createElement("div");
    paperWrap.id = "tzSugPaperWrap";
    paperWrap.className = "tzv7-hide";
    paperWrap.innerHTML =
      '<div class="kpis" style="margin-bottom:12px">' +
        '<div class="kpi"><div class="lbl">Virtual Capital</div><div class="val ac">&#8377;1,00,000</div><div class="sub">Zero real-money risk</div></div>' +
        '<div class="kpi"><div class="lbl">Realized P&amp;L</div><div class="val" id="tzPtPnl">&#8377;0</div><div class="sub">Closed paper trades</div></div>' +
        '<div class="kpi"><div class="lbl">Open / Closed</div><div class="val" id="tzPtStats">0 / 0</div><div class="sub">Saved on this device</div></div>' +
      '</div>' +
      '<div class="card" style="margin-bottom:12px"><h3>&#128221; Log Paper Trade</h3>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px;margin-bottom:8px">' +
          '<input id="tzPtSym" type="text" placeholder="Stock (e.g. RELIANCE)"/>' +
          '<select id="tzPtDir"><option value="BUY">BUY (Long)</option><option value="SELL">SELL (Short)</option></select>' +
          '<input id="tzPtEntry" type="number" step="0.05" placeholder="Entry Price (' + _cs7().trim() + ')"/>' +
          '<input id="tzPtQty" type="number" min="1" value="10" placeholder="Qty"/>' +
        '</div>' +
        '<button type="button" class="btn sm" id="tzPtAddBtn">+ Open Paper Trade</button>' +
      '</div>' +
      '<div class="card"><h3>&#128211; Paper Trade History</h3><div id="tzPtList"></div></div>';
    sugContent.appendChild(paperWrap);

    // AI Trade Review Panel
    var aiWrap = document.createElement("div");
    aiWrap.id = "tzSugAiWrap";
    aiWrap.className = "tzv7-hide";
    aiWrap.innerHTML =
      '<div class="tzv7-grid">' +
        '<div class="card">' +
          '<h3>&#128247; AI Trade Review <span class="badge ac">Trackosh AI</span></h3>' +
          '<p class="mu" style="font-size:12.5px;margin:0 0 10px">Upload a live chart/position screenshot or enter your stock &amp; buy price for an educational breakdown of Start Zone, Stop-Loss, Targets &amp; Risk:Reward.</p>' +
          '<label class="tzv7-drop" for="tzTrImg">' +
            '<div style="font-size:24px;margin-bottom:4px">&#128202;</div>' +
            '<div id="tzTrImgLbl" style="font-size:12.5px;font-weight:700">Tap to upload chart / broker screenshot (optional)</div>' +
            '<div class="mu" style="font-size:11px;margin-top:2px">TradingView, Zerodha, Groww, Upstox, Angel One &middot; Never stored</div>' +
            '<input id="tzTrImg" type="file" accept="image/*" style="display:none"/>' +
          '</label>' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px">' +
            '<input id="tzTrSym" type="text" placeholder="Stock (e.g. RELIANCE)"/>' +
            '<input id="tzTrEntry" type="number" step="0.05" placeholder="Buy / Entry Price (' + _cs7().trim() + ')"/>' +
          '</div>' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px">' +
            '<select id="tzTrDir"><option value="LONG">Already Bought (Long)</option><option value="SHORT">Short Position</option><option value="PLAN">Planning to Enter</option></select>' +
            '<input id="tzTrQty" type="number" min="1" value="10" placeholder="Quantity"/>' +
          '</div>' +
          '<button type="button" class="btn" id="tzTrGoBtn" style="width:100%">&#10024; Analyze My Trade</button>' +
        '</div>' +
        '<div class="card" id="tzTrOut">' +
          '<h3>&#129504; Analysis Result <span class="badge">Ready</span></h3>' +
          '<p class="mu" style="font-size:13px;line-height:1.5">Enter a stock ticker (like <b>RELIANCE</b>, <b>INFY</b>, <b>TCS</b>) and/or attach a chart screenshot, then click <b>Analyze My Trade</b> to see educational support, resistance, stop-loss &amp; risk-reward levels.</p>' +
          '<p class="mu" style="font-size:11px;margin-top:14px"><strong>Disclaimer:</strong> Educational chart analysis only — not SEBI-registered investment advice or guaranteed returns.</p>' +
        '</div>' +
      '</div>';
    sugContent.appendChild(aiWrap);

    function applySugTab(t){
      bar.querySelectorAll(".tzv7-tab").forEach(function(b){ b.classList.toggle("active", b.getAttribute("data-stv7") === t); });
      liveWrap.classList.toggle("tzv7-hide", t !== "live");
      paperWrap.classList.toggle("tzv7-hide", t !== "paper");
      aiWrap.classList.toggle("tzv7-hide", t !== "ai");
      if(t === "paper") renderPaper7();
    }
    bar.querySelectorAll("[data-stv7]").forEach(function(b){
      b.onclick = function(){ applySugTab(b.getAttribute("data-stv7")); };
    });

    // Paper Trading logic
    var PT_KEY = "tz_paper_trades_v1";
    function loadPt(){ try{ var x = JSON.parse(localStorage.getItem(PT_KEY)||"[]"); return Array.isArray(x)?x:[]; }catch(e){ return []; } }
    function savePt(arr){ localStorage.setItem(PT_KEY, JSON.stringify(arr)); }
    function renderPaper7(){
      var arr = loadPt();
      var openCnt = arr.filter(function(x){ return x.open; }).length;
      var closedCnt = arr.length - openCnt;
      var pnl = arr.reduce(function(s,x){ return s + (x.open ? 0 : (Number(x.pnl)||0)); }, 0);
      var cEl = document.getElementById("tzPtCnt"); if(cEl) cEl.textContent = openCnt;
      var sEl = document.getElementById("tzPtStats"); if(sEl) sEl.textContent = openCnt + " / " + closedCnt;
      var pEl = document.getElementById("tzPtPnl");
      if(pEl){ pEl.textContent = (pnl>=0?"+":"") + inr7(pnl); pEl.className = "val " + (pnl>=0?"gr":"rd"); }
      var box = document.getElementById("tzPtList"); if(!box) return;
      if(!arr.length){ box.innerHTML = '<div class="mu" style="font-size:13px">No paper trades yet. Log one above to practice risk-free!</div>'; return; }
      box.innerHTML = arr.map(function(p, i){
        return '<div class="kv" style="align-items:center">' +
          '<div><b>' + esc7(p.sym) + '</b> <span class="badge ' + (p.dir==="BUY"?"gr":"rd") + '">' + p.dir + '</span><br/>' +
          '<span class="mu" style="font-size:11.5px">Qty ' + p.qty + ' @ ' + _cs7() + p.entry + (p.open ? ' · Open' : ' · Closed @ ' + _cs7() + p.exit) + '</span></div>' +
          '<div style="display:flex;gap:6px;align-items:center">' +
            (p.open
              ? '<button type="button" class="btn sec sm" data-ptclose="' + i + '">Close</button>'
              : '<b class="' + ((p.pnl||0)>=0?"gr":"rd") + '">' + ((p.pnl||0)>=0?"+":"") + inr7(p.pnl) + '</b>') +
            '<button type="button" class="btn sec sm" data-ptdel="' + i + '" title="Delete">&times;</button>' +
          '</div>' +
        '</div>';
      }).join("");
      box.querySelectorAll("[data-ptclose]").forEach(function(btn){
        btn.onclick = function(){
          var idx = Number(btn.getAttribute("data-ptclose"));
          var list = loadPt(); var item = list[idx]; if(!item) return;
          var exStr = prompt("Enter exit price (" + _cs7().trim() + ") for " + item.sym + ":", String(item.entry));
          if(exStr === null) return;
          var ex = Number(exStr); if(!(ex > 0)) return;
          var diff = item.dir === "BUY" ? (ex - item.entry) : (item.entry - ex);
          item.exit = ex; item.pnl = Math.round(diff * item.qty * 100) / 100; item.open = false;
          savePt(list); renderPaper7();
        };
      });
      box.querySelectorAll("[data-ptdel]").forEach(function(btn){
        btn.onclick = function(){
          var idx = Number(btn.getAttribute("data-ptdel"));
          var list = loadPt(); list.splice(idx, 1); savePt(list); renderPaper7();
        };
      });
    }
    var ptAdd = document.getElementById("tzPtAddBtn");
    if(ptAdd) ptAdd.onclick = function(){
      var sym = (document.getElementById("tzPtSym").value || "").trim().toUpperCase();
      var dir = document.getElementById("tzPtDir").value || "BUY";
      var entry = Number(document.getElementById("tzPtEntry").value) || 0;
      var qty = Math.max(1, Number(document.getElementById("tzPtQty").value) || 1);
      if(!sym || !(entry > 0)){ if(typeof toast==="function") toast("Enter stock symbol and valid entry price."); return; }
      var list = loadPt();
      list.unshift({ sym:sym, dir:dir, entry:entry, qty:qty, open:true, pnl:0 });
      savePt(list);
      document.getElementById("tzPtSym").value = "";
      document.getElementById("tzPtEntry").value = "";
      renderPaper7();
      if(typeof toast==="function") toast("Paper trade opened: " + dir + " " + qty + " " + sym);
    };
    renderPaper7();

    // AI Trade Review logic
    var trImgB64 = "", trImgMime = "image/png";
    var trFile = document.getElementById("tzTrImg");
    if(trFile) trFile.onchange = function(){
      var f = trFile.files && trFile.files[0]; if(!f) return;
      if(f.size > 5 * 1024 * 1024){ if(typeof toast==="function") toast("Please choose an image under 5 MB."); return; }
      trImgMime = f.type || "image/png";
      var rd = new FileReader();
      rd.onload = function(){
        trImgB64 = String(rd.result || "");
        var lbl = document.getElementById("tzTrImgLbl");
        if(lbl) lbl.textContent = "Attached: " + f.name;
      };
      rd.readAsDataURL(f);
    };
    var trGo = document.getElementById("tzTrGoBtn");
    if(trGo) trGo.onclick = async function(){
      var sym = (document.getElementById("tzTrSym").value || "").trim().toUpperCase();
      var entry = Number(document.getElementById("tzTrEntry").value) || 0;
      var dir = document.getElementById("tzTrDir").value || "LONG";
      var qty = Math.max(1, Number(document.getElementById("tzTrQty").value) || 1);
      var out = document.getElementById("tzTrOut");
      if(!sym && !trImgB64){ if(typeof toast==="function") toast("Enter a stock symbol or upload a screenshot."); return; }
      out.innerHTML = '<h3>&#10024; Analyzing Trade...</h3><p class="mu">Checking chart &amp; recent volatility levels...</p>';
      trGo.disabled = true;
      try{
        var res = await fetch("/api/analyze-trade", {
          method:"POST", headers: await window.tzAuthHeaders(),
          body: JSON.stringify({ symbol:sym, entry_price:entry, direction:dir, qty:qty, image_base64:trImgB64, image_mime:trImgMime })
        });
        var data = await res.json();
        if(!res.ok || !data.analysis) throw new Error(data.error || "Analysis unavailable");
        var a = data.analysis;
        out.innerHTML =
          '<h3>&#129504; ' + esc7(a.symbol) + ' (' + esc7(a.direction) + ') <span class="badge gr">' + esc7(a.source || "AI") + '</span></h3>' +
          '<div class="tzv7-nums">' +
            '<div><span>Start Zone</span><b class="ac">' + esc7(a.start_zone) + '</b></div>' +
            '<div><span>Stop-Loss</span><b class="rd">' + _cs7() + esc7(a.stop_loss) + '</b></div>' +
            '<div><span>Target 1</span><b class="gr">' + _cs7() + esc7(a.target_1) + '</b></div>' +
            '<div><span>Target 2</span><b class="gr">' + _cs7() + esc7(a.target_2) + '</b></div>' +
          '</div>' +
          '<div class="tzv7-note"><b>Trend:</b> ' + esc7(a.trend_note) + '</div>' +
          '<div class="kv"><span>Risk : Reward</span><b class="ac">' + esc7(a.risk_reward) + '</b></div>' +
          '<div class="kv"><span>Max Risk to SL (' + qty + ' qty)</span><b class="rd">-' + inr7(a.risk_rupees) + '</b></div>' +
          '<div class="kv"><span>Potential to Target 1</span><b class="gr">+' + inr7(a.reward_t1_rupees) + '</b></div>' +
          '<div class="kv"><span>Action Note</span><span style="font-size:12px;text-align:right;max-width:62%">' + esc7(a.action_note) + '</span></div>' +
          '<p class="mu" style="font-size:11.5px;margin:10px 0 4px">' + esc7(a.risk_tip) + '</p>' +
          '<p class="mu" style="font-size:11px;margin:8px 0 0"><strong>Disclaimer:</strong> ' + esc7(a.disclaimer) + '</p>';
      }catch(err){
        out.innerHTML = '<h3>&#9888; Could not analyze</h3><p class="mu">' + esc7(err.message || "Please try again.") + '</p>';
      }finally{
        trGo.disabled = false;
      }
    };
  }

  function boot(){ initFinTabs(); initSugTabs(); }
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
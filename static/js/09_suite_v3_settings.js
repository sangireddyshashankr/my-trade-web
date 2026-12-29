(function(){
  "use strict";
  function escH(s){ return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
  function _cs9(){ return (window.tzGetCurrSym ? window.tzGetCurrSym() : ({"INR":"₹","USD":"$","EUR":"€","GBP":"£","AED":"د.إ "}[localStorage.getItem("tz_currency_v1")||"INR"]||"₹")); }
  function inrFmt(n){ return _cs9() + Number(n||0).toLocaleString((window.tzGetCurrLocale ? window.tzGetCurrLocale() : ({"INR":"en-IN","USD":"en-US","EUR":"de-DE","GBP":"en-GB","AED":"en-AE"}[localStorage.getItem("tz_currency_v1")||"INR"]||"en-IN")),{maximumFractionDigits:2}); }
  function jget(k,d){ try{ var v=localStorage.getItem(k); return v?JSON.parse(v):d; }catch(e){ return d; } }
  function todayIso(){ if(typeof today==="function") return today(); var d=new Date(); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); }

  var mainEl = document.querySelector("main");
  if(!mainEl) return;

  // ── 1. Inject Today Dashboard Strip + Guided Setup Checklist at top of <main> ──
  var setupDiv = document.createElement("div");
  setupDiv.id = "tzSetupGuide";
  setupDiv.style.display = "none";

  var todayDiv = document.createElement("div");
  todayDiv.id = "tzTodayStrip";
  todayDiv.innerHTML =
    '<div class="tz-td-top">' +
      '<div class="tz-td-kpi"><span id="tzLblTodayExp">Today\'s Spend</span><b id="tzTdExp" style="color:#fb7185">' + _cs9() + '0</b></div>' +
      '<div class="tz-td-kpi"><span id="tzLblTodaySales">Today\'s Sales</span><b id="tzTdSales" style="color:#34d399">' + _cs9() + '0</b></div>' +
      '<div class="tz-td-kpi"><span id="tzLblMonthNet">Month Net</span><b id="tzTdNet">' + _cs9() + '0</b></div>' +
      '<div class="tz-td-kpi"><span id="tzLblAlerts">Alerts</span><b id="tzTdAlerts" style="color:#fbbf24">0</b></div>' +
    '</div>' +
    '<div class="tz-td-acts">' +
      '<button type="button" class="btn sm" id="tzQaExp">+ Add Expense</button>' +
      '<button type="button" class="btn sec sm" id="tzQaBill">+ New Bill</button>' +
      '<button type="button" class="btn sec sm" id="tzQaScan">&#128247; Scan Photo</button>' +
    '</div>';

  mainEl.appendChild(todayDiv);
  mainEl.insertBefore(setupDiv, mainEl.firstChild);

  function goTab(t){
    var b = document.querySelector('nav button[data-t="' + t + '"]');
    if(b) b.click();
    syncBottomNav();
  }
  document.getElementById("tzQaExp").onclick = function(){ goTab("fin"); var el=document.getElementById("am2"); if(el) setTimeout(function(){ el.focus(); },120); };
  document.getElementById("tzQaBill").onclick = function(){ goTab("bill"); var nb=document.querySelector('[data-btab="new"]'); if(nb) nb.click(); };
  document.getElementById("tzQaScan").onclick = function(){ goTab("fin"); var sc=document.getElementById("scanPayBtn")||document.getElementById("scanInput"); if(sc) setTimeout(function(){ sc.scrollIntoView({behavior:"smooth",block:"center"}); },180); };

  // ── 2. Update Today KPIs + Low-Stock & Udhaar Alert Badges ──
  function refreshTodayAndAlerts(){
    var td = todayIso();
    var mo = td.slice(0,7);
    var tExp = 0, mInc = 0, mExp = 0;
    if(typeof mem !== "undefined" && Array.isArray(mem)){
      mem.forEach(function(r){
        var a = Number(r.a != null ? r.a : r.amt) || 0;
        var dt = String(r.d || r.date || "").slice(0, 10);
        var isInc = (r.t === "i" || r.type === "income");
        if(dt === td && !isInc) tExp += a;
        if(dt.indexOf(mo) === 0){ if(isInc) mInc += a; else mExp += a; }
      });
    }
    var tSales = 0;
    if(typeof invoices !== "undefined" && Array.isArray(invoices)){
      invoices.forEach(function(inv){
        if(String(inv.date || "").slice(0,10) === td){ tSales += Number(inv.total || inv.grand || 0); }
      });
    }
    var stock = jget("tz_stock_v1", []);
    var lowStock = 0;
    if(Array.isArray(stock)){
      stock.forEach(function(x){ var v = Number(x && x.qty); if(isFinite(v) && v >= 0 && v <= 5) lowStock++; });
    } else if(stock && typeof stock === "object"){
      Object.keys(stock).forEach(function(k){ var v = Number(stock[k]); if(isFinite(v) && v >= 0 && v <= 5) lowStock++; });
    }
    var udArr = jget("tz_udhaar_v1", []);
    var pendUd = Array.isArray(udArr) ? udArr.filter(function(u){ return !u.settled && !u.paid; }).length : 0;

    var eEl = document.getElementById("tzTdExp");
    var sEl = document.getElementById("tzTdSales");
    var nEl = document.getElementById("tzTdNet");
    var aEl = document.getElementById("tzTdAlerts");
    if(eEl) eEl.textContent = inrFmt(tExp);
    if(sEl) sEl.textContent = inrFmt(tSales);
    if(nEl){ var net = mInc - mExp; nEl.textContent = (net>=0?"+":"") + inrFmt(net); nEl.style.color = net>=0?"#34d399":"#fb7185"; }
    if(aEl) aEl.textContent = (lowStock + pendUd) > 0 ? (lowStock + " low · " + pendUd + " due") : "All clear";

    var fd = document.getElementById("tzBnFinDot");
    var bd = document.getElementById("tzBnBillDot");
    if(fd){ fd.textContent = pendUd; fd.style.display = pendUd > 0 ? "flex" : "none"; }
    if(bd){ bd.textContent = lowStock; bd.style.display = lowStock > 0 ? "flex" : "none"; }
  }

  // ── 3. Guided 1-Time Setup Checklist ──
  function _readJsonLS(k, fallback){
    try{ var raw = localStorage.getItem(k); return raw ? JSON.parse(raw) : fallback; }catch(e){ return fallback; }
  }
  function renderSetupGuide(){
    if(localStorage.getItem("tz_setup_dismissed") === "1"){ setupDiv.style.display = "none"; return; }
    var bObj = (typeof biz !== "undefined" && biz) ? biz : _readJsonLS("ssr_biz_profile_v2", {});
    var cArr = (typeof catalog !== "undefined" && Array.isArray(catalog)) ? catalog : _readJsonLS("ssr_biz_catalog_v1", []);
    var iArr = (typeof invoices !== "undefined" && Array.isArray(invoices)) ? invoices : _readJsonLS("ssr_invoices_v2", []);
    var hasBiz = !!(bObj && (((bObj.name || "").trim()) || ((bObj.upiId || "").trim())));
    var hasCat = Array.isArray(cArr) && cArr.length > 0;
    var hasInv = Array.isArray(iArr) && iArr.length > 0;
    // Hide the whole Quick Setup guide once the user has already used ANY of these
    if(hasBiz || hasCat || hasInv){
      localStorage.setItem("tz_setup_dismissed", "1");
      setupDiv.style.display = "none";
      return;
    }
    var doneCnt = 0;
    setupDiv.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">' +
        '<b style="font-size:13px">&#128640; Quick Setup (' + doneCnt + '/3)</b>' +
        '<button type="button" id="tzSgDismiss" style="background:none;border:0;color:#94a3b8;font-size:11.5px;cursor:pointer">Dismiss</button>' +
      '</div>' +
      '<div class="tz-sg-row"><span>1. Add Shop Name &amp; UPI ID</span><button type="button" class="btn sec sm" id="tzSg1">Open</button></div>' +
      '<div class="tz-sg-row"><span>2. Load Starter Pack / Add Products</span><button type="button" class="btn sec sm" id="tzSg2">Open</button></div>' +
      '<div class="tz-sg-row"><span>3. Create Your First Bill</span><button type="button" class="btn sec sm" id="tzSg3">Open</button></div>';
    setupDiv.style.display = "block";
    document.getElementById("tzSgDismiss").onclick = function(){ localStorage.setItem("tz_setup_dismissed","1"); setupDiv.style.display="none"; };
    document.getElementById("tzSg1").onclick = function(){ goTab("bill"); var t=document.querySelector('[data-btab="setup"]'); if(t) t.click(); };
    document.getElementById("tzSg2").onclick = function(){ goTab("bill"); var t=document.querySelector('[data-btab="setup"]'); if(t) t.click(); setTimeout(function(){ var p=document.querySelector('[data-ctool="packs"]'); if(p) p.click(); },120); };
    document.getElementById("tzSg3").onclick = function(){ goTab("bill"); var t=document.querySelector('[data-btab="new"]'); if(t) t.click(); };
  }

  // ── 4. Mobile Bottom Navigation Bar ──
  var bn = document.getElementById("tzBottomNav");
  function syncBottomNav(){
    if(!bn) return;
    var activeSide = document.querySelector("nav button[data-t].on, nav button[data-t].active");
    var cur = activeSide ? activeSide.dataset.t : "";
    bn.querySelectorAll("button[data-bt]").forEach(function(b){
      b.classList.toggle("active", b.dataset.bt === cur);
    });
  }
  bn.querySelectorAll("button[data-bt]").forEach(function(b){
    b.onclick = function(){ goTab(b.dataset.bt); };
  });
  document.querySelectorAll("nav button[data-t]").forEach(function(b){
    b.addEventListener("click", function(){ setTimeout(syncBottomNav, 40); });
  });

  // ── 5. Simple Mode (Focus Filter) ──
  var modeSel = document.getElementById("tzModeSel");
  var MODE_MAP = {
    all:     ["sug","calc","fin","bill","rep"],
    billing: ["bill","fin","rep"],
    money:   ["fin","rep"],
    trading: ["sug","calc","fin","rep"]
  };
  function applyFocusMode(mode){
    var allowed = MODE_MAP[mode] || MODE_MAP.all;
    document.querySelectorAll("nav button[data-t]").forEach(function(b){
      b.style.display = allowed.indexOf(b.dataset.t) !== -1 ? "" : "none";
    });
    if(bn) bn.querySelectorAll("button[data-bt]").forEach(function(b){
      b.style.display = allowed.indexOf(b.dataset.bt) !== -1 ? "flex" : "none";
    });
    var active = document.querySelector("nav button[data-t].active");
    if(active && allowed.indexOf(active.dataset.t) === -1){ goTab(allowed[0]); }
    if(modeSel && modeSel.value !== mode) modeSel.value = mode;
  }
  if(modeSel){
    applyFocusMode(localStorage.getItem("tz_focus_mode_v1") || "all");
    modeSel.onchange = function(){
      localStorage.setItem("tz_focus_mode_v1", modeSel.value);
      applyFocusMode(modeSel.value);
    };
  }

  // ── 6. Compact Icon-Grid Quick Tools Bar in Money Tracker ──
  var finSec = document.getElementById("fin");
  var rulesDet = document.getElementById("tzRulesDetails");
  if(finSec && rulesDet && !document.getElementById("tzFinQuickBar")){
    var tools = [
      { id:"tzBudgetDetails", lbl:"Budgets" },
      { id:"tzRecurDetails", lbl:"Recurring" },
      { id:"tzGoalsDetails", lbl:"Goals" },
      { id:"tzUdhaarDetails", lbl:"Udhaar" },
      { id:"tzRulesDetails", lbl:"Rules" }
    ].filter(function(t){ return !!document.getElementById(t.id); });
    if(tools.length){
      var qb = document.createElement("div");
      qb.id = "tzFinQuickBar";
      qb.innerHTML = tools.map(function(t){ return '<button type="button" class="tz-fq-btn" data-fq="'+t.id+'">'+t.lbl+'</button>'; }).join("");
      rulesDet.parentNode.insertBefore(qb, rulesDet);
      qb.querySelectorAll(".tz-fq-btn").forEach(function(b){
        b.onclick = function(){
          var targetId = b.dataset.fq;
          var tgtEl = document.getElementById(targetId);
          var isOpening = !(tgtEl && tgtEl.open && !tgtEl.classList.contains("tzv7-hide"));
          var budEl = document.getElementById("tzBudgetDetails");
          var planRow = (budEl && budEl.parentNode && budEl.parentNode.classList && budEl.parentNode.classList.contains("grid-2")) ? budEl.parentNode : null;

          tools.forEach(function(t){
            var el = document.getElementById(t.id);
            if(!el) return;
            var show = (t.id === targetId && isOpening);
            el.open = show;
            el.classList.toggle("tzv7-hide", !show);
          });
          if(planRow){
            var needPlanRow = isOpening && (targetId === "tzBudgetDetails" || targetId === "tzRecurDetails");
            planRow.classList.toggle("tzv7-hide", !needPlanRow);
          }
          qb.querySelectorAll(".tz-fq-btn").forEach(function(x){
            var d = document.getElementById(x.dataset.fq);
            x.classList.toggle("active", !!(d && d.open && !d.classList.contains("tzv7-hide")));
          });
          if(tgtEl && isOpening) tgtEl.scrollIntoView({ behavior:"smooth", block:"nearest" });
        };
      });
    }
  }

  // ── 7. Auto-Save New Items to Catalog While Billing ──
  var saveInvBtn = document.getElementById("saveInv");
  if(saveInvBtn){
    saveInvBtn.addEventListener("click", function(){
      var cb = document.getElementById("tzAutoSaveCat");
      if(!cb || !cb.checked) return;
      if(typeof draftItems === "undefined" || !Array.isArray(draftItems) || typeof catalog === "undefined" || !Array.isArray(catalog)) return;
      var ex = {};
      catalog.forEach(function(c){ ex[String(c.name||"").trim().toLowerCase()] = true; });
      var gstVal = Number((document.getElementById("gstRate")||{}).value) || 0;
      var added = [];
      draftItems.forEach(function(it, idx){
        var nm = String(it.desc || "").trim();
        var rt = Number(it.rate) || 0;
        if(nm && rt > 0 && !ex[nm.toLowerCase()]){
          ex[nm.toLowerCase()] = true;
          var row = { id: Date.now() + idx, name: nm, price: rt, gst: gstVal };
          catalog.unshift(row);
          added.push(row);
        }
      });
      if(added.length){
        if(typeof saveCatalog === "function") saveCatalog();
        if(typeof renderCatalog === "function") renderCatalog();
        if(typeof EMAIL_KEY !== "undefined" && typeof sb !== "undefined" && sb){
          var em = localStorage.getItem(EMAIL_KEY);
          if(em){
            sb.from("business_items").upsert(added.map(function(r){ return { id:r.id, user_email:em, item_name:r.name, unit_price:r.price, default_gst:r.gst }; })).then(function(){}, function(){});
          }
        }
      }
    }, true);
  }

  // ── 8. Barcode / QR Scanner Modal for Billing ──
  var bcBtn = document.getElementById("tzBarcodeBtn");
  var bcModal = document.getElementById("tzBarcodeModal");
  var bcVideo = document.getElementById("tzBcVideo");
  var bcStatus = document.getElementById("tzBcStatus");
  var bcManual = document.getElementById("tzBcManual");
  var bcStream = null, bcTimer = null;

  function stopBarcode(){
    clearInterval(bcTimer); bcTimer = null;
    if(bcStream){ bcStream.getTracks().forEach(function(t){ t.stop(); }); bcStream = null; }
    if(bcModal) bcModal.style.display = "none";
  }
  function addByCode(code){
    var q = String(code || "").trim().toLowerCase();
    if(!q) return false;
    var match = (typeof catalog !== "undefined" && Array.isArray(catalog)) ? catalog.find(function(it){
      return String(it.id) === q || String(it.name||"").toLowerCase().indexOf(q) !== -1;
    }) : null;
    if(match && typeof addCatalogItemToDraft === "function"){
      addCatalogItemToDraft(match);
      stopBarcode();
      return true;
    }
    if(typeof draftItems !== "undefined"){
      draftItems.push({ desc: code, qty: 1, rate: 0 });
      if(typeof renderBillItems === "function") renderBillItems();
      stopBarcode();
      return true;
    }
    return false;
  }
  if(bcBtn && bcModal){
    bcBtn.onclick = async function(){
      bcModal.style.display = "flex";
      bcManual.value = "";
      if(!("BarcodeDetector" in window)){
        bcStatus.textContent = "Live camera barcode scan is best in Chrome/Edge on Android. You can type or paste the code below.";
        return;
      }
      try{
        bcStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        bcVideo.srcObject = bcStream;
        await bcVideo.play();
        bcStatus.textContent = "Scanning... hold barcode steady inside the frame.";
        var det = new BarcodeDetector({ formats: ["ean_13","ean_8","code_128","code_39","qr_code","upc_a"] });
        bcTimer = setInterval(async function(){
          try{
            var res = await det.detect(bcVideo);
            if(res && res.length && res[0].rawValue){
              addByCode(res[0].rawValue);
            }
          }catch(e){}
        }, 450);
      }catch(e){
        bcStatus.textContent = "Camera access denied or unavailable. Type the code below instead.";
      }
    };
    document.getElementById("tzBcClose").onclick = stopBarcode;
    document.getElementById("tzBcManualAdd").onclick = function(){ addByCode(bcManual.value); };
    bcManual.addEventListener("keydown", function(e){ if(e.key==="Enter") addByCode(bcManual.value); });
  }

  // ── 9. Day-End Z-Report (Daily Shop Closing) ──
  var zBtn = document.getElementById("tzZReportBtn");
  var zModal = document.getElementById("tzZModal");
  var zBody = document.getElementById("tzZBody");
  if(zBtn && zModal){
    zBtn.onclick = function(){
      var td = todayIso();
      var list = (typeof invoices !== "undefined" && Array.isArray(invoices)) ? invoices.filter(function(x){ return String(x.date||"").slice(0,10) === td; }) : [];
      var byMode = {}, total = 0;
      list.forEach(function(inv){
        var amt = Number(inv.total || inv.grand || 0);
        total += amt;
        var pm = String(inv.payMethod || "Other");
        byMode[pm] = (byMode[pm] || 0) + amt;
      });
      var modeRows = Object.keys(byMode).map(function(k){ return '<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px dashed rgba(148,163,184,0.2)"><span>'+escH(k)+'</span><b>'+inrFmt(byMode[k])+'</b></div>'; }).join("");
      zBody.innerHTML =
        '<div style="color:#94a3b8;font-size:12px;margin-bottom:8px">Closing Date: <b>'+td+'</b></div>' +
        '<div style="display:flex;justify-content:space-between;padding:6px 0"><span>Total Bills Created</span><b>'+list.length+'</b></div>' +
        (modeRows || '<div class="mu" style="padding:8px 0">No bills recorded today yet.</div>') +
        '<div style="display:flex;justify-content:space-between;padding:10px 0 2px;font-size:16px;font-weight:900;border-top:2px solid rgba(148,163,184,0.4);margin-top:8px"><span>TOTAL SALES</span><span style="color:#34d399">'+inrFmt(total)+'</span></div>';
      zModal.style.display = "flex";
    };
    document.getElementById("tzZClose").onclick = function(){ zModal.style.display = "none"; };
    document.getElementById("tzZPrint").onclick = function(){
      var w = window.open("","_blank","width=360,height=520");
      if(!w) return;
      w.document.write('<!DOCTYPE html><html><head><meta charset="utf-8"><title>Day-End Z-Report</title><style>body{font-family:monospace;padding:14px;color:#000}h2{margin:0 0 8px;text-align:center}</style></head><body><h2>Day-End Z-Report</h2>'+zBody.innerHTML+'<script>window.print();<\/script></body></html>');
      w.document.close();
    };
  }

  // ── 10. GST Summary / CA Export (#tzGstExportBtn) ──
  var gstBtn = document.getElementById("tzGstExportBtn");
  var gstBox = document.getElementById("tzGstBox");
  if(gstBtn && gstBox){
    gstBtn.onclick = function(){
      var mo = (document.getElementById("mo") ? document.getElementById("mo").value : "") || todayIso().slice(0,7);
      var rows = (typeof invoices !== "undefined" && Array.isArray(invoices)) ? invoices.filter(function(inv){ return String(inv.date||"").indexOf(mo) === 0; }) : [];
      var taxable = 0, totalGst = 0, grand = 0;
      rows.forEach(function(inv){
        var sub = Number(inv.sub || inv.subtotal || inv.total || 0);
        var tax = Number(inv.tax || inv.gstAmt || 0);
        var gr = Number(inv.total || inv.grand || (sub + tax));
        if(!tax && inv.gstPct){ tax = sub * Number(inv.gstPct) / 100; }
        taxable += Math.max(0, gr - tax);
        totalGst += tax;
        grand += gr;
      });
      var half = totalGst / 2;
      gstBox.classList.remove("hide");
      gstBox.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><b>&#128209; GST / CA Summary ('+escH(mo)+')</b><button type="button" class="btn sm ok" id="tzGstDlCsv">Download CSV</button></div>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px;font-size:12.5px">' +
          '<div><span class="mu">Invoices</span><br><b>'+rows.length+'</b></div>' +
          '<div><span class="mu">Taxable Sales</span><br><b>'+inrFmt(taxable)+'</b></div>' +
          '<div><span class="mu">CGST</span><br><b>'+inrFmt(half)+'</b></div>' +
          '<div><span class="mu">SGST</span><br><b>'+inrFmt(half)+'</b></div>' +
          '<div><span class="mu">Total Revenue</span><br><b style="color:#34d399">'+inrFmt(grand)+'</b></div>' +
        '</div>';
      document.getElementById("tzGstDlCsv").onclick = function(){
        var csv = "Invoice No,Date,Customer,GSTIN/Phone,Taxable Value,CGST,SGST,Total\n";
        rows.forEach(function(inv){
          var gr = Number(inv.total || inv.grand || 0);
          var tax = Number(inv.tax || inv.gstAmt || 0);
          var tx = Math.max(0, gr - tax);
          csv += [inv.invNo||"", inv.date||"", '"'+(inv.customer||"").replace(/"/g,'""')+'"', inv.cPhone||"", tx.toFixed(2), (tax/2).toFixed(2), (tax/2).toFixed(2), gr.toFixed(2)].join(",") + "\n";
        });
        var blob = new Blob([csv], { type:"text/csv" });
        var a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "trackosh-gst-" + mo + ".csv";
        document.body.appendChild(a); a.click(); a.remove();
      };
    };
  }

  // ── 11. Desktop Billing Keyboard Shortcuts (F2 / F4 / F8 / Ctrl+S) ──
  document.addEventListener("keydown", function(e){
    if(e.key === "F2"){
      e.preventDefault();
      goTab("bill");
      var nb = document.querySelector('[data-btab="new"]'); if(nb) nb.click();
      var cn = document.getElementById("cName"); if(cn) cn.focus();
    } else if(e.key === "F4"){
      e.preventDefault();
      var descs = document.querySelectorAll('#billItems input[data-f="desc"]');
      if(descs.length){ var last = descs[descs.length - 1]; last.focus(); last.click(); }
    } else if(e.key === "F8"){
      e.preventDefault();
      var tb = document.getElementById("tzThermalBtn"); if(tb) tb.click();
    } else if((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s"){
      var billSec = document.getElementById("bill");
      if(billSec && !billSec.classList.contains("hide")){
        e.preventDefault();
        var sbBtn = document.getElementById("saveInv"); if(sbBtn) sbBtn.click();
      }
    }
  });

  // ── 12. Expanded EN / తెలుగు / हिन्दी labels ──
  var EXTRA_I18N = {
    en: { tExp:"Today's Spend", tSales:"Today's Sales", tNet:"Month Net", tAl:"Alerts", qExp:"+ Add Expense", qBill:"+ New Bill", qScan:"Scan Photo", bSave:"Save Bill", bPdf:"Print / PDF", bTh:"Thermal", bWa:"Send on WhatsApp", bn:{sug:"Stocks",calc:"Calc",fin:"Money",bill:"Bill",rep:"Report"} },
    te: { tExp:"నేటి ఖర్చు", tSales:"నేటి అమ్మకాలు", tNet:"నెల నికర", tAl:"హెచ్చరికలు", qExp:"+ ఖర్చు జోడించు", qBill:"+ కొత్త బిల్లు", qScan:"ఫోటో స్కాన్", bSave:"బిల్లు సేవ్", bPdf:"ప్రింట్ / PDF", bTh:"థర్మల్", bWa:"WhatsApp లో పంపు", bn:{sug:"స్టాక్స్",calc:"కాల్క్",fin:"మనీ",bill:"బిల్లు",rep:"రిపోర్ట్"} },
    hi: { tExp:"आज का खर्च", tSales:"आज की बिक्री", tNet:"मासिक शुद्ध", tAl:"अलर्ट", qExp:"+ खर्च जोड़ें", qBill:"+ नया बिल", qScan:"फोटो स्कैन", bSave:"बिल सेव करें", bPdf:"प्रिंट / PDF", bTh:"थर्मल", bWa:"WhatsApp भेजें", bn:{sug:"स्टॉक",calc:"कैलक",fin:"मनी",bill:"बिल",rep:"रिपोर्ट"} }
  };
  function applyExtraLang(lang){
    var d = EXTRA_I18N[lang] || EXTRA_I18N.en;
    function setT(id, txt){ var el = document.getElementById(id); if(el) el.textContent = txt; }
    setT("tzLblTodayExp", d.tExp); setT("tzLblTodaySales", d.tSales); setT("tzLblMonthNet", d.tNet); setT("tzLblAlerts", d.tAl);
    setT("tzQaExp", d.qExp); setT("tzQaBill", d.qBill); setT("tzQaScan", "📷 " + d.qScan);
    setT("saveInv", d.bSave); setT("previewInv", d.bPdf); setT("tzThermalBtn", "🧾 " + d.bTh); setT("waSendInv", d.bWa);
    bn.querySelectorAll("button[data-bt]").forEach(function(b){
      var lb = b.querySelector(".bn-lb");
      if(lb && d.bn[b.dataset.bt]) lb.textContent = d.bn[b.dataset.bt];
    });
  }
  var langSel = document.getElementById("tzLangSel");
  if(langSel){
    applyExtraLang(localStorage.getItem("tz_lang_v1") || "en");
    langSel.addEventListener("change", function(){ applyExtraLang(langSel.value); });
  }

  // ── 13. Non-Blocking Undo Toast Helper (available globally via window.tzShowUndo) ──
  var undoTimer = null, undoCb = null;
  window.tzShowUndo = function(msg, onUndo){
    var toast = document.getElementById("tzUndoToast");
    var txt = document.getElementById("tzUndoText");
    if(!toast || !txt) return;
    txt.textContent = msg || "Item deleted";
    undoCb = typeof onUndo === "function" ? onUndo : null;
    toast.style.display = "flex";
    clearTimeout(undoTimer);
    undoTimer = setTimeout(function(){ toast.style.display = "none"; undoCb = null; }, 6000);
  };
  document.getElementById("tzUndoBtn").onclick = function(){
    var toast = document.getElementById("tzUndoToast");
    if(undoCb) undoCb();
    toast.style.display = "none";
    undoCb = null;
  };
  // Hook bill row delete button for instant Undo
  var billItemsEl = document.getElementById("billItems");
  if(billItemsEl){
    billItemsEl.addEventListener("click", function(e){
      var del = e.target.closest("button[data-del]");
      if(!del || typeof draftItems === "undefined") return;
      var idx = +del.dataset.del;
      var snap = draftItems[idx] ? Object.assign({}, draftItems[idx]) : null;
      if(snap && (snap.desc || Number(snap.rate) > 0)){
        window.tzShowUndo("Removed '" + (snap.desc || "item") + "'", function(){
          draftItems.splice(Math.min(idx, draftItems.length), 0, snap);
          if(typeof renderBillItems === "function") renderBillItems();
        });
      }
    }, true);
  }


  // ── 14. Top-Right Settings Panel & First-Time Role Onboarding ──
  var setModal = document.getElementById("tzSettingsModal");
  var setBtn = document.getElementById("tzSettingsBtn");
  var sideSetBtn = document.getElementById("tzSideSettingsBtn");
  var setClose = document.getElementById("tzSettingsClose");
  var emailFb = document.getElementById("tzEmailFallback");
  var uPill = document.getElementById("userPill");
  var uLbl = document.getElementById("userEmailLabel");

  function openSettings(){
    if(!setModal) return;
    if(emailFb && uPill && uLbl){
      var em = (uLbl.textContent || "").trim();
      emailFb.style.display = em ? "none" : "block";
      if(em) uPill.classList.remove("hide");
    }
    setModal.style.display = "flex";
  }
  function closeSettings(){ if(setModal) setModal.style.display = "none"; }
  if(setBtn) setBtn.onclick = openSettings;
  if(sideSetBtn) sideSetBtn.onclick = openSettings;
  if(setClose) setClose.onclick = closeSettings;
  if(setModal) setModal.addEventListener("click", function(e){ if(e.target === setModal) closeSettings(); });

  var wModal = document.getElementById("tzWelcomeModal");
  function showWelcome(){ if(wModal) wModal.style.display = "flex"; }
  function pickRole(role){
    try{
      localStorage.setItem("tz_user_role_v1", role);
      localStorage.setItem("tz_focus_mode_v1", role);
    }catch(e){}
    applyFocusMode(role);
    var first = (MODE_MAP[role] || MODE_MAP.all)[0];
    if(first) goTab(first);
    if(wModal) wModal.style.display = "none";
  }
  if(wModal){
    wModal.querySelectorAll("[data-role]").forEach(function(b){
      b.onclick = function(){ pickRole(b.dataset.role); };
    });
    // Login / Account Creation comes FIRST — Welcome popup triggers only AFTER user signs in!
  }
  var reopenW = document.getElementById("tzReopenWelcome");
  if(reopenW) reopenW.onclick = function(){ closeSettings(); showWelcome(); };

  // Initial + periodic refresh
  syncBottomNav();
  refreshTodayAndAlerts();
  renderSetupGuide();
  setTimeout(renderSetupGuide, 1500);
  setTimeout(renderSetupGuide, 4000);
  setInterval(refreshTodayAndAlerts, 4000);
})();
// ---- Supabase Config (Publishable key — safe for browser with RLS)
var SUPABASE_URL = "https://zncyqvbblwbdnwodtbod.supabase.co";
var SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpuY3lxdmJibHdiZG53b2R0Ym9kIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc4MDIwMzIsImV4cCI6MjExMzM3ODAzMn0.FIyZ34WqfuRF9EfFVtv8v-Bn-B3Sm8si4f1--CKe8ew";
var EMAIL_KEY = "tmm_user_email";
var OWNER_EMAILS_UI = ["tradezentrade@gmail.com", "sangireddyshashankr@gmail.com"];
var PLAN_CACHE_KEY = "tz_plan_cache_v1";
var _trialFetchedOnce = false;
function _isOwnerEmail(em){ return OWNER_EMAILS_UI.indexOf(String(em || "").trim().toLowerCase()) !== -1; }
function _loadCachedPlan(em){
  try {
    var o = JSON.parse(localStorage.getItem(PLAN_CACHE_KEY) || "null");
    if(o && o.email === String(em || "").trim().toLowerCase()) return o;
  } catch(e){}
  return null;
}
function _saveCachedPlan(em, plan, paidUntil, startISO){
  try {
    localStorage.setItem(PLAN_CACHE_KEY, JSON.stringify({
      email: String(em || "").trim().toLowerCase(),
      plan: String(plan || "trial").toLowerCase(),
      paidUntil: paidUntil || null,
      startISO: startISO || null
    }));
  } catch(e){}
}
var TRIAL_KEY = "ssr_trial_started_at";
var TRIAL_DAYS = 90; // 3 months free use

// Fixed ₹399 Razorpay Payment Page
var UPGRADE_URL = "https://rzp.io/rzp/ynigHx9f";
var PLAN_LINKS = { trader: "https://rzp.io/rzp/Qx4T7dTE", business: "https://rzp.io/rzp/WakD6Ew", pro: "https://rzp.io/rzp/ynigHx9f" };
var YEARLY_FEE_LABEL = "₹399 / year";

var sb = null;
try { sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY); } catch(e) {}

// ---- Helpers
var $ = function(i){ return document.getElementById(i); };
var fmt = function(n){ return "₹" + Math.round(Number(n) || 0).toLocaleString("en-IN"); };
var f2 = function(n){ return (Math.round((Number(n) || 0) * 100) / 100).toFixed(2); };
var fmt2 = function(n){ return "₹" + (Number(n) || 0).toLocaleString("en-IN", { minimumFractionDigits:2, maximumFractionDigits:2 }); };
var today = function(){ var d = new Date(); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); };
function esc(s){ return String(s == null ? "" : s).replace(/[&<>"]/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]; }); }
function toast(msg){
  var el = $("toast"); if(!el) return; el.textContent = msg; el.classList.add("show");
  clearTimeout(window._tT); window._tT = setTimeout(function(){ el.classList.remove("show"); }, 2700);
}

// ---- Theme Toggle
(function(){
  var saved = localStorage.getItem("ssr_theme");
  if(saved) document.documentElement.setAttribute("data-theme", saved);
  $("themeBtn").onclick = function(){
    var cur = document.documentElement.getAttribute("data-theme");
    var isDark = cur === "dark" || (!cur && window.matchMedia("(prefers-color-scheme:dark)").matches);
    var next = isDark ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("ssr_theme", next);
  };
})();

// ---- Go Premium Modal (available anytime for non-Pro users)
function openPremiumModal(){
  var em = localStorage.getItem(EMAIL_KEY) || "";
  var note = $("premEmailNote");
  if(note){
    note.innerHTML = em
      ? 'Account: <strong>' + esc(em) + '</strong>'
      : 'Sign in with your email first so we can link your payment.';
  }
  var tNote = $("premTrialNote");
  if(tNote){
    if(trialState.paidActive){
      var pLabel = trialState.plan === "trader" ? "Trackosh Trader" : (trialState.plan === "business" ? "Trackosh Business" : "Trackosh Pro");
      tNote.textContent = "Current active plan: " + pLabel + " — upgrade to Trackosh Pro anytime for everything.";
    } else if(trialState.expired){
      tNote.textContent = "Your 3-month free trial has ended — pick a pack below to keep going.";
    } else {
      tNote.textContent = "You have " + trialState.daysLeft + " day" + (trialState.daysLeft === 1 ? "" : "s") + " left in your 3-month free trial — pick a pack anytime.";
    }
  }
  if($("premPayTrader") && typeof PLAN_LINKS === "object") $("premPayTrader").href = PLAN_LINKS.trader;
  if($("premPayBusiness") && typeof PLAN_LINKS === "object") $("premPayBusiness").href = PLAN_LINKS.business;
  if($("premPayLink") && UPGRADE_URL) $("premPayLink").href = UPGRADE_URL;
  var modal = $("premiumModal");
  if(modal) modal.style.display = "flex";
}

function maybeAutoShowPremiumPopup(){
  return; // Disabled startup payment popup per owner request
  var em = String(activeAuthEmail || localStorage.getItem(EMAIL_KEY) || "").trim().toLowerCase();
  if(!em || _isOwnerEmail(em)) return;
  if(!_trialFetchedOnce) return; // Never nag before Supabase confirms the user's real plan
  var pl = String(trialState.plan || "trial").toLowerCase();
  if(trialState.paidActive || trialState.expired || pl === "pro" || pl === "trader" || pl === "business") return;
  if(sessionStorage.getItem("ssr_prem_popup_shown")) return;
  if($("emailGate") && $("emailGate").style.display === "flex") return;
  sessionStorage.setItem("ssr_prem_popup_shown", "1");
  openPremiumModal();
}
if($("goPremiumBtn")) $("goPremiumBtn").onclick = openPremiumModal;
if($("premCloseBtn")) $("premCloseBtn").onclick = function(){ $("premiumModal").style.display = "none"; };
if($("premFreeBtn")) $("premFreeBtn").onclick = function(){ $("premiumModal").style.display = "none"; if(typeof switchTab === "function") switchTab("fin"); };
if($("premiumModal")) $("premiumModal").addEventListener("click", function(e){
  if(e.target === $("premiumModal")) $("premiumModal").style.display = "none";
});

// ---- 3-Month Trial & Paywall Engine
var trialState = { startISO: null, plan: "trial", paidUntil: null, daysLeft: TRIAL_DAYS, expired: false };

function computeTrial(){
  var em = String(activeAuthEmail || localStorage.getItem(EMAIL_KEY) || "").trim().toLowerCase();
  if(_isOwnerEmail(em)){
    trialState.plan = "pro";
    trialState.paidUntil = null;
    trialState.daysLeft = 9999;
    trialState.paidActive = true;
    trialState.hasTrader = true;
    trialState.hasBusiness = true;
    trialState.hasReport = true;
    trialState.expired = false;
    var pm = $("premiumModal"); if(pm) pm.style.display = "none";
    renderTrialUI();
    return;
  }
  var startISO = trialState.startISO || localStorage.getItem(TRIAL_KEY);
  if(!startISO){
    startISO = new Date().toISOString();
    localStorage.setItem(TRIAL_KEY, startISO);
  }
  trialState.startISO = startISO;
  var now = Date.now();
  var pl = String(trialState.plan || "trial").toLowerCase();
  var isPaidPlan = (pl === "pro" || pl === "trader" || pl === "business");
  var paidActive = isPaidPlan && (!trialState.paidUntil || new Date(trialState.paidUntil).getTime() > now);
  var elapsedDays = Math.floor((now - new Date(startISO).getTime()) / (1000 * 60 * 60 * 24));
  var left = Math.max(0, TRIAL_DAYS - elapsedDays);
  trialState.daysLeft = left;
  trialState.paidActive = paidActive;
  trialState.hasTrader = (left > 0) || (paidActive && (pl === "pro" || pl === "trader"));
  trialState.hasBusiness = (left > 0) || (paidActive && (pl === "pro" || pl === "business"));
  trialState.hasReport = (left > 0) || (paidActive && pl === "pro");
  trialState.expired = !paidActive && left <= 0;
  if(paidActive){ var pm2 = $("premiumModal"); if(pm2) pm2.style.display = "none"; }
  renderTrialUI();
}

function buildPaywallHTML(featureName, reqPack){
  var packName = reqPack === "trader" ? "Trackosh Trader" : (reqPack === "business" ? "Trackosh Business" : "Trackosh Pro");
  var packPrice = reqPack === "trader" ? "&#8377;149 / year" : (reqPack === "business" ? "&#8377;299 / year" : "&#8377;399 / year");
  return '<span class="badge wn">3-Month Free Trial Ended</span>'+
    '<h2>Unlock '+esc(featureName)+'</h2>'+
    '<p>Money Tracker remains free forever. Choose <strong>'+packName+'</strong> or bundle everything inside <strong>Trackosh Pro</strong>.</p>'+
    '<div class="plan-grid" style="max-width:360px">'+
      '<div class="plan-box featured" style="text-align:center"><div class="badge wn">Recommended Pack</div><div style="margin-top:8px;font-weight:800;font-size:17px">'+packName+'</div><div class="plan-price" style="display:block;margin:6px 0">'+packPrice+'</div><div class="mu" style="font-size:12px">Or get all Trader + Business + Report tools in Trackosh Pro (&#8377;399/year)</div></div>'+
    '</div>'+
    '<div class="btn-row" style="justify-content:center">'+
      '<button type="button" class="btn" onclick="openPremiumModal()">View All Packs &amp; Upgrade</button>'+
      '<button type="button" class="btn sec" onclick="switchTab(\'fin\')">Go to Free Money Tracker</button>'+
    '</div>';
}

function renderTrialUI(){
  var topB = $("trialTopBadge"), sugB = $("sugTrialBadge"), calcB = $("calcTrialBadge"), billB = $("billTrialBadge"), repB = $("repTrialBadge");
  var pl = String(trialState.plan || "trial").toLowerCase();
  var paidLbl = pl === "trader" ? "★ Trader" : (pl === "business" ? "★ Business" : "★ Pro");
  if(trialState.paidActive){
    topB.textContent = paidLbl; topB.className = "badge wn";
  } else if(trialState.expired){
    topB.textContent = "Free Plan"; topB.className = "badge rd";
  } else {
    var txt = "Free Trial: " + trialState.daysLeft + " day" + (trialState.daysLeft === 1 ? "" : "s") + " left";
    topB.textContent = txt; topB.className = trialState.daysLeft <= 14 ? "badge wn" : "badge gr";
  }
  function setFeatBadge(el, hasAccess, lockText){
    if(!el) return;
    if(trialState.paidActive && hasAccess){ el.textContent = paidLbl; el.className = "badge wn"; }
    else if(!hasAccess){ el.textContent = lockText; el.className = "badge rd"; }
    else { el.textContent = "Free Trial: " + trialState.daysLeft + "d left"; el.className = trialState.daysLeft <= 14 ? "badge wn" : "badge gr"; }
  }
  setFeatBadge(sugB, trialState.hasTrader, "Trader / Pro");
  setFeatBadge(calcB, trialState.hasTrader, "Trader / Pro");
  setFeatBadge(billB, trialState.hasBusiness, "Business / Pro");
  setFeatBadge(repB, trialState.hasReport, "Pro Pack");

  topB.classList.remove("hide");
  var premBtn = $("goPremiumBtn");
  if(premBtn){
    premBtn.classList.toggle("hide", !!trialState.paidActive);
    premBtn.innerHTML = "&#9733; View Plans";
  }

  $("sugPaywall").innerHTML = buildPaywallHTML("Intraday Trade Suggestions", "trader");
  if($("calcPaywall")) $("calcPaywall").innerHTML = buildPaywallHTML("Position & Stop-Loss Calculator", "trader");
  $("billPaywall").innerHTML = buildPaywallHTML("Business Billing & GST Invoices", "business");
  if($("repPaywall")) $("repPaywall").innerHTML = buildPaywallHTML("Monthly Expenditure Report", "pro");

  $("sugPaywall").classList.toggle("hide", trialState.hasTrader);
  $("sugContent").classList.toggle("hide", !trialState.hasTrader);
  if($("calcPaywall")) $("calcPaywall").classList.toggle("hide", trialState.hasTrader);
  if($("calcContent")) $("calcContent").classList.toggle("hide", !trialState.hasTrader);
  $("billPaywall").classList.toggle("hide", trialState.hasBusiness);
  $("billContent").classList.toggle("hide", !trialState.hasBusiness);
  if($("repPaywall")) $("repPaywall").classList.toggle("hide", trialState.hasReport);
  if($("repContent")) $("repContent").classList.toggle("hide", !trialState.hasReport);
}

async function fetchTrialFromSupabase(email){
  var em = String(email || "").trim().toLowerCase();
  if(!em) return;
  if(_isOwnerEmail(em)){
    _trialFetchedOnce = true;
    computeTrial();
    return;
  }
  var cached = _loadCachedPlan(em);
  if(cached){
    if(cached.startISO) trialState.startISO = cached.startISO;
    trialState.plan = cached.plan || "trial";
    trialState.paidUntil = cached.paidUntil || null;
    computeTrial();
  }
  if(!sb) return;
  try {
    var res = await sb.from("user_emails").select("trial_started_at,plan,paid_until").eq("email", em).maybeSingle();
    if(!res.error){
      _trialFetchedOnce = true;
      if(res.data){
        if(res.data.trial_started_at){
          trialState.startISO = res.data.trial_started_at;
          localStorage.setItem(TRIAL_KEY, res.data.trial_started_at);
        } else {
          var _bfIso = trialState.startISO || localStorage.getItem(TRIAL_KEY) || new Date().toISOString();
          trialState.startISO = _bfIso;
          localStorage.setItem(TRIAL_KEY, _bfIso);
          try { await sb.from("user_emails").update({ trial_started_at: _bfIso }).eq("email", em); } catch(_){}
        }
        trialState.plan = res.data.plan || "trial";
        trialState.paidUntil = res.data.paid_until || null;
        _saveCachedPlan(em, trialState.plan, trialState.paidUntil, trialState.startISO);
      } else {
        var _newIso = localStorage.getItem(TRIAL_KEY) || new Date().toISOString();
        trialState.startISO = _newIso;
        trialState.plan = "trial";
        trialState.paidUntil = null;
        localStorage.setItem(TRIAL_KEY, _newIso);
        try {
          await sb.from("user_emails").upsert(
            { email: em, plan: "trial", trial_started_at: _newIso },
            { onConflict: "email", ignoreDuplicates: true }
          );
        } catch(_){}
        _saveCachedPlan(em, trialState.plan, trialState.paidUntil, trialState.startISO);
      }
      computeTrial();
    }
  } catch(e) {}
}

// ---- Two-Way Cloud Sync (loads laptop/mobile data from Supabase on login)
async function syncAllFromSupabase(email){
  if(!sb || !email) return;
  if(typeof window._tzFlushPendingOps === "function"){ try{ await window._tzFlushPendingOps(); }catch(_){} }
  try {
    setSync("Loading cloud…", "wn");
    var allRows = [], pageSize = 1000, from = 0, fetchErr = null;
    while(true){
      var mRes = await sb.from("money_entries")
        .select("id,entry_date,type,category,amount,note")
        .eq("user_email", email)
        .order("entry_date", { ascending: true })
        .range(from, from + pageSize - 1);
      if(mRes.error){ fetchErr = mRes.error; break; }
      var batch = Array.isArray(mRes.data) ? mRes.data : [];
      allRows = allRows.concat(batch);
      if(batch.length < pageSize) break;
      from += pageSize;
    }
    if(!fetchErr){
      if(allRows.length > 0){
        var cloudMem = allRows.map(function(r){
          return {
            id: r.id,
            d: r.entry_date,
            t: r.type,
            c: r.category,
            a: Number(r.amount) || 0,
            n: unpackMoneyNote(r.note).note,
            m: unpackMoneyNote(r.note).mode
          };
        });
        var pendingDelIds = {}, pendingUpdById = {};
        try {
          (JSON.parse(localStorage.getItem("tz_pending_ops_v1") || "[]")).forEach(function(op){
            if(!op || op.table !== "money_entries" || op.id == null) return;
            if(op.op === "delete") pendingDelIds[String(op.id)] = true;
            if(op.op === "update" && op.data) pendingUpdById[String(op.id)] = op.data;
          });
        } catch(_) {}
        cloudMem = cloudMem.filter(function(x){ return !pendingDelIds[String(x.id)]; }).map(function(x){
          var u = pendingUpdById[String(x.id)];
          if(!u) return x;
          var unp = unpackMoneyNote(u.note);
          return { id: x.id, d: u.entry_date || x.d, t: u.type || x.t, c: u.category || x.c, a: (u.amount != null ? Number(u.amount) : x.a), n: unp.note, m: unp.mode, _pending: true };
        });
        var seenCount = {};
        cloudMem.forEach(function(x){
          var ck = String(x.d) + "|" + x.t + "|" + String(x.c||"") + "|" + String(x.m||"Digital") + "|" + Math.round((Number(x.a)||0)*100) + "|" + String(x.n||"").trim().toLowerCase();
          seenCount[ck] = (seenCount[ck] || 0) + 1;
        });
        var localUnsynced = (Array.isArray(mem) ? mem : []).filter(function(x){
          if(!(Number(x.id) > 1e12 || x._pending)) return false;
          if(x._pending) return true;
          var lk = String(x.d) + "|" + x.t + "|" + String(x.c||"") + "|" + String(x.m||"Digital") + "|" + Math.round((Number(x.a)||0)*100) + "|" + String(x.n||"").trim().toLowerCase();
          if(seenCount[lk] > 0){ seenCount[lk]--; return false; }
          return true;
        });
        mem = cloudMem.concat(localUnsynced);
        save();
        renderFin();
        report();
      }
      setSync("Cloud synced", "gr");
    } else {
      setSync("Sync issue", "wn");
    }
  } catch(e) {
    setSync("Saved locally", "wn");
  }

  try {
    var bRes = await sb.from("business_profiles")
      .select("business_name,gstin,phone,address,logo_url")
      .eq("user_email", email)
      .maybeSingle();
    if(!bRes.error && bRes.data){
      var _lsBiz = {};
      try { _lsBiz = JSON.parse(localStorage.getItem(BIZ_KEY) || "{}"); } catch(_e) { _lsBiz = {}; }
      var prevUpi = biz.upiId || _lsBiz.upiId || "";
      var prevQr = biz.qrUrl || _lsBiz.qrUrl || "";
      var prevFields = (Array.isArray(biz.customFieldLabels) && biz.customFieldLabels.length) ? biz.customFieldLabels : (Array.isArray(_lsBiz.customFieldLabels) ? _lsBiz.customFieldLabels : []);
      biz = {
        name: bRes.data.business_name || "",
        gstin: bRes.data.gstin || "",
        phone: bRes.data.phone || "",
        addr: bRes.data.address || "",
        logoUrl: bRes.data.logo_url || "",
        upiId: prevUpi,
        qrUrl: prevQr,
        customFieldLabels: prevFields
      };
      localStorage.setItem(BIZ_KEY, JSON.stringify(biz));
      if(typeof loadProfileUI === "function") loadProfileUI(); else { if($("bName")) $("bName").value = biz.name || ""; if($("bGstin")) $("bGstin").value = biz.gstin || ""; if($("bPhone")) $("bPhone").value = biz.phone || ""; if($("bAddr")) $("bAddr").value = biz.addr || ""; if($("bUpi")) $("bUpi").value = biz.upiId || ""; if($("bizLogoPreview") && biz.logoUrl) $("bizLogoPreview").src = biz.logoUrl; }
      if(typeof renderBizSummaryMode === "function") renderBizSummaryMode(false);
      setBillSync("Cloud Synced", "gr");
    }
  } catch(e) {}

  try {
    var cRes = await sb.from("business_items")
      .select("id,item_name,unit_price,default_gst")
      .eq("user_email", email)
      .order("id", { ascending: true });
    if(!cRes.error && Array.isArray(cRes.data) && cRes.data.length > 0){
      var _prevCatByName = {};
      (Array.isArray(catalog) ? catalog : []).forEach(function(it){
        if(it && it.name) _prevCatByName[String(it.name).trim().toLowerCase()] = it;
      });
      try {
        var _lsCat = JSON.parse(localStorage.getItem(CAT_KEY) || "[]");
        if(Array.isArray(_lsCat)) _lsCat.forEach(function(it){
          if(it && it.name){
            var _k = String(it.name).trim().toLowerCase();
            if(!_prevCatByName[_k]) _prevCatByName[_k] = it;
          }
        });
      } catch(_e){}
      var cloudCat = cRes.data.map(function(r){
        var nm = r.item_name || "";
        var prev = _prevCatByName[String(nm).trim().toLowerCase()] || {};
        return {
          id: r.id,
          name: nm,
          price: Number(r.unit_price) || Number(prev.price) || 0,
          gst: Number(r.default_gst) || Number(prev.gst) || 0,
          stock: (prev.stock != null ? Number(prev.stock) : 0),
          cost: (prev.cost != null ? Number(prev.cost) : 0)
        };
      });
      var seenCat = {};
      cloudCat.forEach(function(c){ seenCat[String(c.name||"").trim().toLowerCase()] = true; });
      var localUnsyncedCat = (Array.isArray(catalog) ? catalog : []).filter(function(c){
        return Number(c.id) > 1e12 && !seenCat[String(c.name||"").trim().toLowerCase()];
      });
      catalog = cloudCat.concat(localUnsyncedCat);
      saveCatalog();
      renderCatalog();
    }
  } catch(e) {}

  try {
    var iRes = await sb.from("invoices")
      .select("id,invoice_no,invoice_date,customer_name,customer_phone,items_json,subtotal,gst_rate,gst_amount,grand_total,status,notes")
      .eq("user_email", email)
      .order("invoice_date", { ascending: false });
    if(!iRes.error && Array.isArray(iRes.data) && iRes.data.length > 0){
      var cloudInv = iRes.data.map(function(r){
        var rawItems = r.items_json;
        if(typeof rawItems === "string"){
          try { rawItems = JSON.parse(rawItems); } catch(e){ rawItems = []; }
        }
        var items = Array.isArray(rawItems) ? rawItems : [];
        var taxVal = Number(r.gst_amount) || 0;
        return {
          id: r.id,
          invNo: r.invoice_no || "",
          date: r.invoice_date || today(),
          customer: r.customer_name || "",
          cPhone: r.customer_phone || "",
          items: items,
          sub: Number(r.subtotal) || 0,
          gstPct: Number(r.gst_rate) || 0,
          tax: taxVal,
          halfTax: taxVal / 2,
          grand: Number(r.grand_total) || 0,
          biz: (unpackNotesAndCustomFields(r.notes).bizSnapshot || { name: biz.name || "", gstin: biz.gstin || "", phone: biz.phone || "", addr: biz.addr || "", logoUrl: biz.logoUrl || "", upiId: biz.upiId || "", qrUrl: biz.qrUrl || "" }),
          recordedInFin: (function(){ try{ var sm = JSON.parse(localStorage.getItem("tz_synced_invs_v1") || "{}"); return !!(r.recorded_in_fin || (r.invoice_no && sm[r.invoice_no])); }catch(_){ return !!r.recorded_in_fin; } })(),
          status: r.status || "Pending",
          disc: Number(unpackNotesAndCustomFields(r.notes).disc || 0) || 0,
          discVal: Number(unpackNotesAndCustomFields(r.notes).discVal || 0) || 0,
          discType: unpackNotesAndCustomFields(r.notes).discType || "flat",
          roundOff: Number(unpackNotesAndCustomFields(r.notes).roundOff || 0) || 0,
          notes: unpackNotesAndCustomFields(r.notes).notes,
          customFields: unpackNotesAndCustomFields(r.notes).customFields,
          payMethod: unpackNotesAndCustomFields(r.notes).payMethod || ""
        };
      });
      var seenInv = {};
      cloudInv.forEach(function(inv){ if(inv.invNo) seenInv[inv.invNo] = true; });
      var localUnsyncedInv = (Array.isArray(invoices) ? invoices : []).filter(function(inv){
        return Number(inv.id) > 1e12 && inv.invNo && !seenInv[inv.invNo];
      });
      invoices = cloudInv.concat(localUnsyncedInv);
      saveInvoices();
      renderBills();
      renderFin();
      if($("invNo") && typeof nextInvNo === "function") $("invNo").value = nextInvNo();
    }
  } catch(e) {}
}

// ---- Secure Sign-In (Supabase Auth: Google + Email Magic Link)
var activeAuthEmail = null;

function updateUserHeader(){
  var em = localStorage.getItem(EMAIL_KEY);
  if(em){
    $("userEmailLabel").textContent = em;
    $("userPill").classList.remove("hide");
    $("switchEmailBtn").classList.remove("hide");
    if($("changePwdBtn")) $("changePwdBtn").classList.remove("hide");
    computeTrial();
    fetchTrialFromSupabase(em);
  } else {
    $("userPill").classList.add("hide");
    $("switchEmailBtn").classList.add("hide");
    if($("changePwdBtn")) $("changePwdBtn").classList.add("hide");
  }
}
function showEmailGate(msg){
  $("emailMsg").textContent = msg || "";
  $("userEmail").value = "";
  $("emailGate").style.display = "flex";
}


// ---- Live Multi-Device Realtime Sync (Supabase Realtime + Tab Wake + Online Reconnect)
var _tzRealtimeCh = null;
var _tzRealtimeEmail = null;
var _tzSyncTimer = null;
var _tzLastFocusSync = 0;

function _tzScheduleCloudSync(email, delayMs){
  var em = String(email || activeAuthEmail || localStorage.getItem(EMAIL_KEY) || "").trim().toLowerCase();
  if(!em || !sb) return;
  if(_tzSyncTimer) clearTimeout(_tzSyncTimer);
  _tzSyncTimer = setTimeout(function(){
    _tzSyncTimer = null;
    if(typeof syncAllFromSupabase === "function") syncAllFromSupabase(em);
  }, typeof delayMs === "number" ? delayMs : 400);
}

function _tzStopRealtimeSync(){
  if(_tzSyncTimer){ clearTimeout(_tzSyncTimer); _tzSyncTimer = null; }
  if(_tzRealtimeCh && sb && typeof sb.removeChannel === "function"){
    try { sb.removeChannel(_tzRealtimeCh); } catch(_e){}
  }
  _tzRealtimeCh = null;
  _tzRealtimeEmail = null;
}

function _tzStartRealtimeSync(email){
  var em = String(email || "").trim().toLowerCase();
  if(!em || !sb || typeof sb.channel !== "function") return;
  if(_tzRealtimeCh && _tzRealtimeEmail === em) return;
  _tzStopRealtimeSync();
  _tzRealtimeEmail = em;
  try {
    var safeKey = em.replace(/[^a-z0-9]/g, "_").slice(0, 40);
    _tzRealtimeCh = sb.channel("tz-live-" + safeKey)
      .on("postgres_changes", { event: "*", schema: "public", table: "money_entries", filter: "user_email=eq." + em }, function(){ _tzScheduleCloudSync(em, 350); })
      .on("postgres_changes", { event: "*", schema: "public", table: "business_items", filter: "user_email=eq." + em }, function(){ _tzScheduleCloudSync(em, 350); })
      .on("postgres_changes", { event: "*", schema: "public", table: "invoices", filter: "user_email=eq." + em }, function(){ _tzScheduleCloudSync(em, 350); })
      .on("postgres_changes", { event: "*", schema: "public", table: "user_emails", filter: "email=eq." + em }, function(){ if(typeof fetchTrialFromSupabase === "function") fetchTrialFromSupabase(em); })
      .subscribe();
  } catch(_e){}
}

document.addEventListener("visibilitychange", function(){
  if(document.visibilityState === "visible"){
    var now = Date.now();
    if(now - _tzLastFocusSync > 8000){
      _tzLastFocusSync = now;
      _tzScheduleCloudSync(null, 200);
    }
  }
});

window.addEventListener("online", function(){
  _tzScheduleCloudSync(null, 300);
});

async function handleSignedIn(session){
  if(!session || !session.user || !session.user.email) return;
  var email = session.user.email.trim().toLowerCase();
  var isNewLogin = activeAuthEmail !== email;
  activeAuthEmail = email;
  localStorage.setItem(EMAIL_KEY, email);
  if(sb){
    try {
      var _initTrialIso = localStorage.getItem(TRIAL_KEY) || new Date().toISOString();
      await sb.from("user_emails").upsert(
        { email: email, plan: "trial", trial_started_at: _initTrialIso },
        { onConflict: "email", ignoreDuplicates: true }
      );
    } catch(e) {}
  }
  if(!localStorage.getItem(TRIAL_KEY)) localStorage.setItem(TRIAL_KEY, new Date().toISOString());
  $("emailGate").style.display = "none";
  updateUserHeader();
  syncAllFromSupabase(email);
  _tzStartRealtimeSync(email);
  await fetchTrialFromSupabase(email);
  setTimeout(function(){ maybeAutoShowPremiumPopup(); }, 1200);
  if(isNewLogin) toast("Signed in as " + email + " — syncing your data…");
}

$("switchEmailBtn").onclick = async function(){
  var uMem = (typeof mem !== "undefined" && Array.isArray(mem)) ? mem.filter(function(x){ return Number(x.id) > 1e12 || x._pending; }).length : 0;
  var uInv = (typeof invoices !== "undefined" && Array.isArray(invoices)) ? invoices.filter(function(x){ return Number(x.id) > 1e12; }).length : 0;
  var uCat = (typeof catalog !== "undefined" && Array.isArray(catalog)) ? catalog.filter(function(x){ return Number(x.id) > 1e12; }).length : 0;
  var uOps = 0; try { uOps = JSON.parse(localStorage.getItem("tz_pending_ops_v1") || "[]").length; } catch(_) {}
  if(uMem + uInv + uCat + uOps > 0){
    var msg = "You have unsynced changes on this device (" + uMem + " entries, " + uInv + " bills, " + uCat + " items, " + uOps + " queued edits/deletes).\nSigning out will remove local copies from this browser. Cancel to sync/backup first, or OK to sign out anyway.";
    if(!confirm(msg)) return;
  }
  if(sb){
    try { await sb.auth.signOut(); } catch(e) {}
  }
  activeAuthEmail = null;
  [EMAIL_KEY, "tm_entries_v1", "ssr_biz_profile_v2", "ssr_biz_catalog_v1", "ssr_invoices_v2",
   "tz_budgets_v1", "tz_recurring_v1", "tz_udhaar_v1", "tz_stock_v1", "tz_journal_v1",
   "tz_watchlist_v1", "tz_synced_invs_v1", "tz_goals_v1", "tz_paper_trades_v1", "tz_quotes_v1",
   "tz_cat_rules_v1", "tz_pending_ops_v1", TRIAL_KEY, "tz_display_name_v1", "tz_name_asked_v1", "tz_user_role_v1", "tz_currency_v1", "ssr_pending_phone", "tz_state_updated_at", "tz_pin_hash_v1", "tz_mode_picked_for_v1"].forEach(function(k){ try { localStorage.removeItem(k); } catch(_) {} });
  if(typeof mem !== "undefined") mem = [];
  if(typeof invoices !== "undefined") invoices = [];
  if(typeof catalog !== "undefined") catalog = [];
  if(typeof biz !== "undefined") biz = {}; ["cName","cPhone","invNotes","invNo","bName","bGstin","bPhone","bAddr","bUpi"].forEach(function(id){ var el=document.getElementById(id); if(el) el.value=""; });
  _tzStopRealtimeSync();
  _trialFetchedOnce = false;
  try{ localStorage.removeItem(PLAN_CACHE_KEY); }catch(_e){}
  trialState = { startISO: null, plan: "trial", paidUntil: null, daysLeft: TRIAL_DAYS, expired: false };
  updateUserHeader();
  var _po = document.getElementById("tzPinOverlay"); if(_po) _po.style.display = "none";
  showEmailGate("You have signed out.");
};

$("googleSignInBtn").onclick = async function(){
  if(!sb){
    $("emailMsg").textContent = "Login service is unavailable. Please refresh the page.";
    return;
  }
  $("emailMsg").textContent = "Opening Google sign-in...";
  var res = await sb.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: window.location.origin + "/" }
  });
  if(res.error){
    $("emailMsg").textContent = "Google sign-in failed: " + res.error.message;
  }
};

function setAuthTab(mode){
  var isIn = mode !== "up";
  if($("authTabSignIn")) $("authTabSignIn").classList.toggle("on", isIn);
  if($("authTabSignUp")) $("authTabSignUp").classList.toggle("on", !isIn);
  if($("emailForm")) $("emailForm").classList.toggle("hide", !isIn);
  if($("signUpForm")) $("signUpForm").classList.toggle("hide", isIn);
  if($("emailMsg")) $("emailMsg").textContent = "";
  if($("suMsg")) $("suMsg").textContent = "";
}
if($("authTabSignIn")) $("authTabSignIn").onclick = function(){ setAuthTab("in"); };
if($("authTabSignUp")) $("authTabSignUp").onclick = function(){ setAuthTab("up"); };

function cleanPhoneDigits(raw){
  var d = String(raw || "").replace(/\D+/g, "");
  if(d.length > 10 && d.indexOf("91") === 0) d = d.slice(-10);
  else if(d.length > 10 && d.indexOf("0") === 0) d = d.slice(-10);
  return d;
}

window.tzAuthHeaders = async function(extra){var h=Object.assign({"Content-Type":"application/json"},extra||{});try{if(typeof sb!=="undefined"&&sb&&sb.auth&&sb.auth.getSession){var s=await sb.auth.getSession();var tok=s&&s.data&&s.data.session&&s.data.session.access_token;if(tok){h["Authorization"]="Bearer "+tok;return h;}}for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k&&k.indexOf("sb-")===0&&k.indexOf("-auth-token")>0){var o=JSON.parse(localStorage.getItem(k)||"{}");if(o&&o.access_token){h["Authorization"]="Bearer "+o.access_token;break;}}}}catch(e){}return h;};
async function savePhoneToBackend(session, phone){
  if(!session || !session.access_token || !phone) return;
  try {
    var resp = await fetch("/api/save-phone", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + session.access_token
      },
      body: JSON.stringify({ phone: phone })
    });
    var j = await resp.json().catch(function(){ return {}; });
    if(resp.ok && j.ok){
      localStorage.removeItem("ssr_pending_phone");
    }
  } catch(e){}
}

$("emailForm").addEventListener("submit", async function(e){
  e.preventDefault();
  var ident = $("userEmail").value.trim();
  var pwd = $("userPassword") ? $("userPassword").value : "";
  if(!ident || !pwd){ $("emailMsg").textContent = "Enter your email/phone and password."; return; }
  if(!sb){ $("emailMsg").textContent = "Login service is unavailable. Please refresh the page."; return; }
  var btn = $("emailSubmitBtn");
  btn.disabled = true;
  $("emailMsg").textContent = "Signing you in...";
  try {
    if(ident.indexOf("@") !== -1){
      var res = await sb.auth.signInWithPassword({ email: ident.toLowerCase(), password: pwd });
      if(res.error){ $("emailMsg").textContent = res.error.message || "Invalid email or password."; return; }
      if(res.data && res.data.session){
        var pendingP = localStorage.getItem("ssr_pending_phone");
        if(pendingP) await savePhoneToBackend(res.data.session, pendingP);
        await handleSignedIn(res.data.session);
      }
    } else {
      var phone = cleanPhoneDigits(ident);
      if(phone.length < 10){ $("emailMsg").textContent = "Enter a valid email or 10-digit phone number."; return; }
      var pRes = await fetch("/api/login-with-phone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phone, password: pwd })
      });
      var pj = await pRes.json().catch(function(){ return {}; });
      if(!pRes.ok || !pj.ok || !pj.access_token){
        $("emailMsg").textContent = pj.error || "Invalid phone number or password.";
        return;
      }
      var setRes = await sb.auth.setSession({ access_token: pj.access_token, refresh_token: pj.refresh_token });
      if(setRes.error || !setRes.data || !setRes.data.session){
        $("emailMsg").textContent = "Could not start session. Please try again.";
        return;
      }
      await handleSignedIn(setRes.data.session);
    }
  } catch(err){
    $("emailMsg").textContent = "Sign-in failed. Please check your internet and try again.";
  } finally {
    btn.disabled = false;
  }
});

if($("signUpForm")) $("signUpForm").addEventListener("submit", async function(e){
  e.preventDefault();
  var email = $("suEmail").value.trim().toLowerCase();
  var phone = cleanPhoneDigits($("suPhone").value);
  var pwd = $("suPassword").value;
  if(!email || email.indexOf("@") === -1){ $("suMsg").textContent = "Enter a valid email address."; return; }
  if(phone.length < 10){ $("suMsg").textContent = "Enter a valid 10-digit phone number."; return; }
  if(pwd.length < 8){ $("suMsg").textContent = "Password must be at least 8 characters."; return; }
  if(!sb){ $("suMsg").textContent = "Login service is unavailable. Please refresh."; return; }
  var btn = $("suSubmitBtn");
  btn.disabled = true;
  $("suMsg").textContent = "Creating your account...";
  try {
    localStorage.setItem("ssr_pending_phone", phone);
    var res = await sb.auth.signUp({
      email: email,
      password: pwd,
      options: { emailRedirectTo: window.location.origin + "/", data: { phone: phone } }
    });
    if(res.error){
      $("suMsg").textContent = res.error.message || "Could not create account.";
      return;
    }
    if(res.data && res.data.session){
      await savePhoneToBackend(res.data.session, phone);
      await handleSignedIn(res.data.session);
    } else {
      $("suMsg").textContent = "Account created! Check your email inbox (and Spam) to verify, then sign in with your email or phone + password.";
    }
  } catch(err){
    $("suMsg").textContent = "Could not create account. Please try again.";
  } finally {
    btn.disabled = false;
  }
});

if($("forgotPwdBtn")) $("forgotPwdBtn").onclick = async function(){
  var ident = $("userEmail").value.trim().toLowerCase();
  if(!ident || ident.indexOf("@") === -1){
    $("emailMsg").textContent = "Type your email address in the box above, then click Forgot password.";
    return;
  }
  if(!sb) return;
  $("emailMsg").textContent = "Sending password reset link...";
  var res = await sb.auth.resetPasswordForEmail(ident, { redirectTo: window.location.origin + "/" });
  $("emailMsg").textContent = res.error ? res.error.message : "Password reset link sent! Check your inbox (and Spam).";
};

if($("magicLinkBtn")) $("magicLinkBtn").onclick = async function(){
  var ident = $("userEmail").value.trim().toLowerCase();
  if(!ident || ident.indexOf("@") === -1){
    $("emailMsg").textContent = "Type your email address in the box above to get a 1-click sign-in link.";
    return;
  }
  if(!sb) return;
  $("emailMsg").textContent = "Sending 1-click sign-in link...";
  var res = await sb.auth.signInWithOtp({ email: ident, options: { emailRedirectTo: window.location.origin + "/" } });
  $("emailMsg").textContent = res.error ? ("Could not send link: " + res.error.message) : "Check your inbox (and Spam) for your 1-click sign-in link!";
};

(async function initAuth(){
  if(!sb){
    showEmailGate("Login service is loading. Please refresh.");
    return;
  }
  function openResetPwdModal(){
    var m = $("resetPwdModal");
    if(m){
      if($("rpNew")) $("rpNew").value = "";
      if($("rpConfirm")) $("rpConfirm").value = "";
      if($("rpMsg")) $("rpMsg").textContent = "";
      m.style.display = "flex";
    }
  }
  if($("rpCloseBtn")) $("rpCloseBtn").onclick = function(){
    if($("resetPwdModal")) $("resetPwdModal").style.display = "none";
  };
  if($("changePwdBtn")) $("changePwdBtn").onclick = openResetPwdModal;
  if($("resetPwdForm")) $("resetPwdForm").addEventListener("submit", async function(e){
    e.preventDefault();
    var p1 = $("rpNew").value, p2 = $("rpConfirm").value;
    if(p1.length < 8){ $("rpMsg").textContent = "Password must be at least 8 characters."; return; }
    if(p1 !== p2){ $("rpMsg").textContent = "Passwords do not match."; return; }
    var btn = $("rpSubmitBtn");
    btn.disabled = true;
    $("rpMsg").textContent = "Updating password...";
    try {
      var res = await sb.auth.updateUser({ password: p1 });
      if(res.error){
        $("rpMsg").textContent = res.error.message || "Could not update password.";
        return;
      }
      $("rpMsg").textContent = "Password updated! You can now sign in with email or phone + password.";
      toast("Password updated successfully!");
      setTimeout(function(){
        if($("resetPwdModal")) $("resetPwdModal").style.display = "none";
      }, 900);
    } catch(err){
      $("rpMsg").textContent = "Could not update password. Please try again.";
    } finally {
      btn.disabled = false;
    }
  });

  var _isRecoveryHash = /type=recovery/i.test(window.location.hash || "");
  sb.auth.onAuthStateChange(function(event, session){
    if(event === "PASSWORD_RECOVERY"){
      if(session && session.user) handleSignedIn(session);
      openResetPwdModal();
      return;
    }
    if(session && session.user){
      var _pp = localStorage.getItem("ssr_pending_phone");
      if(_pp && typeof savePhoneToBackend === "function") savePhoneToBackend(session, _pp);
      handleSignedIn(session);
      if(_isRecoveryHash){
        _isRecoveryHash = false;
        openResetPwdModal();
      }
    } else if(event === "SIGNED_OUT"){
      activeAuthEmail = null;
      localStorage.removeItem(EMAIL_KEY);
      updateUserHeader();
      showEmailGate();
    }
  });
  var _rawHash = (window.location.hash || "").replace(/^#/, "");
  var _rawQuery = (window.location.search || "").replace(/^\?/, "");
  var _hp = new URLSearchParams(_rawHash);
  var _qp = new URLSearchParams(_rawQuery);
  var _oauthErr = _hp.get("error_description") || _qp.get("error_description") || _hp.get("error") || _qp.get("error");
  if(_oauthErr){
    try{ history.replaceState(null, "", window.location.pathname); }catch(_e){}
    localStorage.removeItem(EMAIL_KEY);
    updateUserHeader();
    showEmailGate("Google sign-in error: " + String(_oauthErr).replace(/\+/g, " "));
    return;
  }
  if(_qp.get("code") && sb && sb.auth && typeof sb.auth.exchangeCodeForSession === "function"){
    try{
      var _exR = await sb.auth.exchangeCodeForSession(_qp.get("code"));
      if(_exR && _exR.data && _exR.data.session){
        try{ history.replaceState(null, "", window.location.pathname); }catch(_e){}
        await handleSignedIn(_exR.data.session);
        return;
      }
      if(_exR && _exR.error){
        showEmailGate("Google sign-in error: " + _exR.error.message);
        return;
      }
    }catch(_e){
      showEmailGate("Google sign-in could not complete. Please try again.");
      return;
    }
  }
  if(_rawHash.indexOf("access_token=") !== -1){
    try{
      var _at = _hp.get("access_token");
      var _rt = _hp.get("refresh_token") || "";
      if(_at && _rt){
        var _setR = await sb.auth.setSession({ access_token: _at, refresh_token: _rt });
        if(_setR && _setR.data && _setR.data.session){
          try{ history.replaceState(null, "", window.location.pathname + window.location.search); }catch(_e){}
          await handleSignedIn(_setR.data.session);
          return;
        }
        if(_setR && _setR.error){
          showEmailGate("Google sign-in error: " + _setR.error.message);
          return;
        }
      }
    }catch(_e){}
  }
  var res = await sb.auth.getSession();
  if(res.data && res.data.session){
    await handleSignedIn(res.data.session);
  } else {
    localStorage.removeItem(EMAIL_KEY);
    updateUserHeader();
    showEmailGate();
  }
})();

// ---- Tabs
function switchTab(tab){
  document.querySelectorAll("nav button[data-t]").forEach(function(x){ x.classList.toggle("on", x.dataset.t === tab); });
  ["home","sug","calc","fin","bill","rep"].forEach(function(s){ $(s).classList.toggle("hide", s !== tab); });
  if(tab === "rep") report();
  if(tab === "fin") renderFin();
  if(tab === "bill") renderBills();
}
document.querySelectorAll("nav button[data-t]").forEach(function(b){ b.onclick = function(){ switchTab(b.dataset.t); }; });
$("goBillBtn").onclick = function(){ switchTab("bill"); };

// ---- Calculator
function calc(){
  var cap=+$("cap").value, rp=+$("rp").value, dl=+$("dl").value, en=+$("en").value, atr=+$("atr").value,
      am=+$("am").value, rr=+$("rr").value, us=$("us").value===""?null:+$("us").value, lt=+$("lt").value,
      long=$("side").value==="L";
  var o=$("out");
  if(!(cap>0&&en>0&&rp>0)){ o.innerHTML='<span class="mu">Enter capital, risk %, and entry price to calculate.</span>'; return; }
  var sugg=long?en-am*atr:en+am*atr, stop=us!==null?us:sugg, w=[];
  var perShare=Math.abs(en-stop);
  if(!(perShare>0)){ o.innerHTML='<div class="warn">Stop must differ from entry price.</div>'; return; }
  if(long&&stop>=en) w.push("For a Buy (Long), stop should be below entry.");
  if(!long&&stop<=en) w.push("For a Sell (Short), stop should be above entry.");
  var remain=Math.max(0,dl-lt), riskAmt=Math.min(cap*rp/100,remain);
  var qty=Math.floor(riskAmt/perShare), maxByCap=Math.floor(cap/en);
  if(qty>maxByCap){ qty=maxByCap; w.push("Quantity capped by your capital (no leverage assumed)."); }
  if(remain<=0) w.push("Daily loss limit reached. Consider stopping for today.");
  if(qty<1&&remain>0) w.push("Risk budget is too small for even 1 share at this stop distance.");
  var tgt=long?en+rr*perShare:en-rr*perShare, loss=qty*perShare, gain=loss*rr;
  var h="";
  function kv(a,b,c){ h+='<div class="kv"><span>'+a+'</span><b class="'+(c||"")+'">'+b+'</b></div>'; }
  kv("Suggested stop (ATR-based)", f2(sugg));
  kv("Stop used", f2(stop)+(us!==null?" (custom)":""));
  kv("Distance per share", f2(perShare)+" ("+f2(perShare/en*100)+"%)");
  kv("Quantity", qty);
  kv("Position value", fmt(qty*en));
  kv("Target ("+rr+"R)", f2(tgt), "gr");
  kv("Max loss if stopped out", "−"+fmt(loss), "rd");
  kv("Gain if target hit", "+"+fmt(gain), "gr");
  kv("Break-even win rate", f2(100/(1+rr))+"%");
  kv("Daily loss budget left", fmt(remain));
  w.forEach(function(t){ h+='<div class="warn">'+t+'</div>'; });
  o.innerHTML=h;
}
["cap","rp","dl","side","en","atr","am","rr","us","lt"].forEach(function(i){ $(i).oninput=calc; $(i).onchange=calc; });
calc();

// ---- Money Tracker (localStorage + Supabase Sync)
var KEY="tm_entries_v1", mem=[];
function load(){ try{ var r=localStorage.getItem(KEY); mem=r?JSON.parse(r):[]; }catch(e){ mem=mem||[]; } }
function save(){ try{ localStorage.setItem(KEY,JSON.stringify(mem)); }catch(e){} }
load();
$("dt").value=today(); $("mo").value=today().slice(0,7);

function packMoneyNote(note, mode){
  var clean = String(note || "").trim();
  var m = String(mode || "Digital").trim().toLowerCase() === "cash" ? "Cash" : "Digital";
  if(m === "Cash") return clean ? "[[SSR_MODE]]Cash[[/SSR_MODE]] " + clean : "[[SSR_MODE]]Cash[[/SSR_MODE]]";
  return clean;
}
function unpackMoneyNote(raw){
  var str = String(raw || "");
  var m = str.match(/\[\[SSR_MODE\]\]([\s\S]*?)\[\[\/SSR_MODE\]\]\s*/);
  if(m){
    var mode = String(m[1] || "").trim().toLowerCase() === "cash" ? "Cash" : "Digital";
    return { mode: mode, note: str.replace(m[0], "").trim() };
  }
  return { mode: "Digital", note: str.trim() };
}
function entryMode(x){
  return (x && String(x.m || "").toLowerCase() === "cash") ? "Cash" : "Digital";
}
function setSync(text, cls){ var b=$("syncBadge"); b.textContent=text; b.className="badge "+cls; }
async function syncEntryToSupabase(entry){
  var em = localStorage.getItem(EMAIL_KEY);
  if(!sb || !em) return;
  setSync("Syncing…", "wn");
  try {
    var res = await sb.from("money_entries").insert({
      user_email: em, entry_date: entry.d, type: entry.t,
      category: entry.c, amount: Number(entry.a), note: packMoneyNote(entry.n, entry.m)
    }).select("id").maybeSingle();
    if(!res.error && res.data && res.data.id != null){
      entry.id = res.data.id;
      save();
      if(typeof renderFin === "function") renderFin();
    }
    setSync(res.error ? "Saved locally" : "Cloud synced", res.error ? "wn" : "gr");
  } catch(e) { setSync("Saved locally", "wn"); }
}

function _tzQueueOp(op){
  try {
    var q = JSON.parse(localStorage.getItem("tz_pending_ops_v1") || "[]");
    q.push(op);
    localStorage.setItem("tz_pending_ops_v1", JSON.stringify(q.slice(-200)));
  } catch(_) {}
}
window._tzFlushPendingOps = async function(){
  var em = localStorage.getItem(EMAIL_KEY);
  if(!sb || !em) return;
  var q = [];
  try { q = JSON.parse(localStorage.getItem("tz_pending_ops_v1") || "[]"); } catch(_) { q = []; }
  if(!q.length) return;
  var rem = [];
  for(var i = 0; i < q.length; i++){
    var op = q[i];
    try {
      if(op.op === "delete" && op.table === "money_entries"){
        var r1 = await sb.from("money_entries").delete().eq("id", op.id).eq("user_email", em);
        if(r1.error) rem.push(op);
      } else if(op.op === "update" && op.table === "money_entries" && op.data){
        var r2 = await sb.from("money_entries").update(op.data).eq("id", op.id).eq("user_email", em);
        if(r2.error) rem.push(op);
      }
    } catch(_) { rem.push(op); }
  }
  try { localStorage.setItem("tz_pending_ops_v1", JSON.stringify(rem)); } catch(_) {}
};
window.addEventListener("online", function(){ if(typeof window._tzFlushPendingOps === "function") window._tzFlushPendingOps(); });

async function deleteEntryFromSupabase(entry){
  var em = localStorage.getItem(EMAIL_KEY);
  if(!sb || !em || !entry) return;
  setSync("Syncing…", "wn");
  try {
    var res = await sb.from("money_entries").delete().eq("id", entry.id).eq("user_email", em);
    if(res.error){ _tzQueueOp({ op: "delete", table: "money_entries", id: entry.id }); setSync("Queued offline", "wn"); }
    else { setSync("Cloud synced", "gr"); }
  } catch(e) { _tzQueueOp({ op: "delete", table: "money_entries", id: entry.id }); setSync("Queued offline", "wn"); }
}

async function updateEntryInSupabase(entry){
  var em = localStorage.getItem(EMAIL_KEY);
  if(!sb || !em || !entry) return;
  setSync("Syncing…", "wn");
  try {
    var payload = { entry_date: entry.d, type: entry.t, category: entry.c, amount: Number(entry.a), note: packMoneyNote(entry.n, entry.m) };
    var res = await sb.from("money_entries").update(payload).eq("id", entry.id).eq("user_email", em);
    if(res.error){ _tzQueueOp({ op: "update", table: "money_entries", id: entry.id, data: payload }); setSync("Queued offline", "wn"); }
    else { setSync("Cloud synced", "gr"); }
  } catch(e) { _tzQueueOp({ op: "update", table: "money_entries", id: entry.id, data: { entry_date: entry.d, type: entry.t, category: entry.c, amount: Number(entry.a), note: packMoneyNote(entry.n, entry.m) } }); setSync("Queued offline", "wn"); }
}

$("add").onclick=function(){
  var a=+$("am2").value;
  if(!(a>0)){ toast("Enter a valid amount."); return; }
  var entry={id:Date.now(),t:$("ty").value,a:a,c:$("ct").value,n:$("nt").value.trim(),d:$("dt").value||today(),m:($("mMode")?$("mMode").value:"Digital")};
  mem.push(entry); save(); syncEntryToSupabase(entry);
  $("am2").value=""; $("nt").value=""; renderFin(); toast("Entry added.");
};

if($("pushLocalBtn")) $("pushLocalBtn").onclick = async function(){
  var em = localStorage.getItem(EMAIL_KEY);
  if(!sb || !em){ toast("Please sign in first."); return; }
  var btn = $("pushLocalBtn");
  btn.disabled = true;
  setSync("Uploading…", "wn");
  try {
    var uploaded = 0;
    // Deduplicate against ALL existing cloud money_entries (paginated past 1,000 rows)
    var seen = {}, pFrom = 0, pSize = 1000;
    while(true){
      var existingRes = await sb.from("money_entries")
        .select("entry_date,type,category,amount,note")
        .eq("user_email", em)
        .range(pFrom, pFrom + pSize - 1);
      if(existingRes.error) throw existingRes.error;
      var pRows = existingRes.data || [];
      pRows.forEach(function(r){
        var k = [r.entry_date, r.type, String(r.category||""), Number(r.amount)||0, String(r.note||"")].join("|");
        seen[k] = true;
      });
      if(pRows.length < pSize) break;
      pFrom += pSize;
    }
    var toInsert = [];
    (mem || []).forEach(function(x){
      var k = [x.d, x.t, String(x.c||""), Number(x.a)||0, packMoneyNote(x.n, x.m)].join("|");
      if(!seen[k]){
        seen[k] = true;
        toInsert.push({
          user_email: em,
          entry_date: x.d,
          type: x.t,
          category: x.c || "Other",
          amount: Number(x.a) || 0,
          note: packMoneyNote(x.n, x.m)
        });
      }
    });
    if(toInsert.length > 0){
      var ins = await sb.from("money_entries").insert(toInsert);
      if(ins.error) throw ins.error;
      uploaded = toInsert.length;
    }
    // Also push local business profile if present
    var profUploaded = false;
    if(biz && (biz.name || biz.gstin || biz.phone || biz.addr)){
      var bp = await sb.from("business_profiles").upsert({
        user_email: em,
        business_name: biz.name || "",
        gstin: biz.gstin || "",
        phone: biz.phone || "",
        address: biz.addr || "",
        logo_url: biz.logoUrl || "",
        updated_at: new Date().toISOString()
      });
      if(!bp.error) profUploaded = true;
    }
    setSync("Cloud synced", "gr");
    if(uploaded > 0){
      toast("Uploaded " + uploaded + " entr" + (uploaded === 1 ? "y" : "ies") + (profUploaded ? " + business profile" : "") + " to cloud!");
    } else if(profUploaded){
      toast("All entries already in cloud! Business profile synced.");
    } else {
      toast("Everything is already synced to the cloud!");
    }
  } catch(e) {
    setSync("Sync issue", "wn");
    toast("Sync failed: " + (e.message || "Please try again."));
  } finally {
    btn.disabled = false;
  }
};
function sums(list){
  var i=0, e=0, cashI=0, cashE=0, digI=0, digE=0;
  list.forEach(function(x){
    var a = Number(x.a) || 0;
    var isCash = entryMode(x) === "Cash";
    if(x.t === "i"){ i += a; if(isCash) cashI += a; else digI += a; }
    else { e += a; if(isCash) cashE += a; else digE += a; }
  });
  return { i:i, e:e, cashI:cashI, cashE:cashE, digI:digI, digE:digE };
}
function renderFin(){
  var tdNow=today();
  var t=mem.filter(function(x){ return String(x.d||"").slice(0,10)===tdNow; }), s=sums(t);
  var curM=tdNow.slice(0,7), ms=sums(mem.filter(function(x){ return String(x.d||"").slice(0,7)===curM; }));
  var allS = sums(mem);
  var cashBal = allS.cashI - allS.cashE;
  var digBal = allS.digI - allS.digE;
  $("finKpis").innerHTML =
    '<div class="kpi"><div class="lbl">This Month Earned</div><div class="val gr">'+fmt(ms.i)+'</div><div class="sub">Cash '+fmt(ms.cashI)+' &middot; Digital '+fmt(ms.digI)+'</div></div>'+
    '<div class="kpi"><div class="lbl">This Month Spent</div><div class="val rd">'+fmt(ms.e)+'</div><div class="sub">Cash '+fmt(ms.cashE)+' &middot; Digital '+fmt(ms.digE)+'</div></div>'+
    '<div class="kpi"><div class="lbl">Cash on Hand</div><div class="val '+(cashBal<0?'rd':'gr')+'">'+fmt(cashBal)+'</div><div class="sub">In '+fmt(allS.cashI)+' &middot; Out '+fmt(allS.cashE)+'</div></div>'+
    '<div class="kpi"><div class="lbl">Digital Balance</div><div class="val '+(digBal<0?'rd':'gr')+'">'+fmt(digBal)+'</div><div class="sub">In '+fmt(allS.digI)+' &middot; Out '+fmt(allS.digE)+'</div></div>';

  $("today").innerHTML =
    '<div class="kv"><span>Earned today</span><b class="gr">'+fmt(s.i)+'</b></div>'+
    '<div class="kv"><span class="mu" style="font-size:12px">&nbsp;&nbsp;↳ Cash / Digital</span><span class="mu" style="font-size:12px">'+fmt(s.cashI)+' / '+fmt(s.digI)+'</span></div>'+
    '<div class="kv"><span>Spent today</span><b class="rd">'+fmt(s.e)+'</b></div>'+
    '<div class="kv"><span class="mu" style="font-size:12px">&nbsp;&nbsp;↳ Cash / Digital</span><span class="mu" style="font-size:12px">'+fmt(s.cashE)+' / '+fmt(s.digE)+'</span></div>'+
    '<div class="kv"><span>Net today</span><b>'+fmt(s.i-s.e)+'</b></div>'+
    '<div class="kv" style="margin-top:6px;padding-top:8px;border-top:1px dashed var(--bd)"><span>Total Net (Cash + Digital)</span><b class="'+(cashBal+digBal<0?'rd':'gr')+'">'+fmt(cashBal+digBal)+'</b></div>';

  var sortedAll = mem.slice().sort(function(a,b){ return a.d<b.d?1:a.d>b.d?-1:b.id-a.id; });
  var fMoEl = document.getElementById("tzFMonth"), fSrEl = document.getElementById("tzFSearch");
  var fMoVal = fMoEl ? String(fMoEl.value || "").trim() : "";
  if(fMoVal === "all") fMoVal = "";
  var fSrVal = fSrEl ? String(fSrEl.value || "").trim().toLowerCase() : "";
  if(fMoVal || fSrVal){
    sortedAll = sortedAll.filter(function(x){
      if(fMoVal && String(x.d || "").slice(0,7) !== fMoVal) return false;
      if(fSrVal && (String(x.c||"")+" "+String(x.n||"")+" "+String(x.a||"")).toLowerCase().indexOf(fSrVal) === -1) return false;
      return true;
    });
  }
  var totalCount = sortedAll.length;
  var showAll = !!window._ssrShowAllEntries;
  var l = showAll ? sortedAll : sortedAll.slice(0, 40);
  var EDIT_CATS = ["Food","Groceries","Transport","Bills","Business","Shopping","Health","Entertainment","Education","Salary","Sales / Invoice","Trading P/L","Other"];
  var editingId = (window._tzEditingId != null) ? String(window._tzEditingId) : null;
  var rowsHtml = l.length ? l.map(function(x){
    var md = entryMode(x);
    if(editingId !== null && String(x.id) === editingId){
      var catOpts = EDIT_CATS.map(function(c){
        return '<option value="'+esc(c)+'"'+(c===x.c?' selected':'')+'>'+esc(c)+'</option>';
      }).join("");
      return '<div class="row tz-edit-row" data-edit-row="'+x.id+'" style="display:block;padding:12px;border-radius:12px;background:rgba(30,41,59,0.72);border:1px solid rgba(52,211,153,0.45);margin:6px 0">'+
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px">'+
          '<div><label style="font-size:10.5px;color:#94a3b8;display:block;margin-bottom:3px">Type</label><select class="tze-t" style="width:100%;padding:7px 8px;border-radius:8px;font-size:12.5px"><option value="e"'+(x.t!=="i"?' selected':'')+'>Expense</option><option value="i"'+(x.t==="i"?' selected':'')+'>Income</option></select></div>'+
          '<div><label style="font-size:10.5px;color:#94a3b8;display:block;margin-bottom:3px">Amount (&#8377;)</label><input class="tze-a" type="number" min="0" step="0.01" value="'+Number(x.a||0)+'" style="width:100%;padding:7px 8px;border-radius:8px;font-size:12.5px"></div>'+
          '<div><label style="font-size:10.5px;color:#94a3b8;display:block;margin-bottom:3px">Category</label><select class="tze-c" style="width:100%;padding:7px 8px;border-radius:8px;font-size:12.5px">'+catOpts+'</select></div>'+
          '<div><label style="font-size:10.5px;color:#94a3b8;display:block;margin-bottom:3px">Mode</label><select class="tze-m" style="width:100%;padding:7px 8px;border-radius:8px;font-size:12.5px"><option value="Digital"'+(md!=="Cash"?' selected':'')+'>Digital</option><option value="Cash"'+(md==="Cash"?' selected':'')+'>Cash</option></select></div>'+
          '<div><label style="font-size:10.5px;color:#94a3b8;display:block;margin-bottom:3px">Date</label><input class="tze-d" type="date" value="'+esc(x.d||today())+'" style="width:100%;padding:7px 8px;border-radius:8px;font-size:12.5px"></div>'+
          '<div style="grid-column:1/-1"><label style="font-size:10.5px;color:#94a3b8;display:block;margin-bottom:3px">Note</label><input class="tze-n" type="text" value="'+esc(x.n||"")+'" placeholder="Add note..." style="width:100%;padding:7px 8px;border-radius:8px;font-size:12.5px"></div>'+
        '</div>'+
        '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;align-items:center">'+
          '<button type="button" class="btn sm tze-save" data-id="'+x.id+'">Save</button>'+
          '<button type="button" class="btn sec sm tze-cancel">Cancel</button>'+
          '<button type="button" class="btn danger sm tze-del" data-id="'+x.id+'" style="margin-left:auto">Delete</button>'+
        '</div>'+
      '</div>';
    }
    var mdBadge = md === "Cash"
      ? '<span class="badge wn" style="font-size:10.5px;padding:2px 7px;margin-left:6px">Cash</span>'
      : '<span class="badge ac" style="font-size:10.5px;padding:2px 7px;margin-left:6px">Digital</span>';
    return '<div class="row tz-click-row" data-row-id="'+x.id+'" title="Click to edit" style="cursor:pointer;transition:background .15s,border-color .15s">'+
           '<div><strong>'+esc(x.c)+'</strong>'+mdBadge+' <span class="mu">· '+esc(x.d)+'</span>'+(x.n?'<div class="mu">'+esc(x.n)+'</div>':'')+'</div>'+
           '<div style="display:flex;align-items:center;gap:10px"><b class="'+(x.t==="i"?"gr":"rd")+'">'+(x.t==="i"?"+":"−")+fmt(x.a)+'</b>'+
           '<button type="button" class="btn danger sm" data-id="'+x.id+'">Delete</button></div></div>';
  }).join("") : '<span class="mu">No entries yet. Add your first income or expense above.</span>';
  if(totalCount > 40){
    rowsHtml += '<div style="margin-top:12px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">' +
      '<span class="mu">Showing ' + l.length + ' of ' + totalCount + ' entries</span>' +
      '<button type="button" class="btn sec sm" id="toggleAllEntriesBtn">' + (showAll ? 'Show Latest 40' : 'Show All (' + totalCount + ' entries)') + '</button>' +
    '</div>';
  }
  $("list").innerHTML = rowsHtml;

  var togBtn = $("toggleAllEntriesBtn");
  if(togBtn){
    togBtn.onclick = function(){
      window._ssrShowAllEntries = !window._ssrShowAllEntries;
      renderFin();
    };
  }

  // Click anywhere on a row to open inline edit (no Edit button needed)
  document.querySelectorAll("#list .tz-click-row").forEach(function(row){
    row.onmouseenter = function(){ row.style.background = "rgba(52,211,153,0.07)"; };
    row.onmouseleave = function(){ row.style.background = ""; };
    row.onclick = function(ev){
      if(ev.target && ev.target.closest("button[data-id]")) return;
      window._tzEditingId = row.getAttribute("data-row-id");
      renderFin();
      var amtInp = document.querySelector("#list .tz-edit-row .tze-a");
      if(amtInp) { amtInp.focus(); amtInp.select(); }
    };
  });

  // Inline edit Save / Cancel / Delete + Enter/Escape shortcuts
  var editBox = document.querySelector("#list .tz-edit-row");
  if(editBox){
    var saveBtn = editBox.querySelector(".tze-save");
    var cancelBtn = editBox.querySelector(".tze-cancel");
    var delBtn = editBox.querySelector(".tze-del");
    function doSave(){
      var idVal = saveBtn.getAttribute("data-id");
      var item = mem.find(function(x){ return String(x.id) === String(idVal); });
      if(!item) return;
      var newAmt = Number(editBox.querySelector(".tze-a").value);
      if(!(newAmt > 0)){ toast("Enter a valid amount."); return; }
      item.t = editBox.querySelector(".tze-t").value === "i" ? "i" : "e";
      item.a = newAmt;
      item.c = editBox.querySelector(".tze-c").value;
      item.m = editBox.querySelector(".tze-m").value === "Cash" ? "Cash" : "Digital";
      item.d = editBox.querySelector(".tze-d").value || today();
      item.n = editBox.querySelector(".tze-n").value.trim();
      if (window.tzLearnCategoryRule && item.c && item.c !== "Other" && item.n) {
        window.tzLearnCategoryRule(item.n, item.c);
      }
      window._tzEditingId = null;
      save(); updateEntryInSupabase(item); renderFin(); toast("Entry updated & rule learned!");
    }
    if(saveBtn) saveBtn.onclick = doSave;
    if(cancelBtn) cancelBtn.onclick = function(){ window._tzEditingId = null; renderFin(); };
    if(delBtn) delBtn.onclick = function(){
      var idVal = delBtn.getAttribute("data-id");
      var removed = mem.find(function(x){ return String(x.id) === String(idVal); });
      mem = mem.filter(function(x){ return String(x.id) !== String(idVal); });
      window._tzEditingId = null;
      save(); renderFin(); toast("Entry removed.");
      if(removed) deleteEntryFromSupabase(removed);
    };
    editBox.querySelectorAll("input, select").forEach(function(el){
      el.addEventListener("keydown", function(ev){
        if(ev.key === "Enter"){ ev.preventDefault(); doSave(); }
        if(ev.key === "Escape"){ window._tzEditingId = null; renderFin(); }
      });
    });
  }

  document.querySelectorAll("#list button[data-id]:not(.tze-save):not(.tze-del)").forEach(function(b){
    b.onclick=function(ev){
      ev.stopPropagation();
      var removed = mem.find(function(x){ return x.id==b.dataset.id; });
      mem=mem.filter(function(x){ return x.id!=b.dataset.id; });
      if(String(window._tzEditingId) === String(b.dataset.id)) window._tzEditingId = null;
      save(); renderFin(); toast("Entry removed.");
      if(removed) deleteEntryFromSupabase(removed);
    };
  });
}

// ---- Business Profile, Customer Logo Upload, Item Catalog & Invoices
var BIZ_KEY="ssr_biz_profile_v2", CAT_KEY="ssr_biz_catalog_v1", INV_KEY="ssr_invoices_v2";
var biz = {}, catalog = [], invoices = [], draftItems = [{desc:"", qty:1, rate:0}];
try{ biz = JSON.parse(localStorage.getItem(BIZ_KEY) || "{}"); }catch(e){ biz = {}; }
try{ catalog = JSON.parse(localStorage.getItem(CAT_KEY) || "[]"); }catch(e){ catalog = []; }
try{ invoices = JSON.parse(localStorage.getItem(INV_KEY) || "[]"); }catch(e){ invoices = []; }

function setBillSync(text, cls){ var b=$("billSyncBadge"); b.textContent=text; b.className="badge "+cls; }
function persistBiz(){
  biz.name = $("bName").value.trim();
  biz.gstin = $("bGstin").value.trim();
  biz.phone = $("bPhone").value.trim();
  biz.addr = $("bAddr").value.trim();
  if($("bUpi")) biz.upiId = $("bUpi").value.trim();
  if(typeof draftBizFieldLabels !== "undefined"){
    biz.customFieldLabels = draftBizFieldLabels.map(function(item){
      if(typeof item === "string"){
        var lbl = item.trim();
        return lbl ? { label: lbl, options: [] } : null;
      }
      var l = String((item && item.label) || "").trim();
      if(!l) return null;
      var opts = Array.isArray(item.options)
        ? item.options.map(function(o){ return String(o || "").trim(); }).filter(Boolean)
        : String(item.options || "").split(",").map(function(o){ return o.trim(); }).filter(Boolean);
      return { label: l, options: opts };
    }).filter(Boolean);
    draftBizFieldLabels = biz.customFieldLabels.map(function(f){ return { label: f.label, options: (f.options||[]).slice() }; });
  }
  try{ localStorage.setItem(BIZ_KEY, JSON.stringify(biz));
  if(typeof window.tzPushCloudPrefs === "function") window.tzPushCloudPrefs(); }catch(e){}
}
function updateBizQrPreview(){
  var img = $("bizQrPreview"), rm = $("removeBizQr");
  if(!img) return;
  if(biz.qrUrl){
    img.src = biz.qrUrl;
    img.style.display = "block";
    if(rm) rm.style.display = "inline-flex";
  } else {
    img.style.display = "none";
    if(rm) rm.style.display = "none";
  }
}
function updateBizLogoPreview(){
  var img = $("bizLogoPreview");
  img.src = biz.logoUrl || "data:image/webp;base64,UklGRtQGAABXRUJQVlA4IMgGAAAwIgCdASqgAKAAPmEuk0ekIiQhpJSZYIAMCWMA1PiA/M8jN1HLNeicveO71GeYB+oXSV8wH7Q+rf/rv1g9xHoJf2jqE/QA8tD2WP7h/0/2ZY0+2mxZamqt6ar5N0VEL7Z6nvGXqLp2Gszt9nK/bqY+6jfh0ZQeJz+SYreP7IXs9goI8Gni/3JRgePZB+RugRDJ65cG0K2/IUkSJo8aUdR5S+m9FW0U5l4TW1AoRlBgsP+JhwIyGPo47gPDJUkiSYKDnuhD2FcAqD22ay76YnKNp6PG9gMw84A1DJea081QzGvDJtCpRaSMskjdxlprGXMxa7QXbc5Fs0Ty+IQtBhwjRXF2wJjRW9qatLW9CwKjtnlCd1tcCqIQnmgA/vw3i86ObRanWr4ZG5W0fl8h/LRF1k70j5Vpx525fhrMX0+2NIXkB6QchEOuNmXlTdelIojgN7ch+QdheeFsBh5Jz/gDGh2z9OVCmI+6Ova2+pI+mRRCh0uKBUuPC8iR7DApuNh+1Ce0Hz+LYnWw74W1g/g31q0kiBaj6twzWH4Y6UXwINB9rzB66b870zno5DdgidWDlQoRVIBi9jy/a//3jNTJ0hpRZlYsExnCXgi0kRGnUOZ9UXEc64UlzRNLqDddbAIF5ZPhqBuPfvc72ficVB7EjdiJPXoDvLfEHMzXPp6SoUXOP2q7ofvvtcq28AX/6x7wL43kXqBbBVpPoP+I2vdvqFte54RBuK24vSJPmyxmFSLzjGki7VGTm/IQ8aX0dvUoDroTYbLmP86cWH/+PaL5/EPg+5oUVONNZsxnYDvdj82yAMgh1oBFQqEWDSeaNs97A3kTCGkLWLZqQC5r+Q2JFmavG7ZWAN0hyiGtVkmqKWUS7UFtfhuyz2E22OjyciH12KPLsmw2lwaLJsK7mBeH2i4kgJu5XWgWV3zGcaYp8+rmszETHfEIdRMdcnzEDboPzKdtNKFC7x8xCCi6MXh2V7B3emGU42Uzt0z9pv3AimDDh1tjZjX1D2BYZfOXkrwnm3fc+MXCVxVIMsqmcL2XcWgB1swQbEK/wR25ZkvIH1AzQSkWT8H8zUmLNL5m2s4M0NCTbZ87Lx335382ibqiC6FbEUsDxnnpNQwOUt/LJic29ObcPMrCgEHEE4VOkyelmEeHLwpLWc9jhl27cvCw/ERPh8JV88ydP6pxONgQF/+SwG31cR0JxbwyHhV3F5m8dfisEcn5DiJ3haxQK7OTK4OcookTLXaMvaJo4PYc57JMLeHvQhMmASb6CggxJ7VJta/zjzxT91eLuLRzeZVcW6drSG3QOmE8B3uNXeXZ7o5iga61bwLiobM2nRtp8CNGxOEmaDSphBu/PCoXNv4IPE4j2jxZxMsL0Gz7zDP4e88DAsE164HgZC0y6BcFF+N0zGdTcPZDhjtfQc8n16+tXXPSHus4WDfWxJik/+YkmsP3DdjIFiR3EShnxqjr8as6f8yQW5Sec8pTPVfuxw+x+FaX/eHJQOlsasK8BH7s2NzsXQG9C3b/ma1H6WMqIab9l09eGjI+2bj++PBGTl5+zym6F3+ORIY1AO/FMudEWgAvYKDlL5BuWAYYDohQrTQnOQPyXC6UpX5I4GmPkrY1FSYZtA7bnu7JjrWxxMRBQKH+VKB0lRWoYJXDL4jAxml4Kc15JjxDtLUUs7UdoGxdxwrKzzHGQWTMCll4e7p08qv575+jGQZY9UXZh1+Vw6AkpAM5UrD6F8UPWo+09nXHgjlacWhdjk4HgLvaDpvxvusX3A0dRPTaCbU/Ase2MxFVMGBvTcAeZ2qSGFbbVtH/6bsXtxrwXw47Hyic9KUHv4NMjN6imolJAahA0IPSRGzgHN8ZJAQPX+uKKXmqlrTtSkiUiY23geuhCFOT1UnKQeuwCjnohOHma5vthc7/ffC8ZwkxB3UR+Ad/M0mHUvTPRSuf0SJILhbw7xGXAmiM4MOpaQYv48Ff4OLXe9msPE0qm67tcYqXwmDo3l9gSJuQBmefC+/xmDL0SgSOVMrky0lRP4oXcSRyUtTkG3MKKLBbXgnOMejhNe6xqz1UBICM+kge6SR1hsXfig7izVXXQro3yW+f0Kea26fDEYJ4csgHB+c+BlCRTbe2DcOH3q2+B6fFkZY2Ugo8Q8jx033NJ/vX1LBehLvwQ8M3X/e1370TDRFZyg54YKpdSThN8PhZRjGM0R9oRpZdz8PYyDu234X9LchVQJUExHxFOO12dj4LM+s1IP5x5f4l/g2q1nJov7EKI/t5jPMtGy+MPugCIUBsYmF0f5KSsy4AsYUAABHK9RYrESGAAA==";
  img.style.display = "block";
}
function saveCatalog(){ try{ localStorage.setItem(CAT_KEY, JSON.stringify(catalog)); if(typeof window.tzPushCloudPrefs === "function") window.tzPushCloudPrefs(); }catch(e){} }
function saveInvoices(){ try{ localStorage.setItem(INV_KEY, JSON.stringify(invoices)); }catch(e){} }
function nextInvNo(){ var yr = new Date().getFullYear(), maxN = 0; (invoices || []).forEach(function(inv){ var m = String(inv && inv.invNo || "").match(new RegExp("INV-" + yr + "-(\\d+)")); if(m){ var n = parseInt(m[1], 10); if(n > maxN) maxN = n; } }); return "INV-" + yr + "-" + String(maxN + 1).padStart(3,"0"); }

$("bName").value = biz.name || "";
$("bGstin").value = biz.gstin || "";
$("bPhone").value = biz.phone || "";
$("bAddr").value = biz.addr || "";
if($("bUpi")) $("bUpi").value = biz.upiId || "";
$("invNo").value = nextInvNo();
$("invDate").value = today();
updateBizLogoPreview();
updateBizQrPreview();

if($("bizQrFile")){
  $("bizQrFile").onchange = function(ev){
    var file = ev.target.files && ev.target.files[0];
    if(!file) return;
    readAndResizeImage(file, 360, function(dataUrl){
      biz.qrUrl = dataUrl;
      persistBiz();
      updateBizQrPreview();
      toast("Payment QR added! Click Save Business Profile to keep it.");
    });
  };
}
if($("removeBizQr")){
  $("removeBizQr").onclick = function(){
    biz.qrUrl = "";
    persistBiz();
    updateBizQrPreview();
    toast("Payment QR removed.");
  };
}
function renderBizSummaryMode(editing){
  var hasSaved = !!(biz && biz.name);
  var sumBox = $("bizSavedSummary"), formBox = $("bizEditForm"), cancelBtn = $("cancelBizEditBtn");
  if(!sumBox || !formBox) return;
  if(hasSaved && !editing){
    var parts = [];
    if(biz.phone) parts.push(biz.phone);
    if(biz.upiId) parts.push("UPI: " + biz.upiId);
    if(biz.gstin) parts.push("GSTIN: " + biz.gstin);
    if(Array.isArray(biz.customFieldLabels) && biz.customFieldLabels.length) parts.push("Bill Fields: " + biz.customFieldLabels.map(function(f){ return typeof f === "string" ? f : (f && f.label ? f.label : ""); }).filter(Boolean).join(", "));
    $("bizSumName").textContent = biz.name;
    $("bizSumMeta").textContent = parts.length ? parts.join(" · ") : "Business details saved";
    sumBox.style.display = "flex";
    formBox.style.display = "none";
  } else {
    sumBox.style.display = "none";
    formBox.style.display = "block";
    if(cancelBtn) cancelBtn.style.display = hasSaved ? "inline-flex" : "none";
  }
}
if($("editBizBtn")){
  $("editBizBtn").onclick = function(){
    if(typeof draftBizFieldLabels !== "undefined"){
      draftBizFieldLabels = Array.isArray(biz.customFieldLabels) ? biz.customFieldLabels.map(function(f){
      if(typeof f === "string") return { label: f, options: [] };
      return { label: f.label || "", options: Array.isArray(f.options) ? f.options.slice() : [] };
    }) : [];
      if(typeof renderBizCustomFieldsList === "function") renderBizCustomFieldsList();
    }
    renderBizSummaryMode(true);
  };
}
if($("cancelBizEditBtn")){
  $("cancelBizEditBtn").onclick = function(){ renderBizSummaryMode(false); };
}
if(biz.name) {
  $("profileSyncStatus").textContent = "Saved";
  $("profileSyncStatus").className = "badge gr";
}
renderBizSummaryMode(false);

// Resize & compress uploaded logo so it stays crisp and lightweight
function readAndResizeImage(file, maxSize, cb){
  var reader = new FileReader();
  reader.onload = function(ev){
    var img = new Image();
    img.onload = function(){
      var scale = Math.min(1, maxSize / Math.max(img.width, img.height));
      var w = Math.max(1, Math.round(img.width * scale)), h = Math.max(1, Math.round(img.height * scale));
      var canvas = document.createElement("canvas");
      canvas.width = w; canvas.height = h;
      var ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, w, h);
      cb(canvas.toDataURL("image/png"), canvas);
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
}

$("bizLogoFile").onchange = function(){
  var file = this.files && this.files[0];
  if(!file) return;
  readAndResizeImage(file, 360, async function(dataUrl, canvas){
    // Show immediately in preview
    biz.logoUrl = dataUrl;
    updateBizLogoPreview();
    persistBiz();
    toast("Logo loaded! Click 'Save Business Profile' to sync.");

    // Also try uploading to Supabase Storage bucket 'business-logos'
    var em = localStorage.getItem(EMAIL_KEY);
    if(sb && em && canvas.toBlob){
      canvas.toBlob(async function(blob){
        try {
          var safeName = em.replace(/[^a-z0-9]/gi, "_") + "_" + Date.now() + ".png";
          var up = await sb.storage.from("business-logos").upload(safeName, blob, { contentType:"image/png", upsert:true });
          if(!up.error){
            var pub = sb.storage.from("business-logos").getPublicUrl(safeName);
            if(pub && pub.data && pub.data.publicUrl){
              biz.logoUrl = pub.data.publicUrl;
              persistBiz();
              toast("Logo uploaded to cloud storage!");
            }
          }
        } catch(e){}
      }, "image/png");
    }
  });
};

$("removeBizLogo").onclick = function(){
  biz.logoUrl = "";
  $("bizLogoFile").value = "";
  persistBiz();
  updateBizLogoPreview();
  toast("Logo removed.");
};

$("saveBizBtn").onclick = async function(){
  persistBiz();
  if(typeof window.tzPushCloudPrefs === "function") window.tzPushCloudPrefs();
  if(!biz.name){ toast("Enter your Business / Shop Name first."); return; }
  $("profileSyncStatus").textContent = "Saving…";
  $("profileSyncStatus").className = "badge wn";
  var em = localStorage.getItem(EMAIL_KEY);
  if(sb && em){
    try {
      var res = await sb.from("business_profiles").upsert({
        user_email: em,
        business_name: biz.name,
        gstin: biz.gstin,
        phone: biz.phone,
        address: biz.addr,
        logo_url: biz.logoUrl || "",
        updated_at: new Date().toISOString()
      });
      if(res.error){
        $("profileSyncStatus").textContent = "Saved locally";
        $("profileSyncStatus").className = "badge wn";
        setBillSync("Local Mode", "wn");
      } else {
        $("profileSyncStatus").textContent = "Cloud Synced";
        $("profileSyncStatus").className = "badge gr";
        setBillSync("Cloud Synced", "gr");
      }
    } catch(e) {
      $("profileSyncStatus").textContent = "Saved locally";
      $("profileSyncStatus").className = "badge wn";
    }
  } else {
    $("profileSyncStatus").textContent = "Saved locally";
    $("profileSyncStatus").className = "badge gr";
  }
  if(typeof renderBizCustomFieldsList === "function") renderBizCustomFieldsList();
  if(typeof syncDraftCustomFieldsFromProfile === "function") syncDraftCustomFieldsFromProfile();
  renderBizSummaryMode(false);
  toast("Business profile saved!");
};

// Catalog Items, Prices, Cost & Stock Qty
var _editingCatId = null;
window._tzCatEditing = false;
function renderCatalog(){
  $("catCount").textContent = catalog.length + " item" + (catalog.length === 1 ? "" : "s") + " saved";
  $("catalogList").innerHTML = catalog.length ? catalog.map(function(it){
    var stQty = Number(it.stock != null ? it.stock : (it.qty != null ? it.qty : 0)) || 0;
    var costVal = Number(it.cost != null ? it.cost : 0) || 0;
    if(_editingCatId !== null && String(it.id) === String(_editingCatId)){
      return '<div class="cat-item" style="flex-direction:column;align-items:stretch;gap:8px;border:1px solid #6366f1">'+
        '<div style="display:grid;grid-template-columns:2fr 1fr;gap:6px">'+
          '<div><label style="font-size:11px;color:var(--mut)">Item Name</label><input type="text" data-ec-name="'+it.id+'" value="'+esc(it.name)+'" placeholder="Item name" style="width:100%;padding:6px 8px;font-size:12.5px"></div>'+
          '<div><label style="font-size:11px;color:var(--mut)">GST %</label><select data-ec-gst="'+it.id+'" style="width:100%;padding:6px 8px;font-size:12.5px">'+
            [0,5,12,18,28].map(function(g){ return '<option value="'+g+'"'+(Number(it.gst)===g?' selected':'')+'>GST '+g+'%</option>'; }).join("")+
          '</select></div>'+
        '</div>'+
        '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px">'+
          '<div><label style="font-size:11px;color:var(--mut)">Selling Price</label><input type="number" step="0.01" min="0" data-ec-price="'+it.id+'" value="'+esc(it.price)+'" placeholder="Price" style="width:100%;padding:6px 8px;font-size:12.5px"></div>'+
          '<div><label style="font-size:11px;color:var(--mut)">Cost Price</label><input type="number" step="0.01" min="0" data-ec-cost="'+it.id+'" value="'+esc(costVal)+'" placeholder="Cost" style="width:100%;padding:6px 8px;font-size:12.5px"></div>'+
          '<div><label style="font-size:11px;color:var(--mut)">Stock Qty</label><input type="number" step="any" min="0" data-ec-stock="'+it.id+'" value="'+esc(stQty)+'" placeholder="0" style="width:100%;padding:6px 8px;font-size:12.5px"></div>'+
        '</div>'+
        '<div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">'+
          '<button type="button" class="btn sm ok" data-savecat="'+it.id+'">Save</button>'+
          '<button type="button" class="btn sm sec" data-cancelcat="'+it.id+'">Cancel</button>'+
        '</div></div>';
    }
    var stBadgeCls = stQty <= 0 ? "rd" : (stQty <= 5 ? "wn" : "gr");
    var stBadgeTxt = stQty <= 0 ? "Out of stock" : ("Stock: " + stQty);
    return '<div class="cat-item">'+
      '<div><strong>'+esc(it.name)+'</strong> <span class="badge ac">GST '+it.gst+'%</span> <span class="badge '+stBadgeCls+'">'+stBadgeTxt+'</span>'+
      '<div class="mu">Price: '+fmt2(it.price)+(costVal > 0 ? ' · Cost: '+fmt2(costVal) : '')+'</div></div>'+
      '<div style="display:flex;gap:6px;flex-wrap:wrap">'+
        '<button type="button" class="btn sm ok" data-usecat="'+it.id+'">+ Add to Bill</button>'+
        '<button type="button" class="btn sm sec" data-editcat="'+it.id+'">Edit</button>'+
        '<button type="button" class="btn sm danger" data-delcat="'+it.id+'">Delete</button>'+
      '</div></div>';
  }).join("") : '<div class="mu" style="margin-top:8px">No items saved yet. Add the products or services you sell above.</div>';

  $("quickPickWrap").classList.toggle("hide", catalog.length === 0);
  if(catalog.length){
    $("quickPickSelect").innerHTML = catalog.map(function(it){
      var sq = Number(it.stock != null ? it.stock : (it.qty != null ? it.qty : 0)) || 0;
      return '<option value="'+it.id+'">'+esc(it.name)+' — '+fmt2(it.price)+' (Stock: '+sq+', GST '+it.gst+'%)</option>';
    }).join("");
  }

  document.querySelectorAll("[data-usecat]").forEach(function(b){
    b.onclick = function(){
      var it = catalog.find(function(x){ return x.id == b.dataset.usecat; });
      if(it) addCatalogItemToDraft(it);
    };
  });
  document.querySelectorAll("[data-editcat]").forEach(function(b){
    b.onclick = function(ev){
      if(ev && ev.preventDefault) ev.preventDefault();
      _editingCatId = b.dataset.editcat;
      window._tzCatEditing = true;
      renderCatalog();
      var nf = document.querySelector('[data-ec-name="'+_editingCatId+'"]');
      if(nf && nf.focus) nf.focus();
    };
  });
  document.querySelectorAll("[data-cancelcat]").forEach(function(b){
    b.onclick = function(ev){
      if(ev && ev.preventDefault) ev.preventDefault();
      _editingCatId = null;
      window._tzCatEditing = false;
      renderCatalog();
    };
  });
  document.querySelectorAll("[data-savecat]").forEach(function(b){
    b.onclick = async function(ev){
      if(ev && ev.preventDefault) ev.preventDefault();
      var cid = b.dataset.savecat;
      var it = catalog.find(function(x){ return String(x.id) === String(cid); });
      if(!it) return;
      var nameEl = document.querySelector('[data-ec-name="'+cid+'"]');
      var priceEl = document.querySelector('[data-ec-price="'+cid+'"]');
      var costEl = document.querySelector('[data-ec-cost="'+cid+'"]');
      var stockEl = document.querySelector('[data-ec-stock="'+cid+'"]');
      var gstEl = document.querySelector('[data-ec-gst="'+cid+'"]');
      var newName = (nameEl ? nameEl.value : "").trim();
      var newPrice = Number(priceEl ? priceEl.value : it.price);
      var newCost = Math.max(0, Number(costEl ? costEl.value : (it.cost || 0)) || 0);
      var newStock = Math.max(0, Number(stockEl ? stockEl.value : (it.stock || 0)) || 0);
      var newGst = Number(gstEl ? gstEl.value : it.gst) || 0;
      if(!newName || !(newPrice >= 0)){ toast("Enter a valid item name and price."); return; }
      it.name = newName;
      it.price = newPrice;
      it.cost = newCost;
      it.stock = newStock;
      it.qty = newStock;
      it.gst = newGst;
      _editingCatId = null;
      window._tzCatEditing = false;
      saveCatalog();
      renderCatalog();
      toast("Updated '" + newName + "'!");
      var em = localStorage.getItem(EMAIL_KEY);
      if(sb && em){
        try {
          var res = await sb.from("business_items").update({
            item_name: newName, unit_price: newPrice, default_gst: newGst
          }).eq("id", it.id).eq("user_email", em);
          setBillSync(res.error ? "Sync issue" : "Cloud Synced", res.error ? "wn" : "gr");
        } catch(e){}
      }
    };
  });
  document.querySelectorAll("[data-delcat]").forEach(function(b){
    b.onclick = async function(){
      var removed = catalog.find(function(x){ return x.id == b.dataset.delcat; });
      catalog = catalog.filter(function(x){ return x.id != b.dataset.delcat; });
      saveCatalog(); renderCatalog(); toast("Item removed.");
      var em = localStorage.getItem(EMAIL_KEY);
      if(sb && em && removed){
        try {
          var res = await sb.from("business_items").delete().eq("id", removed.id).eq("user_email", em);
          setBillSync(res.error ? "Sync issue" : "Cloud Synced", res.error ? "wn" : "gr");
        } catch(e){}
      }
    };
  });
}

function addCatalogItemToDraft(it){
  if(draftItems.length === 1 && !draftItems[0].desc && !(Number(draftItems[0].rate) > 0)){
    draftItems[0] = { desc: it.name, qty: 1, rate: Number(it.price) };
  } else {
    draftItems.push({ desc: it.name, qty: 1, rate: Number(it.price) });
  }
  $("gstRate").value = String(it.gst);
  renderBillItems();
  toast("Added '" + it.name + "' to invoice.");
}
$("quickPickBtn").onclick = function(){
  var id = $("quickPickSelect").value;
  var it = catalog.find(function(x){ return x.id == id; });
  if(it) addCatalogItemToDraft(it);
};

$("addCatBtn").onclick = async function(){
  var name = $("catName").value.trim();
  var price = Number($("catPrice").value);
  var cost = Math.max(0, Number($("catCost") ? $("catCost").value : 0) || 0);
  var stock = Math.max(0, Number($("catStock") ? $("catStock").value : 0) || 0);
  var gst = Number($("catGst").value) || 0;
  if(!name || !(price >= 0)){ toast("Enter an item name and valid price."); return; }
  var item = { id: Date.now(), name: name, price: price, cost: cost, stock: stock, qty: stock, gst: gst };
  catalog.unshift(item);
  saveCatalog();
  $("catName").value = ""; $("catPrice").value = "";
  if($("catCost")) $("catCost").value = "";
  if($("catStock")) $("catStock").value = "";
  renderCatalog();
  toast("Saved '" + name + "' to catalog!");

  var em = localStorage.getItem(EMAIL_KEY);
  if(sb && em){
    try {
      var res = await sb.from("business_items").insert({
        user_email: em, item_name: name, unit_price: price, default_gst: gst
      }).select("id").maybeSingle();
      if(!res.error && res.data && res.data.id != null){
        item.id = res.data.id;
        saveCatalog();
        renderCatalog();
      }
      setBillSync(res.error ? "Local Mode" : "Cloud Synced", res.error ? "wn" : "gr");
    } catch(e){}
  }
};

// Invoice Builder
function calcBill(){
  var sub = draftItems.reduce(function(acc,it){ return acc + (Number(it.qty)||0)*(Number(it.rate)||0); }, 0);
  var discEl = document.getElementById("tzDiscVal");
  var discTypeEl = document.getElementById("tzDiscType");
  var roundEl = document.getElementById("tzRoundOff");
  var discVal = discEl ? Math.max(0, Number(discEl.value) || 0) : 0;
  var discType = discTypeEl ? discTypeEl.value : "pct";
  var disc = discType === "pct" ? (sub * Math.min(100, discVal) / 100) : Math.min(sub, discVal);
  var taxable = Math.max(0, sub - disc);
  var gstPct = Number($("gstRate").value) || 0;
  var tax = taxable * gstPct / 100;
  var rawGrand = taxable + tax;
  var roundOff = 0;
  var grand = rawGrand;
  if(roundEl && roundEl.checked){
    grand = Math.round(rawGrand);
    roundOff = grand - rawGrand;
  }
  return { sub:sub, disc:disc, discVal:discVal, discType:discType, taxable:taxable, gstPct:gstPct, tax:tax, halfTax:tax/2, roundOff:roundOff, grand:grand };
}
function renderBillItems(){
  $("billItems").innerHTML = draftItems.map(function(it, idx){
    var amt = (Number(it.qty)||0)*(Number(it.rate)||0);
    return '<tr>'+
      '<td><input type="text" data-i="'+idx+'" data-f="desc" value="'+esc(it.desc)+'" placeholder="Product or service"></td>'+
      '<td><input type="number" min="0" step="any" data-i="'+idx+'" data-f="qty" value="'+esc(it.qty)+'" style="text-align:right"></td>'+
      '<td><input type="number" min="0" step="any" data-i="'+idx+'" data-f="rate" value="'+esc(it.rate)+'" style="text-align:right"></td>'+
      '<td class="num"><b>'+fmt2(amt)+'</b></td>'+
      '<td><button type="button" class="btn danger sm" data-del="'+idx+'">✕</button></td>'+
    '</tr>';
  }).join("");

  $("billItems").querySelectorAll("input").forEach(function(inp){
    inp.oninput = function(){
      var i=+inp.dataset.i, f=inp.dataset.f;
      draftItems[i][f] = f==="desc" ? inp.value : Number(inp.value);
      var rowAmt = (Number(draftItems[i].qty)||0)*(Number(draftItems[i].rate)||0);
      inp.closest("tr").querySelector("td.num b").textContent = fmt2(rowAmt);
      renderBillTotals();
    };
  });
  $("billItems").querySelectorAll("button[data-del]").forEach(function(b){
    b.onclick = function(){
      if(draftItems.length === 1){ draftItems[0] = {desc:"", qty:1, rate:0}; }
      else { draftItems.splice(+b.dataset.del, 1); }
      renderBillItems(); renderBillTotals();
    };
  });
  renderBillTotals();
}
function renderBillTotals(){
  var t = calcBill();
  var h = '<div class="kv"><span>Subtotal</span><b>'+fmt2(t.sub)+'</b></div>';
  if(t.disc > 0.004){
    h += '<div class="kv"><span>Discount'+(t.discType==="pct"?' ('+t.discVal+'%)':'')+'</span><b style="color:#10b981">-'+fmt2(t.disc)+'</b></div>';
  }
  if(t.gstPct > 0){
    h += '<div class="kv"><span>CGST ('+(t.gstPct/2)+'%)</span><b>'+fmt2(t.halfTax)+'</b></div>';
    h += '<div class="kv"><span>SGST ('+(t.gstPct/2)+'%)</span><b>'+fmt2(t.halfTax)+'</b></div>';
  }
  if(Math.abs(t.roundOff) > 0.004){
    h += '<div class="kv"><span>Round-Off</span><b>'+(t.roundOff>=0?'+':'')+fmt2(t.roundOff)+'</b></div>';
  }
  h += '<div class="kv grand"><span>Grand Total</span><b>'+fmt2(t.grand)+'</b></div>';
  $("billTotals").innerHTML = h;
}
$("addItemRow").onclick = function(){ draftItems.push({desc:"", qty:1, rate:0}); renderBillItems(); };
$("gstRate").onchange = renderBillTotals;

if(!Array.isArray(biz.customFieldLabels)) biz.customFieldLabels = [];
function normalizeBizField(item){
  if(typeof item === "string") return { label: item.trim(), options: [] };
  if(!item) return { label: "", options: [] };
  var opts = Array.isArray(item.options)
    ? item.options.map(function(o){ return String(o || "").trim(); }).filter(Boolean)
    : String(item.options || "").split(",").map(function(o){ return o.trim(); }).filter(Boolean);
  return { label: String(item.label || "").trim(), options: opts };
}
var draftBizFieldLabels = biz.customFieldLabels.map(normalizeBizField);

function renderBizCustomFieldsList(){
  var box = $("bizCustomFieldsList");
  if(!box) return;
  if(!draftBizFieldLabels.length){
    box.innerHTML = '<div class="mu" style="font-size:12px">No custom fields yet. Click <b>+ Add Bill Field</b> to add items like <b>Referred Doctor</b> or <b>Age / Sex</b>.</div>';
    return;
  }
  box.innerHTML = draftBizFieldLabels.map(function(f, idx){
    var obj = normalizeBizField(f);
    draftBizFieldLabels[idx] = obj;
    var optStr = (obj.options || []).join(", ");
    return '<div style="display:grid;grid-template-columns:1fr 1.4fr auto;gap:8px;align-items:center">' +
      '<input type="text" data-bf-i="'+idx+'" data-bf-f="label" value="'+esc(obj.label)+'" placeholder="Field name (e.g. Referred Doctor)">' +
      '<input type="text" data-bf-i="'+idx+'" data-bf-f="options" value="'+esc(optStr)+'" placeholder="Dropdown options, comma separated (optional)">' +
      '<button type="button" class="btn danger sm" data-bf-del="'+idx+'">✕</button>' +
    '</div>';
  }).join("");
  box.querySelectorAll("input").forEach(function(inp){
    inp.oninput = function(){
      var i = +inp.dataset.bfI, f = inp.dataset.bfF;
      var cur = normalizeBizField(draftBizFieldLabels[i]);
      if(f === "label"){
        cur.label = inp.value;
      } else {
        cur.options = inp.value.split(",").map(function(o){ return o.trim(); }).filter(Boolean);
      }
      draftBizFieldLabels[i] = cur;
    };
  });
  box.querySelectorAll("button[data-bf-del]").forEach(function(b){
    b.onclick = function(){
      draftBizFieldLabels.splice(+b.dataset.bfDel, 1);
      renderBizCustomFieldsList();
    };
  });
}

if($("addBizFieldBtn")){
  $("addBizFieldBtn").onclick = function(){
    draftBizFieldLabels.push({ label: "", options: [] });
    renderBizCustomFieldsList();
  };
}

function getProfileCustomFieldDefaults(){
  return (Array.isArray(biz.customFieldLabels) ? biz.customFieldLabels : [])
    .map(normalizeBizField)
    .filter(function(f){ return !!f.label; })
    .map(function(f){ return { label: f.label, value: "", options: f.options.slice(), fromProfile: true, customMode: false }; });
}

var draftCustomFields = getProfileCustomFieldDefaults();

function syncDraftCustomFieldsFromProfile(){
  var existingVals = {};
  (draftCustomFields || []).forEach(function(f){
    if(f.label) existingVals[f.label.toLowerCase()] = f.value || "";
  });
  var extras = (draftCustomFields || []).filter(function(f){ return !f.fromProfile && ((f.label||"").trim() || (f.value||"").trim()); });
  var next = getProfileCustomFieldDefaults().map(function(f){
    var k = f.label.toLowerCase();
    return { label: f.label, value: existingVals[k] || "", options: f.options.slice(), fromProfile: true, customMode: false };
  });
  draftCustomFields = next.concat(extras);
  renderCustomFields();
}

function renderCustomFields(){
  var wrap = $("customFieldsWrap");
  if(!wrap) return;
  if(!draftCustomFields.length){
    wrap.innerHTML = "";
    return;
  }
  wrap.innerHTML = draftCustomFields.map(function(f, idx){
    if(f.fromProfile){
      var opts = Array.isArray(f.options) ? f.options : [];
      if(opts.length > 0 && !f.customMode){
        var isCustomVal = f.value && opts.indexOf(f.value) === -1;
        var optHtml = '<option value="">— Select '+esc(f.label)+' —</option>' +
          opts.map(function(o){
            return '<option value="'+esc(o)+'"'+(f.value === o ? ' selected' : '')+'>'+esc(o)+'</option>';
          }).join("") +
          '<option value="__OTHER__"'+(isCustomVal ? ' selected' : '')+'>Other (type manually)…</option>';
        return '<div>' +
          '<label>'+esc(f.label)+'</label>' +
          '<select data-cf-sel="'+idx+'">'+optHtml+'</select>' +
        '</div>';
      }
      return '<div>' +
        '<label style="display:flex;justify-content:space-between;align-items:center">' +
          '<span>'+esc(f.label)+'</span>' +
          (opts.length > 0 ? '<button type="button" class="btn sec sm" data-cf-back="'+idx+'" style="padding:1px 6px;font-size:10.5px">List</button>' : '') +
        '</label>' +
        '<input type="text" data-cf-i="'+idx+'" data-cf-f="value" value="'+esc(f.value)+'" placeholder="Enter '+esc(f.label)+'">' +
      '</div>';
    }
    return '<div>' +
      '<label style="display:flex;justify-content:space-between;align-items:center;gap:4px">'+
        '<input type="text" data-cf-i="'+idx+'" data-cf-f="label" value="'+esc(f.label)+'" placeholder="Field name" style="padding:2px 6px;font-size:11.5px;height:auto;border:none;background:transparent;color:var(--mut);font-weight:700;min-width:0;flex:1">' +
        '<button type="button" class="btn danger sm" data-cf-del="'+idx+'" style="padding:1px 6px;font-size:11px;line-height:1.2">✕</button>' +
      '</label>' +
      '<input type="text" data-cf-i="'+idx+'" data-cf-f="value" value="'+esc(f.value)+'" placeholder="Enter value">' +
    '</div>';
  }).join("");
  wrap.querySelectorAll("select[data-cf-sel]").forEach(function(sel){
    sel.onchange = function(){
      var i = +sel.dataset.cfSel;
      if(sel.value === "__OTHER__"){
        draftCustomFields[i].customMode = true;
        draftCustomFields[i].value = "";
        renderCustomFields();
      } else {
        draftCustomFields[i].value = sel.value;
      }
    };
  });
  wrap.querySelectorAll("button[data-cf-back]").forEach(function(b){
    b.onclick = function(){
      var i = +b.dataset.cfBack;
      draftCustomFields[i].customMode = false;
      renderCustomFields();
    };
  });
  wrap.querySelectorAll("input").forEach(function(inp){
    inp.oninput = function(){
      var i = +inp.dataset.cfI, f = inp.dataset.cfF;
      draftCustomFields[i][f] = inp.value;
    };
  });
  wrap.querySelectorAll("button[data-cf-del]").forEach(function(b){
    b.onclick = function(){
      draftCustomFields.splice(+b.dataset.cfDel, 1);
      renderCustomFields();
    };
  });
}

if($("addCustomFieldBtn")){
  $("addCustomFieldBtn").onclick = function(){
    draftCustomFields.push({ label: "", value: "", fromProfile: false });
    renderCustomFields();
  };
}
renderBizCustomFieldsList();
renderCustomFields();

function packNotesWithCustomFields(notes, customFields, payMethod, meta){
  var cleanNotes = (notes || "").trim();
  var parts = [];
  var pm = String(payMethod || "").trim();
  if(pm) parts.push("[[SSR_PM]]" + pm + "[[/SSR_PM]]");
  var cf = (customFields || []).filter(function(f){ return (f.label||"").trim() || (f.value||"").trim(); });
  if(cf.length) parts.push("[[SSR_CF]]" + JSON.stringify(cf) + "[[/SSR_CF]]");
  if(meta && typeof meta === "object"){
    try {
      var bz = meta.bizSnapshot ? {
        name: meta.bizSnapshot.name || "", gstin: meta.bizSnapshot.gstin || "",
        phone: meta.bizSnapshot.phone || "", addr: meta.bizSnapshot.addr || "",
        logoUrl: meta.bizSnapshot.logoUrl || "", upiId: meta.bizSnapshot.upiId || "",
        qrUrl: meta.bizSnapshot.qrUrl || ""
      } : null;
      var payload = {
        d: Number(meta.disc || 0) || 0,
        dv: Number(meta.discVal || 0) || 0,
        dt: String(meta.discType || "flat"),
        ro: Number(meta.roundOff || 0) || 0,
        bz: bz
      };
      parts.push("[[TZ_META]]" + JSON.stringify(payload) + "[[/TZ_META]]");
    } catch(_) {}
  }
  if(!parts.length) return cleanNotes;
  return cleanNotes ? parts.join("\n") + "\n" + cleanNotes : parts.join("\n");
}

function unpackNotesAndCustomFields(rawNotes){
  var str = String(rawNotes || "");
  var pm = "";
  var mp = str.match(/\[\[SSR_PM\]\]([\s\S]*?)\[\[\/SSR_PM\]\]\n?/);
  if(mp){
    pm = String(mp[1] || "").trim();
    str = str.replace(mp[0], "");
  }
  var cf = [];
  var m = str.match(/\[\[SSR_CF\]\]([\s\S]*?)\[\[\/SSR_CF\]\]\n?/);
  if(m){
    try { var parsed = JSON.parse(m[1]); if(Array.isArray(parsed)) cf = parsed; } catch(e){}
    str = str.replace(m[0], "");
  }
  var meta = null;
  var mm = str.match(/\[\[TZ_META\]\]([\s\S]*?)\[\[\/TZ_META\]\]\n?/);
  if(mm){
    try { meta = JSON.parse(mm[1]); } catch(e){}
    str = str.replace(mm[0], "");
  }
  return {
    notes: str.trim(),
    customFields: cf,
    payMethod: pm,
    disc: meta ? (Number(meta.d) || 0) : 0,
    discVal: meta ? (Number(meta.dv) || 0) : 0,
    discType: meta ? (meta.dt || "flat") : "flat",
    roundOff: meta ? (Number(meta.ro) || 0) : 0,
    bizSnapshot: (meta && meta.bz) ? meta.bz : null
  };
}

function buildInvoiceObj(){
  persistBiz();
  var t = calcBill();
  var cleanItems = draftItems.filter(function(it){ return it.desc.trim() || Number(it.rate)>0; });
  var cleanCF = draftCustomFields.filter(function(f){ return (f.label||"").trim() || (f.value||"").trim(); }).map(function(f){
    return { label: (f.label||"").trim(), value: (f.value||"").trim() };
  });
  return {
    id: Date.now(),
    invNo: $("invNo").value.trim() || nextInvNo(),
    date: $("invDate").value || today(),
    biz: Object.assign({}, biz),
    customer: $("cName").value.trim() || "Walk-in Customer",
    cPhone: $("cPhone").value.trim(),
    status: $("invStatus").value,
    payMethod: $("invPayMethod") ? $("invPayMethod").value : "UPI / QR Code",
    notes: $("invNotes").value.trim(),
    customFields: cleanCF,
    items: cleanItems,
    sub: t.sub, disc: t.disc || 0, discVal: t.discVal || 0, discType: t.discType || "flat", roundOff: t.roundOff || 0, gstPct: t.gstPct, tax: t.tax, halfTax: t.halfTax, grand: t.grand,
    recordedInFin: false
  };
}

function openInvoicePreview(inv){
  var logoSrc = (inv.biz && inv.biz.logoUrl) ? inv.biz.logoUrl : "data:image/webp;base64,UklGRtQGAABXRUJQVlA4IMgGAAAwIgCdASqgAKAAPmEuk0ekIiQhpJSZYIAMCWMA1PiA/M8jN1HLNeicveO71GeYB+oXSV8wH7Q+rf/rv1g9xHoJf2jqE/QA8tD2WP7h/0/2ZY0+2mxZamqt6ar5N0VEL7Z6nvGXqLp2Gszt9nK/bqY+6jfh0ZQeJz+SYreP7IXs9goI8Gni/3JRgePZB+RugRDJ65cG0K2/IUkSJo8aUdR5S+m9FW0U5l4TW1AoRlBgsP+JhwIyGPo47gPDJUkiSYKDnuhD2FcAqD22ay76YnKNp6PG9gMw84A1DJea081QzGvDJtCpRaSMskjdxlprGXMxa7QXbc5Fs0Ty+IQtBhwjRXF2wJjRW9qatLW9CwKjtnlCd1tcCqIQnmgA/vw3i86ObRanWr4ZG5W0fl8h/LRF1k70j5Vpx525fhrMX0+2NIXkB6QchEOuNmXlTdelIojgN7ch+QdheeFsBh5Jz/gDGh2z9OVCmI+6Ova2+pI+mRRCh0uKBUuPC8iR7DApuNh+1Ce0Hz+LYnWw74W1g/g31q0kiBaj6twzWH4Y6UXwINB9rzB66b870zno5DdgidWDlQoRVIBi9jy/a//3jNTJ0hpRZlYsExnCXgi0kRGnUOZ9UXEc64UlzRNLqDddbAIF5ZPhqBuPfvc72ficVB7EjdiJPXoDvLfEHMzXPp6SoUXOP2q7ofvvtcq28AX/6x7wL43kXqBbBVpPoP+I2vdvqFte54RBuK24vSJPmyxmFSLzjGki7VGTm/IQ8aX0dvUoDroTYbLmP86cWH/+PaL5/EPg+5oUVONNZsxnYDvdj82yAMgh1oBFQqEWDSeaNs97A3kTCGkLWLZqQC5r+Q2JFmavG7ZWAN0hyiGtVkmqKWUS7UFtfhuyz2E22OjyciH12KPLsmw2lwaLJsK7mBeH2i4kgJu5XWgWV3zGcaYp8+rmszETHfEIdRMdcnzEDboPzKdtNKFC7x8xCCi6MXh2V7B3emGU42Uzt0z9pv3AimDDh1tjZjX1D2BYZfOXkrwnm3fc+MXCVxVIMsqmcL2XcWgB1swQbEK/wR25ZkvIH1AzQSkWT8H8zUmLNL5m2s4M0NCTbZ87Lx335382ibqiC6FbEUsDxnnpNQwOUt/LJic29ObcPMrCgEHEE4VOkyelmEeHLwpLWc9jhl27cvCw/ERPh8JV88ydP6pxONgQF/+SwG31cR0JxbwyHhV3F5m8dfisEcn5DiJ3haxQK7OTK4OcookTLXaMvaJo4PYc57JMLeHvQhMmASb6CggxJ7VJta/zjzxT91eLuLRzeZVcW6drSG3QOmE8B3uNXeXZ7o5iga61bwLiobM2nRtp8CNGxOEmaDSphBu/PCoXNv4IPE4j2jxZxMsL0Gz7zDP4e88DAsE164HgZC0y6BcFF+N0zGdTcPZDhjtfQc8n16+tXXPSHus4WDfWxJik/+YkmsP3DdjIFiR3EShnxqjr8as6f8yQW5Sec8pTPVfuxw+x+FaX/eHJQOlsasK8BH7s2NzsXQG9C3b/ma1H6WMqIab9l09eGjI+2bj++PBGTl5+zym6F3+ORIY1AO/FMudEWgAvYKDlL5BuWAYYDohQrTQnOQPyXC6UpX5I4GmPkrY1FSYZtA7bnu7JjrWxxMRBQKH+VKB0lRWoYJXDL4jAxml4Kc15JjxDtLUUs7UdoGxdxwrKzzHGQWTMCll4e7p08qv575+jGQZY9UXZh1+Vw6AkpAM5UrD6F8UPWo+09nXHgjlacWhdjk4HgLvaDpvxvusX3A0dRPTaCbU/Ase2MxFVMGBvTcAeZ2qSGFbbVtH/6bsXtxrwXw47Hyic9KUHv4NMjN6imolJAahA0IPSRGzgHN8ZJAQPX+uKKXmqlrTtSkiUiY23geuhCFOT1UnKQeuwCjnohOHma5vthc7/ffC8ZwkxB3UR+Ad/M0mHUvTPRSuf0SJILhbw7xGXAmiM4MOpaQYv48Ff4OLXe9msPE0qm67tcYqXwmDo3l9gSJuQBmefC+/xmDL0SgSOVMrky0lRP4oXcSRyUtTkG3MKKLBbXgnOMejhNe6xqz1UBICM+kge6SR1hsXfig7izVXXQro3yW+f0Kea26fDEYJ4csgHB+c+BlCRTbe2DcOH3q2+B6fFkZY2Ugo8Q8jx033NJ/vX1LBehLvwQ8M3X/e1370TDRFZyg54YKpdSThN8PhZRjGM0R9oRpZdz8PYyDu234X9LchVQJUExHxFOO12dj4LM+s1IP5x5f4l/g2q1nJov7EKI/t5jPMtGy+MPugCIUBsYmF0f5KSsy4AsYUAABHK9RYrESGAAA==";
  var rawList = inv.items;
  if(typeof rawList === "string"){
    try { rawList = JSON.parse(rawList); } catch(e){ rawList = []; }
  }
  var itemList = Array.isArray(rawList) ? rawList : [];
  var rows = itemList.map(function(it){
    var name = it.desc || it.name || it.item_name || it.description || "Item";
    var qty = Number(it.qty != null ? it.qty : (it.quantity != null ? it.quantity : 1)) || 0;
    var rate = Number(it.rate != null ? it.rate : (it.price != null ? it.price : (it.unit_price != null ? it.unit_price : 0))) || 0;
    var amt = qty * rate;
    return '<tr><td style="color:#0f172a">'+esc(name)+'</td><td class="num" style="color:#0f172a">'+esc(qty)+'</td><td class="num" style="color:#0f172a">'+fmt2(rate)+'</td><td class="num" style="color:#0f172a"><b>'+fmt2(amt)+'</b></td></tr>';
  }).join("") || '<tr><td colspan="4" style="color:#64748b">No line items</td></tr>';

  $("invPrintBody").innerHTML =
    '<div class="inv-head">'+
      '<div class="inv-brand">'+
        '<img src="'+esc(logoSrc)+'" alt="Business Logo" onerror="this.style.display=\'none\'">'+
        '<div><div style="font-size:18px;font-weight:800">'+esc((inv.biz && inv.biz.name) || "Business Invoice")+'</div>'+
        (inv.biz && inv.biz.gstin?'<div style="font-size:12px;color:#475569">GSTIN: '+esc(inv.biz.gstin)+'</div>':'')+
        (inv.biz && inv.biz.addr?'<div style="font-size:12px;color:#475569">'+esc(inv.biz.addr)+'</div>':'')+
        (inv.biz && inv.biz.phone?'<div style="font-size:12px;color:#475569">'+esc(inv.biz.phone)+'</div>':'')+
      '</div></div>'+
      '<div style="text-align:right;flex-shrink:0;white-space:nowrap;padding-left:12px">'+
        '<div style="font-size:12px;font-weight:700;color:#2563eb;text-transform:uppercase">Tax Invoice</div>'+
        '<div style="font-size:16px;font-weight:800">'+esc(inv.invNo)+'</div>'+
        '<div style="font-size:12px;color:#475569">Date: '+esc(inv.date)+'</div>'+
      '</div>'+
    '</div>'+
    '<div style="margin-bottom:12px;display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap">'+
      '<div><div style="font-size:11px;color:#64748b;text-transform:uppercase;font-weight:700">Billed To</div>'+
      '<div style="font-weight:700;font-size:15px">'+esc(inv.customer)+'</div>'+
      (inv.cPhone?'<div style="font-size:12.5px;color:#475569">'+esc(inv.cPhone)+'</div>':'')+'</div>'+
      ((inv.customFields && inv.customFields.length) ? '<div style="font-size:12.5px;color:#334155;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:8px 12px;min-width:190px">'+
        inv.customFields.map(function(cf){
          return '<div style="margin:2px 0"><b>'+esc(cf.label || "Detail")+':</b> '+esc(cf.value || "—")+'</div>';
        }).join("")+'</div>' : '')+
    '</div>'+
    '<table><thead><tr><th>Description</th><th class="num">Qty</th><th class="num">Rate</th><th class="num">Amount</th></tr></thead><tbody>'+rows+'</tbody></table>'+
    '<div class="inv-qr-total-wrap" style="display:flex;justify-content:space-between;align-items:flex-start;gap:18px;flex-wrap:wrap;margin-top:42px">'+
      (function(){
        var pMethod = String(inv.payMethod || "UPI / QR Code").trim();
        var showQr = /^upi\b|qr\s*code/i.test(pMethod);
        var liveUpi = ($("bUpi") && $("bUpi").value) ? $("bUpi").value.trim() : "";
        var upiId = (inv.biz && inv.biz.upiId) ? inv.biz.upiId.trim() : ((biz.upiId || liveUpi || "").trim());
        var customQr = (inv.biz && inv.biz.qrUrl) ? inv.biz.qrUrl : (biz.qrUrl || "");
        var qrSrc = "";
        if(showQr){
          if(customQr){
            qrSrc = customQr;
          } else if(upiId && Number(inv.grand) > 0){
            var pn = encodeURIComponent(((inv.biz && inv.biz.name) || "Business").slice(0,40));
            var tn = encodeURIComponent("Bill " + (inv.invNo || ""));
            var am = Number(inv.grand).toFixed(2);
            var upiStr = "upi://pay?pa=" + encodeURIComponent(upiId) + "&pn=" + pn + "&am=" + am + "&cu=INR&tn=" + tn;
            qrSrc = "https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=" + encodeURIComponent(upiStr);
          }
        }
        var html = '<div style="font-size:12.5px;color:#334155">';
        html += '<div style="margin-bottom:6px"><b>Payment Method:</b> ' + esc(pMethod) + '</div>';
        if(showQr && qrSrc){
          html += '<div style="display:flex;align-items:center;gap:10px;padding:8px 10px;border:1px solid #cbd5e1;border-radius:10px;background:#f8fafc">';
          html += '<img src="' + esc(qrSrc) + '" alt="Scan to Pay QR" style="width:96px;height:96px;object-fit:contain;border-radius:6px;background:#fff;border:1px solid #e2e8f0;padding:3px">';
          html += '<div><div style="font-weight:800;font-size:13px;color:#0f172a">Scan to Pay ' + fmt2(inv.grand) + '</div>';
          html += '<div style="font-size:11.5px;color:#475569;margin-top:2px">Scan with any UPI app</div>';
          if(upiId) html += '<div style="font-size:11.5px;color:#2563eb;font-weight:600;margin-top:4px">' + esc(upiId) + '</div>';
          html += '</div></div>';
        }
        html += '</div>';
        return html;
      })()+
      '<div style="max-width:260px;min-width:220px;margin-left:auto;font-size:13.5px">'+
        '<div style="display:flex;justify-content:space-between;padding:4px 0"><span>Subtotal</span><b>'+fmt2(inv.sub)+'</b></div>'+
        (Number(inv.disc)>0?'<div style="display:flex;justify-content:space-between;padding:4px 0;color:#dc2626"><span>Discount</span><b>-'+fmt2(inv.disc)+'</b></div>':'')+
        (inv.gstPct>0?'<div style="display:flex;justify-content:space-between;padding:4px 0"><span>CGST ('+(inv.gstPct/2)+'%)</span><b>'+fmt2(inv.halfTax)+'</b></div>'+
                      '<div style="display:flex;justify-content:space-between;padding:4px 0"><span>SGST ('+(inv.gstPct/2)+'%)</span><b>'+fmt2(inv.halfTax)+'</b></div>':'')+
        (Number(inv.roundOff)?'<div style="display:flex;justify-content:space-between;padding:4px 0;color:#475569"><span>Round Off</span><b>'+(Number(inv.roundOff)>0?'+':'')+fmt2(inv.roundOff)+'</b></div>':'')+
        '<div style="display:flex;justify-content:space-between;padding:8px 0;border-top:2px solid #0f172a;margin-top:6px;font-size:16px;font-weight:800"><span>Grand Total</span><span>'+fmt2(inv.grand)+'</span></div>'+
      '</div>'+
    '</div>'+
    (inv.notes?'<div style="margin-top:18px;padding-top:12px;border-top:1px solid #e2e8f0;font-size:12.5px;color:#475569"><b>Notes:</b> '+esc(inv.notes)+'</div>':'')+
    '<div class="inv-footer-note" style="margin-top:auto;padding-top:14px;border-top:1px solid #e2e8f0;font-size:11px;color:#94a3b8;text-align:center">This is a computer-generated invoice and does not require a signature.<br>Generated with Trackosh</div>';

  $("invModal").style.display = "flex";
}
var currentPreviewInv = null;

async function saveInvoiceRecord(inv, resetForm){
  if(!inv || !(inv.grand > 0)){ toast("Add at least one item with a rate."); return false; }
  // Prevent duplicate bills with the same invoice number (update existing instead)
  var existingIdx = invoices.findIndex(function(x){ return x.invNo && x.invNo === inv.invNo; });
  var alreadySaved = existingIdx !== -1;
  if(alreadySaved){
    inv._tzStockDeducted = true;
    inv.id = invoices[existingIdx].id;
    inv.recordedInFin = invoices[existingIdx].recordedInFin;
    invoices[existingIdx] = inv;
    saveInvoices();
    var emU = localStorage.getItem(EMAIL_KEY);
    if(sb && emU){
      try {
        await sb.from("invoices").update({
          invoice_date: inv.date, customer_name: inv.customer, customer_phone: inv.cPhone,
          items_json: inv.items, subtotal: inv.sub, gst_rate: inv.gstPct,
          gst_amount: inv.tax, grand_total: inv.grand, status: inv.status,
          notes: packNotesWithCustomFields(inv.notes, inv.customFields, inv.payMethod, { disc: inv.disc, discVal: inv.discVal, discType: inv.discType, roundOff: inv.roundOff, bizSnapshot: inv.biz })
        }).eq("invoice_no", inv.invNo).eq("user_email", emU);
      } catch(_) {}
    }
  }
  if(!alreadySaved){
    invoices.unshift(inv);
    saveInvoices();
    var em = localStorage.getItem(EMAIL_KEY);
    if(sb && em){
      try {
        var res = await sb.from("invoices").insert({
          user_email: em,
          invoice_no: inv.invNo,
          invoice_date: inv.date,
          customer_name: inv.customer,
          customer_phone: inv.cPhone,
          items_json: inv.items,
          subtotal: inv.sub,
          gst_rate: inv.gstPct,
          gst_amount: inv.tax,
          grand_total: inv.grand,
          status: inv.status,
          notes: packNotesWithCustomFields(inv.notes, inv.customFields, inv.payMethod, { disc: inv.disc, discVal: inv.discVal, discType: inv.discType, roundOff: inv.roundOff, bizSnapshot: inv.biz })
        }).select("id").maybeSingle();
        if(!res.error && res.data && res.data.id != null){
          inv.id = res.data.id;
          saveInvoices();
        }
        setBillSync(res.error ? "Local Mode" : "Cloud Synced", res.error ? "wn" : "gr");
      } catch(e){
        setBillSync("Local Mode", "wn");
      }
    }
    renderBills();
    toast("Invoice " + inv.invNo + " saved to cloud!");
  } else {
    toast("Invoice " + inv.invNo + " is already saved.");
  }
  if(resetForm){
    draftItems = [{desc:"", qty:1, rate:0}];
    draftCustomFields = typeof getProfileCustomFieldDefaults === "function" ? getProfileCustomFieldDefaults() : [];
    renderCustomFields();
    $("cName").value = ""; $("cPhone").value = ""; $("invNotes").value = "";
    $("invNo").value = nextInvNo();
    renderBillItems();
  }
  return true;
}

var _origOpenPreview = openInvoicePreview;
openInvoicePreview = function(inv){
  currentPreviewInv = inv;
  _origOpenPreview(inv);
};

$("invClose").onclick = function(){ $("invModal").style.display = "none"; };
$("invModalSaveBtn").onclick = async function(){
  await saveInvoiceRecord(currentPreviewInv || buildInvoiceObj(), false);
};
$("invPrintBtn").onclick = async function(){
  var inv = currentPreviewInv || buildInvoiceObj();
  if(inv && inv.grand > 0){
    await saveInvoiceRecord(inv, false);
  }
  window.print();
};
$("previewInv").onclick = function(){
  var inv = buildInvoiceObj();
  if(!(inv.grand > 0)){ toast("Add at least one item with a rate."); return; }
  openInvoicePreview(inv);
};
$("saveInv").onclick = async function(){
  await saveInvoiceRecord(buildInvoiceObj(), true);
};

function renderBills(){
  var paid = invoices.filter(function(v){ return v.status==="Paid"; });
  var pend = invoices.filter(function(v){ return v.status==="Pending"; });
  var paidSum = paid.reduce(function(a,v){ return a+v.grand; }, 0);
  var pendSum = pend.reduce(function(a,v){ return a+v.grand; }, 0);
  var gstSum = invoices.reduce(function(a,v){ return a+v.tax; }, 0);

  $("billKpis").innerHTML =
    '<div class="kpi"><div class="lbl">Total Paid</div><div class="val gr">'+fmt(paidSum)+'</div><div class="sub">'+paid.length+' invoices</div></div>'+
    '<div class="kpi"><div class="lbl">Total Pending</div><div class="val" style="color:var(--wn)">'+fmt(pendSum)+'</div><div class="sub">'+pend.length+' invoices</div></div>'+
    '<div class="kpi"><div class="lbl">Total GST Collected</div><div class="val" style="color:var(--ac)">'+fmt(gstSum)+'</div><div class="sub">Across all saved bills</div></div>'+
    '<div class="kpi"><div class="lbl">Catalog Items</div><div class="val">'+catalog.length+'</div><div class="sub">Ready for 1-click billing</div></div>';

  $("invList").innerHTML = invoices.length ? invoices.map(function(v){
    return '<div class="row">'+
      '<div><strong>'+esc(v.invNo)+'</strong> · '+esc(v.customer)+' <span class="badge '+(v.status==="Paid"?"gr":"wn")+'">'+esc(v.status)+'</span>'+
      '<div class="mu">'+esc(v.date)+' · GST '+v.gstPct+'% ('+fmt2(v.tax)+')</div></div>'+
      '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">'+
        '<b style="margin-right:4px">'+fmt2(v.grand)+'</b>'+
        '<button class="btn sec sm" data-view="'+v.id+'">View / PDF</button>'+
        '<button class="btn sm '+(v.status==="Paid"?"sec":"ok")+'" data-tog="'+v.id+'">'+(v.status==="Paid"?"Mark Pending":"Mark Paid")+'</button>'+
        (!v.recordedInFin?'<button class="btn sec sm" data-log="'+v.id+'">+ Money Tracker</button>':'<span class="badge ac">Logged</span>')+
        '<button class="btn danger sm" data-rm="'+v.id+'">✕</button>'+
      '</div></div>';
  }).join("") : '<span class="mu">No invoices saved yet. Save your business profile and create your first GST bill above.</span>';

  document.querySelectorAll("[data-view]").forEach(function(b){
    b.onclick=function(){ var v=invoices.find(function(x){ return x.id==b.dataset.view; }); if(v) openInvoicePreview(v); };
  });
  document.querySelectorAll("[data-tog]").forEach(function(b){
    b.onclick=async function(){
      var v=invoices.find(function(x){ return x.id==b.dataset.tog; });
      if(!v) return;
      v.status = v.status==="Paid" ? "Pending" : "Paid";
      saveInvoices(); renderBills();
      var em = localStorage.getItem(EMAIL_KEY);
      if(sb && em){
        try {
          var res = await sb.from("invoices").update({ status: v.status }).eq("invoice_no", v.invNo).eq("user_email", em);
          setBillSync(res.error ? "Sync issue" : "Cloud Synced", res.error ? "wn" : "gr");
        } catch(e){}
      }
    };
  });
  document.querySelectorAll("[data-log]").forEach(function(b){
    b.onclick=function(){
      var v=invoices.find(function(x){ return x.id==b.dataset.log; });
      if(!v) return;
      var entry={id:Date.now(),t:"i",a:Math.round(v.grand*100)/100,c:"Sales / Invoice",n:v.invNo+" · "+v.customer,d:v.date};
      mem.push(entry); save(); syncEntryToSupabase(entry);
      v.recordedInFin = true; saveInvoices(); renderBills();
      toast("Added " + v.invNo + " to Money Tracker!");
    };
  });
  document.querySelectorAll("[data-rm]").forEach(function(b){
    b.onclick=async function(){
      var removed=invoices.find(function(x){ return x.id==b.dataset.rm; });
      invoices=invoices.filter(function(x){ return x.id!=b.dataset.rm; });
      saveInvoices(); renderBills();
      var em = localStorage.getItem(EMAIL_KEY);
      if(sb && em && removed){
        try {
          var res = await sb.from("invoices").delete().eq("invoice_no", removed.invNo).eq("user_email", em);
          setBillSync(res.error ? "Sync issue" : "Cloud Synced", res.error ? "wn" : "gr");
        } catch(e){}
      }
    };
  });
}

renderCatalog();
renderBillItems();
renderFin();
renderBills();

document.addEventListener("visibilitychange", function(){
  if(document.visibilityState === "visible"){
    var em = localStorage.getItem(EMAIL_KEY);
    if(sb && em) syncAllFromSupabase(em);
  }
});

// ---- Monthly Report
function report(){
  var m=$("mo").value; if(!m) return;
  var p=new Date(m+"-01"); p.setMonth(p.getMonth()-1);
  var pm=p.getFullYear()+"-"+String(p.getMonth()+1).padStart(2,"0");
  var cur=mem.filter(function(x){ return x.d.slice(0,7)===m; });
  var prev=mem.filter(function(x){ return x.d.slice(0,7)===pm; });
  var s=sums(cur), ps=sums(prev), net=s.i-s.e, rate=s.i>0?net/s.i*100:0, cats={};
  cur.forEach(function(x){ if(x.t==="e") cats[x.c]=(cats[x.c]||0)+x.a; });
  var arr=Object.keys(cats).map(function(k){ return [k,cats[k]]; }).sort(function(a,b){ return b[1]-a[1]; });
  var top=arr.length?arr[0][1]:1;
  var chHtml = ps.e>0 ? (((s.e-ps.e)/ps.e*100)>0?"+":"")+f2((s.e-ps.e)/ps.e*100)+"%" : "—";

  $("repout").innerHTML = '<div class="kpi-grid">'+
    '<div class="kpi"><div class="lbl">Total Earned</div><div class="val gr">'+fmt(s.i)+'</div><div class="sub">'+m+'</div></div>'+
    '<div class="kpi"><div class="lbl">Total Spent</div><div class="val rd">'+fmt(s.e)+'</div><div class="sub">vs last month: '+chHtml+'</div></div>'+
    '<div class="kpi"><div class="lbl">Net Savings</div><div class="val '+(net<0?'rd':'gr')+'">'+fmt(net)+'</div><div class="sub">'+(net<0?'Deficit':'Surplus')+'</div></div>'+
    '<div class="kpi"><div class="lbl">Savings Rate</div><div class="val" style="color:var(--ac)">'+(s.i>0?f2(rate)+"%":"N/A")+'</div><div class="sub">'+cur.length+' entries</div></div>'+
  '</div>'+
  '<div class="card"><h2>Cash vs Digital Breakdown ('+m+')</h2>'+
    '<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:13.5px">'+
      '<thead><tr><th style="text-align:left;padding:8px 10px;border-bottom:1px solid var(--bd)">Mode</th><th style="text-align:right;padding:8px 10px;border-bottom:1px solid var(--bd)">Received</th><th style="text-align:right;padding:8px 10px;border-bottom:1px solid var(--bd)">Spent</th><th style="text-align:right;padding:8px 10px;border-bottom:1px solid var(--bd)">Net Balance</th></tr></thead>'+
      '<tbody>'+
        '<tr><td style="padding:8px 10px;border-bottom:1px solid var(--bd)"><span class="badge wn">Cash</span></td><td style="text-align:right;padding:8px 10px;border-bottom:1px solid var(--bd)" class="gr">'+fmt(s.cashI)+'</td><td style="text-align:right;padding:8px 10px;border-bottom:1px solid var(--bd)" class="rd">'+fmt(s.cashE)+'</td><td style="text-align:right;padding:8px 10px;border-bottom:1px solid var(--bd)"><b>'+fmt(s.cashI-s.cashE)+'</b></td></tr>'+
        '<tr><td style="padding:8px 10px;border-bottom:1px solid var(--bd)"><span class="badge ac">Digital (UPI / Bank)</span></td><td style="text-align:right;padding:8px 10px;border-bottom:1px solid var(--bd)" class="gr">'+fmt(s.digI)+'</td><td style="text-align:right;padding:8px 10px;border-bottom:1px solid var(--bd)" class="rd">'+fmt(s.digE)+'</td><td style="text-align:right;padding:8px 10px;border-bottom:1px solid var(--bd)"><b>'+fmt(s.digI-s.digE)+'</b></td></tr>'+
        '<tr><td style="padding:8px 10px"><b>Combined Total</b></td><td style="text-align:right;padding:8px 10px"><b class="gr">'+fmt(s.i)+'</b></td><td style="text-align:right;padding:8px 10px"><b class="rd">'+fmt(s.e)+'</b></td><td style="text-align:right;padding:8px 10px"><b class="'+(net<0?'rd':'gr')+'">'+fmt(net)+'</b></td></tr>'+
      '</tbody></table></div></div>'+
  '<div class="card"><h2>Where Your Money Went</h2>'+
  (arr.length?arr.map(function(c){
    return '<div style="margin-bottom:12px"><div class="kv" style="border:0;padding:0"><span><strong>'+esc(c[0])+'</strong></span><b>'+fmt(c[1])+' · '+f2(c[1]/s.e*100)+'%</b></div><div class="bar-wrap"><div class="bar" style="width:'+(c[1]/top*100)+'%"></div></div></div>';
  }).join(""):'<span class="mu">No expenses recorded for '+m+'.</span>')+
  '</div>';
}
$("mo").onchange=report;
$("exportCsv").onclick=function(){
  var m=$("mo").value;
  var rows=mem.filter(function(x){ return !m || x.d.slice(0,7)===m; });
  if(!rows.length){ toast("No entries to export."); return; }
  var csv="Date,Type,Mode,Category,Amount,Note\n"+rows.map(function(x){
    return [x.d, x.t==="i"?"Income":"Expense", entryMode(x), '"'+String(x.c).replace(/"/g,'""')+'"', x.a, '"'+String(x.n||"").replace(/"/g,'""')+'"'].join(",");
  }).join("\n");
  var blob=new Blob([csv],{type:"text/csv;charset=utf-8;"});
  var a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download="ssr-money-report-"+(m||"all")+".csv"; a.click();
  toast("CSV downloaded!");
};
$("exportFormatted").onclick=function(){
  var m=$("mo").value;
  var rows=mem.filter(function(x){ return !m || x.d.slice(0,7)===m; }).slice().sort(function(a,b){ return a.d<b.d?-1:a.d>b.d?1:0; });
  if(!rows.length){ toast("No entries to export."); return; }
  var inc=0, exp=0, cashI=0, cashE=0, digI=0, digE=0, cats={};
  rows.forEach(function(x){
    var a=Number(x.a)||0;
    var isCash = entryMode(x)==="Cash";
    if(x.t==="i"){ inc+=a; if(isCash) cashI+=a; else digI+=a; }
    else { exp+=a; if(isCash) cashE+=a; else digE+=a; cats[x.c]=(cats[x.c]||0)+a; }
  });
  var net=inc-exp;
  var rate=inc>0?((net/inc)*100).toFixed(1)+"% saved":"No income logged";
  var catArr=Object.keys(cats).map(function(k){ return [k,cats[k]]; }).sort(function(a,b){ return b[1]-a[1]; });
  var topHtml="";
  if(catArr.length && exp>0){
    var tp=Math.round((catArr[0][1]/exp)*100);
    topHtml='<div class="insight"><strong>Top Spending Category:</strong> '+esc(catArr[0][0])+' &mdash; <strong>'+fmt(catArr[0][1])+'</strong> ('+tp+'% of total expenses)</div>';
  }
  var catRows=catArr.length?catArr.map(function(c){
    var pct=exp>0?Math.round((c[1]/exp)*100):0;
    return '<tr><td style="font-weight:600">'+esc(c[0])+'</td><td style="width:36%"><div class="bar-bg"><div class="bar-fill" style="width:'+Math.max(4,pct)+'%"></div></div></td><td class="r mut">'+pct+'%</td><td class="r" style="font-weight:700">'+fmt(c[1])+'</td></tr>';
  }).join(""):'<tr><td colspan="4" class="c mut">No expenses recorded for this period.</td></tr>';
  var txRows=rows.map(function(x){
    var isI=x.t==="i";
    var md=entryMode(x);
    return '<tr><td class="nw mut">'+esc(x.d)+'</td><td><span class="pill '+(isI?'in':'ex')+'">'+(isI?'Income':'Expense')+'</span></td><td><span class="pill" style="background:'+(md==='Cash'?'#fef3c7;color:#92400e':'#dbeafe;color:#1e40af')+'">'+md+'</span></td><td>'+esc(x.c||"Other")+'</td><td class="mut">'+esc(x.n||"-")+'</td><td class="r nw" style="font-weight:700;color:'+(isI?'#059669':'#dc2626')+'">'+(isI?'+':'-')+fmt(x.a)+'</td></tr>';
  }).join("");
  var title=m||"All Entries";
  var email=localStorage.getItem(EMAIL_KEY)||"";
  var doc='<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0">'
    +'<title>Trackosh Money Report - '+esc(title)+'</title>'
    +'<style>'
    +'*{box-sizing:border-box}body{margin:0;padding:24px 12px;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#0f172a}'
    +'.wrap{max-width:740px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;box-shadow:0 10px 30px rgba(15,23,42,.08)}'
    +'.hdr{background:#0f172a;color:#fff;padding:26px 24px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}'
    +'.eyebrow{font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#38bdf8;margin-bottom:4px}'
    +'.hdr h1{margin:0;font-size:23px;font-weight:800}.sub{font-size:13px;color:#cbd5e1;margin-top:4px}'
    +'.print-btn{background:#2563eb;color:#fff;border:0;border-radius:9px;padding:10px 16px;font:700 13px/1 inherit;cursor:pointer}'
    +'.sec{padding:20px 24px}.kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}'
    +'.kpi{background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:14px;text-align:center}'
    +'.kpi.net{background:'+(net>=0?'#ecfdf5':'#fef2f2')+';border-color:'+(net>=0?'#a7f3d0':'#fecaca')+'}'
    +'.lbl{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#64748b}'
    +'.val{font-size:19px;font-weight:800;margin-top:6px}.note{font-size:11px;color:#475569;margin-top:3px}'
    +'.insight{margin:0 24px 6px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;padding:12px 16px;font-size:13px;color:#1e3a8a}'
    +'h2{font-size:15px;font-weight:800;margin:0 0 10px}'
    +'table{width:100%;border-collapse:collapse;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden}'
    +'th{background:#f1f5f9;font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:#475569;padding:9px 10px;text-align:left;border-bottom:1px solid #e2e8f0}'
    +'td{padding:9px 10px;font-size:13px;border-bottom:1px solid #e2e8f0;vertical-align:middle}tr:nth-child(even) td{background:#f8fafc}'
    +'.r{text-align:right}.c{text-align:center}.nw{white-space:nowrap}.mut{color:#64748b}'
    +'.bar-bg{background:#e2e8f0;border-radius:99px;height:8px;overflow:hidden}.bar-fill{background:#2563eb;height:8px;border-radius:99px}'
    +'.pill{display:inline-block;padding:2px 8px;border-radius:99px;font-size:11px;font-weight:700}'
    +'.pill.in{background:#dcfce7;color:#166534}.pill.ex{background:#fee2e2;color:#991b1b}'
    +'.ftr{background:#f8fafc;border-top:1px solid #e2e8f0;padding:14px 24px;text-align:center;font-size:12px;color:#64748b}'
    +'@media print{body{background:#fff;padding:0}.wrap{box-shadow:none;border:0}.print-btn{display:none}}'
    +'</style></head><body><div class="wrap">'
    +'<div class="hdr"><div><div class="eyebrow">Trackosh</div><h1>Monthly Money Report</h1><div class="sub">'+esc(title)+' &bull; '+rows.length+' entries'+(email?' &bull; '+esc(email):'')+'</div></div><button class="print-btn" onclick="window.print()">Print / Save PDF</button></div>'
    +'<div class="sec"><div class="kpis">'
    +'<div class="kpi"><div class="lbl">Income</div><div class="val" style="color:#059669">'+fmt(inc)+'</div></div>'
    +'<div class="kpi"><div class="lbl">Expenses</div><div class="val" style="color:#dc2626">'+fmt(exp)+'</div></div>'
    +'<div class="kpi net"><div class="lbl">Net Balance</div><div class="val" style="color:'+(net>=0?'#059669':'#dc2626')+'">'+fmt(net)+'</div><div class="note">'+rate+'</div></div>'
    +'</div></div>'
    +topHtml
    +'<div class="sec"><h2>Cash vs Digital Summary</h2><table><thead><tr><th>Mode</th><th class="r">Received</th><th class="r">Spent</th><th class="r">Net Balance</th></tr></thead><tbody>'
    +'<tr><td><span class="pill" style="background:#fef3c7;color:#92400e">Cash</span></td><td class="r" style="color:#059669;font-weight:700">'+fmt(cashI)+'</td><td class="r" style="color:#dc2626;font-weight:700">'+fmt(cashE)+'</td><td class="r" style="font-weight:800">'+fmt(cashI-cashE)+'</td></tr>'
    +'<tr><td><span class="pill" style="background:#dbeafe;color:#1e40af">Digital (UPI / Bank)</span></td><td class="r" style="color:#059669;font-weight:700">'+fmt(digI)+'</td><td class="r" style="color:#dc2626;font-weight:700">'+fmt(digE)+'</td><td class="r" style="font-weight:800">'+fmt(digI-digE)+'</td></tr>'
    +'</tbody></table></div>'
    +'<div class="sec" style="padding-top:0"><h2>Spending by Category</h2><table><thead><tr><th>Category</th><th>Share</th><th class="r">%</th><th class="r">Amount</th></tr></thead><tbody>'+catRows+'</tbody></table></div>'
    +'<div class="sec" style="padding-top:0"><h2>All Entries ('+rows.length+')</h2><table><thead><tr><th>Date</th><th>Type</th><th>Mode</th><th>Category</th><th>Note</th><th class="r">Amount</th></tr></thead><tbody>'+txRows+'</tbody></table></div>'
    +'<div class="ftr">Generated by Trackosh &bull; '+new Date().toLocaleDateString("en-IN")+'</div>'
    +'</div></body></html>';
  var blob=new Blob([doc],{type:"text/html;charset=utf-8;"});
  var a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download="ssr-money-report-"+(m||"all")+".html"; a.click();
  toast("Formatted report downloaded! Open it to view or Save as PDF.");
};

// ---- Live Stock Suggestions
$("go").onclick=async function(){
  var o=$("sout");
  var capVal = +$("sc").value, rpVal = +$("sr").value, dlVal = +$("sd").value, rrVal = +$("sw").value;
  if(!(capVal > 0 && rpVal > 0 && dlVal > 0 && rrVal > 0)){
    o.innerHTML='<div class="warn">Please enter your Amount to invest, Risk %, Max daily loss, and Reward : Risk (e.g. 50000, 1, 1500, 2) before scanning.</div>';
    toast("Enter scan parameters first.");
    return;
  }
  o.innerHTML='<div class="card" style="box-shadow:none;background:var(--card-2);margin:0"><span class="mu">Scanning Nifty stocks… first run after a cold start can take about a minute.</span></div>';
  var hdrs = {};
  try { if (window.tzAuthHeaders) hdrs = await window.tzAuthHeaders(); } catch(_){}
  fetch("/api/suggest?" + ((window.tzGetWatchlistQuery && window.tzGetWatchlistQuery()) || "") + "capital="+$("sc").value+"&risk_pct="+$("sr").value+"&rr="+$("sw").value+"&max_daily_loss="+$("sd").value, { headers: hdrs })
  .then(function(r){
    return r.json().catch(function(){ return {}; }).then(function(j){ return { ok: r.ok, status: r.status, j: j }; });
  }).then(function(res){
    var j = res.j || {};
    if(!res.ok || j.market_error){
      var errMsg = j.error || (res.status === 401 ? "Please sign in first to scan stocks." : (res.status === 402 ? "Your free trial has ended for this pack." : "Could not fetch live market data right now. Please try again in a minute."));
      o.innerHTML='<div class="warn">'+esc(errMsg)+'</div>';
      return;
    }
    var sp=$("sp").value===""?null:+$("sp").value/100;
    if(!j.suggestions || !j.suggestions.length){
      o.innerHTML='<div class="warn">No stock currently shows a positive historical edge for these settings. Try adjusting Reward:Risk or retrying later.</div>';
      return;
    }
    o.innerHTML='<div class="stock-grid">'+j.suggestions.map(function(x){
      var stop=x.stop, qty=x.qty, tg=x.target, ml=x.max_loss, gn=x.gain_if_target;
      if(sp){
        var rs=x.entry*sp; stop=x.entry-rs; tg=x.entry+(+$("sw").value)*rs;
        qty=Math.min(Math.floor(Math.min(+$("sc").value*(+$("sr").value)/100,+$("sd").value)/rs),Math.floor(+$("sc").value/x.entry));
        ml=qty*rs; gn=ml*(+$("sw").value);
      }
      var wrNum = Number(x.win_rate) || 0;
      var cardCls = x.signal_now ? "stock-card sig-on" : (wrNum < 45 ? "stock-card sig-low" : "stock-card");
      var badgeHtml = x.signal_now
        ? '<span class="badge gr"><span class="sig-dot"></span>Signal Now</span>'
        : (wrNum < 45 ? '<span class="badge rd">High Risk</span>' : '<span class="badge ac">Watchlist</span>');
      var totRR = (Math.abs(ml) + Math.abs(gn)) || 1;
      var lossPct = Math.round((Math.abs(ml) / totRR) * 100);
      var gainPct = 100 - lossPct;
      return '<div class="'+cardCls+'">'+
        '<div class="stock-top"><span class="stock-sym">'+esc(x.symbol)+'</span>'+badgeHtml+'</div>'+
        '<div class="kv"><span>Win rate ('+x.trades+' trades)</span><b class="'+(wrNum>=55?'gr':wrNum<45?'rd':'')+'">'+x.win_rate+'%</b></div>'+
        '<div class="kv"><span>Avg expectancy</span><b>'+x.expectancy_r+' R</b></div>'+
        '<div class="kv"><span>Entry / Stop / Target</span><b>'+f2(x.entry)+' / <span class="rd">'+f2(stop)+'</span> / <span class="gr">'+f2(tg)+'</span></b></div>'+
        '<div class="kv"><span>Suggested quantity</span><b>'+qty+' shares</b></div>'+
        '<div class="rr-bar"><div class="loss-seg" style="width:'+lossPct+'%"></div><div class="gain-seg" style="width:'+gainPct+'%"></div></div>'+
        '<div class="kv" style="border:0;padding-top:2px"><span>Risk / Reward</span><b><span class="rd">−'+fmt(ml)+'</span> / <span class="gr">+'+fmt(gn)+'</span></b></div>'+
      '</div>';
    }).join("")+'</div><p class="mu" style="margin-top:10px">'+esc(j.note)+'</p>';
    if(typeof window.renderSugChart === "function") window.renderSugChart(j.suggestions);
  }).catch(function(){
    o.innerHTML='<div class="warn">Live market scan is temporarily unavailable. Please wait a moment and try again.</div>';
  });
};
/* Trackosh Settings-Only Theme v2 + Edit Name + Privacy + Daily Reminder + Cloud Sync + Share + Delete Account */
(function(){
  "use strict";
  var CURR_KEY = "tz_currency_v1";
  var THEME_KEY = "tz_settings_theme_v1";
  var NAME_KEY = "tz_display_name_v1";
  var NAME_ASKED_KEY = "tz_name_asked_v1";
  var HIDE_BAL_KEY = "tz_hide_bal_default_v1";
  var REM_KEY = "tz_daily_rem_v1";
  var CURR_LIST = [
    { code: "INR", sym: "₹", name: "Indian Rupee", locale: "en-IN" },
    { code: "USD", sym: "$", name: "US Dollar", locale: "en-US" },
    { code: "EUR", sym: "€", name: "Euro", locale: "de-DE" },
    { code: "GBP", sym: "£", name: "British Pound", locale: "en-GB" },
    { code: "AED", sym: "د.إ ", name: "UAE Dirham", locale: "en-AE" }
  ];

  function getCurrObj(){
    var code = "INR";
    try { code = localStorage.getItem(CURR_KEY) || "INR"; } catch(e){}
    return CURR_LIST.find(function(c){ return c.code === code; }) || CURR_LIST[0];
  }
  function getThemeMode(){
    try { return localStorage.getItem(THEME_KEY) || "light"; } catch(e){ return "light"; }
  }
  function resolveTheme(mode){
    if(mode === "system"){
      return (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) ? "dark" : "light";
    }
    return mode === "dark" ? "dark" : "light";
  }
  function getDisplayName(){
    try {
      var n = (localStorage.getItem(NAME_KEY) || "").trim();
      if(n) return n;
      var em = localStorage.getItem(typeof EMAIL_KEY !== "undefined" ? EMAIL_KEY : "tmm_user_email") || "";
      if(em && em.indexOf("@") !== -1){
        var raw = em.split("@")[0].replace(/[._0-9]+/g, " ").trim();
        if(raw) return raw.charAt(0).toUpperCase() + raw.slice(1).split(" ")[0];
      }
    } catch(e){}
    return "Friend";
  }
  function isHideBalOn(){
    try { return localStorage.getItem(HIDE_BAL_KEY) !== "0"; } catch(e){ return true; }
  }
  function isRemOn(){
    try { return localStorage.getItem(REM_KEY) === "1"; } catch(e){ return false; }
  }

  // Global helpers so every Trackosh module uses the chosen currency immediately
  window.tzGetCurrency = getCurrObj;
  window.tzGetCurrSym = function(){ return getCurrObj().sym; };
  window.tzGetCurrLocale = function(){ return getCurrObj().locale; };

  function syncDomCurrency(){
    var c = getCurrObj();
    var symTrim = c.sym.trim();

    function isSkipped(el){
      if(!el || !el.closest) return false;
      return !!el.closest("#tzSetOverlay, #tzstSubModal, #premiumModal, .tz-plan-card, .pricing-grid");
    }

    document.querySelectorAll("input[placeholder], textarea[placeholder]").forEach(function(el){
      if(isSkipped(el)) return;
      var orig = el.getAttribute("data-tz-ph-tmpl");
      if(orig === null){
        if(el.placeholder.indexOf("₹") === -1) return;
        orig = el.placeholder;
        el.setAttribute("data-tz-ph-tmpl", orig);
      }
      el.placeholder = orig.replace(/₹/g, symTrim);
    });

    var discOpt = document.querySelector('#tzDiscType option[value="flat"]');
    if(discOpt) discOpt.textContent = symTrim;

    document.querySelectorAll("label, th, option, .badge, .tz-td-kpi b, .tzfy-kpi b, .tzfy-shdr b, .tzfy-leg b, .tzfy-snum").forEach(function(el){
      if(isSkipped(el)) return;
      if(el.children && el.children.length > 0) return;
      var orig = el.getAttribute("data-tz-txt-tmpl");
      if(orig === null){
        if(!el.textContent || el.textContent.indexOf("₹") === -1) return;
        orig = el.textContent;
        el.setAttribute("data-tz-txt-tmpl", orig);
      }
      if(el.id === "tzTdExp" || el.id === "tzTdSales" || el.id === "tzTdNet" || el.id === "tzUdBadge"){
        return;
      }
      el.textContent = orig.replace(/₹/g, symTrim);
    });
  }
  window.tzSyncDomCurrency = syncDomCurrency;

  function patchFormatters(){
    window.fmt = function(n){
      var c = getCurrObj();
      return c.sym + Math.round(Number(n) || 0).toLocaleString(c.locale);
    };
    window.fmt2 = function(n){
      var c = getCurrObj();
      return c.sym + (Number(n) || 0).toLocaleString(c.locale, { minimumFractionDigits:2, maximumFractionDigits:2 });
    };
  }
  patchFormatters();

  window.tzSetCurrency = function(code, quiet){
    var c = CURR_LIST.find(function(x){ return x.code === code; }) || CURR_LIST[0];
    try { localStorage.setItem(CURR_KEY, c.code); } catch(e){}
    if(typeof window.tzPushCloudPrefs === "function") try { window.tzPushCloudPrefs(); } catch(e){}
    patchFormatters();
    updateLabels();
    syncDomCurrency();
    try { window.dispatchEvent(new CustomEvent("tz:currency", { detail: c })); } catch(e){}
    if(typeof renderFin === "function") try { renderFin(); } catch(e){}
    if(typeof renderBills === "function") try { renderBills(); } catch(e){}
    if(typeof renderCatalog === "function") try { renderCatalog(); } catch(e){}
    if(!quiet && typeof toast === "function") toast("Currency set to " + c.code + " (" + c.sym.trim() + ")");
  };

  function buildUI(){
    if(document.getElementById("tzSetOverlay")) return;
    var ov = document.createElement("div");
    ov.id = "tzSetOverlay";
    ov.innerHTML =
      '<div id="tzSetSheet" data-st-theme="light">' +
        '<div class="tzst-scr on" id="tzstMain">' +
          '<div class="tzst-top">' +
            '<button type="button" class="tzst-ibtn" id="tzstCloseBtn" aria-label="Close">✕</button>' +
            '<button type="button" class="tzst-ibtn sun" id="tzstQuickTheme" title="Theme">☀️</button>' +
          '</div>' +
          '<div class="tzst-hero">' +
            '<div class="tzst-logo"><img src="/static/logo.png?v=2" alt="Trackosh Logo"></div>' +
            '<div class="tzst-bname">Trackosh</div>' +
            '<div class="tzst-bsub">Hello, <b id="tzstHubName">Friend</b> · Trade, Money &amp; Shop Billing</div>' +
          '</div>' +
          '<div class="tzst-group">' +
            '<button type="button" class="tzst-row" id="tzstGoCurr">' +
              '<span class="tzst-ic">💳</span>' +
              '<div class="tzst-body"><div class="tzst-title">Wallet &amp; Billing</div><div class="tzst-sub">Currency, categories, shop defaults</div></div>' +
              '<span class="tzst-r" id="tzstHubCurr">INR ₹ ›</span>' +
            '</button>' +
            '<button type="button" class="tzst-row" id="tzstGoAcc">' +
              '<span class="tzst-ic">⚙️</span>' +
              '<div class="tzst-body"><div class="tzst-title">Account settings</div><div class="tzst-sub">Display name, theme, privacy, delete account</div></div>' +
              '<span class="tzst-r">›</span>' +
            '</button>' +
          '</div>' +
          '<div class="tzst-group">' +
            '<button type="button" class="tzst-row gold" id="tzstPlans">' +
              '<span class="tzst-ic">👑</span>' +
              '<div class="tzst-body"><div class="tzst-title">Trackosh Pro</div></div>' +
              '<span class="tzst-r" id="tzstPlanLbl">View ›</span>' +
            '</button>' +
            '<button type="button" class="tzst-row" id="tzstShare"><span class="tzst-ic">📤</span><div class="tzst-body"><div class="tzst-title">Share Trackosh</div></div><span class="tzst-r">›</span></button>' +
            '<button type="button" class="tzst-row" id="tzstFeedback"><span class="tzst-ic">📝</span><div class="tzst-body"><div class="tzst-title">Feature request</div></div><span class="tzst-r">›</span></button>' +
            '<button type="button" class="tzst-row" id="tzstContact"><span class="tzst-ic">💬</span><div class="tzst-body"><div class="tzst-title">Contact us</div></div><span class="tzst-r">›</span></button>' +
            '<button type="button" class="tzst-row" id="tzstTerms"><span class="tzst-ic">📄</span><div class="tzst-body"><div class="tzst-title">Terms of Service</div></div><span class="tzst-r">›</span></button>' +
            '<button type="button" class="tzst-row" id="tzstPrivacy"><span class="tzst-ic">🛡️</span><div class="tzst-body"><div class="tzst-title">Privacy Policy</div></div><span class="tzst-r">›</span></button>' +
          '</div>' +
          '<div class="tzst-ver">Trackosh Web v2.4 · All data synced ☁️</div>' +
        '</div>' +

        '<div class="tzst-scr" id="tzstAcc">' +
          '<div class="tzst-top">' +
            '<button type="button" class="tzst-ibtn" id="tzstBackMain">‹</button>' +
            '<strong style="font-size:15px">Account Settings</strong>' +
            '<button type="button" class="tzst-ibtn" id="tzstCloseBtn2" aria-label="Close">✕</button>' +
          '</div>' +
          '<div class="tzst-prof">' +
            '<div class="tzst-av" id="tzstAv">T</div>' +
            '<div class="tzst-body"><div class="tzst-title" id="tzstProfName">Friend</div><div class="tzst-sub" id="tzstMail">Signed in</div></div>' +
            '<button type="button" class="tzst-edit-btn" id="tzstEditProfBtn" title="Change your name" aria-label="Change your name">✎</button>' +
          '</div>' +
          '<div class="tzst-sec">Display</div>' +
          '<div class="tzst-group">' +
            '<button type="button" class="tzst-row" id="tzstOpenAppTheme">' +
              '<span class="tzst-ic">🌓</span><div class="tzst-body"><div class="tzst-title">Website theme</div><div class="tzst-sub">Switch whole app Dark or Light</div></div>' +
              '<span class="tzst-r" id="tzstAppThemeLbl">Dark ›</span>' +
            '</button>' +
            '<button type="button" class="tzst-row" id="tzstOpenTheme">' +
              '<span class="tzst-ic">🎨</span><div class="tzst-body"><div class="tzst-title">Settings theme</div><div class="tzst-sub">Theme for this Settings menu only</div></div>' +
              '<span class="tzst-r" id="tzstThemeLbl">Light ›</span>' +
            '</button>' +
          '</div>' +
          '<div class="tzst-sec">Preferences &amp; Privacy</div>' +
          '<div class="tzst-group">' +
            '<button type="button" class="tzst-row" id="tzstOpenName">' +
              '<span class="tzst-ic">🙂</span><div class="tzst-body"><div class="tzst-title">Your name</div><div class="tzst-sub">Shown in "Hello, [Name]" on Home</div></div>' +
              '<span class="tzst-r" id="tzstNameLbl">Friend ›</span>' +
            '</button>' +
            '<button type="button" class="tzst-row" id="tzstOpenCurr">' +
              '<span class="tzst-ic">💱</span><div class="tzst-body"><div class="tzst-title">Main currency</div><div class="tzst-sub">Applies to Money Tracker &amp; Billing</div></div>' +
              '<span class="tzst-r" id="tzstCurrLbl">INR ›</span>' +
            '</button>' +
            '<button type="button" class="tzst-row" id="tzstToggleHideBal">' +
              '<span class="tzst-ic">👁️</span><div class="tzst-body"><div class="tzst-title">Hide balance on open</div><div class="tzst-sub">Mask Monthly Balance until you tap Show</div></div>' +
              '<span class="tzst-sw on" id="tzstSwHide"></span>' +
            '</button>' +
            '<button type="button" class="tzst-row" id="tzstToggleRem">' +
              '<span class="tzst-ic">🔔</span><div class="tzst-body"><div class="tzst-title">Daily reminder</div><div class="tzst-sub">Evening nudge to log expenses (9:00 PM)</div></div>' +
              '<span class="tzst-sw" id="tzstSwRem"></span>' +
            '</button>' +
          '</div>' +
          '<div class="tzst-sec">Data &amp; Sync</div>' +
          '<div class="tzst-group">' +
            '<button type="button" class="tzst-row" id="tzstSyncNow">' +
              '<span class="tzst-ic">☁️</span><div class="tzst-body"><div class="tzst-title">Cloud sync</div><div class="tzst-sub">Tap to refresh your saved data</div></div>' +
              '<span class="tzst-r" id="tzstSyncLbl" style="color:#10b981">Synced</span>' +
            '</button>' +
            '<button type="button" class="tzst-row" id="tzstExport"><span class="tzst-ic">⬆️</span><div class="tzst-body"><div class="tzst-title">Export / Backup Data</div></div><span class="tzst-r">›</span></button>' +
          '</div>' +
          '<div class="tzst-sec">Account</div>' +
          '<div class="tzst-group">' +
            '<button type="button" class="tzst-row" id="tzstLogout"><span class="tzst-ic">🚪</span><div class="tzst-body"><div class="tzst-title">Log out</div></div></button>' +
            '<button type="button" class="tzst-row danger" id="tzstDelete"><span class="tzst-ic">🗑️</span><div class="tzst-body"><div class="tzst-title">Delete account</div><div class="tzst-sub">Permanently delete your account &amp; data</div></div></button>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(ov);

    var sm = document.createElement("div");
    sm.id = "tzstSubModal";
    sm.className = "tzst-submodal";
    sm.innerHTML = '<div class="tzst-smcard" id="tzstSmCard"></div>';
    document.body.appendChild(sm);

    ov.onclick = function(e){ if(e.target === ov) ov.classList.remove("open"); };
    sm.onclick = function(e){ if(e.target === sm) sm.classList.remove("open"); };
    document.getElementById("tzstCloseBtn").onclick = function(){ ov.classList.remove("open"); };
    document.getElementById("tzstCloseBtn2").onclick = function(){ ov.classList.remove("open"); };
    document.getElementById("tzstGoAcc").onclick = function(){ showScr("tzstAcc"); };
    document.getElementById("tzstBackMain").onclick = function(){ showScr("tzstMain"); };
    document.getElementById("tzstQuickTheme").onclick = openThemePicker;
    document.getElementById("tzstOpenTheme").onclick = openThemePicker;
    document.getElementById("tzstOpenAppTheme").onclick = function(){
      var cur = document.documentElement.getAttribute("data-theme") || "dark";
      var next = (cur === "light") ? "dark" : "light";
      document.documentElement.setAttribute("data-theme", next);
      try { localStorage.setItem("ssr_theme", next); } catch(e){}
      updateLabels();
      if(typeof toast === "function") toast("Website theme set to " + (next === "light" ? "Light" : "Dark"));
    };
    document.getElementById("tzstGoCurr").onclick = function(){ openCurrencyPicker(false); };
    document.getElementById("tzstOpenCurr").onclick = function(){ openCurrencyPicker(false); };
    document.getElementById("tzstEditProfBtn").onclick = openNameEditModal;
    document.getElementById("tzstOpenName").onclick = openNameEditModal;
    document.getElementById("tzstToggleHideBal").onclick = toggleHideBal;
    document.getElementById("tzstToggleRem").onclick = toggleReminder;
    document.getElementById("tzstSyncNow").onclick = syncNow;
    document.getElementById("tzstShare").onclick = shareApp;
    document.getElementById("tzstPlans").onclick = function(){ ov.classList.remove("open"); if(typeof openPremiumModal === "function") openPremiumModal(); };
    document.getElementById("tzstFeedback").onclick = function(){ ov.classList.remove("open"); var fb = document.getElementById("tzFeedbackBtn") || document.getElementById("openFeedbackBtn"); if(fb) fb.click(); else window.open("/contact", "_blank"); };
    document.getElementById("tzstContact").onclick = function(){ window.open("/contact", "_blank"); };
    document.getElementById("tzstTerms").onclick = function(){ window.open("/terms", "_blank"); };
    document.getElementById("tzstPrivacy").onclick = function(){ window.open("/privacy", "_blank"); };
    document.getElementById("tzstExport").onclick = function(){ var b = document.getElementById("tzBackupBtn"); if(b){ ov.classList.remove("open"); b.click(); } else if(typeof toast === "function"){ toast("Backup ready in Settings."); } };
    document.getElementById("tzstLogout").onclick = async function(){
      ov.classList.remove("open");
      var so = document.getElementById("switchEmailBtn");
      if(so && typeof so.onclick === "function"){
        try { so.onclick(); return; } catch(e){}
      }
      if(typeof sb !== "undefined" && sb && sb.auth && sb.auth.signOut){
        try { await sb.auth.signOut(); } catch(e){}
      }
      try {
        localStorage.removeItem(typeof EMAIL_KEY !== "undefined" ? EMAIL_KEY : "tmm_user_email");
        localStorage.removeItem("tz_plan_cache_v1");
      } catch(e){}
      var gate = document.getElementById("emailGate");
      if(gate) gate.style.display = "flex";
      if(typeof toast === "function") toast("You have signed out.");
    };
    document.getElementById("tzstDelete").onclick = openDeleteConfirm;

    applyTheme(getThemeMode(), true);
    updateLabels();
  }

  function showScr(id){
    document.querySelectorAll("#tzSetSheet .tzst-scr").forEach(function(el){ el.classList.toggle("on", el.id === id); });
  }

  function applyTheme(mode, quiet){
    try { localStorage.setItem(THEME_KEY, mode); } catch(e){}
    if(!quiet && typeof window.tzPushCloudPrefs === "function") try { window.tzPushCloudPrefs(); } catch(e){}
    var eff = resolveTheme(mode);
    var sheet = document.getElementById("tzSetSheet");
    if(sheet) sheet.setAttribute("data-st-theme", eff);
    var q = document.getElementById("tzstQuickTheme");
    if(q) q.textContent = eff === "dark" ? "🌙" : "☀️";
    var lbl = document.getElementById("tzstThemeLbl");
    if(lbl) lbl.textContent = (mode.charAt(0).toUpperCase() + mode.slice(1)) + " ›";
  }

  function updateLabels(){
    var c = getCurrObj();
    var nm = getDisplayName();
    var hc = document.getElementById("tzstHubCurr"); if(hc) hc.textContent = c.code + " " + c.sym.trim() + " ›";
    var lc = document.getElementById("tzstCurrLbl"); if(lc) lc.textContent = c.code + " ›";
    var hn = document.getElementById("tzstHubName"); if(hn) hn.textContent = nm;
    var pn = document.getElementById("tzstProfName"); if(pn) pn.textContent = nm;
    var nl = document.getElementById("tzstNameLbl"); if(nl) nl.textContent = nm + " ›";
    var em = ""; try { em = localStorage.getItem(typeof EMAIL_KEY !== "undefined" ? EMAIL_KEY : "tmm_user_email") || ""; } catch(e){}
    var ml = document.getElementById("tzstMail"); if(ml) ml.textContent = em || "Trackosh Account";
    var av = document.getElementById("tzstAv"); if(av) av.textContent = (nm ? nm.charAt(0).toUpperCase() : "T");
    var swH = document.getElementById("tzstSwHide"); if(swH) swH.classList.toggle("on", isHideBalOn());
    var swR = document.getElementById("tzstSwRem"); if(swR) swR.classList.toggle("on", isRemOn());
    var at = document.getElementById("tzstAppThemeLbl");
    if(at){
      var aCur = document.documentElement.getAttribute("data-theme") || "dark";
      at.textContent = (aCur === "light" ? "Light" : "Dark") + " ›";
    }
    var pl = document.getElementById("tzstPlanLbl");
    if(pl && typeof trialState === "object"){
      if(trialState.paidActive){
        pl.textContent = "Pro Active ›";
        pl.style.color = "#d97706";
      } else if(trialState.expired){
        pl.textContent = "Free Pack ›";
        pl.style.color = "#10b981";
      } else {
        var dl = (typeof trialState.daysLeft === "number") ? trialState.daysLeft : 90;
        pl.textContent = "Free Trial (" + dl + "d) ›";
        pl.style.color = "#10b981";
      }
    }
  }

  function openSubModal(html){
    var sm = document.getElementById("tzstSubModal");
    var card = document.getElementById("tzstSmCard");
    card.className = "tzst-smcard" + (resolveTheme(getThemeMode()) === "dark" ? " dark" : "");
    card.innerHTML = html;
    sm.classList.add("open");
    return sm;
  }

  function openNameEditModal(){
    var cur = "";
    try { cur = (localStorage.getItem(NAME_KEY) || "").trim(); } catch(e){}
    if(!cur) cur = getDisplayName() === "Friend" ? "" : getDisplayName();
    var sm = openSubModal(
      '<h3>Change your name</h3>' +
      '<p style="font-size:12.5px;opacity:.78;margin:-4px 0 8px">Shown in "Hello, [Name]" on your Home screen and synced across your devices.</p>' +
      '<input type="text" class="tzst-inp" id="tzstNameInp" maxlength="30" placeholder="e.g. Shashank">' +
      '<div class="tzst-btnrow">' +
        '<button type="button" class="tzst-btn sec" id="tzstNmCancel">Cancel</button>' +
        '<button type="button" class="tzst-btn" id="tzstNmSave" style="background:#7c3aed;color:#fff">Save Name</button>' +
      '</div>'
    );
    var inp = document.getElementById("tzstNameInp");
    if(inp){ inp.value = cur; setTimeout(function(){ try { inp.focus(); } catch(e){} }, 50); }
    function save(){
      var val = (inp ? inp.value : "").trim().slice(0, 30);
      if(!val){ if(inp) inp.focus(); return; }
      try {
        localStorage.setItem(NAME_KEY, val);
        localStorage.setItem(NAME_ASKED_KEY, "1");
      } catch(e){}
      if(typeof window.tzPushCloudPrefs === "function") try { window.tzPushCloudPrefs(); } catch(e){}
      updateLabels();
      if(typeof window.tzRefreshHome === "function") try { window.tzRefreshHome(); } catch(e){}
      sm.classList.remove("open");
      if(typeof toast === "function") toast("Name updated to " + val + "!");
    }
    document.getElementById("tzstNmCancel").onclick = function(){ sm.classList.remove("open"); };
    document.getElementById("tzstNmSave").onclick = save;
    if(inp) inp.addEventListener("keydown", function(e){ if(e.key === "Enter") save(); });
  }

  function toggleHideBal(){
    var next = !isHideBalOn();
    try { localStorage.setItem(HIDE_BAL_KEY, next ? "1" : "0"); } catch(e){}
    if(typeof window.tzPushCloudPrefs === "function") try { window.tzPushCloudPrefs(); } catch(e){}
    if(typeof window.tzSetBalHidden === "function") try { window.tzSetBalHidden(next); } catch(e){}
    updateLabels();
    if(typeof toast === "function") toast(next ? "Monthly Balance will hide on open" : "Monthly Balance will show on open");
  }

  function toggleReminder(){
    var next = !isRemOn();
    try { localStorage.setItem(REM_KEY, next ? "1" : "0"); } catch(e){}
    if(typeof window.tzPushCloudPrefs === "function") try { window.tzPushCloudPrefs(); } catch(e){}
    updateLabels();
    if(next && typeof Notification !== "undefined" && Notification.permission === "default"){
      try { Notification.requestPermission(); } catch(e){}
    }
    if(typeof toast === "function") toast(next ? "Daily 9:00 PM reminder turned ON" : "Daily reminder turned OFF");
  }

  function syncNow(){
    var lbl = document.getElementById("tzstSyncLbl");
    if(lbl){ lbl.textContent = "Syncing…"; lbl.style.color = "#f59e0b"; }
    if(typeof window.tzPushCloudPrefs === "function") try { window.tzPushCloudPrefs(); } catch(e){}
    if(typeof window.tzForceSyncNow === "function") try { window.tzForceSyncNow(); } catch(e){}
    if(typeof renderFin === "function") try { renderFin(); } catch(e){}
    if(typeof renderBills === "function") try { renderBills(); } catch(e){}
    if(typeof renderCatalog === "function") try { renderCatalog(); } catch(e){}
    if(typeof window.tzRefreshHome === "function") try { window.tzRefreshHome(); } catch(e){}
    setTimeout(function(){
      if(lbl){ lbl.textContent = "Synced"; lbl.style.color = "#10b981"; }
      if(typeof toast === "function") toast("All data synced!");
    }, 650);
  }

  function shareApp(){
    var shareData = {
      title: "Trackosh — Money Tracker & Shop Billing",
      text: "Track expenses, create shop bills with UPI QR, and learn trading discipline on Trackosh.",
      url: "https://www.trackosh.in/"
    };
    if(navigator.share){
      navigator.share(shareData).catch(function(){});
    } else if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(shareData.url).then(function(){
        if(typeof toast === "function") toast("Link copied: https://www.trackosh.in/");
      }).catch(function(){
        if(typeof toast === "function") toast("Share link: https://www.trackosh.in/");
      });
    } else if(typeof toast === "function"){
      toast("Share link: https://www.trackosh.in/");
    }
  }

  function openThemePicker(){
    var mode = getThemeMode();
    var opts = [
      ["system", "◐  System mode"],
      ["light", "☀️  Light mode"],
      ["dark", "🌙  Dark mode"]
    ];
    var html = '<h3>Select theme</h3>' + opts.map(function(o){
      return '<button type="button" class="tzst-opt' + (mode === o[0] ? ' sel' : '') + '" data-stpick="' + o[0] + '"><span>' + o[1] + '</span><span>' + (mode === o[0] ? '✓' : '') + '</span></button>';
    }).join("");
    var sm = openSubModal(html);
    sm.querySelectorAll("[data-stpick]").forEach(function(b){
      b.onclick = function(){ applyTheme(b.dataset.stpick, false); sm.classList.remove("open"); };
    });
  }

  function openCurrencyPicker(isFirstTime){
    var cur = getCurrObj().code;
    var html = '<h3>' + (isFirstTime ? 'Choose your currency' : 'Main currency') + '</h3>' +
      (isFirstTime ? '<p style="font-size:12.5px;opacity:.78;margin:-4px 0 10px">Set this once for both <b>Money Tracker</b> and <b>Business Billing</b>. You will not be asked again.</p>' : '') +
      CURR_LIST.map(function(c){
        return '<button type="button" class="tzst-opt' + (cur === c.code ? ' sel' : '') + '" data-cpick="' + c.code + '"><span>' + c.sym + '  ' + c.code + ' — ' + c.name + '</span><span>' + (cur === c.code ? '✓' : '') + '</span></button>';
      }).join("");
    var sm = openSubModal(html);
    sm.querySelectorAll("[data-cpick]").forEach(function(b){
      b.onclick = function(){ window.tzSetCurrency(b.dataset.cpick, false); sm.classList.remove("open"); };
    });
  }

  function openDeleteConfirm(){
    var sm = openSubModal(
      '<h3 style="color:#ef4444">Delete account?</h3>' +
      '<p style="font-size:13px;opacity:.82;line-height:1.45;margin:0">This opens the permanent account deletion request page for Trackosh (required for Play Store launch).</p>' +
      '<div class="tzst-btnrow">' +
        '<button type="button" class="tzst-btn sec" id="tzstDelCancel">Cancel</button>' +
        '<button type="button" class="tzst-btn danger" id="tzstDelGo">Continue</button>' +
      '</div>'
    );
    document.getElementById("tzstDelCancel").onclick = function(){ sm.classList.remove("open"); };
    document.getElementById("tzstDelGo").onclick = function(){ sm.classList.remove("open"); window.location.href = "/delete-account"; };
  }

  window.openTrackoshSettings = function(){
    buildUI();
    updateLabels();
    showScr("tzstMain");
    document.getElementById("tzSetOverlay").classList.add("open");
  };

  function bindSettingsTrigger(){
    document.addEventListener("click", function(e){
      if(!e.target || !e.target.closest) return;
      var btn = e.target.closest('button[aria-label="Settings"], .tz-settings-btn, #tzSettingsBtn, #openSettingsBtn');
      if(btn){
        e.preventDefault();
        e.stopPropagation();
        window.openTrackoshSettings();
      }
    }, true);
  }

  function maybePromptOneTimeCurrency(){
    var gate = document.getElementById("emailGate");
    if(gate && gate.style.display === "flex") return;
    var hasEmail = false;
    try { hasEmail = !!localStorage.getItem(typeof EMAIL_KEY !== "undefined" ? EMAIL_KEY : "tmm_user_email"); } catch(e){}
    if(!hasEmail) return;
    var saved = null;
    try { saved = localStorage.getItem(CURR_KEY); } catch(e){}
    if(!saved){
      buildUI();
      openCurrencyPicker(true);
    }
  }

  buildUI();
  bindSettingsTrigger();
  syncDomCurrency();
  setTimeout(syncDomCurrency, 400);
  setTimeout(syncDomCurrency, 1500);
  setTimeout(maybePromptOneTimeCurrency, 2800);
})();
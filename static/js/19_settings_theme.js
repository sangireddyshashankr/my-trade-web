/* Trackosh Settings-Only Theme + One-Time Currency + Delete Account */
(function(){
  "use strict";
  var CURR_KEY = "tz_currency_v1";
  var THEME_KEY = "tz_settings_theme_v1";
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

  // Global helpers so every Trackosh module uses the chosen currency immediately
  window.tzGetCurrency = getCurrObj;
  window.tzGetCurrSym = function(){ return getCurrObj().sym; };
  window.tzGetCurrLocale = function(){ return getCurrObj().locale; };

  // Update hardcoded labels, column headers, placeholders, and flat-discount option across the whole app
  function syncDomCurrency(){
    var c = getCurrObj();
    var symTrim = c.sym.trim();

    // Skip Trackosh subscription plan modals & Settings currency picker options
    function isSkipped(el){
      if(!el || !el.closest) return false;
      return !!el.closest("#tzSetOverlay, #tzstSubModal, #premiumModal, .tz-plan-card, .pricing-grid");
    }

    // 1. Placeholders (remember original template once)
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

    // 2. Flat discount <option value="flat">
    var discOpt = document.querySelector('#tzDiscType option[value="flat"]');
    if(discOpt) discOpt.textContent = symTrim;

    // 3. Labels, table headers (Rate (₹)), badges, and small UI text nodes
    document.querySelectorAll("label, th, option, .badge, .tz-td-kpi b, .tzfy-kpi b, .tzfy-shdr b, .tzfy-leg b, .tzfy-snum").forEach(function(el){
      if(isSkipped(el)) return;
      if(el.children && el.children.length > 0) return;
      var orig = el.getAttribute("data-tz-txt-tmpl");
      if(orig === null){
        if(!el.textContent || el.textContent.indexOf("₹") === -1) return;
        orig = el.textContent;
        el.setAttribute("data-tz-txt-tmpl", orig);
      }
      // Do not touch live numbers that already have digits other than 0/placeholder badges
      if(el.id === "tzTdExp" || el.id === "tzTdSales" || el.id === "tzTdNet" || el.id === "tzUdBadge"){
        return;
      }
      el.textContent = orig.replace(/₹/g, symTrim);
    });
  }
  window.tzSyncDomCurrency = syncDomCurrency;

  window.tzSetCurrency = function(code, quiet){
    var c = CURR_LIST.find(function(x){ return x.code === code; }) || CURR_LIST[0];
    try { localStorage.setItem(CURR_KEY, c.code); } catch(e){}
    if(typeof window.tzPushCloudPrefs === "function") window.tzPushCloudPrefs();
    patchFormatters();
    updateLabels();
    syncDomCurrency();
    try { window.dispatchEvent(new CustomEvent("tz:currency", { detail: c })); } catch(e){}
    if(typeof renderFin === "function") try { renderFin(); } catch(e){}
    if(typeof renderBills === "function") try { renderBills(); } catch(e){}
    if(typeof renderCatalog === "function") try { renderCatalog(); } catch(e){}
    if(!quiet && typeof toast === "function") toast("Currency set to " + c.code + " (" + c.sym.trim() + ")");
  };

  function patchFormatters(){
    window.fmt = function(n){
      var c = getCurrObj();
      return c.sym + Math.round(Number(n) || 0).toLocaleString(c.locale);
    };
    window.fmt2 = function(n){
      var c = getCurrObj();
      return c.sym + (Number(n) || 0).toLocaleString(c.locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };
  }
  patchFormatters();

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
            '<div class="tzst-bsub">Trade, Money &amp; Shop Billing</div>' +
          '</div>' +
          '<div class="tzst-group">' +
            '<button type="button" class="tzst-row" id="tzstGoCurr">' +
              '<span class="tzst-ic">💳</span>' +
              '<div class="tzst-body"><div class="tzst-title">Wallet &amp; Billing</div><div class="tzst-sub">Currency, categories, shop defaults</div></div>' +
              '<span class="tzst-r" id="tzstHubCurr">INR ₹ ›</span>' +
            '</button>' +
            '<button type="button" class="tzst-row" id="tzstGoAcc">' +
              '<span class="tzst-ic">⚙️</span>' +
              '<div class="tzst-body"><div class="tzst-title">Account settings</div><div class="tzst-sub">Theme, currency, backup, delete account</div></div>' +
              '<span class="tzst-r">›</span>' +
            '</button>' +
          '</div>' +
          '<div class="tzst-group">' +
            '<button type="button" class="tzst-row gold" id="tzstPlans">' +
              '<span class="tzst-ic">👑</span>' +
              '<div class="tzst-body"><div class="tzst-title">Trackosh Pro</div></div>' +
              '<span class="tzst-r" id="tzstPlanLbl">View ›</span>' +
            '</button>' +
            '<button type="button" class="tzst-row" id="tzstFeedback"><span class="tzst-ic">📝</span><div class="tzst-body"><div class="tzst-title">Feature request</div></div><span class="tzst-r">›</span></button>' +
            '<button type="button" class="tzst-row" id="tzstContact"><span class="tzst-ic">💬</span><div class="tzst-body"><div class="tzst-title">Contact us</div></div><span class="tzst-r">›</span></button>' +
            '<button type="button" class="tzst-row" id="tzstTerms"><span class="tzst-ic">📄</span><div class="tzst-body"><div class="tzst-title">Terms of Service</div></div><span class="tzst-r">›</span></button>' +
            '<button type="button" class="tzst-row" id="tzstPrivacy"><span class="tzst-ic">🛡️</span><div class="tzst-body"><div class="tzst-title">Privacy Policy</div></div><span class="tzst-r">›</span></button>' +
          '</div>' +
        '</div>' +

        '<div class="tzst-scr" id="tzstAcc">' +
          '<div class="tzst-top">' +
            '<button type="button" class="tzst-ibtn" id="tzstBackMain">‹</button>' +
            '<strong style="font-size:15px">Account Settings</strong>' +
            '<button type="button" class="tzst-ibtn" id="tzstCloseBtn2" aria-label="Close">✕</button>' +
          '</div>' +
          '<div class="tzst-prof">' +
            '<div class="tzst-av" id="tzstAv">T</div>' +
            '<div class="tzst-body"><div class="tzst-title" id="tzstMail">Signed in</div><div class="tzst-sub">Trackosh Account</div></div>' +
          '</div>' +
          '<div class="tzst-sec">Display (Settings Only)</div>' +
          '<div class="tzst-group">' +
            '<button type="button" class="tzst-row" id="tzstOpenTheme">' +
              '<span class="tzst-ic">🎨</span><div class="tzst-body"><div class="tzst-title">Color theme</div></div>' +
              '<span class="tzst-r" id="tzstThemeLbl">Light ›</span>' +
            '</button>' +
          '</div>' +
          '<div class="tzst-sec">Preferences</div>' +
          '<div class="tzst-group">' +
            '<button type="button" class="tzst-row" id="tzstOpenCurr">' +
              '<span class="tzst-ic">💱</span><div class="tzst-body"><div class="tzst-title">Main currency</div><div class="tzst-sub">Applies to Money Tracker &amp; Billing</div></div>' +
              '<span class="tzst-r" id="tzstCurrLbl">INR ›</span>' +
            '</button>' +
          '</div>' +
          '<div class="tzst-sec">Data</div>' +
          '<div class="tzst-group">' +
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
    document.getElementById("tzstGoCurr").onclick = function(){ openCurrencyPicker(false); };
    document.getElementById("tzstOpenCurr").onclick = function(){ openCurrencyPicker(false); };
    document.getElementById("tzstPlans").onclick = function(){ ov.classList.remove("open"); if(typeof openPremiumModal === "function") openPremiumModal(); };
    document.getElementById("tzstFeedback").onclick = function(){ ov.classList.remove("open"); var fb = document.getElementById("tzFeedbackBtn") || document.getElementById("openFeedbackBtn"); if(fb) fb.click(); else window.open("/contact", "_blank"); };
    document.getElementById("tzstContact").onclick = function(){ window.open("/contact", "_blank"); };
    document.getElementById("tzstTerms").onclick = function(){ window.open("/terms", "_blank"); };
    document.getElementById("tzstPrivacy").onclick = function(){ window.open("/privacy", "_blank"); };
    document.getElementById("tzstExport").onclick = function(){ var b = document.getElementById("tzBackupBtn"); if(b){ ov.classList.remove("open"); b.click(); } else if(typeof toast === "function"){ toast("Backup ready in Settings."); } };
    document.getElementById("tzstLogout").onclick = function(){ ov.classList.remove("open"); var so = document.getElementById("switchEmailBtn"); if(so) so.click(); };
    document.getElementById("tzstDelete").onclick = openDeleteConfirm;

    applyTheme(getThemeMode(), true);
    updateLabels();
  }

  function showScr(id){
    document.querySelectorAll("#tzSetSheet .tzst-scr").forEach(function(el){ el.classList.toggle("on", el.id === id); });
  }

  function applyTheme(mode, quiet){
    try { localStorage.setItem(THEME_KEY, mode); } catch(e){}
    if(!quiet && typeof window.tzPushCloudPrefs === "function") window.tzPushCloudPrefs();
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
    var hc = document.getElementById("tzstHubCurr"); if(hc) hc.textContent = c.code + " " + c.sym.trim() + " ›";
    var lc = document.getElementById("tzstCurrLbl"); if(lc) lc.textContent = c.code + " ›";
    var em = ""; try { em = localStorage.getItem(typeof EMAIL_KEY !== "undefined" ? EMAIL_KEY : "tmm_user_email") || ""; } catch(e){}
    var ml = document.getElementById("tzstMail"); if(ml) ml.textContent = em || "Trackosh Account";
    var av = document.getElementById("tzstAv"); if(av) av.textContent = (em ? em[0].toUpperCase() : "T");
    var pl = document.getElementById("tzstPlanLbl");
    if(pl && typeof trialState === "object"){
      pl.textContent = trialState.paidActive ? "Active" : "View ›";
      pl.style.color = trialState.paidActive ? "#d97706" : "";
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
    document.getElementById("tzstDelGo").onclick = function(){ sm.classList.remove("open"); window.open("/delete-account", "_blank"); };
  }

  window.openTrackoshSettings = function(){
    buildUI();
    updateLabels();
    showScr("tzstMain");
    document.getElementById("tzSetOverlay").classList.add("open");
  };

  function bindSettingsTrigger(){
    document.addEventListener("click", function(e){
      var btn = e.target.closest('button[aria-label="Settings"], .tz-settings-btn, #tzSettingsBtn, #openSettingsBtn');
      if(btn){
        e.preventDefault();
        e.stopPropagation();
        window.openTrackoshSettings();
      }
    }, true);
  }

  // First-time currency prompt (runs once after login if never set)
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

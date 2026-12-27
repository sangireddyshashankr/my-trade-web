(function(){
  "use strict";

  // ── A. Move Website Policies / Rules (<footer> links & disclaimers) INTO Settings Modal ──
  // (Smart Auto-Category Rules stay inside Money Tracker!)
  var footerEl = document.querySelector("footer");
  var rulesHost = document.getElementById("tzSettingsRulesHost");
  if(footerEl && rulesHost){
    var polWrap = document.createElement("div");
    polWrap.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;align-items:center";
    footerEl.querySelectorAll("button.link-btn[data-pol]").forEach(function(btn){
      btn.style.cssText = "background:rgba(30,41,59,0.65);border:1px solid rgba(148,163,184,0.25);color:inherit;border-radius:8px;padding:7px 10px;font-size:12px;font-weight:600;cursor:pointer";
      polWrap.appendChild(btn);
    });
    rulesHost.appendChild(polWrap);
    var disc = document.createElement("div");
    disc.className = "mu";
    disc.style.cssText = "font-size:11px;margin-top:8px;line-height:1.45";
    disc.innerHTML = "<b>Trackosh</b> · Educational market analytics, personal finance &amp; GST billing. Market backtests are not investment advice. Customer data is stored securely in Supabase.";
    rulesHost.appendChild(disc);
    footerEl.style.display = "none";
  }

  // ── B. Strict Workspace Mode Filtering (hides sidebar, bottom bar, Home cards, quick-action btns & sections) ──
  var STRICT_MODES = {
    all:     ["sug","calc","fin","bill","rep"],
    billing: ["bill","fin","rep"],
    money:   ["fin","rep"],
    trading: ["sug","calc","fin","rep"]
  };
  function applyStrictMode(mode){
    var allowed = STRICT_MODES[mode] || STRICT_MODES.all;
    // Sidebar buttons
    document.querySelectorAll("nav button[data-t]").forEach(function(b){
      var ok = allowed.indexOf(b.dataset.t) !== -1;
      b.style.setProperty("display", ok ? "" : "none", "important");
    });
    // Mobile bottom bar
    document.querySelectorAll("#tzBottomNav button[data-bt]").forEach(function(b){
      var ok = allowed.indexOf(b.dataset.bt) !== -1;
      b.style.setProperty("display", ok ? "flex" : "none", "important");
    });
    // Home Hub Premium Tools cards
    var visibleCards = 0;
    document.querySelectorAll('#home [data-svc]').forEach(function(card){
      var ok = allowed.indexOf(card.dataset.svc) !== -1;
      card.style.setProperty("display", ok ? "" : "none", "important");
      if(ok) visibleCards++;
    });
    var premHead = document.getElementById("premToolsSection");
    if(premHead) premHead.style.display = visibleCards > 0 ? "" : "none";

    // Quick-action button for New Bill in Today Strip
    var qaBill = document.getElementById("tzQaBill");
    if(qaBill) qaBill.style.display = allowed.indexOf("bill") !== -1 ? "" : "none";

    // Hide Setup Guide if Billing is disabled
    var sg = document.getElementById("tzSetupGuide");
    if(sg && allowed.indexOf("bill") === -1) sg.style.display = "none";

    // Hide disallowed sections completely if currently open
    ["sug","calc","bill"].forEach(function(secId){
      var sec = document.getElementById(secId);
      if(sec && allowed.indexOf(secId) === -1 && !sec.classList.contains("hide")){
        sec.classList.add("hide");
      }
    });

    // If user is currently on a disallowed tab, bounce them to the first allowed tab
    var activeNav = document.querySelector("nav button[data-t].on, nav button[data-t].active");
    if(activeNav && allowed.indexOf(activeNav.dataset.t) === -1){
      if(typeof window.switchTab === "function") window.switchTab(allowed[0]);
      else {
        var firstBtn = document.querySelector('nav button[data-t="' + allowed[0] + '"]');
        if(firstBtn) firstBtn.click();
      }
    }
  }
  // Wrap switchTab so disallowed tabs can never be opened while a restricted mode is active
  if(typeof window.switchTab === "function" && !window.switchTab._tzWrapped){
    var _origSwitch = window.switchTab;
    window.switchTab = function(t){
      var m = localStorage.getItem("tz_focus_mode_v1") || "all";
      var allow = STRICT_MODES[m] || STRICT_MODES.all;
      if(t !== "home" && allow.indexOf(t) === -1){
        t = allow[0];
      }
      return _origSwitch.call(this, t);
    };
    window.switchTab._tzWrapped = true;
  }
  var modeSel = document.getElementById("tzModeSel");
  if(modeSel){
    modeSel.addEventListener("change", function(){
      localStorage.setItem("tz_focus_mode_v1", modeSel.value);
      applyStrictMode(modeSel.value);
    });
  }
  document.querySelectorAll("#tzWelcomeModal [data-role]").forEach(function(btn){
    btn.addEventListener("click", function(){
      setTimeout(function(){ applyStrictMode(btn.dataset.role); }, 60);
    });
  });
  setTimeout(function(){ applyStrictMode(localStorage.getItem("tz_focus_mode_v1") || "all"); }, 120);

  // ── D. Full-App 7-Language Translation (STRICTLY skips #bill Business Billing!) ──
  var FULL_I18N = {
    en: {
      nav:{sug:"Intraday Suggestions",calc:"Position Calculator",fin:"Money Tracker",bill:"Business Billing",rep:"Monthly Report"},
      bn:{sug:"Stocks",calc:"Calc",fin:"Money",bill:"Bill",rep:"Report"},
      td:{exp:"Today's Spend",sales:"Today's Sales",net:"Month Net",al:"Alerts",qaExp:"+ Add Expense",qaBill:"+ New Bill",qaScan:"📷 Scan Photo"},
      h:{fin:"Money Tracker",rep:"Monthly Expenditure Report",sug:"Intraday Suggestions",calc:"Position & Stop-Loss Calculator"},
      btn:{dlRep:"Download Report",csv:"Export CSV",coach:"✨ AI Spending Coach",gst:"📑 GST / CA Export",bkp:"💾 Backup JSON",rst:"📥 Restore JSON"},
      set:{title:"⚙ Settings",email:"Account Email",rules:"Website Policies & Rules"}
    },
    te: {
      nav:{sug:"ఇంట్రాడే సూచనలు",calc:"పొజిషన్ కాలిక్యులేటర్",fin:"మనీ ట్రాకర్",bill:"బిజినెస్ బిల్లింగ్",rep:"నెలవారీ నివేదిక"},
      bn:{sug:"స్టాక్స్",calc:"కాల్క్",fin:"మనీ",bill:"బిల్లు",rep:"రిపోర్ట్"},
      td:{exp:"నేటి ఖర్చు",sales:"నేటి అమ్మకాలు",net:"నెల నికర",al:"హెచ్చరికలు",qaExp:"+ ఖర్చు జోడించు",qaBill:"+ కొత్త బిల్లు",qaScan:"📷 ఫోటో స్కాన్"},
      h:{fin:"మనీ ట్రాకర్",rep:"నెలవారీ ఖర్చు నివేదిక",sug:"ఇంట్రాడే సూచనలు",calc:"పొజిషన్ & స్టాప్-లాస్ కాలిక్యులేటర్"},
      btn:{dlRep:"నివేదిక డౌన్‌లోడ్",csv:"CSV ఎగుమతి",coach:"✨ AI ఖర్చు కోచ్",gst:"📑 GST / CA ఎగుమతి",bkp:"💾 బ్యాకప్ JSON",rst:"📥 రిస్టోర్ JSON"},
      set:{title:"⚙ సెట్టింగ్‌లు",email:"ఖాతా ఇమెయిల్",rules:"వెబ్‌సైట్ నియమాలు & పాలసీలు"}
    },
    hi: {
      nav:{sug:"इंट्राडे सुझाव",calc:"पोज़िशन कैलकुलेटर",fin:"मनी ट्रैकर",bill:"बिज़नेस बिलिंग",rep:"मासिक रिपोर्ट"},
      bn:{sug:"स्टॉक",calc:"कैलक",fin:"मनी",bill:"बिल",rep:"रिपोर्ट"},
      td:{exp:"आज का खर्च",sales:"आज की बिक्री",net:"मासिक शुद्ध",al:"अलर्ट",qaExp:"+ खर्च जोड़ें",qaBill:"+ नया बिल",qaScan:"📷 फोटो स्कैन"},
      h:{fin:"मनी ट्रैकर",rep:"मासिक खर्च रिपोर्ट",sug:"इंट्राडे सुझाव",calc:"पोज़िशन और स्टॉप-लॉस कैलकुलेटर"},
      btn:{dlRep:"रिपोर्ट डाउनलोड",csv:"CSV एक्सपोर्ट",coach:"✨ AI खर्च कोच",gst:"📑 GST / CA एक्सपोर्ट",bkp:"💾 बैकअप JSON",rst:"📥 रिस्टोर JSON"},
      set:{title:"⚙ सेटिंग्स",email:"खाता ईमेल",rules:"वेबसाइट नीतियाँ और नियम"}
    },
    ta: {
      nav:{sug:"இன்ட்ராடே பரிந்துரைகள்",calc:"பதவி கணிப்பான்",fin:"மணி டிராக்கர்",bill:"வணிக பில்லிங்",rep:"மாதாந்திர அறிக்கை"},
      bn:{sug:"பங்குகள்",calc:"கணக்கு",fin:"பணம்",bill:"பில்",rep:"அறிக்கை"},
      td:{exp:"இன்றைய செலவு",sales:"இன்றைய விற்பனை",net:"மாத நிகரம்",al:"எச்சரிக்கைகள்",qaExp:"+ செலவு சேர்",qaBill:"+ புதிய பில்",qaScan:"📷 புகைப்படம் ஸ்கேன்"},
      h:{fin:"மணி டிராக்கர்",rep:"மாதாந்திர செலவு அறிக்கை",sug:"இன்ட்ராடே பரிந்துரைகள்",calc:"பதவி & ஸ்டாப்-லாஸ் கணிப்பான்"},
      btn:{dlRep:"அறிக்கை பதிவிறக்கம்",csv:"CSV ஏற்றுமதி",coach:"✨ AI செலவு வழிகாட்டி",gst:"📑 GST / CA ஏற்றுமதி",bkp:"💾 காப்பு JSON",rst:"📥 மீட்டமை JSON"},
      set:{title:"⚙ அமைப்புகள்",email:"கணக்கு மின்னஞ்சல்",rules:"இணையதள கொள்கைகள் & விதிகள்"}
    },
    kn: {
      nav:{sug:"ಇಂಟ್ರಾಡೇ ಸಲಹೆಗಳು",calc:"ಪೊಸಿಷನ್ ಕ್ಯಾಲ್ಕುಲೇಟರ್",fin:"ಮನಿ ಟ್ರ್ಯಾಕರ್",bill:"ಬಿಸಿನೆಸ್ ಬಿಲ್ಲಿಂಗ್",rep:"ತಿಂಗಳ ವರದಿ"},
      bn:{sug:"ಸ್ಟಾಕ್ಸ್",calc:"ಕ್ಯಾಲ್ಕ್",fin:"ಮನಿ",bill:"ಬಿಲ್",rep:"ವರದಿ"},
      td:{exp:"ಇಂದಿನ ಖರ್ಚು",sales:"ಇಂದಿನ ಮಾರಾಟ",net:"ತಿಂಗಳ ನಿವ್ವಳ",al:"ಎಚ್ಚರಿಕೆಗಳು",qaExp:"+ ಖರ್ಚು ಸೇರಿಸಿ",qaBill:"+ ಹೊಸ ಬಿಲ್",qaScan:"📷 ಫೋಟೋ ಸ್ಕ್ಯಾನ್"},
      h:{fin:"ಮನಿ ಟ್ರ್ಯಾಕರ್",rep:"ತಿಂಗಳ ಖರ್ಚು ವರದಿ",sug:"ಇಂಟ್ರಾಡೇ ಸಲಹೆಗಳು",calc:"ಪೊಸಿಷನ್ & ಸ್ಟಾಪ್-ಲಾಸ್ ಕ್ಯಾಲ್ಕುಲೇಟರ್"},
      btn:{dlRep:"ವರದಿ ಡೌನ್‌ಲೋಡ್",csv:"CSV ರಫ್ತು",coach:"✨ AI ಖರ್ಚು ಕೋಚ್",gst:"📑 GST / CA ರಫ್ತು",bkp:"💾 ಬ್ಯಾಕಪ್ JSON",rst:"📥 ಮರುಸ್ಥಾಪನೆ JSON"},
      set:{title:"⚙ ಸೆಟ್ಟಿಂಗ್ಸ್",email:"ಖಾತೆ ಇಮೇಲ್",rules:"ವೆಬ್‌ಸೈಟ್ ನೀತಿಗಳು & ನಿಯಮಗಳು"}
    },
    ml: {
      nav:{sug:"ഇൻട്രാഡേ നിർദ്ദേശങ്ങൾ",calc:"പൊസിഷൻ കാൽക്കുലേറ്റർ",fin:"മണി ട്രാക്കർ",bill:"ബിസിനസ് ബില്ലിംഗ്",rep:"പ്രതിമാസ റിപ്പോർട്ട്"},
      bn:{sug:"ഓഹരികൾ",calc:"കാൽക്ക്",fin:"പണം",bill:"ബിൽ",rep:"റിപ്പോർട്ട്"},
      td:{exp:"ഇന്നത്തെ ചെലവ്",sales:"ഇന്നത്തെ വിൽപ്പന",net:"മാസ അറ്റം",al:"അറിയിപ്പുകൾ",qaExp:"+ ചെലവ് ചേർക്കുക",qaBill:"+ പുതിയ ബിൽ",qaScan:"📷 ഫോട്ടോ സ്കാൻ"},
      h:{fin:"മണി ട്രാക്കർ",rep:"പ്രതിമാസ ചെലവ് റിപ്പോർട്ട്",sug:"ഇൻട്രാഡേ നിർദ്ദേശങ്ങൾ",calc:"പൊസിഷൻ & സ്റ്റോപ്പ്-ലോസ് കാൽക്കുലേറ്റർ"},
      btn:{dlRep:"റിപ്പോർട്ട് ഡൗൺലോഡ്",csv:"CSV എക്സ്പോർട്ട്",coach:"✨ AI ചെലവ് കോച്ച്",gst:"📑 GST / CA എക്സ്പോർട്ട്",bkp:"💾 ബാക്കപ്പ് JSON",rst:"📥 റീസ്റ്റോർ JSON"},
      set:{title:"⚙ ക്രമീകരണങ്ങൾ",email:"അക്കൗണ്ട് ഇമെയിൽ",rules:"വെബ്സൈറ്റ് നയങ്ങളും നിയമങ്ങളും"}
    },
    mr: {
      nav:{sug:"इंट्राडे सूचना",calc:"पोजिशन कॅल्क्युलेटर",fin:"मनी ट्रॅकर",bill:"बिझनेस बिलिंग",rep:"मासिक अहवाल"},
      bn:{sug:"स्टॉक्स",calc:"कॅल्क",fin:"पैसे",bill:"बिल",rep:"अहवाल"},
      td:{exp:"आजचा खर्च",sales:"आजची विक्री",net:"मासिक निव्वळ",al:"सूचना",qaExp:"+ खर्च जोडा",qaBill:"+ नवीन बिल",qaScan:"📷 फोटो स्कॅन"},
      h:{fin:"मनी ट्रॅकर",rep:"मासिक खर्च अहवाल",sug:"इंट्राडे सूचना",calc:"पोजिशन आणि स्टॉप-लॉस कॅल्क्युलेटर"},
      btn:{dlRep:"अहवाल डाउनलोड",csv:"CSV एक्सपोर्ट",coach:"✨ AI खर्च कोच",gst:"📑 GST / CA एक्सपोर्ट",bkp:"💾 बॅकअप JSON",rst:"📥 रिस्टोअर JSON"},
      set:{title:"⚙ सेटिंग्ज",email:"खाते ईमेल",rules:"वेबसाइट धोरणे आणि नियम"}
    },
    de: {
      nav:{sug:"Intraday-Tipps",calc:"Positionsrechner",fin:"Geld-Tracker",bill:"Business Billing",rep:"Monatsbericht"},
      bn:{sug:"Aktien",calc:"Rechner",fin:"Geld",bill:"Rechnung",rep:"Bericht"},
      td:{exp:"Ausgaben heute",sales:"Umsatz heute",net:"Monatssaldo",al:"Hinweise",qaExp:"+ Ausgabe",qaBill:"+ Neue Rechnung",qaScan:"📷 Foto scannen"},
      h:{fin:"Geld-Tracker",rep:"Monatlicher Ausgabenbericht",sug:"Intraday-Tipps",calc:"Positions- & Stop-Loss-Rechner"},
      btn:{dlRep:"Bericht laden",csv:"CSV-Export",coach:"✨ AI-Sparcoach",gst:"📑 GST / CA-Export",bkp:"💾 Backup JSON",rst:"📥 Wiederherstellen"},
      set:{title:"⚙ Einstellungen",email:"Konto-E-Mail",rules:"Website-Richtlinien & Regeln"}
    }
  };

  function applyFullLang(lang){
    var d = FULL_I18N[lang] || FULL_I18N.en;
    function setT(id, txt){ var el = document.getElementById(id); if(el && txt) el.textContent = txt; }

    // Sidebar nav (text node only, preserving SVG)
    Object.keys(d.nav).forEach(function(k){
      var b = document.querySelector('nav button[data-t="' + k + '"]');
      if(!b) return;
      for(var i = b.childNodes.length - 1; i >= 0; i--){
        if(b.childNodes[i].nodeType === 3 && b.childNodes[i].nodeValue.trim()){
          b.childNodes[i].nodeValue = " " + d.nav[k] + " ";
          break;
        }
      }
    });
    // Mobile bottom bar
    document.querySelectorAll("#tzBottomNav button[data-bt]").forEach(function(b){
      var lb = b.querySelector(".bn-lb");
      if(lb && d.bn[b.dataset.bt]) lb.textContent = d.bn[b.dataset.bt];
    });
    // Today strip
    setT("tzLblTodayExp", d.td.exp);
    setT("tzLblTodaySales", d.td.sales);
    setT("tzLblMonthNet", d.td.net);
    setT("tzLblAlerts", d.td.al);
    setT("tzQaExp", d.td.qaExp);
    setT("tzQaBill", d.td.qaBill);
    setT("tzQaScan", d.td.qaScan);
    // Section headings (strictly skipping #bill!)
    Object.keys(d.h).forEach(function(secId){
      var h1 = document.querySelector("#" + secId + " .section-head h1");
      if(h1) h1.textContent = d.h[secId];
    });
    // Report buttons
    setT("exportFormatted", d.btn.dlRep);
    setT("exportCsv", d.btn.csv);
    setT("tzCoachBtn", d.btn.coach);
    setT("tzGstExportBtn", d.btn.gst);
    setT("tzBackupBtn", d.btn.bkp);
    setT("tzRestoreBtn", d.btn.rst);
    // Settings labels
    var setTitle = document.querySelector("#tzSettingsModal b");
    if(setTitle) setTitle.textContent = d.set.title;
    setT("tzSetLblEmail", d.set.email);
    setT("tzSetLblRules", d.set.rules);
    // Explicitly keep Business Billing (#bill) action buttons in English
    setT("saveInv", "Save Bill");
    setT("previewInv", "Print / PDF");
    setT("tzThermalBtn", "🧾 Thermal");
    setT("waSendInv", "Send on WhatsApp");
  }

  var langSel = document.getElementById("tzLangSel");
  if(langSel){
    var curL = localStorage.getItem("tz_lang_v1") || "en";
    langSel.value = FULL_I18N[curL] ? curL : "en";
    setTimeout(function(){ applyFullLang(langSel.value); }, 160);
    langSel.addEventListener("change", function(){
      localStorage.setItem("tz_lang_v1", langSel.value);
      if(typeof window.tzPushCloudPrefs === "function") window.tzPushCloudPrefs();
      applyFullLang(langSel.value);
    });
  }

  // ── E. Welcome Language Picker + Trigger Once Per New User / New Gmail ──
  function highlightWelLang(code){
    document.querySelectorAll("#tzWelLangGrid [data-wlang]").forEach(function(b){
      var on = b.dataset.wlang === code;
      b.style.borderColor = on ? "#818cf8" : "";
      b.style.background = on ? "rgba(99,102,241,0.35)" : "";
      b.style.color = on ? "#fff" : "";
    });
  }
  var initLang = localStorage.getItem("tz_lang_v1") || "en";
  highlightWelLang(initLang);
  document.querySelectorAll("#tzWelLangGrid [data-wlang]").forEach(function(b){
    b.onclick = function(){
      var code = b.dataset.wlang;
      localStorage.setItem("tz_lang_v1", code);
      if(langSel) langSel.value = code;
      applyFullLang(code);
      highlightWelLang(code);
    };
  });

  window.tzApplySavedLang = function(){
    var code = localStorage.getItem("tz_lang_v1") || "en";
    if(langSel) langSel.value = code;
    applyFullLang(code);
    highlightWelLang(code);
    if(typeof window.tzApplyWelcomeStep2Lang === "function") window.tzApplyWelcomeStep2Lang(code);
  };
  function getCurSignedInEmail(){
    var curEm = "";
    if(typeof EMAIL_KEY !== "undefined") curEm = (localStorage.getItem(EMAIL_KEY) || "").trim().toLowerCase();
    if(!curEm && typeof activeAuthEmail !== "undefined" && activeAuthEmail) curEm = String(activeAuthEmail).trim().toLowerCase();
    if(!curEm){
      var uLbl = document.getElementById("userEmailLabel");
      if(uLbl){
        var txt = (uLbl.textContent || "").trim().toLowerCase();
        if(txt.indexOf("@") > 0) curEm = txt;
      }
    }
    return curEm;
  }
  function checkNewUserOrEmailOnboarding(){
    var wModal = document.getElementById("tzWelcomeModal");
    if(!wModal) return;
    // Wait until Sign-In gate is closed (user actually signed in)
    var gate = document.getElementById("emailGate");
    if(gate && getComputedStyle(gate).display !== "none") return;
    if(wModal.style.display === "flex") return;
    var curEm = getCurSignedInEmail();
    if(!curEm) return;
    var seen = {};
    try{ seen = JSON.parse(localStorage.getItem("tz_onboarded_emails_v1") || "{}"); }catch(e){}
    var modePickedFor = (localStorage.getItem("tz_mode_picked_for_v1") || "").trim().toLowerCase();
    var step1 = document.getElementById("tzWelStep1");
    var step2 = document.getElementById("tzWelStep2");
    if(!seen[curEm]){
      // Brand-new user: show Step 1 (Choose Your Language) first
      if(step1) step1.style.display = "block";
      if(step2) step2.style.display = "none";
      wModal.style.display = "flex";
    } else if(modePickedFor !== curEm){
      // Returning user re-logging in: skip Language, jump straight to Step 2 ("Which mode are you in?")
      window.tzApplySavedLang();
      if(step1) step1.style.display = "none";
      if(step2) step2.style.display = "block";
      var t2 = document.getElementById("tzW2Title");
      if(t2 && (localStorage.getItem("tz_lang_v1") || "en") === "en") t2.textContent = "Which mode are you in?";
      wModal.style.display = "flex";
    }
  }
  document.querySelectorAll("#tzWelcomeModal [data-role]").forEach(function(btn){
    btn.addEventListener("click", function(){
      var curEm = getCurSignedInEmail();
      if(curEm){
        var seen = {};
        try{ seen = JSON.parse(localStorage.getItem("tz_onboarded_emails_v1") || "{}"); }catch(e){}
        seen[curEm] = 1;
        localStorage.setItem("tz_onboarded_emails_v1", JSON.stringify(seen));
        localStorage.setItem("tz_mode_picked_for_v1", curEm);
        if(typeof window.tzPushCloudPrefs === "function") window.tzPushCloudPrefs();
      }
    });
  });
  setInterval(checkNewUserOrEmailOnboarding, 2500);
})();

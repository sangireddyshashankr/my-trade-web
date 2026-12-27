// Trackosh Smart Auto-Play Feature Tour
// - First-time user: automatically plays full tour of all visible options (no popup asking first!).
// - Returning user: stays silent when no frontend update exists.
// - On a new frontend update: bump TOUR_VERSION below and tag new step(s) with that version —
//   returning users will automatically see ONLY the new step(s).
// - Always keeps the Skip button on every step.
(function(){
  "use strict";

  var TOUR_VERSION = "1.0";
  var STORE_KEY = "tz_tour_seen_v1";

  var STEPS = [
    { el:'nav button[data-t="home"]', v:"1.0", title:"Home Hub",
      desc:"Your quick dashboard to see today's spending, sales, and jump into any Trackosh tool." },
    { el:'nav button[data-t="sug"]', v:"1.0", title:"Intraday Suggestions",
      desc:"Check educational market levels and risk-reward ideas before trading." },
    { el:'nav button[data-t="calc"]', v:"1.0", title:"Position Calculator",
      desc:"Calculate safe share quantity, stop-loss, and max risk for every trade." },
    { el:'nav button[data-t="fin"]', v:"1.0", title:"Money Tracker",
      desc:"Log daily income & expenses, set monthly budgets, and track savings goals. Free forever!" },
    { el:'nav button[data-t="bill"]', v:"1.0", title:"Business Billing + UPI QR",
      desc:"Create clean 1-page PDF bills with live Scan-to-Pay UPI QR code and 1-tap WhatsApp sharing." },
    { el:'nav button[data-t="rep"]', v:"1.0", title:"Monthly Report",
      desc:"See your complete monthly spending summary and download clean reports anytime." },
    { el:"#tzSmartScanFab", v:"1.0", title:"Smart Scan AI",
      desc:"Snap a photo of any UPI payment screenshot, shop rate card, or stock chart — AI fills the details for you." },
    { el:"#ssrAiFab", v:"1.0", title:"AI Support & Feedback",
      desc:"Need help? Ask Trackosh AI anytime or send feedback straight to the team." },
    { el:"#tzSettingsBtn", v:"1.0", title:"Settings",
      desc:"Change your language, switch workspace mode, export backups, or view policies anytime." }
  ];

  // Inject compact tour styles once
  if(!document.getElementById("tzTourAutoCss")){
    var st = document.createElement("style");
    st.id = "tzTourAutoCss";
    st.textContent =
      "#tzTourBg{display:none;position:fixed;inset:0;z-index:100040;background:rgba(2,6,23,.68);backdrop-filter:blur(2px)}"+
      ".tz-tour-spot{position:relative!important;z-index:100041!important;box-shadow:0 0 0 3px #38bdf8,0 0 0 8px rgba(56,189,248,.28)!important;border-radius:12px!important;transition:box-shadow .2s}#tzSmartScanFab.tz-tour-spot,#ssrAiFab.tz-tour-spot{position:fixed!important}"+
      ".tz-tour-spot.is-upd{box-shadow:0 0 0 3px #f59e0b,0 0 0 8px rgba(245,158,11,.3)!important}"+
      "#tzTourTip{display:none;position:fixed;z-index:100042;width:min(320px,calc(100vw - 28px));background:#0f172a;border:1px solid rgba(56,189,248,.6);border-radius:16px;padding:16px;color:#f8fafc;box-shadow:0 20px 50px rgba(0,0,0,.6);font-family:system-ui,-apple-system,sans-serif}"+
      "#tzTourTip.is-upd{border-color:rgba(245,158,11,.75)}"+
      ".tzt-top{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}"+
      ".tzt-badge{font-size:10px;font-weight:800;padding:3px 8px;border-radius:999px;background:rgba(56,189,248,.2);color:#7dd3fc;text-transform:uppercase;letter-spacing:.04em}"+
      ".tzt-badge.upd{background:rgba(245,158,11,.22);color:#fcd34d}"+
      ".tzt-cnt{font-size:11.5px;color:#94a3b8;font-weight:700}"+
      "#tzTourTip h4{margin:0 0 6px;font-size:16px;color:#fff}"+
      "#tzTourTip p{margin:0 0 12px;font-size:13px;color:#cbd5e1;line-height:1.5}"+
      ".tzt-dots{display:flex;gap:4px;margin-bottom:12px}"+
      ".tzt-dot{height:4px;flex:1;border-radius:999px;background:rgba(148,163,184,.28)}"+
      ".tzt-dot.on{background:#38bdf8}"+
      "#tzTourTip.is-upd .tzt-dot.on{background:#f59e0b}"+
      ".tzt-act{display:flex;justify-content:space-between;align-items:center;gap:8px}"+
      ".tzt-skip{background:transparent;border:0;color:#94a3b8;font-size:12.5px;font-weight:700;cursor:pointer;padding:6px 4px}"+
      ".tzt-skip:hover{color:#fff}"+
      ".tzt-nav{display:flex;gap:6px}"+
      ".tzt-btn{border:0;border-radius:9px;padding:7px 13px;font-size:12.5px;font-weight:800;cursor:pointer}"+
      ".tzt-prev{background:#334155;color:#e2e8f0}"+
      ".tzt-next{background:#38bdf8;color:#0f172a}"+
      "#tzTourTip.is-upd .tzt-next{background:#f59e0b;color:#0f172a}";
    document.head.appendChild(st);
  }

  function ensureDom(){
    if(document.getElementById("tzTourBg")) return;
    var bg = document.createElement("div");
    bg.id = "tzTourBg";
    var tip = document.createElement("div");
    tip.id = "tzTourTip";
    tip.setAttribute("role", "dialog");
    tip.setAttribute("aria-modal", "true");
    tip.innerHTML =
      '<div class="tzt-top"><span class="tzt-badge" id="tztBadge">Quick Tour</span><span class="tzt-cnt" id="tztCnt"></span></div>'+
      '<h4 id="tztTitle"></h4>'+
      '<p id="tztDesc"></p>'+
      '<div class="tzt-dots" id="tztDots"></div>'+
      '<div class="tzt-act">'+
        '<button type="button" class="tzt-skip" id="tztSkip">Skip</button>'+
        '<div class="tzt-nav">'+
          '<button type="button" class="tzt-btn tzt-prev" id="tztPrev">Back</button>'+
          '<button type="button" class="tzt-btn tzt-next" id="tztNext">Next →</button>'+
        '</div>'+
      '</div>';
    document.body.appendChild(bg);
    document.body.appendChild(tip);
  }

  function cmpVer(a, b){
    var pa = String(a || "0").split(".").map(Number);
    var pb = String(b || "0").split(".").map(Number);
    for(var i = 0; i < Math.max(pa.length, pb.length); i++){
      var na = pa[i] || 0, nb = pb[i] || 0;
      if(na > nb) return 1;
      if(na < nb) return -1;
    }
    return 0;
  }

  function getEmail(){
    try{
      if(typeof EMAIL_KEY !== "undefined"){
        var e = (localStorage.getItem(EMAIL_KEY) || "").trim().toLowerCase();
        if(e) return e;
      }
      if(typeof activeAuthEmail !== "undefined" && activeAuthEmail){
        return String(activeAuthEmail).trim().toLowerCase();
      }
      var lbl = document.getElementById("userEmailLabel");
      if(lbl){
        var t = (lbl.textContent || "").trim().toLowerCase();
        if(t.indexOf("@") > 0) return t;
      }
    }catch(e){}
    return "";
  }

  function readSeenMap(){
    try{ return JSON.parse(localStorage.getItem(STORE_KEY) || "{}") || {}; }catch(e){ return {}; }
  }
  function saveSeen(email, ver){
    if(!email) return;
    var map = readSeenMap();
    map[email] = ver;
    try{
      localStorage.setItem(STORE_KEY, JSON.stringify(map));
      if(typeof window.tzPushCloudPrefs === "function") window.tzPushCloudPrefs();
    }catch(e){}
  }

  function isVisible(el){
    if(!el) return false;
    var r = el.getBoundingClientRect();
    var cs = getComputedStyle(el);
    return cs.display !== "none" && cs.visibility !== "hidden" && r.width > 0 && r.height > 0;
  }

  var activeSteps = [];
  var idx = 0;
  var activeEl = null;
  var activeEmail = "";
  var running = false;

  function clearSpot(){
    if(activeEl){ activeEl.classList.remove("tz-tour-spot", "is-upd"); activeEl = null; }
  }

  function positionTip(el){
    var tip = document.getElementById("tzTourTip");
    if(!tip || !el) return;
    var r = el.getBoundingClientRect();
    var tw = Math.min(320, window.innerWidth - 28);
    var th = tip.offsetHeight || 180;
    var left = r.left + r.width / 2 - tw / 2;
    left = Math.max(14, Math.min(left, window.innerWidth - tw - 14));
    var top = r.bottom + 14;
    if(top + th > window.innerHeight - 14){
      top = Math.max(14, r.top - th - 14);
    }
    tip.style.left = left + "px";
    tip.style.top = top + "px";
  }

  function showStep(){
    ensureDom();
    clearSpot();
    var s = activeSteps[idx];
    if(!s) return closeTour(true);
    var el = document.querySelector(s.el);
    if(!isVisible(el)){
      if(idx < activeSteps.length - 1){ idx++; return showStep(); }
      return closeTour(true);
    }
    activeEl = el;
    try{ el.scrollIntoView({ behavior:"smooth", block:"center" }); }catch(e){}
    el.classList.add("tz-tour-spot");
    if(s.isUpd) el.classList.add("is-upd");

    var tip = document.getElementById("tzTourTip");
    var bg = document.getElementById("tzTourBg");
    tip.classList.toggle("is-upd", !!s.isUpd);
    document.getElementById("tztBadge").className = "tzt-badge" + (s.isUpd ? " upd" : "");
    document.getElementById("tztBadge").textContent = s.isUpd ? "What's New" : "Quick Tour";
    document.getElementById("tztCnt").textContent = (idx + 1) + " / " + activeSteps.length;
    document.getElementById("tztTitle").textContent = s.title;
    document.getElementById("tztDesc").textContent = s.desc;
    document.getElementById("tztDots").innerHTML = activeSteps.map(function(_, i){
      return '<span class="tzt-dot' + (i <= idx ? ' on' : '') + '"></span>';
    }).join("");
    document.getElementById("tztPrev").style.display = idx === 0 ? "none" : "inline-block";
    document.getElementById("tztNext").textContent = idx === activeSteps.length - 1 ? "Got it!" : "Next →";

    bg.style.display = "block";
    tip.style.display = "block";
    setTimeout(function(){ positionTip(el); }, 80);
  }

  function closeTour(markSeen){
    clearSpot();
    var bg = document.getElementById("tzTourBg");
    var tip = document.getElementById("tzTourTip");
    if(bg) bg.style.display = "none";
    if(tip) tip.style.display = "none";
    running = false;
    if(markSeen && activeEmail) saveSeen(activeEmail, TOUR_VERSION);
  }

  function wireButtons(){
    ensureDom();
    document.getElementById("tztNext").onclick = function(){
      if(idx < activeSteps.length - 1){ idx++; showStep(); }
      else closeTour(true);
    };
    document.getElementById("tztPrev").onclick = function(){
      if(idx > 0){ idx--; showStep(); }
    };
    document.getElementById("tztSkip").onclick = function(){
      closeTour(true);
    };
    document.getElementById("tzTourBg").onclick = function(){
      // Clicking dark backdrop does NOT accidentally dismiss; user uses Skip or Next/Got it!
    };
    window.addEventListener("resize", function(){
      if(running && activeEl) positionTip(activeEl);
    });
  }

  function maybeAutoStart(){
    if(running) return;
    // Wait until user is logged in AND Welcome Language/Mode modal is closed
    var gate = document.getElementById("emailGate");
    if(gate && getComputedStyle(gate).display !== "none") return;
    var wm = document.getElementById("tzWelcomeModal");
    if(wm && getComputedStyle(wm).display !== "none") return;

    var email = getEmail();
    if(!email) return;
    var seenMap = readSeenMap();
    var seenVer = seenMap[email] || "";

    // If this email already finished onboarding BEFORE the tour existed, or already has saved data,
    // treat them as an existing user so old users NEVER get the full first-time tour!
    if(!seenVer){
      var isOldUser = false;
      try{
        var ob = JSON.parse(localStorage.getItem("tz_onboarded_emails_v1") || "{}") || {};
        if(ob[email] && window._tzJustFinishedStep1For !== email) isOldUser = true;
        var mLen = (typeof mem !== "undefined" && Array.isArray(mem)) ? mem.length : 0;
        var iLen = (typeof invoices !== "undefined" && Array.isArray(invoices)) ? invoices.length : 0;
        if(mLen > 0 || iLen > 0) isOldUser = true;
      }catch(e){}
      if(isOldUser){
        saveSeen(email, TOUR_VERSION);
        return;
      }
    }

    // Returning user with NO new frontend update -> do NOTHING!
    if(seenVer && cmpVer(TOUR_VERSION, seenVer) <= 0) return;

    var isUpdateOnly = !!seenVer;
    var list = STEPS.filter(function(s){
      if(isUpdateOnly && cmpVer(s.v, seenVer) <= 0) return false;
      var el = document.querySelector(s.el);
      return isVisible(el);
    }).map(function(s){
      return Object.assign({}, s, { isUpd: isUpdateOnly });
    });

    if(!list.length){
      saveSeen(email, TOUR_VERSION);
      return;
    }
    activeEmail = email;
    activeSteps = list;
    idx = 0;
    running = true;
    wireButtons();
    showStep();
  }

  // Expose manual replay if ever needed
  window.tzStartFeatureTour = function(full){
    var email = getEmail();
    var list = STEPS.filter(function(s){ return isVisible(document.querySelector(s.el)); });
    if(!list.length) return;
    activeEmail = email;
    activeSteps = list;
    idx = 0;
    running = true;
    wireButtons();
    showStep();
  };

  // Tag brand-new users right when they pick a language on Step 1
  document.querySelectorAll("#tzWelLangGrid [data-wlang]").forEach(function(b){
    b.addEventListener("click", function(){
      var em = getEmail();
      if(em) window._tzJustFinishedStep1For = em;
    });
  });

  // Give cloud prefs a moment to load before deciding whether to auto-start
  setTimeout(function(){ setInterval(maybeAutoStart, 2200); }, 3500);
})();

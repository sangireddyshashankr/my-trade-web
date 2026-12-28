(function(){
  var K_RULES = "tz_cat_rules_v1";
  var CATS = ["Food","Groceries","Transport","Bills","Business","Shopping","Health","Entertainment","Education","Salary","Sales / Invoice","Trading P/L","Other"];

  var DEFAULT_PATTERNS = [
    ["Groceries", /blinkit|zepto|instamart|bigbasket|bbnow|dmart|jiomart|kirana|grocer|vegetable|veggie|fruit|milk|dairy|amul|atta|rice|dal|supermarket|provision|reliance smart|more supermarket/i],
    ["Food", /go\s*grab|gograb|feasto|swiggy|zomato|kfc|domino|pizza|burger|biryani|hotel|dhaba|cafe|coffee|tea|bakery|restaurant|food|eat|chai|canteen|mess|tiffin|lunch|dinner|breakfast|juice|snack|sweet|mcd|subway/i],
    ["Trading P/L", /invested in|mutual fund|flexi cap|mid cap|small cap|large cap|index fund|sip|mfp\d|folio|zerodha|groww|upstox|angel|kite|dhan|nifty|sensex|dividend|stock|share|nse|bse|amc/i],
    ["Transport", /hpcl|bpcl|iocl|indian oil|shell|petrol|diesel|fuel|uber|ola|rapido|metro|irctc|railway|train|redbus|abhibus|bus|auto|toll|fastag|parking|cab|flight|indigo/i],
    ["Entertainment", /pocket\s*fm|netflix|prime video|hotstar|spotify|youtube|bookmyshow|movie|cinema|pvr|inox|game|steam/i],
    ["Education", /school|college|tuition|university|coaching|course|udemy|coursera|exam fee|semester|books|book store|stationery|notebook|hostel fee|academy|class fee|education/i],
    ["Business", /print\s*point|xerox|print|stationery|courier|delhivery|dtdc|invoice|wholesale|supplier|gst/i],
    ["Health", /apollo|medplus|pharmacy|medical|hospital|clinic|doctor|lab|diagnostic|pathology|medicine|tablet|gym|protein|cult/i],
    ["Bills", /jio|airtel|bsnl|recharge|electric|bescom|tneb|water bill|gas|lpg|wifi|broadband|fibernet|postpaid|rent|emi|insurance|lic|bill/i],
    ["Shopping", /amazon|flipkart|myntra|meesho|ajio|nykaa|dmart|mart|store|cloth|shoe|croma|decathlon|shopping/i],
    ["Salary", /salary|stipend|payroll/i]
  ];

  function loadRules(){
    try { var v = JSON.parse(localStorage.getItem(K_RULES) || "{}"); return (v && typeof v === "object") ? v : {}; }
    catch(_) { return {}; }
  }
  function saveRules(r){ try { localStorage.setItem(K_RULES, JSON.stringify(r)); } catch(_) {} }
  function cleanKey(s){
    return String(s || "").toLowerCase()
      .replace(/\[\[ssr_mode\]\].*?\[\[\/ssr_mode\]\]/gi, "")
      .replace(/\b(upi|phonepe|gpay|google\s*pay|paytm|bhim|paid|to|sent|received|from|payment|rs|inr)\b/g, " ")
      .replace(/[^a-z0-9\s]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 32);
  }
  function escH(s){ return String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }

  window.tzGuessCategory = function(text){
    var raw = String(text || "").toLowerCase().trim();
    if (!raw) return null;
    var norm = cleanKey(raw);
    var rules = loadRules();
    // 1) User-learned / custom rules ALWAYS win first!
    var keys = Object.keys(rules).sort(function(a, b){ return b.length - a.length; });
    for (var i = 0; i < keys.length; i++){
      var k = keys[i];
      if (k && (raw.indexOf(k) !== -1 || norm.indexOf(k) !== -1)){
        return rules[k];
      }
    }
    // 2) Smart built-in Indian keyword rules
    for (var j = 0; j < DEFAULT_PATTERNS.length; j++){
      if (DEFAULT_PATTERNS[j][1].test(raw)) return DEFAULT_PATTERNS[j][0];
    }
    return "Other";
  };

  window.tzTrySaveRuleFromChat = function(rawMsg){
    var s = String(rawMsg || "").trim();
    if (!s || s.length > 220) return null;
    var sl = s.toLowerCase();
    // Skip general questions without an assignment intent
    var catAliases = [
      ["Sales / Invoice", /sales\s*\/?\s*invoice|sales|invoice/i],
      ["Trading P/L", /trading\s*p\/?l|trading|investment|invest|mutual\s*fund|sip|stock/i],
      ["Entertainment", /entertainment|movie|music|ott|subscription/i],
      ["Education", /education|school|college|tuition|fees|course|book|exam|study/i],
      ["Transport", /\b(?:transport|travel|fuel|petrol|diesel|cab|bus|train|metro|auto)\b/i],
      ["Shopping", /shopping|shop|store|clothes/i],
      ["Business", /business|office|print|xerox/i],
      ["Health", /health|medical|medicine|hospital|pharmacy|gym/i],
      ["Salary", /salary|stipend|income/i],
      ["Bills", /bills?|recharge|rent|wifi|electricity|utility/i],
      ["Groceries", /\b(?:grocer\w*|kirana|vegetable\w*|veggie\w*|supermarket|provision\w*)\b/i],
      ["Food", /\b(?:foods?|meal|lunch|dinner|breakfast|snack|restaurant|cafe)\b/i]
    ];
    var matchedCat = null, catIdx = -1, catEnd = -1;
    // Look for pattern: <keyword> (is|as|to|under|->|=|:) (a|an|the)? <category>
    if (/^(?:how|what|why|when|where|which|who|can you tell|explain|show me)\b|\?\s*$/i.test(sl)) return null;
    var m = sl.match(/(?:that|add|save|set|mark|put|change|categorize|tag|feed)?\s*(.+?)\s+(?:is(?:\s+a|\s+an)?|as(?:\s+a|\s+an)?|to(?:\s+a|\s+the)?|under|into|->|=)\s+(?:a\s+|an\s+|the\s+)?([a-z0-9\/\s]{3,28}?)(?:\s+in\s+cat\w*|\s+cat\w*|\s+please|\s+for\s+me|[.!?]|$)/i);
    if (!m) return null;
    var kwPart = String(m[1] || "");
    var catPart = String(m[2] || "").trim();
    for (var i = 0; i < catAliases.length; i++){
      if (catAliases[i][1].test(catPart)) { matchedCat = catAliases[i][0]; break; }
    }
    if (!matchedCat) return null;

    // Strip common leading filler words from keyword
    kwPart = kwPart
      .replace(/^.*?(?:notified\s+that|remember\s+that|know\s+that|change\s+that|save\s+that|feed\s+that|in\s+money\s+tracker(?:\s+it\s+is\s+not\s+notified\s+that)?)\s+/i, "")
      .replace(/^(?:please|can\s+you|could\s+you|hi|hello|hey|i\s+want\s+to|add|save|set|mark|put|change|categorize|tag|feed|that)\s+/gi, "")
      .replace(/\b(?:is|not|notified|in|money|tracker|category|catagory|feed|it|that|this|the|a|an)\b/gi, " ");
    var kw = cleanKey(kwPart);
    if (!kw || kw.length < 2 || kw.length > 32) return null;
    // Avoid matching pure question words
    if (/^(what|how|why|when|where|who|which|this|that)$/.test(kw)) return null;

    var rules = loadRules();
    rules[kw] = matchedCat;
    saveRules(rules);
    renderRules();

    // Immediately update ALL matching existing 'Other' entries (local + Supabase!)
    var updated = 0;
    if (typeof mem !== "undefined" && Array.isArray(mem)){
      mem.forEach(function(x){
        var rawN = String(x.n || "").toLowerCase();
        var normN = cleanKey(rawN);
        if ((rawN.indexOf(kw) !== -1 || normN.indexOf(kw) !== -1) && (!x.c || x.c === "Other")){
          x.c = matchedCat;
          updated++;
          if (typeof updateEntryInSupabase === "function") updateEntryInSupabase(x);
        }
      });
      if (updated > 0){
        if (typeof save === "function") save();
        if (typeof renderFin === "function") renderFin();
      }
    }
    if (typeof toast === "function"){
      toast('Saved rule: "' + kw + '" → ' + matchedCat + (updated > 0 ? " (" + updated + " updated)" : ""));
    }
    return (
      "Done! I saved the rule **" + kw + " → " + matchedCat + "**" +
      (updated > 0
        ? " and updated **" + updated + "** existing matching entr" + (updated === 1 ? "y" : "ies") + " in your Money Tracker."
        : " in your Smart Auto-Category Rules.") +
      " From now on, new entries and imports matching **" + kw + "** will be tagged as **" + matchedCat + "** automatically."
    );
  };

  window.tzLearnCategoryRule = function(note, cat){
    if (!cat || cat === "Other" || CATS.indexOf(cat) === -1) return;
    var k = cleanKey(note);
    if (!k || k.length < 3) return;
    var rules = loadRules();
    rules[k] = cat;
    saveRules(rules);
    renderRules();
  };

  function renderRules(){
    var wrap = document.getElementById("tzRulesWrap");
    var badge = document.getElementById("tzRuleBadge");
    if (!wrap) return;
    var rules = loadRules();
    var keys = Object.keys(rules);
    if (badge) badge.textContent = keys.length ? (keys.length + " custom rule" + (keys.length === 1 ? "" : "s")) : "Auto-learning ON";

    var chips = keys.map(function(k){
      return '<span style="display:inline-flex;align-items:center;gap:5px;padding:4px 9px;border-radius:999px;background:rgba(99,102,241,0.18);border:1px solid rgba(99,102,241,0.4);font-size:11.5px">' +
        '<b>' + escH(k) + '</b> &rarr; <span style="color:#6ee7b7">' + escH(rules[k]) + '</span> ' +
        '<a href="#" class="tzRuleDel" data-k="' + escH(k) + '" style="color:#f87171;text-decoration:none;font-weight:800">&times;</a></span>';
    }).join("");

    var opts = CATS.filter(function(c){ return c !== "Other"; }).map(function(c){
      return '<option value="' + escH(c) + '">' + escH(c) + '</option>';
    }).join("");

    wrap.innerHTML =
      '<div class="mu" style="font-size:12px;margin-bottom:8px">Whenever you edit an entry\'s category, Trackosh automatically learns the keyword here. You can also add custom rules below (e.g. <b>gograb &rarr; Food</b>).</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px">' + (chips || '<span class="mu" style="font-size:11.5px">No custom rules yet — built-in Indian rules (Go Grab, Mutual Funds/SIP, Print Point, Swiggy, PocketFM, etc.) are already active!</span>') + '</div>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
        '<input id="tzRuleKw" type="text" placeholder="Keyword (e.g. gograb)" style="flex:1;min-width:130px;padding:7px;border-radius:8px;font-size:12px">' +
        '<select id="tzRuleCat" style="width:140px;padding:7px;border-radius:8px;font-size:12px">' + opts + '</select>' +
        '<button type="button" class="btn sm" id="tzRuleAdd">Add Rule</button>' +
      '</div>';

    wrap.querySelectorAll(".tzRuleDel").forEach(function(a){
      a.onclick = function(ev){
        ev.preventDefault();
        var r = loadRules(); delete r[a.getAttribute("data-k")]; saveRules(r); renderRules();
      };
    });
    var addB = document.getElementById("tzRuleAdd");
    if (addB) addB.onclick = function(){
      var kw = cleanKey(document.getElementById("tzRuleKw").value);
      var cat = document.getElementById("tzRuleCat").value;
      if (!kw || kw.length < 2) return;
      var r = loadRules(); r[kw] = cat; saveRules(r); renderRules();
      if (typeof toast === "function") toast('Learned: "' + kw + '" → ' + cat);
    };
  }

  document.addEventListener("DOMContentLoaded", function(){
    // 1) Live auto-select Category as user types inside Add Entry Note (#nt)
    var ntEl = document.getElementById("nt");
    var ctEl = document.getElementById("ct");
    if (ntEl && ctEl) {
      ntEl.addEventListener("input", function(){
        var g = window.tzGuessCategory(ntEl.value);
        if (g && g !== "Other") {
          for (var i = 0; i < ctEl.options.length; i++){
            if (ctEl.options[i].value === g || ctEl.options[i].text === g){
              ctEl.selectedIndex = i; break;
            }
          }
        }
      });
    }

    // 2) One-click Auto-Categorize ALL existing 'Other' entries (local + Supabase!)
    var autoBtn = document.getElementById("tzAutoCatBtn");
    if (autoBtn) {
      autoBtn.addEventListener("click", function(){
        if (typeof mem === "undefined" || !Array.isArray(mem)) return;
        var updated = 0;
        mem.forEach(function(x){
          if (x.c && x.c !== "Other") return;
          var g = window.tzGuessCategory(x.n);
          if (g && g !== "Other") {
            x.c = g;
            updated++;
            if (typeof updateEntryInSupabase === "function") updateEntryInSupabase(x);
          }
        });
        if (updated > 0) {
          if (typeof save === "function") save();
          if (typeof renderFin === "function") renderFin();
          if (typeof toast === "function") toast("Auto-categorized " + updated + " entr" + (updated === 1 ? "y" : "ies") + "!");
        } else {
          if (typeof toast === "function") toast("All matching 'Other' entries are already categorized!");
        }
      });
    }

    renderRules();
  });
})();
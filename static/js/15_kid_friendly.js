(function(){
  if (window.__tzKidFriendlyInit) return;
  window.__tzKidFriendlyInit = true;

  var HIDE_KEY = "tz_qs_hidden_v1";

  function mountQuickStart(){
    if (document.getElementById("tzQuickStart")) return;
    var target = document.getElementById("sug") || document.getElementById("fin") || document.querySelector("main") || document.body.firstElementChild;
    if (!target || !target.parentNode) return;

    var wrap = document.createElement("div");
    wrap.id = "tzQuickStart";
    if (localStorage.getItem(HIDE_KEY) === "1") wrap.classList.add("hidden");
    wrap.innerHTML =
      '<div class="tzqs-head">' +
        '<div>' +
          '<h3>Hi! What would you like to do today?</h3>' +
          '<p>Tap any big button below — super simple, zero guesswork.</p>' +
        '</div>' +
        '<button type="button" class="tzqs-hide" id="tzqsHideBtn">Hide Guide</button>' +
      '</div>' +
      '<div class="tzqs-grid">' +
        '<button type="button" class="tzqs-tile" data-tzgo="fin">' +
          '<div class="ic" style="background:rgba(16,185,129,.16)">&#128176;</div>' +
          '<b>Track Money</b>' +
          '<span>Add cash spent or saved today</span>' +
        '</button>' +
        '<button type="button" class="tzqs-tile" data-tzgo="paper">' +
          '<div class="ic" style="background:rgba(59,130,246,.18)">&#128200;</div>' +
          '<b>Practice Stocks</b>' +
          '<span>Play safely with fake &#8377;1 Lakh</span>' +
        '</button>' +
        '<button type="button" class="tzqs-tile" data-tzgo="bill">' +
          '<div class="ic" style="background:rgba(251,191,36,.16)">&#129534;</div>' +
          '<b>Make a Bill</b>' +
          '<span>Clean receipt in 10 seconds</span>' +
        '</button>' +
        '<button type="button" class="tzqs-tile" data-tzgo="fy">' +
          '<div class="ic" style="background:rgba(168,85,247,.18)">&#9889;</div>' +
          '<b>Future You</b>' +
          '<span>See how small savings grow big!</span>' +
        '</button>' +
      '</div>' +
      '<div class="tzqs-tip">' +
        '<span>&#128247; <b>Shortcut:</b> Tap the blue <b>SCAN</b> circle at the bottom center to snap any bill, payment, or chart!</span>' +
        '<button type="button" class="tzqs-hide" id="tzqsOpenScan" style="background:#2563eb;border-color:#60a5fa;color:#fff">Try Scan</button>' +
      '</div>';

    var reopen = document.createElement("div");
    reopen.style.textAlign = "center";
    var reopenBtn = document.createElement("button");
    reopenBtn.type = "button";
    reopenBtn.id = "tzqsReopenBtn";
    reopenBtn.className = "tzqs-reopen" + (localStorage.getItem(HIDE_KEY) === "1" ? " show" : "");
    reopenBtn.innerHTML = "&#10024; Show Quick Start Guide";
    reopen.appendChild(reopenBtn);

    target.parentNode.insertBefore(wrap, target);
    target.parentNode.insertBefore(reopen, target);

    wrap.addEventListener("click", function(e){
      var tile = e.target.closest(".tzqs-tile");
      if (!tile) return;
      var go = tile.getAttribute("data-tzgo");
      if (go === "fin"){
        var n = document.querySelector('#tzBottomNav button[data-bt="fin"]'); if (n) n.click();
        setTimeout(function(){ var t = document.querySelector('#tzFinTabs [data-ftv7="ov"]'); if (t) t.click(); }, 60);
      } else if (go === "paper"){
        var n2 = document.querySelector('#tzBottomNav button[data-bt="sug"]'); if (n2) n2.click();
        setTimeout(function(){ var p = document.querySelector('#tzSugTabs [data-stv7="paper"]'); if (p) p.click(); }, 80);
      } else if (go === "bill"){
        var n3 = document.querySelector('#tzBottomNav button[data-bt="bill"]'); if (n3) n3.click();
      } else if (go === "fy"){
        if (typeof window.openTzFutureYou === "function") window.openTzFutureYou();
      }
    });

    document.getElementById("tzqsHideBtn").addEventListener("click", function(){
      wrap.classList.add("hidden");
      reopenBtn.classList.add("show");
      try { localStorage.setItem(HIDE_KEY, "1"); } catch(e){}
    });
    reopenBtn.addEventListener("click", function(){
      wrap.classList.remove("hidden");
      reopenBtn.classList.remove("show");
      try { localStorage.setItem(HIDE_KEY, "0"); } catch(e){}
    });
    document.getElementById("tzqsOpenScan").addEventListener("click", function(){
      if (typeof window.openTzSmartScanner === "function") window.openTzSmartScanner("auto");
    });

    // Add gentle 1-line helper tips where helpful
    var finTabs = document.getElementById("tzFinTabs");
    if (finTabs && !document.getElementById("tzFinEasyTip")){
      var ft = document.createElement("div");
      ft.id = "tzFinEasyTip";
      ft.className = "tz-easy-tip";
      ft.innerHTML = "<b>Easy tip:</b> Record money you got or spent here — tap <b>&#9889; Future You</b> to see how fast your savings can grow!";
      finTabs.parentNode.insertBefore(ft, finTabs.nextSibling);
    }
    var sugTabs = document.getElementById("tzSugTabs");
    if (sugTabs && !document.getElementById("tzSugEasyTip")){
      var st = document.createElement("div");
      st.id = "tzSugEasyTip";
      st.className = "tz-easy-tip";
      st.innerHTML = "<b>Beginner tip:</b> Start with <b>2. Paper Trading</b> — it uses fake &#8377;1,00,000 so you can learn safely with &#8377;0 real risk!";
      sugTabs.parentNode.insertBefore(st, sugTabs.nextSibling);
    }
  }

  mountQuickStart();
  setTimeout(mountQuickStart, 650);
})();

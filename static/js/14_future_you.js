(function(){
  if (window.__tzFutureYouInit) return;
  window.__tzFutureYouInit = true;

  var retRate = 10;

  function _cs14(){ return (window.tzGetCurrSym ? window.tzGetCurrSym() : ({"INR":"₹","USD":"$","EUR":"€","GBP":"£","AED":"د.إ "}[localStorage.getItem("tz_currency_v1")||"INR"]||"₹")); }
  function _isINR14(){ try { return (localStorage.getItem("tz_currency_v1") || "INR") === "INR"; } catch(e){ return true; } }
  function fmtINR(n){
    n = Math.round(Number(n) || 0);
    var sym = _cs14();
    if (_isINR14()){
      if (Math.abs(n) >= 10000000) return sym + (n/10000000).toFixed(2) + " Cr";
      if (Math.abs(n) >= 100000) return sym + (n/100000).toFixed(2) + " L";
    } else {
      if (Math.abs(n) >= 1000000) return sym + (n/1000000).toFixed(2) + "M";
      if (Math.abs(n) >= 1000) return sym + (n/1000).toFixed(1) + "K";
    }
    return sym + n.toLocaleString((window.tzGetCurrLocale ? window.tzGetCurrLocale() : ({"INR":"en-IN","USD":"en-US","EUR":"de-DE","GBP":"en-GB","AED":"en-AE"}[localStorage.getItem("tz_currency_v1")||"INR"]||"en-IN")));
  }

  function tryReadRealMonthly(){
    try {
      var list = (window.mem && Array.isArray(window.mem)) ? window.mem : null;
      if (!list) return null;
      var now = new Date();
      var ym = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");
      var inc = 0, exp = 0;
      list.forEach(function(r){
        if (!r || !r.d || String(r.d).slice(0, 7) !== ym) return;
        var a = Number(r.a) || 0;
        if (r.t === "i") inc += a;
        else if (r.t === "e") exp += a;
      });
      if (inc > 0 || exp > 0) return { inc: Math.round(inc), exp: Math.round(exp) };
    } catch(e){}
    return null;
  }

  function buildPanel(){
    var finSec = document.getElementById("fin");
    var tabBar = document.getElementById("tzFinTabs");
    if (!finSec || !tabBar || document.getElementById("tzFutureYouPanel")) return;

    var tabBtn = document.createElement("button");
    tabBtn.type = "button";
    tabBtn.className = "tzv7-tab";
    tabBtn.id = "tzFyTabBtn";
    tabBtn.setAttribute("data-ftv7", "fy");
    tabBtn.innerHTML = "&#9889; Future You";
    tabBar.appendChild(tabBtn);

    var panel = document.createElement("div");
    panel.id = "tzFutureYouPanel";
    panel.innerHTML =
      '<div class="tzfy-wrap">' +
        '<div style="display:flex;flex-direction:column;gap:12px">' +
          '<div class="tzfy-card">' +
            '<h3><span>Financial Survival Score</span><button type="button" id="tzFySyncBtn" class="tzfy-tog" style="flex:0 0 auto;padding:4px 9px;font-size:10.5px">Sync Tracker</button></h3>' +
            '<div class="tzfy-hero">' +
              '<div class="tzfy-gauge">' +
                '<svg viewBox="0 0 140 140">' +
                  '<circle cx="70" cy="70" r="56" fill="none" stroke="rgba(148,163,184,.16)" stroke-width="12"/>' +
                  '<circle id="tzFyArc" cx="70" cy="70" r="56" fill="none" stroke="#34d399" stroke-width="12" stroke-linecap="round" stroke-dasharray="351.86" stroke-dashoffset="120"/>' +
                '</svg>' +
                '<div class="tzfy-gmid"><div class="tzfy-gnum" id="tzFyScore">68</div><div class="tzfy-glbl">of 100</div></div>' +
              '</div>' +
              '<div style="flex:1;min-width:150px">' +
                '<div class="tzfy-badge" id="tzFyLvl">Builder Level</div>' +
                '<div class="tzfy-days"><span id="tzFyDays">114</span> days</div>' +
                '<div class="tzfy-sub">Runway if income stopped today.</div>' +
              '</div>' +
            '</div>' +
            '<div class="tzfy-kpis">' +
              '<div class="tzfy-kpi"><small>Save/mo</small><b id="tzFySave">' + _cs14() + '12,000</b></div>' +
              '<div class="tzfy-kpi"><small>Save Rate</small><b id="tzFyRate">40%</b></div>' +
              '<div class="tzfy-kpi"><small>5-Yr Boost</small><b id="tzFyBoost" style="color:#60a5fa">+' + _cs14() + '4.8L</b></div>' +
            '</div>' +
            '<div class="tzfy-inps">' +
              '<div><label>Income / mo (' + _cs14().trim() + ')</label><input id="tzFyInc" type="number" min="0" value="30000"/></div>' +
              '<div><label>Spend / mo (' + _cs14().trim() + ')</label><input id="tzFyExp" type="number" min="0" value="18000"/></div>' +
              '<div><label>Savings (' + _cs14().trim() + ')</label><input id="tzFySav" type="number" min="0" value="68000"/></div>' +
            '</div>' +
          '</div>' +
          '<div class="tzfy-card">' +
            '<h3><span>Safe-to-Risk Trading Shield</span><span style="font-size:10.5px;color:#60a5fa">Discipline</span></h3>' +
            '<div class="tzfy-shield">' +
              '<div class="tzfy-sub" style="color:#bfdbfe;margin-bottom:3px">Max safe risk per trade without hurting rent/bills:</div>' +
              '<div class="tzfy-snum" id="tzFyShield">' + _cs14() + '300 / trade</div>' +
              '<div class="tzfy-sub" id="tzFyShieldNote" style="margin-top:3px">Essentials stay protected.</div>' +
            '</div>' +
            '<h3 style="margin-top:12px;margin-bottom:3px"><span>Life-Hours Price Tag</span></h3>' +
            '<div class="tzfy-sub">See what any purchase really costs in work hours.</div>' +
            '<div class="tzfy-life"><input id="tzFyBuy" type="number" min="0" value="1200" placeholder="Price ' + _cs14().trim() + '"/><div class="tzfy-lout" id="tzFyHrs">= 6.4 hrs of work</div></div>' +
          '</div>' +
        '</div>' +
        '<div class="tzfy-card">' +
          '<h3><span>Time Machine Simulator</span><span id="tzFyJump" style="font-size:11px;color:#34d399">+4.2 mo runway</span></h3>' +
          '<div class="tzfy-srow"><div class="tzfy-shdr"><span>Daily habit cut</span><b id="tzFyCutL">−' + _cs14() + '100/day</b></div><input id="tzFyCut" type="range" min="0" max="500" step="25" value="100"/></div>' +
          '<div class="tzfy-srow"><div class="tzfy-shdr"><span>Extra daily income / sales</span><b id="tzFyAddL">+' + _cs14() + '200/day</b></div><input id="tzFyAdd" type="range" min="0" max="1000" step="50" value="200"/></div>' +
          '<div class="tzfy-srow"><div class="tzfy-shdr"><span>Trading risk discipline</span><b id="tzFyRiskL">1.0% Safe</b></div><input id="tzFyRisk" type="range" min="0.5" max="5" step="0.5" value="1"/></div>' +
          '<div class="tzfy-togs"><button type="button" class="tzfy-tog" data-tzr="0">Cash (0%)</button><button type="button" class="tzfy-tog active" data-tzr="10">Illustrative (10%/yr)</button></div>' +
          '<div class="tzfy-chart"><svg id="tzFyChart" viewBox="0 0 420 180" preserveAspectRatio="none"></svg>' +
          '<div class="tzfy-leg"><span>Current 5 yr: <b id="tzFyB5" style="color:#cbd5e1">' + _cs14() + '0</b></span><span>Upgraded 5 yr: <b id="tzFyN5" style="color:#34d399">' + _cs14() + '0</b></span></div></div>' +
          '<div id="tzFyStory" class="tzfy-sub" style="margin-top:10px;padding:10px;border-radius:10px;background:rgba(6,10,19,.55);color:#e2e8f0"></div>' +
          '<div class="tzfy-btns"><button type="button" class="tzfy-btn" id="tzFyDl">Download Score Card (PNG)</button><button type="button" class="tzfy-btn sec" id="tzFySh">Share</button></div>' +
          '<div class="tzfy-sub" style="margin-top:8px;font-size:10.5px;text-align:center">Educational simulation only · Share cards never show private bills or balances.</div>' +
        '</div>' +
      '</div>';

    tabBar.parentNode.insertBefore(panel, tabBar.nextSibling);

    function $(id){ return document.getElementById(id); }

    function calc(){
      var inc = Math.max(0, Number($("tzFyInc").value) || 0);
      var exp = Math.max(0, Number($("tzFyExp").value) || 0);
      var sav = Math.max(0, Number($("tzFySav").value) || 0);
      var cut = Number($("tzFyCut").value) || 0;
      var add = Number($("tzFyAdd").value) || 0;
      var risk = Number($("tzFyRisk").value) || 1;
      var buy = Math.max(0, Number($("tzFyBuy").value) || 0);

      var mSave = inc - exp;
      var rate = inc > 0 ? Math.max(-100, Math.min(100, Math.round((mSave / inc) * 100))) : 0;
      var days = exp > 0 ? Math.round(sav / (exp / 30)) : (sav > 0 ? 365 : 0);

      var score = Math.round(Math.max(5, Math.min(100,
        Math.min(50, (days / 180) * 50) +
        Math.max(0, Math.min(35, (rate / 40) * 35)) +
        (risk <= 1.5 ? 15 : (risk <= 2.5 ? 10 : (risk <= 3.5 ? 5 : 1)))
      )));
      var lvl = score >= 80 ? ["Fortress","#34d399","rgba(52,211,153,.16)"]
              : score >= 60 ? ["Builder","#60a5fa","rgba(96,165,250,.16)"]
              : score >= 35 ? ["Stabilizing","#fbbf24","rgba(251,191,36,.16)"]
              : ["Watchout","#f87171","rgba(248,113,113,.16)"];

      $("tzFyScore").textContent = score;
      $("tzFyArc").setAttribute("stroke-dashoffset", String(351.86 - (351.86 * score / 100)));
      $("tzFyArc").setAttribute("stroke", lvl[1]);
      var lb = $("tzFyLvl");
      lb.textContent = lvl[0] + " Level"; lb.style.color = lvl[1]; lb.style.background = lvl[2]; lb.style.border = "1px solid " + lvl[1];
      $("tzFyDays").textContent = days;
      $("tzFySave").textContent = (mSave < 0 ? "-" : "") + fmtINR(Math.abs(mSave));
      $("tzFySave").style.color = mSave >= 0 ? "#34d399" : "#f87171";
      $("tzFyRate").textContent = rate + "%";

      var surplus = Math.max(0, mSave);
      var safeT = Math.round(Math.max(0, Math.min(surplus * 0.25, sav * 0.05)) * (risk / 100) * 10);
      if (safeT < 50 && surplus > 1000) safeT = Math.round(surplus * 0.025);
      $("tzFyShield").textContent = fmtINR(safeT) + " / trade";
      $("tzFyShieldNote").textContent = risk <= 1.5 ? "Safe Shield ON — essentials protected." : "Caution: lowering risk to 1% protects your runway.";

      var hrs = buy / (inc > 0 ? inc / 160 : 100);
      $("tzFyHrs").textContent = "= " + (hrs >= 10 ? hrs.toFixed(1) : hrs.toFixed(2)) + " hrs of work";

      $("tzFyCutL").textContent = "−" + _cs14() + cut + "/day";
      $("tzFyAddL").textContent = "+" + _cs14() + add + "/day";
      $("tzFyRiskL").textContent = risk.toFixed(1) + "% " + (risk <= 1.5 ? "Safe" : (risk <= 3 ? "Moderate" : "Risky"));

      var extraM = (cut + add) * 30, mR = (retRate / 100) / 12;
      var bp = [], np = [], bv = sav, nv = sav;
      for (var m = 0; m <= 60; m++){
        bp.push(bv); np.push(nv);
        bv = Math.max(0, bv * (1 + mR) + mSave);
        nv = Math.max(0, nv * (1 + mR) + mSave + extraM);
      }
      var boost = Math.max(0, np[60] - bp[60]);
      $("tzFyB5").textContent = fmtINR(bp[60]);
      $("tzFyN5").textContent = fmtINR(np[60]);
      $("tzFyBoost").textContent = "+" + fmtINR(boost);
      var jump = exp > 0 ? Math.max(0, ((sav + extraM * 6) / exp) - (sav / exp)) : 0;
      $("tzFyJump").textContent = "+" + jump.toFixed(1) + " mo runway (6m)";
      $("tzFyStory").innerHTML = "Cutting <b>" + _cs14() + cut + "/day</b> + adding <b>" + _cs14() + add + "/day</b> unlocks <b style='color:#34d399'>+" + fmtINR(boost) + "</b> in 5 years " + (retRate > 0 ? "(10% illustrative/yr)." : "(cash saved).");

      var W = 420, H = 180, pL = 8, pR = 8, pT = 14, pB = 22;
      var maxV = Math.max(1000, Math.max.apply(null, np), Math.max.apply(null, bp)) * 1.08;
      var x = function(i){ return pL + (i/60)*(W-pL-pR); };
      var y = function(v){ return pT + (1-v/maxV)*(H-pT-pB); };
      var bD = bp.map(function(v,i){ return (i===0?"M":"L")+x(i).toFixed(1)+","+y(v).toFixed(1); }).join(" ");
      var nD = np.map(function(v,i){ return (i===0?"M":"L")+x(i).toFixed(1)+","+y(v).toFixed(1); }).join(" ");
      var aD = nD+" L"+x(60).toFixed(1)+","+(H-pB)+" L"+x(0).toFixed(1)+","+(H-pB)+" Z";
      $("tzFyChart").innerHTML =
        '<defs><linearGradient id="tzfyg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#34d399" stop-opacity=".35"/><stop offset="100%" stop-color="#34d399" stop-opacity=".02"/></linearGradient></defs>' +
        '<path d="'+aD+'" fill="url(#tzfyg)"/>' +
        '<path d="'+bD+'" fill="none" stroke="#64748b" stroke-width="2" stroke-dasharray="5,4"/>' +
        '<path d="'+nD+'" fill="none" stroke="#34d399" stroke-width="2.6"/>' +
        '<text x="10" y="'+(H-6)+'" fill="#64748b" font-size="10">Today</text>' +
        '<text x="'+(W-36)+'" y="'+(H-6)+'" fill="#34d399" font-size="10" font-weight="700">5 yr</text>';

      return { score: score, lvl: lvl[0], color: lvl[1], days: days, boost: fmtINR(boost), shield: fmtINR(safeT) };
    }

    function cardBlob(cb){
      var st = calc();
      var c = document.createElement("canvas"); c.width = 720; c.height = 900;
      var g = c.getContext("2d");
      var bg = g.createLinearGradient(0,0,720,900); bg.addColorStop(0,"#071024"); bg.addColorStop(1,"#050911");
      g.fillStyle = bg; g.fillRect(0,0,720,900);
      g.strokeStyle = "rgba(96,165,250,.35)"; g.lineWidth = 3; g.strokeRect(28,28,664,844);
      g.fillStyle = "#60a5fa"; g.font = "bold 26px system-ui,sans-serif"; g.fillText("TRACKOSH  •  FUTURE YOU SCORE", 64, 96);
      g.fillStyle = st.color; g.font = "900 132px system-ui,sans-serif"; g.fillText(String(st.score), 64, 270);
      g.fillStyle = "#94a3b8"; g.font = "bold 30px system-ui,sans-serif"; g.fillText("/ 100  •  " + st.lvl, 250, 250);
      var yy = 380;
      [["Emergency Runway", st.days + " days"],["5-Year Boost", "+" + st.boost],["Safe-to-Risk Shield", st.shield + " / trade"]].forEach(function(r){
        g.fillStyle = "rgba(15,23,42,.92)"; g.fillRect(64,yy,592,110);
        g.strokeStyle = "rgba(148,163,184,.22)"; g.lineWidth = 2; g.strokeRect(64,yy,592,110);
        g.fillStyle = "#94a3b8"; g.font = "bold 21px system-ui,sans-serif"; g.fillText(r[0].toUpperCase(), 94, yy+40);
        g.fillStyle = "#f8fafc"; g.font = "900 36px system-ui,sans-serif"; g.fillText(r[1], 94, yy+86);
        yy += 134;
      });
      g.fillStyle = "#34d399"; g.font = "bold 22px system-ui,sans-serif"; g.fillText("Made with Trackosh", 64, 845);
      c.toBlob(cb, "image/png");
    }

    // Wire tab switching inside #tzFinTabs cleanly
    tabBar.addEventListener("click", function(e){
      var b = e.target.closest(".tzv7-tab");
      if (!b) return;
      var isFy = (b.getAttribute("data-ftv7") === "fy");
      panel.classList.toggle("active", isFy);
      if (isFy){
        tabBar.querySelectorAll(".tzv7-tab").forEach(function(x){ x.classList.toggle("active", x === b); });
        // Hide sibling cards inside #fin except header/tabs/panel
        Array.prototype.forEach.call(finSec.children, function(ch){
          if (ch.id === "tzFinTabs" || ch.id === "tzFutureYouPanel" || ch.tagName === "H2") return;
          if (!ch.hasAttribute("data-tzfy-orig")) ch.setAttribute("data-tzfy-orig", ch.style.display || "");
          ch.style.display = "none";
        });
        calc();
      } else {
        Array.prototype.forEach.call(finSec.children, function(ch){
          if (ch.hasAttribute("data-tzfy-orig")){
            ch.style.display = ch.getAttribute("data-tzfy-orig");
            ch.removeAttribute("data-tzfy-orig");
          }
        });
      }
    });

    ["tzFyInc","tzFyExp","tzFySav","tzFyCut","tzFyAdd","tzFyRisk","tzFyBuy"].forEach(function(id){
      $(id).addEventListener("input", calc);
    });
    panel.querySelectorAll(".tzfy-tog[data-tzr]").forEach(function(b){
      b.addEventListener("click", function(){
        panel.querySelectorAll(".tzfy-tog[data-tzr]").forEach(function(x){ x.classList.remove("active"); });
        b.classList.add("active");
        retRate = Number(b.getAttribute("data-tzr")) || 0;
        calc();
      });
    });
    $("tzFySyncBtn").addEventListener("click", function(){
      var real = tryReadRealMonthly();
      if (real){
        $("tzFyInc").value = real.inc;
        $("tzFyExp").value = real.exp;
        calc();
      } else {
        alert("No Money Tracker entries found for this month yet — edit the numbers directly or add entries first!");
      }
    });
    $("tzFyDl").addEventListener("click", function(){
      cardBlob(function(blob){
        var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "trackosh-money-score.png"; a.click();
      });
    });
    $("tzFySh").addEventListener("click", function(){
      cardBlob(async function(blob){
        var file = new File([blob], "trackosh-money-score.png", { type: "image/png" });
        if (navigator.canShare && navigator.canShare({ files: [file] })){
          try { await navigator.share({ title: "My Trackosh Money Score", files: [file] }); return; } catch(e){}
        }
        var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "trackosh-money-score.png"; a.click();
      });
    });

    window.openTzFutureYou = function(){
      var nav = document.querySelector('#tzBottomNav button[data-bt="fin"]');
      if (nav) nav.click();
      setTimeout(function(){ tabBtn.click(); }, 80);
    };

    calc();
  }

  buildPanel();
  setTimeout(buildPanel, 600);
})();

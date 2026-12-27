(function(){
  // Mobile sidebar drawer controls
  var sbEl = document.getElementById("ssrSidebar");
  var bdEl = document.getElementById("sidebarBackdrop");
  var mbEl = document.getElementById("mobMenuBtn");
  function closeDrawer(){
    if(sbEl) sbEl.classList.remove("open");
    if(bdEl) bdEl.classList.remove("open");
  }
  if(mbEl) mbEl.addEventListener("click", function(){
    if(sbEl) sbEl.classList.toggle("open");
    if(bdEl) bdEl.classList.toggle("open");
  });
  if(bdEl) bdEl.addEventListener("click", closeDrawer);
  document.querySelectorAll("#sideNav button").forEach(function(b){
    b.addEventListener("click", closeDrawer);
  });

  // Theme-aware chart helper
  function chartColors(){
    var isLight = document.documentElement.getAttribute("data-theme") === "light";
    return {
      tx: isLight ? "#334155" : "#cbd5e1",
      grid: isLight ? "rgba(15,23,42,0.08)" : "rgba(148,163,184,0.12)"
    };
  }

  var finTrendInst = null, finCatInst = null, sugWinInst = null;

  window.renderFinCharts = function(){
    if(typeof Chart === "undefined" || typeof mem === "undefined") return;
    var c = chartColors();
    // 1. Income vs Expense vs Net Profit/Loss trend (last 6 months with data or current)
    var byMonth = {};
    (mem || []).forEach(function(x){
      var m = (x.d || "").slice(0, 7);
      if(!m) return;
      if(!byMonth[m]) byMonth[m] = { i: 0, e: 0 };
      if(x.t === "i") byMonth[m].i += Number(x.a) || 0;
      else byMonth[m].e += Number(x.a) || 0;
    });
    var months = Object.keys(byMonth).sort().slice(-6);
    var tCanvas = document.getElementById("finTrendChart");
    if(tCanvas){
      var inc = months.map(function(m){ return byMonth[m].i; });
      var exp = months.map(function(m){ return byMonth[m].e; });
      var net = months.map(function(m){ return byMonth[m].i - byMonth[m].e; });
      if(!months.length){
        var cur = new Date().toISOString().slice(0, 7);
        months = [cur]; inc = [0]; exp = [0]; net = [0];
      }
      if(finTrendInst) finTrendInst.destroy();
      finTrendInst = new Chart(tCanvas, {
        type: "bar",
        data: {
          labels: months,
          datasets: [
            { label: "Income", data: inc, backgroundColor: "rgba(16,185,129,0.75)", borderRadius: 6 },
            { label: "Expense", data: exp, backgroundColor: "rgba(244,63,94,0.75)", borderRadius: 6 },
            { label: "Net P&L", data: net, type: "line", borderColor: "#60a5fa", backgroundColor: "rgba(96,165,250,0.18)", tension: 0.35, fill: true, pointRadius: 4 }
          ]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { labels: { color: c.tx, boxWidth: 12, font: { size: 11 } } } },
          scales: {
            x: { ticks: { color: c.tx, font: { size: 11 } }, grid: { color: c.grid } },
            y: { ticks: { color: c.tx, font: { size: 11 } }, grid: { color: c.grid } }
          }
        }
      });
    }

    // 2. Category Expense Doughnut
    var catMap = {};
    (mem || []).forEach(function(x){
      if(x.t !== "i"){
        var k = x.c || "Other";
        catMap[k] = (catMap[k] || 0) + (Number(x.a) || 0);
      }
    });
    var cats = Object.keys(catMap);
    var catVals = cats.map(function(k){ return catMap[k]; });
    var cCanvas = document.getElementById("finCatChart");
    if(cCanvas){
      if(!cats.length){ cats = ["No Expenses Yet"]; catVals = [1]; }
      if(finCatInst) finCatInst.destroy();
      finCatInst = new Chart(cCanvas, {
        type: "doughnut",
        data: {
          labels: cats,
          datasets: [{
            data: catVals,
            backgroundColor: ["#3b82f6","#10b981","#f43f5e","#f59e0b","#8b5cf6","#06b6d4","#ec4899","#64748b"],
            borderWidth: 0
          }]
        },
        options: {
          responsive: true, maintainAspectRatio: false, cutout: "66%",
          plugins: { legend: { position: "right", labels: { color: c.tx, boxWidth: 11, font: { size: 11 } } } }
        }
      });
    }
  };

  window.renderSugChart = function(suggestions){
    if(typeof Chart === "undefined" || !suggestions || !suggestions.length) return;
    var wrap = document.getElementById("sugChartWrap");
    var canvas = document.getElementById("sugWinChart");
    if(!wrap || !canvas) return;
    wrap.style.display = "block";
    var c = chartColors();
    var labels = suggestions.map(function(x){ return x.symbol; });
    var wrs = suggestions.map(function(x){ return Number(x.win_rate) || 0; });
    var bgs = suggestions.map(function(x){
      return x.signal_now ? "rgba(16,185,129,0.82)" : ((Number(x.win_rate)||0) < 45 ? "rgba(244,63,94,0.78)" : "rgba(59,130,246,0.75)");
    });
    if(sugWinInst) sugWinInst.destroy();
    sugWinInst = new Chart(canvas, {
      type: "bar",
      data: {
        labels: labels,
        datasets: [{ label: "Win Rate (%)", data: wrs, backgroundColor: bgs, borderRadius: 8 }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { ticks: { color: c.tx, font: { size: 11, weight: "600" } }, grid: { display: false } },
          y: { beginAtZero: true, max: 100, ticks: { color: c.tx, callback: function(v){ return v + "%"; } }, grid: { color: c.grid } }
        }
      }
    });
  };

  // Hook into renderFin & theme button so charts stay live automatically
  if(typeof window.renderFin === "function"){
    var _origRF = window.renderFin;
    window.renderFin = function(){
      var res = _origRF.apply(this, arguments);
      window.renderFinCharts();
      return res;
    };
  }
  var tb = document.getElementById("themeBtn");
  if(tb) tb.addEventListener("click", function(){ setTimeout(window.renderFinCharts, 60); });
  setTimeout(window.renderFinCharts, 300);
})();

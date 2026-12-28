(function(){
  if (window.__tzSmartScanInit) return;
  window.__tzSmartScanInit = true;

  var fab = document.getElementById("tzSmartScanFab");
  var modal = document.getElementById("tzSmartScanModal");
  if (!fab || !modal) return;

  var closeBtn = document.getElementById("tzssClose");
  var hintsWrap = document.getElementById("tzssHints");
  var camBtn = document.getElementById("tzssCamBtn");
  var fileBtn = document.getElementById("tzssFileBtn");
  var fileInput = document.getElementById("tzssFileInput");
  var camFallbackInput = document.getElementById("tzssCamFallbackInput");
  var camWrap = document.getElementById("tzssCamWrap");
  var video = document.getElementById("tzssVideo");
  var flipBtn = document.getElementById("tzssFlipBtn");
  var snapBtn = document.getElementById("tzssSnapBtn");
  var camStopBtn = document.getElementById("tzssCamStopBtn");
  var prevWrap = document.getElementById("tzssPrevWrap");
  var prevImg = document.getElementById("tzssPrevImg");
  var analyzeBtn = document.getElementById("tzssAnalyzeBtn");
  var statusEl = document.getElementById("tzssStatus");
  var resEl = document.getElementById("tzssRes");

  var state = { hint: "auto", dataUrl: "", mime: "image/jpeg", stream: null, facing: "environment", lastData: null };

  function esc(s){
    return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){
      return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c];
    });
  }

  function showStatus(msg, kind){
    statusEl.textContent = msg;
    statusEl.className = "tzss-status" + (kind ? " " + kind : "");
    statusEl.style.display = msg ? "block" : "none";
  }

  function stopCamera(){
    if (state.stream){
      try { state.stream.getTracks().forEach(function(t){ t.stop(); }); } catch(e){}
      state.stream = null;
    }
    try { video.srcObject = null; } catch(e){}
    camWrap.style.display = "none";
  }

  function openModal(defaultHint){
    if (defaultHint){
      state.hint = defaultHint;
      hintsWrap.querySelectorAll(".tzss-hint").forEach(function(b){
        b.classList.toggle("active", b.getAttribute("data-hint") === defaultHint);
      });
    }
    modal.classList.add("open");
  }

  function closeModal(){
    stopCamera();
    modal.classList.remove("open");
  }

  fab.addEventListener("click", function(){ openModal("auto"); });
  closeBtn.addEventListener("click", closeModal);
  modal.addEventListener("click", function(e){ if (e.target === modal) closeModal(); });

  hintsWrap.addEventListener("click", function(e){
    var b = e.target.closest(".tzss-hint");
    if (!b) return;
    state.hint = b.getAttribute("data-hint") || "auto";
    hintsWrap.querySelectorAll(".tzss-hint").forEach(function(x){
      x.classList.toggle("active", x === b);
    });
  });

  function setPreview(dataUrl, mime){
    state.dataUrl = dataUrl;
    state.mime = mime || "image/jpeg";
    prevImg.src = dataUrl;
    prevWrap.style.display = "block";
    resEl.style.display = "none";
    resEl.innerHTML = "";
    showStatus("Ready! Tap 'Analyze with AI' to detect & route.", "ok");
  }

  function compressFile(file){
    return new Promise(function(resolve, reject){
      var reader = new FileReader();
      reader.onerror = function(){ reject(new Error("Could not read file.")); };
      reader.onload = function(){
        var img = new Image();
        img.onerror = function(){ reject(new Error("Invalid image file.")); };
        img.onload = function(){
          var maxDim = 1280;
          var w = img.width, h = img.height;
          if (w > maxDim || h > maxDim){
            var s = maxDim / Math.max(w, h);
            w = Math.round(w * s); h = Math.round(h * s);
          }
          var c = document.createElement("canvas");
          c.width = w; c.height = h;
          c.getContext("2d").drawImage(img, 0, 0, w, h);
          resolve(c.toDataURL("image/jpeg", 0.82));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function startCamera(){
    stopCamera();
    resEl.style.display = "none";
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){
      camFallbackInput.click();
      return;
    }
    try {
      var st = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: state.facing } },
        audio: false
      });
      state.stream = st;
      video.srcObject = st;
      camWrap.style.display = "block";
      showStatus("Point camera at a receipt, UPI screenshot, or stock chart, then tap Capture Photo.", "");
    } catch(err){
      // Graceful fallback to native camera/file picker if permission denied or unsupported
      showStatus("Opening device camera/picker...", "");
      camFallbackInput.click();
    }
  }

  camBtn.addEventListener("click", startCamera);
  camStopBtn.addEventListener("click", stopCamera);
  flipBtn.addEventListener("click", function(){
    state.facing = (state.facing === "environment" ? "user" : "environment");
    startCamera();
  });

  snapBtn.addEventListener("click", function(){
    if (!video.videoWidth || !video.videoHeight) return;
    var maxDim = 1280;
    var w = video.videoWidth, h = video.videoHeight;
    if (w > maxDim || h > maxDim){
      var s = maxDim / Math.max(w, h);
      w = Math.round(w * s); h = Math.round(h * s);
    }
    var c = document.createElement("canvas");
    c.width = w; c.height = h;
    c.getContext("2d").drawImage(video, 0, 0, w, h);
    var dUrl = c.toDataURL("image/jpeg", 0.85);
    stopCamera();
    setPreview(dUrl, "image/jpeg");
  });

  fileBtn.addEventListener("click", function(){ stopCamera(); fileInput.value = ""; fileInput.click(); });

  function onFileSelected(ev){
    var f = ev.target && ev.target.files && ev.target.files[0];
    if (!f) return;
    showStatus("Preparing image...", "");
    compressFile(f).then(function(dUrl){
      setPreview(dUrl, "image/jpeg");
    }).catch(function(e){
      showStatus(e.message || "Could not load image.", "err");
    });
  }
  fileInput.addEventListener("change", onFileSelected);
  camFallbackInput.addEventListener("change", onFileSelected);

  function switchToMoney(){
    var navBtn = document.querySelector('#tzBottomNav button[data-bt="fin"]');
    if (navBtn) navBtn.click();
    else {
      var tabs = document.querySelectorAll("button");
      for (var i = 0; i < tabs.length; i++){
        if (/money/i.test(tabs[i].textContent || "") && tabs[i].closest("nav,header,.tabs,#tzBottomNav")) {
          tabs[i].click(); break;
        }
      }
    }
    var ov = document.querySelector('#tzFinTabs [data-ftv7="ov"]');
    if (ov) ov.click();
  }

  function fillMoneyEntry(en){
    if (!en) return;
    var tyEl = document.getElementById("ty");
    var amEl = document.getElementById("am2");
    var ctEl = document.getElementById("ct");
    var mdEl = document.getElementById("mMode");
    var dtEl = document.getElementById("dt");
    var ntEl = document.getElementById("nt");
    if (tyEl) tyEl.value = (en.type === "i" ? "i" : "e");
    if (amEl) amEl.value = en.amount;
    if (ctEl && en.category){
      for (var i = 0; i < ctEl.options.length; i++){
        if (ctEl.options[i].value.toLowerCase() === String(en.category).toLowerCase() ||
            ctEl.options[i].text.toLowerCase() === String(en.category).toLowerCase()){
          ctEl.selectedIndex = i; break;
        }
      }
    }
    if (mdEl) mdEl.value = (en.mode === "Cash" ? "Cash" : "Digital");
    if (dtEl && en.date) dtEl.value = en.date;
    if (ntEl) ntEl.value = en.note || "";
  }

  function renderResult(data){
    state.lastData = data;
    resEl.style.display = "block";

    if (data.kind === "money"){
      var list = Array.isArray(data.entries) ? data.entries : [];
      var html = '<div class="tzss-badge money">&#128176; Money Tracker detected</div>';
      html += '<div style="font-size:12.5px;color:#cbd5e1;margin-bottom:6px">' + esc(data.summary) + '</div>';
      if (!list.length){
        html += '<div style="font-size:12.5px;color:#fbbf24">No clear amount found. Try a closer photo or tap Intraday Trade above.</div>';
        resEl.innerHTML = html;
        return;
      }
      list.forEach(function(en){
        var clr = en.type === "i" ? "#34d399" : "#f87171";
        var sgn = en.type === "i" ? "+" : "-";
        html += '<div class="tzss-row">' +
          '<div><b style="color:#f8fafc">' + esc(en.note || en.category) + '</b><div style="font-size:11px;color:#94a3b8">' + esc(en.category) + ' · ' + esc(en.mode) + ' · ' + esc(en.date) + '</div></div>' +
          '<b style="color:' + clr + ';white-space:nowrap">' + sgn + '&#8377;' + esc(en.amount) + '</b>' +
        '</div>';
      });
      html += '<button type="button" class="tzss-green" id="tzssRouteMoney">&#9989; Fill in Money Tracker (' + list.length + ')</button>';
      if (list.length > 1){
        html += '<button type="button" class="tzss-go" id="tzssAddAllMoney" style="margin-top:6px;background:#2563eb">Add All ' + list.length + ' Entries Directly</button>';
      }
      resEl.innerHTML = html;

      document.getElementById("tzssRouteMoney").addEventListener("click", function(){
        switchToMoney();
        fillMoneyEntry(list[0]);
        var addEl = document.getElementById("am2");
        closeModal();
        if (addEl){ addEl.scrollIntoView({ behavior: "smooth", block: "center" }); addEl.focus(); }
      });

      var addAllBtn = document.getElementById("tzssAddAllMoney");
      if (addAllBtn){
        addAllBtn.addEventListener("click", function(){
          switchToMoney();
          var submitBtn = document.getElementById("add");
          list.forEach(function(en){
            fillMoneyEntry(en);
            if (submitBtn) submitBtn.click();
          });
          closeModal();
        });
      }
      return;
    }

    if (data.kind === "trade" && data.analysis){
      var a = data.analysis;
      var html = '<div class="tzss-badge trade">&#128200; Intraday Trade detected</div>';
      html += '<div style="font-size:13px;font-weight:800;color:#fff;margin-bottom:4px">' + esc(a.symbol) + ' · ' + esc(a.direction) + (a.entry_price ? ' @ &#8377;' + esc(a.entry_price) : '') + ' · Qty ' + esc(a.qty) + '</div>';
      html += '<div style="font-size:12px;color:#cbd5e1;margin-bottom:6px">' + esc(data.summary) + '</div>';
      html += '<div class="tzss-kpis">' +
        '<div class="tzss-kpi"><small>Start Zone</small><b>' + esc(a.start_zone) + '</b></div>' +
        '<div class="tzss-kpi"><small>Stop-Loss</small><b style="color:#f87171">&#8377;' + esc(a.stop_loss) + '</b></div>' +
        '<div class="tzss-kpi"><small>Target 1</small><b style="color:#34d399">&#8377;' + esc(a.target_1) + '</b></div>' +
        '<div class="tzss-kpi"><small>Target 2</small><b style="color:#34d399">&#8377;' + esc(a.target_2) + '</b></div>' +
      '</div>';
      html += '<div style="font-size:12px;color:#cbd5e1;margin-top:4px">' + esc(a.trend_note) + '</div>';
      html += '<div style="font-size:11px;color:#94a3b8;margin-top:6px">' + esc(a.disclaimer) + '</div>';
      html += '<button type="button" class="tzss-go" id="tzssRouteTrade">&#128200; Open in AI Trade Review</button>';
      resEl.innerHTML = html;

      document.getElementById("tzssRouteTrade").addEventListener("click", function(){
        var sNav = document.querySelector('#tzBottomNav button[data-bt="sug"]');
        if (sNav) sNav.click();
        setTimeout(function(){
          var revTab = document.querySelector('#tzSugTabs [data-stv7="ai"]');
          if (revTab) revTab.click();
          var symEl = document.getElementById("tzTrSym");
          var dirEl = document.getElementById("tzTrDir");
          var entEl = document.getElementById("tzTrEntry");
          var qtyEl = document.getElementById("tzTrQty");
          var outEl = document.getElementById("tzTrOut");
          if (symEl) symEl.value = a.symbol || "";
          if (dirEl && a.direction) dirEl.value = a.direction;
          if (entEl && a.entry_price) entEl.value = a.entry_price;
          if (qtyEl && a.qty) qtyEl.value = a.qty;
          if (outEl){
            outEl.style.display = "block";
            outEl.innerHTML =
              '<div style="padding:12px;border-radius:12px;background:#0b1120;border:1px solid rgba(96,165,250,.35)">' +
                '<div style="font-size:12px;color:#60a5fa;font-weight:800;margin-bottom:4px">&#10024; From Smart AI Scanner (' + esc(a.source) + ')</div>' +
                '<div style="font-size:15px;font-weight:800;color:#fff;margin-bottom:8px">' + esc(a.symbol) + ' · ' + esc(a.direction) + ' · Qty ' + esc(a.qty) + '</div>' +
                '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:12.5px;margin-bottom:8px">' +
                  '<div><span style="color:#94a3b8">Start Zone:</span> <b>' + esc(a.start_zone) + '</b></div>' +
                  '<div><span style="color:#94a3b8">Stop-Loss:</span> <b style="color:#f87171">&#8377;' + esc(a.stop_loss) + '</b></div>' +
                  '<div><span style="color:#94a3b8">Target 1:</span> <b style="color:#34d399">&#8377;' + esc(a.target_1) + '</b></div>' +
                  '<div><span style="color:#94a3b8">Target 2:</span> <b style="color:#34d399">&#8377;' + esc(a.target_2) + '</b></div>' +
                '</div>' +
                '<div style="font-size:12px;color:#cbd5e1;margin-bottom:4px"><b>R:R:</b> ' + esc(a.risk_reward) + ' · Est. risk ~&#8377;' + esc(a.risk_rupees) + '</div>' +
                '<div style="font-size:12.5px;color:#e2e8f0;margin-bottom:4px">' + esc(a.trend_note) + '</div>' +
                '<div style="font-size:12.5px;color:#cbd5e1;margin-bottom:4px">' + esc(a.action_note) + '</div>' +
                '<div style="font-size:11.5px;color:#94a3b8">' + esc(a.disclaimer) + '</div>' +
              '</div>';
            outEl.scrollIntoView({ behavior: "smooth", block: "center" });
          }
        }, 120);
        closeModal();
      });
      return;
    }

    resEl.innerHTML =
      '<div class="tzss-badge unk">Could not auto-classify</div>' +
      '<div style="font-size:12.5px;color:#cbd5e1">' + esc(data.summary || "Try selecting Money Tracker or Intraday Trade above and tap Analyze again.") + '</div>';
  }

  analyzeBtn.addEventListener("click", async function(){
    if (!state.dataUrl){
      showStatus("Capture a photo or upload a file first.", "err");
      return;
    }
    analyzeBtn.disabled = true;
    resEl.style.display = "none";
    showStatus("AI is reading your image & classifying it...", "");
    try {
      var resp = await fetch("/api/smart-scan", {
        method: "POST",
        headers: await window.tzAuthHeaders(),
        body: JSON.stringify({
          image_base64: state.dataUrl,
          mime_type: state.mime,
          hint: state.hint
        })
      });
      var data = await resp.json().catch(function(){ return {}; });
      if (!resp.ok || !data.ok){
        showStatus(data.error || "Could not analyze this image. Try a clearer photo.", "err");
        return;
      }
      showStatus("Done! Review the result below and send it to your tool.", "ok");
      renderResult(data);
    } catch(e){
      showStatus("Network error while analyzing image. Please try again.", "err");
    } finally {
      analyzeBtn.disabled = false;
    }
  });

  // Expose helper so other buttons can open the Smart Scanner directly
  
  // === Mobile UX Audit DOM Fixes ===
  (function applyMobileUxPolish(){
    var nav = document.getElementById("tzBottomNav");
    var fabEl = document.getElementById("tzSmartScanFab");
    if (nav){
      var sp = nav.querySelector(".tzss-nav-spacer");
      if (!sp){
        var billBtn = nav.querySelector('button[data-bt="bill"]');
        if (billBtn){
          sp = document.createElement("span");
          sp.className = "tzss-nav-spacer";
          nav.insertBefore(sp, billBtn);
        }
      }
      if (fabEl && sp){
        if (window.innerWidth < 900){ if (fabEl.parentNode !== sp) sp.appendChild(fabEl); }
        else { if (fabEl.parentNode !== document.body) document.body.appendChild(fabEl); }
      }
    }
    var ptFields = [
      { id: "tzPtSym", label: "Stock", ph: "e.g. RELIANCE" },
      { id: "tzPtDir", label: "Side", ph: "" },
      { id: "tzPtEntry", label: "Entry (" + (window.tzGetCurrSym ? window.tzGetCurrSym() : ({"INR":"₹","USD":"$","EUR":"€","GBP":"£","AED":"د.إ "}[localStorage.getItem("tz_currency_v1")||"INR"]||"₹")).trim() + ")", ph: "e.g. 1250" },
      { id: "tzPtQty", label: "Qty", ph: "10" }
    ];
    ptFields.forEach(function(meta){
      var el = document.getElementById(meta.id);
      if (!el || el.getAttribute("data-tz-labeled") === "1") return;
      el.setAttribute("data-tz-labeled", "1");
      if (meta.ph && el.tagName === "INPUT") el.setAttribute("placeholder", meta.ph);
      var wrap = document.createElement("div");
      wrap.style.minWidth = "0";
      var lbl = document.createElement("label");
      lbl.className = "tzpt-lbl";
      lbl.setAttribute("for", meta.id);
      lbl.textContent = meta.label;
      el.parentNode.insertBefore(wrap, el);
      wrap.appendChild(lbl);
      wrap.appendChild(el);
      el.style.width = "100%";
      el.style.boxSizing = "border-box";
    });
  })();
  setTimeout(function(){
    var nav = document.getElementById("tzBottomNav");
    var fabEl = document.getElementById("tzSmartScanFab");
    if (nav){
      var sp = nav.querySelector(".tzss-nav-spacer");
      if (!sp){
        var billBtn = nav.querySelector('button[data-bt="bill"]');
        if (billBtn){
          sp = document.createElement("span");
          sp.className = "tzss-nav-spacer";
          nav.insertBefore(sp, billBtn);
        }
      }
      if (fabEl && sp){
        if (window.innerWidth < 900){ if (fabEl.parentNode !== sp) sp.appendChild(fabEl); }
        else { if (fabEl.parentNode !== document.body) document.body.appendChild(fabEl); }
      }
    }
    [["tzPtSym","Stock","e.g. RELIANCE"],["tzPtDir","Side",""],["tzPtEntry","Entry (" + (window.tzGetCurrSym ? window.tzGetCurrSym() : ({"INR":"₹","USD":"$","EUR":"€","GBP":"£","AED":"د.إ "}[localStorage.getItem("tz_currency_v1")||"INR"]||"₹")).trim() + ")","e.g. 1250"],["tzPtQty","Qty","10"]].forEach(function(m){
      var el = document.getElementById(m[0]);
      if (!el || el.getAttribute("data-tz-labeled") === "1") return;
      el.setAttribute("data-tz-labeled", "1");
      if (m[2] && el.tagName === "INPUT") el.setAttribute("placeholder", m[2]);
      var wrap = document.createElement("div");
      wrap.style.minWidth = "0";
      var lbl = document.createElement("label");
      lbl.className = "tzpt-lbl";
      lbl.setAttribute("for", m[0]);
      lbl.textContent = m[1];
      el.parentNode.insertBefore(wrap, el);
      wrap.appendChild(lbl);
      wrap.appendChild(el);
      el.style.width = "100%";
      el.style.boxSizing = "border-box";
    });
  }, 500);

  window.openTzSmartScanner = openModal;
})();

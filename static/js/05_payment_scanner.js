(function(){
  document.addEventListener("DOMContentLoaded", function(){
    var btn = document.getElementById("scanPayBtn");
    var inp = document.getElementById("scanPayInput");
    var st  = document.getElementById("scanPayStatus");
    var box = document.getElementById("scanMultiBox");
    if (!btn || !inp || !st || !box) return;

    var SCAN_CATS = ["Food","Groceries","Transport","Bills","Business","Shopping","Health","Entertainment","Education","Salary","Sales / Invoice","Trading P/L","Other"];
    var scannedEntries = [];

    function escH(s){
      return String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
    }

    function showStatus(msg, kind){
      st.style.display = "block";
      st.textContent = msg;
      if (kind === "ok"){
        st.style.background = "rgba(16,185,129,0.14)";
        st.style.border = "1px solid rgba(16,185,129,0.45)";
        st.style.color = "#6ee7b7";
      } else if (kind === "warn"){
        st.style.background = "rgba(245,158,11,0.15)";
        st.style.border = "1px solid rgba(245,158,11,0.45)";
        st.style.color = "#fcd34d";
      } else if (kind === "err"){
        st.style.background = "rgba(239,68,68,0.14)";
        st.style.border = "1px solid rgba(239,68,68,0.45)";
        st.style.color = "#fca5a5";
      } else {
        st.style.background = "rgba(59,130,246,0.14)";
        st.style.border = "1px solid rgba(59,130,246,0.45)";
        st.style.color = "#93c5fd";
      }
    }

    function normNote(s){
      var t = String(s || "").replace(/\[\[SSR_MODE\]\].*?\[\[\/SSR_MODE\]\]/gi, "");
      t = t.toLowerCase().replace(/\b(upi|phonepe|gpay|google\s*pay|paytm|bhim|payment|received|from|paid|to|sent)\b/g, " ");
      return t.replace(/[^a-z0-9]+/g, " ").trim();
    }

    function amtKey(v){
      return Math.round((Number(v) || 0) * 100);
    }

    function notesLikelySame(a, b){
      var na = normNote(a), nb = normNote(b);
      if (!na || !nb) return true;
      if (na === nb) return true;
      if (na.length >= 4 && nb.length >= 4 && (na.indexOf(nb) >= 0 || nb.indexOf(na) >= 0)) return true;
      // Token overlap check (handles truncated or reordered names like "KADAPA NOOR")
      var ta = na.split(" ").filter(function(w){ return w.length >= 3; });
      var tb = nb.split(" ").filter(function(w){ return w.length >= 3; });
      if (ta.length && tb.length){
        var setB = {};
        tb.forEach(function(w){ setB[w] = true; });
        var hit = ta.filter(function(w){ return setB[w]; }).length;
        if (hit >= 1 && (hit / Math.min(ta.length, tb.length)) >= 0.5) return true;
      }
      return false;
    }

    async function loadExistingPool(){
      var pool = [];
      if (typeof mem !== "undefined" && Array.isArray(mem)){
        mem.forEach(function(r){
          pool.push({ d: String(r.d || ""), t: (r.t === "i" ? "i" : "e"), ak: amtKey(r.a), n: String(r.n || ""), used: false });
        });
      }
      // Also verify against fresh Supabase cloud rows so entries from other devices are caught
      try {
        var em = (typeof EMAIL_KEY !== "undefined") ? localStorage.getItem(EMAIL_KEY) : null;
        if (typeof sb !== "undefined" && sb && em){
          var res = await sb.from("money_entries")
            .select("entry_date,type,amount,note")
            .eq("user_email", em)
            .limit(1000);
          if (!res.error && Array.isArray(res.data)){
            var seenLocal = {};
            pool.forEach(function(p){ seenLocal[p.d + "|" + p.t + "|" + p.ak + "|" + normNote(p.n)] = true; });
            res.data.forEach(function(r){
              var item = {
                d: String(r.entry_date || ""),
                t: (r.type === "i" ? "i" : "e"),
                ak: amtKey(r.amount),
                n: String(r.note || ""),
                used: false
              };
              var key = item.d + "|" + item.t + "|" + item.ak + "|" + normNote(item.n);
              if (!seenLocal[key]){
                seenLocal[key] = true;
                pool.push(item);
              }
            });
          }
        }
      } catch (_) {}
      return pool;
    }

    function markDuplicates(list, pool){
      return list.map(function(en){
        var dt = String(en.date || "");
        var tp = (en.type === "i" ? "i" : "e");
        var ak = amtKey(en.amount);
        var matchIdx = -1;
        // Pass 1: exact date + type + amount + matching note
        for (var i = 0; i < pool.length; i++){
          var p = pool[i];
          if (!p.used && p.d === dt && p.t === tp && p.ak === ak && notesLikelySame(en.note, p.n)){
            matchIdx = i; break;
          }
        }
        // Pass 2: fallback exact date + type + amount (catches manual entries with custom notes)
        if (matchIdx === -1){
          for (var j = 0; j < pool.length; j++){
            var q = pool[j];
            if (!q.used && q.d === dt && q.t === tp && q.ak === ak){
              matchIdx = j; break;
            }
          }
        }
        var isDup = matchIdx !== -1;
        if (isDup) pool[matchIdx].used = true;
        return Object.assign({}, en, { _dup: isDup });
      });
    }

    function compressImageToDataUrl(file){
      return new Promise(function(resolve, reject){
        var reader = new FileReader();
        reader.onerror = function(){ reject(new Error("Could not read image file.")); };
        reader.onload = function(){
          var img = new Image();
          img.onerror = function(){ resolve({ dataUrl: String(reader.result || ""), mime: file.type || "image/jpeg" }); };
          img.onload = function(){
            var maxDim = 1600;
            var w = img.width || 1, h = img.height || 1;
            var scale = Math.min(1, maxDim / Math.max(w, h));
            var tw = Math.max(1, Math.round(w * scale));
            var th = Math.max(1, Math.round(h * scale));
            var c = document.createElement("canvas");
            c.width = tw; c.height = th;
            var ctx = c.getContext("2d");
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, tw, th);
            ctx.drawImage(img, 0, 0, tw, th);
            resolve({ dataUrl: c.toDataURL("image/jpeg", 0.86), mime: "image/jpeg" });
          };
          img.src = String(reader.result || "");
        };
        reader.readAsDataURL(file);
      });
    }

    function fillSingleForm(en){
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
          if (ctEl.options[i].value === en.category || ctEl.options[i].text === en.category){
            ctEl.selectedIndex = i; break;
          }
        }
      }
      if (mdEl) mdEl.value = (en.mode === "Cash" ? "Cash" : "Digital");
      if (dtEl && en.date) dtEl.value = en.date;
      if (ntEl && en.note) ntEl.value = en.note;
      if (amEl){
        amEl.focus();
        amEl.style.transition = "box-shadow .25s";
        amEl.style.boxShadow = "0 0 0 3px " + (en._dup ? "rgba(245,158,11,0.55)" : "rgba(16,185,129,0.55)");
        setTimeout(function(){ amEl.style.boxShadow = ""; }, 2200);
      }
    }

    function renderMultiBox(list){
      scannedEntries = list.slice();
      var newCount = 0, dupCount = 0, newIncSum = 0, newExpSum = 0;
      list.forEach(function(e){
        if (e._dup) { dupCount++; }
        else {
          newCount++;
          if (e.type === "i") newIncSum += Number(e.amount) || 0;
          else newExpSum += Number(e.amount) || 0;
        }
      });

      var rowsHtml = list.map(function(e, i){
        var isInc = e.type === "i";
        var isDup = !!e._dup;
        var opts = SCAN_CATS.map(function(c){
          return '<option value="' + escH(c) + '"' + (c === e.category ? ' selected' : '') + '>' + escH(c) + '</option>';
        }).join("");
        return (
          '<div class="scan-row" style="display:grid;grid-template-columns:22px 1fr auto;gap:8px;align-items:center;padding:8px 6px;border-bottom:1px solid rgba(148,163,184,0.18);font-size:12.5px;opacity:' + (isDup ? '0.58' : '1') + '">' +
            '<input type="checkbox" class="scan-chk" data-i="' + i + '"' + (isDup ? '' : ' checked') + ' style="width:16px;height:16px;accent-color:#10b981">' +
            '<div style="min-width:0">' +
              '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">' +
                '<span style="font-weight:700;overflow:hidden;text-overflow:ellipsis">' + escH(e.note || "UPI Payment") + '</span>' +
                (isDup
                  ? '<span style="font-size:10px;font-weight:800;padding:1px 6px;border-radius:999px;background:rgba(245,158,11,0.2);color:#fcd34d;border:1px solid rgba(245,158,11,0.45)">Already added</span>'
                  : '<span style="font-size:10px;font-weight:800;padding:1px 6px;border-radius:999px;background:rgba(16,185,129,0.18);color:#6ee7b7;border:1px solid rgba(16,185,129,0.4)">NEW</span>') +
              '</div>' +
              '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:3px">' +
                '<span style="color:#94a3b8;font-size:11px">' + escH(e.date || "") + '</span>' +
                '<select class="scan-cat" data-i="' + i + '" style="font-size:11px;padding:2px 6px;border-radius:6px;width:auto;background:rgba(15,23,42,0.8);color:#e2e8f0;border:1px solid rgba(148,163,184,0.35)">' + opts + '</select>' +
              '</div>' +
            '</div>' +
            '<div style="text-align:right;font-weight:800;white-space:nowrap;color:' + (isInc ? '#34d399' : '#f87171') + '">' +
              (isInc ? '+' : '-') + '&#8377;' + Number(e.amount || 0).toLocaleString("en-IN") +
            '</div>' +
          '</div>'
        );
      }).join("");

      box.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">' +
          '<b style="font-size:13px;color:#e2e8f0">' +
            newCount + ' new' + (dupCount > 0 ? ' &middot; ' + dupCount + ' already added' : '') +
            ' <span style="font-weight:500;color:#94a3b8">(' + list.length + ' scanned)</span>' +
          '</b>' +
          '<span style="font-size:11.5px;color:#94a3b8">' +
            (newIncSum > 0 ? '<span style="color:#34d399;font-weight:700">+&#8377;' + Math.round(newIncSum).toLocaleString("en-IN") + '</span> ' : '') +
            (newExpSum > 0 ? '<span style="color:#f87171;font-weight:700">-&#8377;' + Math.round(newExpSum).toLocaleString("en-IN") + '</span>' : '') +
          '</span>' +
        '</div>' +
        '<div style="max-height:280px;overflow-y:auto;padding-right:2px">' + rowsHtml + '</div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">' +
          '<button type="button" class="btn" id="scanAddAllBtn" style="padding:8px 14px;font-size:12.5px"' + (newCount === 0 ? ' disabled' : '') + '>Add New Only (' + newCount + ')</button>' +
          '<button type="button" class="btn sec" id="scanCancelBtn" style="padding:8px 12px;font-size:12.5px">Close</button>' +
        '</div>';
      box.style.display = "block";

      var addBtn = box.querySelector("#scanAddAllBtn") || document.getElementById("scanAddAllBtn");
      var cancelBtn = box.querySelector("#scanCancelBtn") || document.getElementById("scanCancelBtn");
      function updateCount(){
        var chks = box.querySelectorAll(".scan-chk:checked");
        if (addBtn) {
          addBtn.textContent = "Add Selected (" + chks.length + ")";
          addBtn.disabled = chks.length === 0;
        }
      }
      box.querySelectorAll(".scan-chk").forEach(function(c){ c.addEventListener("change", updateCount); });
      function handleCancel(ev){
        if (ev) { ev.preventDefault(); ev.stopPropagation(); }
        box.style.display = "none";
        box.innerHTML = "";
        scannedEntries = [];
      }
      function handleAdd(ev){
        if (ev) { ev.preventDefault(); ev.stopPropagation(); }
        try {
          var chks = Array.prototype.slice.call(box.querySelectorAll(".scan-chk:checked"));
          if (!chks.length) {
            showStatus("Please tick at least 1 payment to add.", "warn");
            return;
          }
          if (addBtn) { addBtn.disabled = true; addBtn.textContent = "Adding…"; }
          var targetMem = (typeof mem !== "undefined" && Array.isArray(mem))
            ? mem
            : (Array.isArray(window.mem) ? window.mem : (window.mem = []));
          var baseId = Date.now();
          var added = 0;
          var newObjs = [];
          chks.forEach(function(c, idx){
            var i = Number(c.getAttribute("data-i"));
            var en = scannedEntries[i];
            var amt = en ? Number(en.amount) : 0;
            if (!en || !(amt > 0)) return;
            var catSel = box.querySelector('.scan-cat[data-i="' + i + '"]');
            var catVal = catSel ? catSel.value : (en.category || "Other");
            var entry = {
              id: baseId + idx,
              t: (en.type === "i" ? "i" : "e"),
              a: amt,
              c: catVal,
              n: String(en.note || "UPI Payment").trim(),
              d: String(en.date || (typeof today === "function" ? today() : new Date().toISOString().slice(0,10))).slice(0,10),
              m: (en.mode === "Cash" ? "Cash" : "Digital")
            };
            targetMem.push(entry);
            newObjs.push(entry);
            added++;
          });
          if (added > 0){
            if (typeof save === "function") { try { save(); } catch(_) {} }
            else { try { localStorage.setItem("tm_entries_v1", JSON.stringify(targetMem)); } catch(_) {} }
            newObjs.forEach(function(en){
              if (typeof syncEntryToSupabase === "function") { try { syncEntryToSupabase(en); } catch(_) {} }
            });
            if (typeof renderFin === "function") { try { renderFin(); } catch(_) {} }
            if (typeof toast === "function") { try { toast("Added " + added + " new payment" + (added === 1 ? "" : "s") + "!"); } catch(_) {} }
            showStatus("Added " + added + " new payment" + (added === 1 ? "" : "s") + (dupCount > 0 ? " (skipped " + dupCount + " duplicate" + (dupCount === 1 ? "" : "s") + ")." : "!"), "ok");
          } else {
            showStatus("No valid amounts found in selected rows.", "err");
          }
          box.style.display = "none";
          box.innerHTML = "";
          scannedEntries = [];
        } catch (err) {
          if (addBtn) { addBtn.disabled = false; updateCount(); }
          showStatus("Error adding payments: " + (err && err.message ? err.message : "please try again."), "err");
        }
      }
      if (cancelBtn) cancelBtn.onclick = handleCancel;
      if (addBtn) addBtn.onclick = handleAdd;
    }

    btn.addEventListener("click", function(){ inp.click(); });
    inp.addEventListener("change", async function(){
      var file = inp.files && inp.files[0];
      inp.value = "";
      if (!file) return;
      if (!file.type || !file.type.startsWith("image/")){
        showStatus("Please select an image screenshot (JPG, PNG, or WebP).", "err");
        return;
      }
      box.style.display = "none";
      box.innerHTML = "";
      btn.disabled = true;
      showStatus("Scanning payments & checking for duplicates...", "info");
      try {
        var imgObj = await compressImageToDataUrl(file);
        var resp = await fetch("/api/scan-payment", {
          method: "POST",
          headers: await window.tzAuthHeaders(),
          body: JSON.stringify({ image_b64: imgObj.dataUrl, mime_type: imgObj.mime })
        });
        var data = await resp.json().catch(function(){ return {}; });
        var rawList = (data && Array.isArray(data.entries) && data.entries.length)
          ? data.entries
          : (data && data.entry ? [data.entry] : []);
        if (!resp.ok || !data.ok || !rawList.length){
          showStatus((data && data.error) ? data.error : "Could not read payments from this screenshot.", "err");
          return;
        }
        var pool = await loadExistingPool();
        var list = markDuplicates(rawList, pool);
        var newOnlyCount = list.filter(function(x){ return !x._dup; }).length;
        var dupOnlyCount = list.length - newOnlyCount;

        if (list.length === 1){
          fillSingleForm(list[0]);
          if (list[0]._dup){
            showStatus("Already in Money Tracker: " + (list[0].note || "Payment") + " (Rs." + list[0].amount + " on " + list[0].date + "). Only add if it was a separate payment.", "warn");
          } else {
            showStatus("New payment found: " + (list[0].type === "i" ? "Income" : "Expense") + " Rs." + list[0].amount + " (" + list[0].category + ", " + list[0].mode + "). Verify and click Add Entry.", "ok");
          }
        } else {
          renderMultiBox(list);
          if (newOnlyCount === 0){
            showStatus("All " + list.length + " payments from this screenshot are already in Money Tracker — nothing new to add!", "warn");
          } else {
            showStatus(newOnlyCount + " new payment" + (newOnlyCount === 1 ? "" : "s") + " ready" + (dupOnlyCount > 0 ? " (" + dupOnlyCount + " already added skipped)." : "."), "ok");
          }
        }
      } catch (err) {
        showStatus("Network error while scanning screenshot. Please try again.", "err");
      } finally {
        btn.disabled = false;
      }
    });
  });
})();
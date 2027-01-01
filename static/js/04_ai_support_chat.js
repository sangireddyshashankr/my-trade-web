(function(){
  var CATS = ["Food","Groceries","Transport","Bills","Business","Shopping","Health","Entertainment","Education","Salary","Sales / Invoice","Trading P/L","Other"];
  var parsedRows = [];

  function parseCSVLine(line){
    var out = [], cur = "", inQ = false;
    for(var i = 0; i < line.length; i++){
      var ch = line[i];
      if(ch === '"'){
        if(inQ && line[i+1] === '"'){ cur += '"'; i++; }
        else { inQ = !inQ; }
      } else if(ch === "," && !inQ){
        out.push(cur.trim()); cur = "";
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  }

  function guessCategory(text, type){
    if (window.tzGuessCategory) {
      var res = window.tzGuessCategory(text, type);
      if (res) return res;
    }
    var t = String(text || "").toLowerCase();
    if(/blinkit|zepto|instamart|bigbasket|bbnow|dmart|jiomart|kirana|grocer|vegetable|veggie|fruit|milk|dairy|amul|atta|rice|dal|supermarket|provision|reliance smart|more supermarket/.test(t)) return "Groceries";
    if(/go\s*grab|gograb|feasto|swiggy|zomato|kfc|domino|pizza|burger|biryani|hotel|dhaba|cafe|coffee|\btea\b|bakery|restaurant|food|\beat\b|chai|canteen|mess|tiffin|lunch|dinner|breakfast|juice|snack|sweet|mcd|subway/.test(t)) return "Food";
    if(/invested in|mutual fund|flexi cap|mid cap|small cap|large cap|index fund|sip|mfp\d|folio|zerodha|groww|upstox|angel|kite|dhan|nifty|sensex|dividend|stock|share|nse|bse|amc/.test(t)) return "Trading P/L";
    if(/hpcl|bpcl|iocl|indian oil|shell|petrol|diesel|fuel|uber|\bola\b|rapido|metro|irctc|railway|train|redbus|abhibus|\bbus\b|auto|toll|fastag|parking|\bcab\b|flight|indigo/.test(t)) return "Transport";
    if(/pocket\s*fm|netflix|prime video|hotstar|spotify|youtube|bookmyshow|movie|cinema|pvr|inox|game|steam/.test(t)) return "Entertainment";
    if(/school|college|tuition|university|coaching|course|udemy|coursera|exam fee|semester|books|book store|stationery|notebook|hostel fee|academy|class fee|education/.test(t)) return "Education";
    if(/print\s*point|xerox|print|stationery|courier|delhivery|dtdc|invoice|wholesale|supplier|gst/.test(t)) return "Business";
    if(/apollo|medplus|pharmacy|medical|hospital|clinic|doctor|lab|diagnostic|pathology|medicine|tablet|gym|protein|cult/.test(t)) return "Health";
    if(/jio|airtel|bsnl|recharge|electric|bescom|tneb|water bill|gas|lpg|wifi|broadband|fibernet|postpaid|rent|emi|insurance|lic|bill/.test(t)) return "Bills";
    if(/amazon|flipkart|myntra|meesho|ajio|nykaa|dmart|mart|store|cloth|shoe|croma|decathlon|shopping/.test(t)) return "Shopping";
    if(/salary|stipend|payroll/.test(t)) return "Salary";
    return "Other";
  }

  function normalizeDate(raw){
    var s = String(raw || "").trim();
    if(!s) return "";
    // Already YYYY-MM-DD
    var m1 = s.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
    if(m1) return m1[1] + "-" + m1[2].padStart(2,"0") + "-" + m1[3].padStart(2,"0");
    // DD-MM-YYYY or DD/MM/YYYY
    var m2 = s.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{2,4})/);
    if(m2){
      var yr = m2[3].length === 2 ? "20" + m2[3] : m2[3];
      return yr + "-" + m2[2].padStart(2,"0") + "-" + m2[1].padStart(2,"0");
    }
    var d = new Date(s);
    if(!isNaN(d.getTime())) return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    return "";
  }

  function cleanNum(v){
    var s = String(v || "").replace(/[₹$,\s]/g, "").trim();
    if(!s) return 0;
    var n = parseFloat(s);
    return isNaN(n) ? 0 : Math.abs(n);
  }

  function makeSig(date, type, amount, note){
    return [date, type, Math.round(Number(amount)*100), String(note || "").trim().toLowerCase().slice(0,40)].join("|");
  }

  function renderImportModal(){
    var tbody = document.getElementById("csvImportRows");
    var meta = document.getElementById("csvImportMeta");
    var btn = document.getElementById("csvImportConfirm");
    if(!tbody) return;
    var dupCount = parsedRows.filter(function(r){ return r.isDup; }).length;
    var selCount = parsedRows.filter(function(r){ return r.selected; }).length;
    if(meta) meta.textContent = parsedRows.length + " row(s) found · " + dupCount + " duplicate(s) skipped · " + selCount + " selected to import";
    if(btn) btn.textContent = "Import Selected (" + selCount + ")";
    tbody.innerHTML = parsedRows.map(function(r, idx){
      var opts = CATS.map(function(c){
        return '<option value="' + esc(c) + '"' + (r.c === c ? " selected" : "") + '>' + esc(c) + '</option>';
      }).join("");
      var amtCls = r.t === "i" ? "gr" : "rd";
      var sign = r.t === "i" ? "+" : "−";
      var badge = r.isDup
        ? '<span class="badge wn" style="font-size:10.5px">Duplicate</span>'
        : '<span class="badge gr" style="font-size:10.5px">New</span>';
      return '<tr style="border-top:1px solid var(--bd);' + (r.isDup ? "opacity:.6" : "") + '">' +
        '<td style="padding:7px;text-align:center"><input type="checkbox" data-ci-chk="' + idx + '"' + (r.selected ? " checked" : "") + '></td>' +
        '<td style="padding:7px;white-space:nowrap">' + esc(r.d) + '</td>' +
        '<td style="padding:7px;max-width:220px;overflow:hidden;text-overflow:ellipsis">' + esc(r.n) + '</td>' +
        '<td style="padding:7px;text-align:right;white-space:nowrap"><b class="' + amtCls + '">' + sign + fmt(r.a) + '</b></td>' +
        '<td style="padding:7px"><select data-ci-cat="' + idx + '" style="padding:4px 6px;font-size:12px">' + opts + '</select></td>' +
        '<td style="padding:7px;text-align:center">' + badge + '</td>' +
      '</tr>';
    }).join("");

    tbody.querySelectorAll("input[data-ci-chk]").forEach(function(chk){
      chk.onchange = function(){
        parsedRows[+chk.dataset.ciChk].selected = chk.checked;
        var sCount = parsedRows.filter(function(r){ return r.selected; }).length;
        if(btn) btn.textContent = "Import Selected (" + sCount + ")";
        if(meta) meta.textContent = parsedRows.length + " row(s) found · " + dupCount + " duplicate(s) skipped · " + sCount + " selected to import";
      };
    });
    tbody.querySelectorAll("select[data-ci-cat]").forEach(function(sel){
      sel.onchange = function(){ parsedRows[+sel.dataset.ciCat].c = sel.value; };
    });
  }

  function closeModal(){
    var m = document.getElementById("csvImportModal");
    if(m) m.style.display = "none";
    var inp = document.getElementById("csvImportInput");
    if(inp) inp.value = "";
  }

  async function extractPdfLines(arrayBuffer, password){
    if(typeof pdfjsLib === "undefined"){
      throw new Error("PDF reader failed to load. Check internet connection and try again.");
    }
    pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
    var loadingTask = pdfjsLib.getDocument({ data: arrayBuffer, password: password || undefined });
    var pdf = await loadingTask.promise;
    var lines = [];
    for(var pNum = 1; pNum <= pdf.numPages; pNum++){
      var page = await pdf.getPage(pNum);
      var content = await page.getTextContent();
      var byY = {};
      content.items.forEach(function(item){
        var str = String(item.str || "").trim();
        if(!str) return;
        var y = Math.round(item.transform[5] / 4) * 4;
        if(!byY[y]) byY[y] = [];
        byY[y].push({ x: item.transform[4], str: str });
      });
      var ys = Object.keys(byY).map(Number).sort(function(a,b){ return b - a; });
      ys.forEach(function(y){
        var row = byY[y].sort(function(a,b){ return a.x - b.x; }).map(function(o){ return o.str; }).join(" ").trim();
        if(row) lines.push(row);
      });
    }
    return lines;
  }

  function looksLikeMissingDigits(lines){
    if(!lines || !lines.length) return true;
    var sample = lines.slice(0, 40).join(" ");
    // PhonePe encodes digits in a hidden/custom font layer: "Nov , - Dec ,", "DEBIT ₹", ": am"
    if(/\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s*,/i.test(sample)) return true;
    if(/\b(?:DEBIT|CREDIT)\s*₹(?!\s*\d)/i.test(sample)) return true;
    if(/\bTransaction\s+ID\s+T\b/i.test(sample) && !/\d{2,}/.test(sample)) return true;
    if(!/\b\d{1,3}(?:,\d{2,3})*(?:\.\d{1,2})?\b/.test(sample)) return true;
    return false;
  }

  async function extractPdfLinesWithOCR(arrayBuffer, password, onProgress){
    if(typeof pdfjsLib === "undefined"){
      throw new Error("PDF reader failed to load. Check internet connection and try again.");
    }
    if(typeof Tesseract === "undefined"){
      throw new Error("Visual OCR reader failed to load. Check internet connection and try again.");
    }
    pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
    var loadingTask = pdfjsLib.getDocument({ data: arrayBuffer, password: password || undefined });
    var pdf = await loadingTask.promise;
    var totalPages = pdf.numPages;
    var currentPage = 1;
    var worker = await Tesseract.createWorker("eng", 1, {
      logger: function(m){
        if(onProgress && m && m.status === "recognizing text" && typeof m.progress === "number"){
          onProgress(currentPage, totalPages, Math.round(m.progress * 100));
        }
      }
    });
    var lines = [];
    try {
      for(var pNum = 1; pNum <= totalPages; pNum++){
        currentPage = pNum;
        if(onProgress) onProgress(pNum, totalPages, 0);
        var page = await pdf.getPage(pNum);
        var viewport = page.getViewport({ scale: 2.0 });
        var canvas = document.createElement("canvas");
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        var ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport: viewport }).promise;
        var res = await worker.recognize(canvas);
        var txt = (res && res.data && res.data.text) ? res.data.text : "";
        txt.split(/\r?\n/).forEach(function(raw){
          var clean = raw.replace(/[|\u2022]+/g, " ").replace(/\s+/g, " ").trim();
          if(clean) lines.push(clean);
        });
        canvas.width = 0; canvas.height = 0;
      }
    } finally {
      try { await worker.terminate(); } catch(e){}
    }
    return lines;
  }

  function parsePdfTransactions(lines){
    var existing = {};
    (mem || []).forEach(function(x){ existing[makeSig(x.d, x.t, x.a, x.n)] = true; });
    var seenInFile = {};
    var results = [];

    // Universal date matcher for PhonePe, Google Pay, Paytm, Amazon Pay, BHIM, CRED & Indian Banks
    // Covers: "Dec 22, 2026", "22 Dec, 2026", "22 Dec 2026", "22 Dec'26", "22-Dec-2026", "22/12/2026", "2026-12-22"
    var dateCore = "(?:(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\\s+\\d{1,2},?\\s+(?:20\\d{2}|\\d{2})|\\d{1,2}[\\s\\-']+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*[,\\s'\\-]+(?:20\\d{2}|\\d{2})|\\d{1,2}[\\/\\-]\\d{1,2}[\\/\\-]\\d{2,4}|20\\d{2}[\\/\\-]\\d{1,2}[\\/\\-]\\d{1,2})";
    var dateStartRe = new RegExp("^" + dateCore, "i");
    var dateAnywhereRe = new RegExp("(?:^|\\s)(" + dateCore + ")(?:\\s|$)", "i");

    function normAnyDate(raw){
      var dStr = String(raw || "").trim().replace(/'\s*(\d{2})$/, " 20$1");
      var m = dStr.match(/^(\d{1,2})[\s\-]+([A-Za-z]{3,})[\s,\-]+(\d{2,4})$/);
      if(m){
        var yr = m[3].length === 2 ? "20" + m[3] : m[3];
        return normalizeDate(m[2] + " " + m[1] + ", " + yr);
      }
      var m2 = dStr.match(/^([A-Za-z]{3,})\s+(\d{1,2}),?\s+(\d{2,4})$/);
      if(m2){
        var yr2 = m2[3].length === 2 ? "20" + m2[3] : m2[3];
        return normalizeDate(m2[1] + " " + m2[2] + ", " + yr2);
      }
      return normalizeDate(dStr);
    }

    // Universal amount extractor (handles missing ₹ font glyphs in PhonePe PDFs!)
    function extractBestAmount(text){
      // 1) Explicit currency symbol / code (₹, INR, Rs., Rs)
      var curMatches = text.match(/(?:₹|INR|Rs\.?)\s*([\d,]+(?:\.\d{1,2})?)/gi);
      if(curMatches && curMatches.length){
        var val = cleanNum(curMatches[curMatches.length - 1].replace(/(?:₹|INR|Rs\.?)/i, ""));
        if(val > 0 && val < 100000000) return val;
      }
      // 2) Signed amount (Paytm: "- 150", "+ 500")
      var signMatches = text.match(/[+\-−]\s*(?:₹|Rs\.?|INR)?\s*([\d,]+(?:\.\d{1,2})?)\b/g);
      if(signMatches && signMatches.length){
        var sv = cleanNum(signMatches[signMatches.length - 1].replace(/[+\-−₹Rs.INR\s]/gi, ""));
        if(sv > 0 && sv < 10000000) return sv;
      }
      // 3) Amount adjacent to DEBIT / CREDIT / DR / CR (handles PhonePe dropped ₹ glyph!)
      var adj1 = text.match(/\b(?:DEBIT|CREDIT|DEBITED|CREDITED)\b[^\d]{0,12}([\d,]+(?:\.\d{1,2})?)\b/i);
      if(adj1){
        var av1 = cleanNum(adj1[1]);
        if(av1 > 0 && av1 < 10000000) return av1;
      }
      var adj2 = text.match(/\b([\d,]+(?:\.\d{1,2})?)\s*(?:DEBIT|CREDIT|DR|CR)\b/i);
      if(adj2){
        var av2 = cleanNum(adj2[1]);
        if(av2 > 0 && av2 < 10000000) return av2;
      }
      // 4) Decimal amounts (bank statements)
      var decMatches = text.match(/\b([\d,]+\.\d{2})\b/g);
      if(decMatches && decMatches.length){
        var pick = decMatches.length >= 2 && /balance|bal\b/i.test(lines.slice(0, 15).join(" "))
          ? decMatches[decMatches.length - 2]
          : decMatches[decMatches.length - 1];
        var v2 = cleanNum(pick);
        if(v2 > 0 && v2 < 100000000) return v2;
      }
      return 0;
    }

    function detectType(text){
      if(/\b(RECEIVED FROM|CREDITED|CREDIT(?!\s+(?:CARD|LIMIT|SCORE|LINE))|\bCR\b|REFUND|CASHBACK|DEPOSIT|ADDED TO|MONEY RECEIVED)\b/i.test(text)) return "i";
      if(/\b(PAID TO|SENT TO|MONEY SENT|DEBITED|DEBIT|\bDR\b|BILL PAID|PAYMENT TO|TRANSFER TO|WITHDRAW|PURCHASE|PAID ON)\b/i.test(text)) return "e";
      if(/\+\s*(?:₹|Rs\.?|INR)?\s*[\d,]+/i.test(text)) return "i";
      return "e";
    }

    function extractNote(text, rawDate){
      var m = text.match(/(?:Paid to|Received from|Sent to|Money sent to|Payment to|Transfer to|Bill paid to|Refund from|Paid on)\s+(.+?)(?=\s+(?:UPI Transaction|Transaction ID|Txn ID|UTR|Order ID|Paid by|Paid to|Received from|DEBIT|CREDIT|₹|INR|Rs\.?|Completed|Success|Failed|From:|To:)|$)/i);
      if(m && m[1].trim()) return m[1].trim().slice(0, 60);
      var cleaned = text
        .replace(rawDate || "", "")
        .replace(/(?:UPI Transaction|Transaction ID|Txn ID|UTR|Order ID|Paid by|Completed|Success|Failed|Ref No)\S*/gi, "")
        .replace(/(?:₹|INR|Rs\.?)\s*[\d,]+(?:\.\d{1,2})?/gi, "")
        .replace(/\b[\d,]+\.\d{2}\b/g, "")
        .replace(/\b(DEBIT|CREDIT|DEBITED|CREDITED|CR|DR|AM|PM|UTR|NO|ID)\b/gi, "")
        .replace(/\b\d{1,2}:\d{2}(?::\d{2})?\b/g, "")
        .replace(/\b[A-Z]{2}\d{10,}\b/g, "")
        .replace(/\b\d{10,}\b/g, "")
        .replace(/\s+/g, " ").trim();
      return cleaned.slice(0, 60) || "UPI Payment";
    }

    function pushTxn(dt, type, amt, note){
      if(!dt || !(amt > 0)) return;
      var cat = guessCategory(note, type);
      var sig = makeSig(dt, type, amt, note);
      var isDup = !!(existing[sig] || seenInFile[sig]);
      seenInFile[sig] = true;
      results.push({ d: dt, t: type, a: Math.round(amt*100)/100, c: cat, n: note, isDup: isDup, selected: !isDup });
    }

    var skipRe = /^(date\s+transaction|statement\s+period|opening\s+balance|closing\s+balance|transaction\s+statement\s+for|page\s+\d+\s+of|total\s+(paid|received|debit|credit))/i;
    var txnHintRe = /(?:DEBIT|CREDIT|DEBITED|CREDITED|Paid to|Received from|Sent to|Money sent|Payment to|Transfer to|Bill paid|Refund|Cashback|₹|INR|Rs\.?|Transaction ID|UTR|UPI)/i;

    // Strategy 1: Block parser (PhonePe, Google Pay, Paytm, Amazon Pay, BHIM, CRED, Banks)
    var i = 0;
    while(i < lines.length){
      var line = lines[i];
      var dm = line.match(dateStartRe) || (txnHintRe.test(line) ? line.match(dateAnywhereRe) : null);
      if(dm){
        var rawDate = (dm[1] || dm[0] || "").trim();
        var dt = normAnyDate(rawDate);
        var chunk = [line];
        var j = i + 1;
        while(j < lines.length && !dateStartRe.test(lines[j]) && chunk.length < 12){
          chunk.push(lines[j]);
          j++;
        }
        var joined = chunk.join(" ");
        if(dt && !skipRe.test(joined) && !/opening balance|closing balance|statement for/i.test(joined) && (txnHintRe.test(joined) || /\b[\d,]+\.\d{2}\b/.test(joined))){
          var amt = extractBestAmount(joined);
          if(amt > 0){
            var type = detectType(joined);
            var note = extractNote(joined, rawDate);
            pushTxn(dt, type, amt, note);
          }
        }
        i = j;
        continue;
      }
      i++;
    }

    // Strategy 2: Debug log first 25 extracted lines if still 0 rows
    if(!results.length && typeof console !== "undefined"){
      console.log("SSR PDF Debug (first 25 extracted lines):", lines.slice(0, 25));
    }
    return results;
  }


  var fileInp = document.getElementById("csvImportInput");
  if(fileInp) fileInp.addEventListener("change", function(ev){
    var file = ev.target.files && ev.target.files[0];
    if(!file) return;
    var isPdf = /\.pdf$/i.test(file.name || "") || file.type === "application/pdf";
    if(isPdf){
      toast("Reading PDF statement locally…");
      var pdfReader = new FileReader();
      pdfReader.onload = async function(e){
        var buf = e.target.result;
        var usedPwd = "";

        function showOcrProgress(pNum, totalPages, pct){
          var modalP = document.getElementById("csvImportModal");
          var metaP = document.getElementById("csvImportMeta");
          var tbodyP = document.getElementById("csvImportRows");
          var btnP = document.getElementById("csvImportConfirm");
          if(btnP) btnP.style.display = "none";
          if(metaP) metaP.textContent = "Visual OCR reading page " + pNum + " of " + totalPages + " (" + pct + "%) — 100% private in your browser.";
          if(tbodyP){
            tbodyP.innerHTML = '<tr><td colspan="6" style="padding:20px;text-align:center">' +
              '<div style="font-size:14px;font-weight:700;margin-bottom:6px">Reading PDF visually (UPI / Scanned PDF)…</div>' +
              '<div class="mu" style="font-size:12px;margin-bottom:12px">Page ' + pNum + ' of ' + totalPages + ' · ' + pct + '% complete. Please keep this tab open.</div>' +
              '<div style="max-width:340px;height:8px;margin:0 auto;border-radius:999px;background:var(--card-2);border:1px solid var(--bd);overflow:hidden">' +
                '<div style="height:100%;width:' + Math.max(4, pct) + '%;background:linear-gradient(90deg,#3b82f6,#10b981);transition:width .2s"></div>' +
              '</div>' +
            '</td></tr>';
          }
          if(modalP) modalP.style.display = "flex";
        }

        function showPdfDebug(lines, label){
          var sample = (lines || []).slice(0, 18).join("\n");
          var tbody = document.getElementById("csvImportRows");
          var meta = document.getElementById("csvImportMeta");
          var btn = document.getElementById("csvImportConfirm");
          if(meta) meta.textContent = "0 transactions matched — " + (lines ? lines.length : 0) + " line(s) extracted (" + (label || "PDF text") + ").";
          if(btn) btn.style.display = "none";
          if(tbody){
            tbody.innerHTML = '<tr><td colspan="6" style="padding:14px">' +
              '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:8px">' +
                '<div style="font-size:13px;font-weight:700">Could not auto-detect rows in this PDF layout.</div>' +
                '<button type="button" id="btnForcePdfOcr" class="btn" style="padding:6px 12px;font-size:12px">Try Visual OCR Scan</button>' +
              '</div>' +
              '<div class="mu" style="font-size:12px;margin-bottom:8px">Copy or screenshot the sample below (blur personal details) so the parser can be matched to this exact format:</div>' +
              '<pre style="margin:0;padding:10px;border-radius:8px;background:var(--card-2);border:1px solid var(--bd);font-size:11.5px;white-space:pre-wrap;max-height:220px;overflow:auto">' +
                esc(sample || "(No selectable text found — this PDF may be a scanned image!)") +
              '</pre>' +
            '</td></tr>';
            var forceBtn = document.getElementById("btnForcePdfOcr");
            if(forceBtn){
              forceBtn.onclick = async function(){
                try {
                  var ocrLines = await extractPdfLinesWithOCR(buf.slice(0), usedPwd, showOcrProgress);
                  parsedRows = parsePdfTransactions(ocrLines);
                  if(!parsedRows.length){
                    showPdfDebug(ocrLines, "Visual OCR");
                    return;
                  }
                  var confirmBtnShow = document.getElementById("csvImportConfirm");
                  if(confirmBtnShow) confirmBtnShow.style.display = "";
                  renderImportModal();
                  toast("Visual OCR found " + parsedRows.length + " transaction" + (parsedRows.length === 1 ? "" : "s") + "!");
                } catch(ocrErr){
                  toast("Visual OCR failed: " + ((ocrErr && ocrErr.message) || "Please try another file."));
                }
              };
            }
          }
          var modalDbg = document.getElementById("csvImportModal");
          if(modalDbg) modalDbg.style.display = "flex";
        }

        try {
          var lines;
          try {
            lines = await extractPdfLines(buf.slice(0), "");
          } catch(err){
            if(err && (err.name === "PasswordException" || /password/i.test(err.message || ""))){
              var pwd = window.prompt("This PDF is password-protected. Enter the password (stays only in your browser):");
              if(!pwd){ closeModal(); return; }
              usedPwd = pwd;
              lines = await extractPdfLines(buf.slice(0), pwd);
            } else {
              throw err;
            }
          }
          parsedRows = parsePdfTransactions(lines);
          var usedLabel = "PDF text";
          if(!parsedRows.length && looksLikeMissingDigits(lines)){
            toast("Detected UPI / scanned PDF — starting Visual OCR…");
            var ocrLinesAuto = await extractPdfLinesWithOCR(buf.slice(0), usedPwd, showOcrProgress);
            lines = ocrLinesAuto;
            usedLabel = "Visual OCR";
            parsedRows = parsePdfTransactions(ocrLinesAuto);
          }
          if(!parsedRows.length){
            showPdfDebug(lines, usedLabel);
            return;
          }
          var confirmBtnShow = document.getElementById("csvImportConfirm");
          if(confirmBtnShow) confirmBtnShow.style.display = "";
          renderImportModal();
          var modal = document.getElementById("csvImportModal");
          if(modal) modal.style.display = "flex";
          if(usedLabel === "Visual OCR"){
            toast("Visual OCR found " + parsedRows.length + " transaction" + (parsedRows.length === 1 ? "" : "s") + "!");
          }
        } catch(err){
          toast("Could not read PDF: " + ((err && err.message) || "Please try another file."));
          closeModal();
        }
      };
      pdfReader.readAsArrayBuffer(file);
      return;
    }
    var reader = new FileReader();
    reader.onload = function(e){
      var text = String(e.target.result || "").replace(/^\uFEFF/, "");
      var lines = text.split(/\r?\n/).filter(function(l){ return l.trim().length > 0; });
      if(lines.length < 2){ toast("CSV looks empty."); return; }

      var headers = parseCSVLine(lines[0]).map(function(h){ return h.toLowerCase(); });
      function findCol(patterns){
        for(var p = 0; p < patterns.length; p++){
          for(var i = 0; i < headers.length; i++){
            if(patterns[p].test(headers[i])) return i;
          }
        }
        return -1;
      }

      var cDate = findCol([/date/, /time/, /txn.*dt/]);
      var cNote = findCol([/note/, /desc/, /narration/, /remark/, /merchant/, /particular/, /details/, /name/]);
      var cType = findCol([/^type$/, /dr\/cr/, /mode/, /kind/, /credit\/debit/]);
      var cDebit = findCol([/debit/, /withdraw/, /\bdr\b/, /spent/, /paid/]);
      var cCredit = findCol([/credit/, /deposit/, /\bcr\b/, /received/]);
      var cAmt = findCol([/amount/, /value/, /inr/, /amt/]);
      var cCat = findCol([/category/, /\bcat\b/]);

      if(cDate === -1 || (cAmt === -1 && cDebit === -1 && cCredit === -1)){
        toast("Couldn't detect Date/Amount columns in this CSV.");
        return;
      }

      var existing = {};
      (mem || []).forEach(function(x){ existing[makeSig(x.d, x.t, x.a, x.n)] = true; });
      var seenInFile = {};
      parsedRows = [];

      for(var r = 1; r < lines.length; r++){
        var cols = parseCSVLine(lines[r]);
        var dt = normalizeDate(cols[cDate]);
        if(!dt) continue;
        var note = cNote >= 0 ? (cols[cNote] || "").trim() : "";
        var amt = 0, type = "e";

        if(cDebit >= 0 || cCredit >= 0){
          var dr = cDebit >= 0 ? cleanNum(cols[cDebit]) : 0;
          var cr = cCredit >= 0 ? cleanNum(cols[cCredit]) : 0;
          if(cr > 0){ amt = cr; type = "i"; }
          else if(dr > 0){ amt = dr; type = "e"; }
        }
        if(amt <= 0 && cAmt >= 0){
          var rawAmt = String(cols[cAmt] || "").trim();
          amt = cleanNum(rawAmt);
          if(cType >= 0){
            var tv = String(cols[cType] || "").toLowerCase();
            type = (/credit|^cr$|^i$|income|received|deposit/.test(tv)) ? "i" : "e";
          } else if(/^\+/.test(rawAmt)){
            type = "i";
          } else {
            type = "e";
          }
        }
        if(!(amt > 0)) continue;

        var rawCat = cCat >= 0 ? (cols[cCat] || "").trim() : "";
        var cat = (CATS.indexOf(rawCat) !== -1) ? rawCat : guessCategory(note, type);
        var sig = makeSig(dt, type, amt, note);
        var isDup = !!(existing[sig] || seenInFile[sig]);
        seenInFile[sig] = true;
        parsedRows.push({ d: dt, t: type, a: Math.round(amt*100)/100, c: cat, n: note, isDup: isDup, selected: !isDup });
      }

      if(!parsedRows.length){ toast("No valid transactions found in CSV."); return; }
      renderImportModal();
      var modal = document.getElementById("csvImportModal");
      if(modal) modal.style.display = "flex";
    };
    reader.readAsText(file);
  });

  var closeBtn = document.getElementById("csvImportClose");
  var cancelBtn = document.getElementById("csvImportCancel");
  if(closeBtn) closeBtn.onclick = closeModal;
  if(cancelBtn) cancelBtn.onclick = closeModal;

  var selAll = document.getElementById("csvSelectAll");
  if(selAll) selAll.onchange = function(){
    parsedRows.forEach(function(r){ if(!r.isDup) r.selected = selAll.checked; });
    renderImportModal();
  };

  var confirmBtn = document.getElementById("csvImportConfirm");
  if(confirmBtn) confirmBtn.onclick = async function(){
    var chosen = parsedRows.filter(function(r){ return r.selected; });
    if(!chosen.length){ toast("No rows selected."); return; }
    confirmBtn.disabled = true;
    var baseId = Date.now();
    var newEntries = chosen.map(function(r, i){
      return { id: baseId + i, d: r.d, t: r.t, a: r.a, c: r.c, n: r.n, m: "Digital" };
    });
    newEntries.forEach(function(e){ mem.push(e); });
    save();
    if(typeof renderFin === "function") renderFin();
    if(typeof report === "function") report();
    if(typeof window.renderFinCharts === "function") window.renderFinCharts();

    var em = localStorage.getItem(EMAIL_KEY);
    if(sb && em){
      setSync("Uploading…", "wn");
      try {
        var payload = newEntries.map(function(e){
          return { user_email: em, entry_date: e.d, type: e.t, category: e.c, amount: e.a, note: e.n || "" };
        });
        var res = await sb.from("money_entries").insert(payload).select("id");
        if(!res.error && Array.isArray(res.data)){
          res.data.forEach(function(row, idx){ if(newEntries[idx]) newEntries[idx].id = row.id; });
          save();
        }
        setSync(res.error ? "Saved locally" : "Cloud synced", res.error ? "wn" : "gr");
      } catch(e){ setSync("Saved locally", "wn"); }
    }
    confirmBtn.disabled = false;
    closeModal();
    toast("Imported " + newEntries.length + " transaction" + (newEntries.length === 1 ? "" : "s") + "!");
  };
})();

// === Redesigned 3-Tab Billing + WhatsApp Share ===
(function(){
  var billFilter = "all";

  // Tab switching
  document.querySelectorAll("#billTabs .bill-tab").forEach(function(btn){
    btn.onclick = function(){
      document.querySelectorAll("#billTabs .bill-tab").forEach(function(b){ b.classList.remove("active"); });
      document.querySelectorAll(".bill-pane").forEach(function(p){ p.classList.remove("active"); });
      btn.classList.add("active");
      var pane = $("btab-" + btn.dataset.btab);
      if(pane) pane.classList.add("active");
    };
  });

  // Payment mode pills synced to hidden #invPayMethod
  document.querySelectorAll("#billPayPills .bill-pay-pill").forEach(function(b){
    b.onclick = function(){
      document.querySelectorAll("#billPayPills .bill-pay-pill").forEach(function(x){ x.classList.remove("active"); });
      b.classList.add("active");
      if($("invPayMethod")) $("invPayMethod").value = b.dataset.pm;
      renderLiveBillPreview();
    };
  });

  // More Options toggle
  if($("billMoreBtn") && $("billMoreBox")){
    $("billMoreBtn").onclick = function(){
      var open = $("billMoreBox").classList.toggle("open");
      $("billMoreBtn").textContent = (open ? "▾ " : "▸ ") + "More Options (GST %, Extra Fields, Notes)";
    };
  }

  // Clean WhatsApp sender (works free via wa.me)
  window.buildInvoicePdfBlob = function(inv){
    if(!window.jspdf || !window.jspdf.jsPDF) return null;
    var jsPDF = window.jspdf.jsPDF;
    var doc = new jsPDF({ unit: "pt", format: "a4" });
    var pw = doc.internal.pageSize.getWidth();
    var margin = 44, y = 48;

    var shopName = (inv.biz && inv.biz.name) || (biz && biz.name) || "Business Invoice";
    var shopGstin = (inv.biz && inv.biz.gstin) || (biz && biz.gstin) || "";
    var shopAddr = (inv.biz && inv.biz.addr) || (biz && biz.addr) || "";
    var shopPhone = (inv.biz && inv.biz.phone) || (biz && biz.phone) || "";

    // Header
    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.setTextColor(30, 27, 94);
    doc.text(shopName, margin, y);

    doc.setFontSize(11);
    doc.setTextColor(109, 40, 217);
    doc.text("TAX INVOICE", pw - margin, y, { align: "right" });

    y += 16;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(71, 85, 105);
    var shopMeta = [shopGstin ? "GSTIN: " + shopGstin : "", shopPhone ? "Phone: " + shopPhone : "", shopAddr].filter(Boolean);
    shopMeta.forEach(function(line){
      doc.text(String(line).slice(0, 75), margin, y);
      y += 13;
    });

    doc.setFont("helvetica", "bold");
    doc.setTextColor(15, 23, 42);
    doc.text("Bill No: " + (inv.invNo || "-"), pw - margin, 64, { align: "right" });
    doc.setFont("helvetica", "normal");
    doc.setTextColor(71, 85, 105);
    doc.text("Date: " + (inv.date || today()), pw - margin, 77, { align: "right" });

    y = Math.max(y, 106) + 6;
    doc.setDrawColor(30, 27, 94);
    doc.setLineWidth(1.5);
    doc.line(margin, y, pw - margin, y);
    y += 18;

    // Customer
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text("BILLED TO", margin, y);
    y += 14;
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(inv.customer || "Walk-in Customer", margin, y);
    if(inv.cPhone){
      y += 14;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(71, 85, 105);
      doc.text("Phone: " + inv.cPhone, margin, y);
    }

    var pm = String(inv.payMethod || "UPI / QR Code").trim();
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text("Payment: " + pm, pw - margin, y, { align: "right" });

    y += 22;
    // Table Header
    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y - 12, pw - margin * 2, 22, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text("ITEM / DESCRIPTION", margin + 6, y + 3);
    doc.text("QTY", pw - 210, y + 3, { align: "right" });
    doc.text("RATE (INR)", pw - 130, y + 3, { align: "right" });
    doc.text("AMOUNT (INR)", pw - margin - 6, y + 3, { align: "right" });
    y += 22;

    var rawItems = inv.items;
    if(typeof rawItems === "string"){ try { rawItems = JSON.parse(rawItems); } catch(e){ rawItems = []; } }
    var list = Array.isArray(rawItems) ? rawItems : [];

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    list.forEach(function(it){
      var nm = String(it.desc || it.name || "Item").slice(0, 48);
      var q = Number(it.qty != null ? it.qty : 1) || 0;
      var r = Number(it.rate != null ? it.rate : 0) || 0;
      doc.text(nm, margin + 6, y);
      doc.text(String(q), pw - 210, y, { align: "right" });
      doc.text(r.toFixed(2), pw - 130, y, { align: "right" });
      doc.text((q * r).toFixed(2), pw - margin - 6, y, { align: "right" });
      y += 18;
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.6);
      doc.line(margin, y - 6, pw - margin, y - 6);
    });

    y += 12;
    var tx = pw - 190;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10.5);
    doc.setTextColor(71, 85, 105);
    doc.text("Subtotal", tx, y);
    doc.text("INR " + Number(inv.sub || 0).toFixed(2), pw - margin - 6, y, { align: "right" });
    y += 16;

    if(Number(inv.gstPct) > 0){
      doc.text("CGST (" + (inv.gstPct/2) + "%)", tx, y);
      doc.text("INR " + Number(inv.halfTax || (inv.tax/2) || 0).toFixed(2), pw - margin - 6, y, { align: "right" });
      y += 16;
      doc.text("SGST (" + (inv.gstPct/2) + "%)", tx, y);
      doc.text("INR " + Number(inv.halfTax || (inv.tax/2) || 0).toFixed(2), pw - margin - 6, y, { align: "right" });
      y += 16;
    }

    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(1.2);
    doc.line(tx, y - 6, pw - margin, y - 6);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    doc.text("Grand Total", tx, y + 10);
    doc.text("INR " + Number(inv.grand || 0).toFixed(2), pw - margin - 6, y + 10, { align: "right" });
    y += 34;

    // UPI line ONLY if UPI / QR and not Paid
    var isUpi = /^upi\b|qr\s*code/i.test(pm);
    var upiId = ((inv.biz && inv.biz.upiId) || (biz && biz.upiId) || "").trim();
    if(isUpi && upiId && String(inv.status || "").toLowerCase() !== "paid"){
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(30, 27, 94);
      doc.text("Pay via UPI ID: " + upiId, margin, y);
      y += 16;
    }

    if(inv.notes){
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(71, 85, 105);
      doc.text("Notes: " + String(inv.notes).slice(0, 95), margin, y);
      y += 18;
    }

    // Caution footer
    var fy = doc.internal.pageSize.getHeight() - 56;
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.8);
    doc.line(margin, fy - 12, pw - margin, fy - 12);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text("This is a computer-generated invoice and does not require a signature.", pw / 2, fy + 4, { align: "center" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(148, 163, 184);
    doc.text("Generated with Trackosh", pw / 2, fy + 18, { align: "center" });

    var safeNo = String(inv.invNo || "Invoice").replace(/[^a-zA-Z0-9_-]/g, "_");
    return { blob: doc.output("blob"), filename: safeNo + ".pdf" };
  };

  function hasValidWaPhone(phone){
    var d = String(phone || "").replace(/\D/g, "");
    return d.length >= 10;
  }

  function syncNewBillWaBtn(){
    var btn = $("waSendInv");
    if(!btn) return;
    var ok = hasValidWaPhone($("cPhone") ? $("cPhone").value : "");
    btn.disabled = false;
    btn.classList.toggle("wa-disabled", !ok);
    btn.title = ok ? "Send bill on WhatsApp" : "Enter customer phone number (10+ digits) to enable WhatsApp";
  }

  function syncModalWaBtn(inv){
    var btn = $("invWaBtn");
    if(!btn) return;
    var ok = hasValidWaPhone(inv && inv.cPhone);
    btn.disabled = false;
    btn.classList.toggle("wa-disabled", !ok);
    btn.title = ok ? "Send bill on WhatsApp" : "No customer phone number on this bill";
  }

  window.sendInvoiceWhatsApp = function(inv){
    if(!inv || !hasValidWaPhone(inv.cPhone)){
      toast("Enter the customer's 10-digit phone number first."); if($("cPhone")) $("cPhone").focus();
      return;
    }
    if(!(Number(inv.grand) > 0)){
      toast("Add at least one item before sending on WhatsApp.");
      return;
    }
    var shopName = (inv.biz && inv.biz.name) || (biz && biz.name) || "Invoice";
    var shopPhone = (inv.biz && inv.biz.phone) || (biz && biz.phone) || "";
    var shopGstin = (inv.biz && inv.biz.gstin) || (biz && biz.gstin) || "";
    var rawItems = inv.items;
    if(typeof rawItems === "string"){ try { rawItems = JSON.parse(rawItems); } catch(e){ rawItems = []; } }
    var list = Array.isArray(rawItems) ? rawItems : [];

    var shopAddr = ((inv.biz && inv.biz.addr) || (biz && biz.addr) || "").trim();
    var pm = String(inv.payMethod || "UPI / QR Code").trim();
    var isUpi = /^upi\b|qr\s*code/i.test(pm);
    var upiId = ((inv.biz && inv.biz.upiId) || (biz && biz.upiId) || "").trim();

    var lines = [];
    lines.push("Hello " + (inv.customer || "Customer") + ", here is *your bill from " + shopName + "*.");
    lines.push("*" + shopName + "*");
    if(shopGstin) lines.push("GSTIN: " + shopGstin);
    if(shopPhone) lines.push("Phone: " + shopPhone);
    if(inv.notes) lines.push("\n" + inv.notes);
    lines.push("\n_Note: This is a computer-generated invoice and does not require a signature._");
    var caption = lines.join("\n");

    // Clean customer phone number (auto-add India 91 for 10-digit numbers)
    var digits = String(inv.cPhone || "").replace(/\D/g, "");
    if(digits.length === 10) digits = "91" + digits;

    // Build compact shareable /bill?d=... link (zero DB, zero cost, works after server restarts!)
    var compactItems = list.map(function(it){
      return [
        String(it.desc || it.name || "Item").slice(0, 60),
        Number(it.qty != null ? it.qty : 1) || 0,
        Number(it.rate != null ? it.rate : 0) || 0
      ];
    });
    var payload = {
      sn: String(shopName).slice(0, 60),
      sa: String(((inv.biz && inv.biz.addr) || (biz && biz.addr) || "")).slice(0, 90),
      sp: String(shopPhone).slice(0, 24),
      sg: String(shopGstin).slice(0, 24),
      su: isUpi ? String(upiId).slice(0, 60) : "",
      no: String(inv.invNo || "-").slice(0, 24),
      dt: String(inv.date || today()).slice(0, 16),
      cn: String(inv.customer || "Customer").slice(0, 50),
      cp: String(inv.cPhone || "").slice(0, 20),
      pm: pm,
      nt: String(inv.notes || "").slice(0, 120),
      it: compactItems,
      sub: Number(inv.sub || 0),
      gr: Number(inv.gstPct || 0),
      tx: Number(inv.tax || 0),
      ht: Number(inv.halfTax || (Number(inv.tax || 0) / 2)),
      g: Number(inv.grand || 0)
    };
    var billLink = "";
    try {
      var jsonBytes = new TextEncoder().encode(JSON.stringify(payload));
      var binStr = "";
      for(var bi = 0; bi < jsonBytes.length; bi++){ binStr += String.fromCharCode(jsonBytes[bi]); }
      var b64 = btoa(binStr).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
      var baseUrl = (location.origin && /^https?:/.test(location.origin)) ? location.origin : "https://www.trackosh.in";
      billLink = baseUrl + "/bill?d=" + b64;
      window._tzLastBillToken = b64;
    } catch(e){}

    function _openWaWithLink(link){
      var finalCaption = caption + (link ? "\n\nView & Download Official PDF Bill:\n" + link : "");
      var msg = encodeURIComponent(finalCaption);
      var url = "https://wa.me/" + digits + "?text=" + msg;
      var win = null;
      try { win = window.open(url, "_blank", "noopener"); } catch(_) {}
      if(!win){
        try {
          var waLink = document.createElement("a");
          waLink.href = url;
          waLink.target = "_blank";
          waLink.rel = "noopener noreferrer";
          document.body.appendChild(waLink);
          waLink.click();
          waLink.remove();
        } catch(_) {
          window.location.href = url;
        }
      }
    }
    var _tok = window._tzLastBillToken || "";
    window._tzLastBillToken = "";
    if(_tok){
      Promise.resolve(window.tzAuthHeaders ? window.tzAuthHeaders() : {}).catch(function(){ return {}; })
      .then(function(ah){
        var hdrs = Object.assign({ "Content-Type": "application/json" }, ah || {});
        return fetch("/api/sign-bill", {
          method: "POST",
          headers: hdrs,
          body: JSON.stringify({ d: _tok })
        });
      })
      .then(function(r){ return r.json(); })
      .then(function(j){
        if(j && j.ok && j.s){
          var bUrl = (location.origin && /^https?:/.test(location.origin)) ? location.origin : "https://www.trackosh.in";
          _openWaWithLink(bUrl + "/bill?d=" + _tok + "&s=" + encodeURIComponent(j.s));
        } else {
          _openWaWithLink("");
        }
      })
      .catch(function(){ _openWaWithLink(""); });
    } else {
      _openWaWithLink("");
    }
    toast("Opening customer's WhatsApp chat with clickable PDF bill link!");
  };

  if($("waSendInv")){
    $("waSendInv").onclick = function(){
      var inv = buildInvoiceObj();
      window.sendInvoiceWhatsApp(inv);
    };
  }
  if($("invWaBtn")){
    $("invWaBtn").onclick = function(){
      window.sendInvoiceWhatsApp(currentPreviewInv || buildInvoiceObj());
    };
  }
  var _origOpenPreviewForWa = openInvoicePreview;
  openInvoicePreview = function(inv){
    _origOpenPreviewForWa(inv);
    syncModalWaBtn(inv);
  };

  // Live Mini Invoice Preview
  window.renderLiveBillPreview = function(){
    var box = $("billLivePvBody");
    if(!box) return;
    var shopName = (($("bName") && $("bName").value) || (biz && biz.name) || "Your Shop Name").trim();
    var shopAddr = (($("bAddr") && $("bAddr").value) || (biz && biz.addr) || "").trim();
    var shopPhone = (($("bPhone") && $("bPhone").value) || (biz && biz.phone) || "").trim();
    var shopGstin = (($("bGstin") && $("bGstin").value) || (biz && biz.gstin) || "").trim();
    var cust = ($("cName") && $("cName").value.trim()) || "Walk-in Customer";
    var no = ($("invNo") && $("invNo").value.trim()) || nextInvNo();
    var dt = ($("invDate") && $("invDate").value) || today();
    var status = ($("invStatus") && $("invStatus").value) || "Pending";
    var pm = ($("invPayMethod") && $("invPayMethod").value) || "UPI / QR Code";
    var notes = ($("invNotes") && $("invNotes").value.trim()) || "";
    var t = calcBill();

    var rows = draftItems.filter(function(it){ return (it.desc||"").trim() || Number(it.rate) > 0; }).map(function(it){
      var q = Number(it.qty) || 0, r = Number(it.rate) || 0;
      var _cs = (window.tzGetCurrSym ? window.tzGetCurrSym() : ({"INR":"₹","USD":"$","EUR":"€","GBP":"£","AED":"د.إ "}[localStorage.getItem("tz_currency_v1")||"INR"]||"₹")); return '<tr><td>' + esc(it.desc || "Item") + '</td><td class="r">' + esc(q) + '</td><td class="r">' + _cs + r.toFixed(2) + '</td><td class="r"><b>' + _cs + (q*r).toFixed(2) + '</b></td></tr>';
    }).join("") || '<tr><td colspan="4" style="color:#94a3b8;text-align:center;padding:12px 0">Add items to preview your bill</td></tr>';

    var showQr = /^upi\b|qr\s*code/i.test(pm) && t.grand > 0;
    var upiId = (($("bUpi") && $("bUpi").value) || (biz && biz.upiId) || "").trim();

    box.innerHTML =
      '<div class="lp-top">' +
        '<div><div class="lp-shop">' + esc(shopName) + '</div>' +
        '<div class="lp-meta">' + esc([shopAddr, shopPhone, shopGstin ? "GST: " + shopGstin : ""].filter(Boolean).join(" • ") || "Set shop details in Shop Setup tab") + '</div></div>' +
        '<div style="text-align:right;font-size:11px;color:#475569;white-space:nowrap">' +
          '<b style="color:#1e1b5e;display:block">' + esc(no) + '</b>' + esc(dt) +
          
        '</div>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;font-size:11.5px;padding:8px 0;border-bottom:1px solid #e2e8f0;color:#334155">' +
        '<span><span style="color:#64748b">To:</span> <b>' + esc(cust) + '</b></span><b>' + esc(pm) + '</b>' +
      '</div>' +
      '<table class="lp-tbl"><thead><tr><th>Item</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Amt</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="lp-tot">' +
        '<div class="r"><span>Subtotal</span><span>' + fmt2(t.sub) + '</span></div>' +
        (t.gstPct > 0 ? '<div class="r"><span>GST (' + t.gstPct + '%)</span><span>' + fmt2(t.tax) + '</span></div>' : '') +
        '<div class="r grand"><span>Total</span><span>' + fmt2(t.grand) + '</span></div>' +
      '</div>' +
      (showQr ? '<div class="lp-qr"><b style="color:#1e1b5e">UPI QR</b><span>Auto-generated on Print/PDF for <b>' + fmt2(t.grand) + '</b>' + (upiId ? ' · ' + esc(upiId) : ' (add UPI ID in Setup)') + '</span></div>' : '') +
      (notes ? '<div style="margin-top:8px;font-size:11px;color:#64748b">' + esc(notes) + '</div>' : '') + '<div style="margin-top:8px;padding-top:6px;border-top:1px solid #e2e8f0;font-size:10px;color:#64748b;text-align:center">This is a computer-generated invoice and does not require a signature.</div>';
  };

  // Wrap renderCatalog to populate 1-tap quick-add chips
  var _origRenderCatalog = renderCatalog;
  renderCatalog = function(){
    _origRenderCatalog();
    var wrap = $("quickChipsWrap"), box = $("quickChips");
    if(!wrap || !box) return;
    wrap.classList.toggle("hide", catalog.length === 0);
    if(!catalog.length) return;
    box.innerHTML = catalog.map(function(it){
      return '<button type="button" class="bill-qchip" data-qchip="' + it.id + '">+ ' + esc(it.name) + ' <small>' + (window.tzGetCurrSym ? window.tzGetCurrSym() : ({"INR":"₹","USD":"$","EUR":"€","GBP":"£","AED":"د.إ "}[localStorage.getItem("tz_currency_v1")||"INR"]||"₹")) + Number(it.price || 0) + '</small></button>';
    }).join("");
    box.querySelectorAll("[data-qchip]").forEach(function(b){
      b.onclick = function(){
        var it = catalog.find(function(x){ return x.id == b.dataset.qchip; });
        if(!it) return;
        var existing = draftItems.find(function(d){ return d.desc === it.name && Number(d.rate) === Number(it.price); });
        if(existing){
          existing.qty = (Number(existing.qty) || 0) + 1;
          renderBillItems();
          toast(it.name + " qty → " + existing.qty);
        } else {
          addCatalogItemToDraft(it);
        }
      };
    });
  };

  // Wrap renderBillTotals so live preview always updates
  var _origRenderTotals = renderBillTotals;
  renderBillTotals = function(){
    _origRenderTotals();
    renderLiveBillPreview();
  };

  // Wrap renderBills to add live count badge, search/filter, and WhatsApp button on every saved row
  var _origRenderBills = renderBills;
  renderBills = function(){
    _origRenderBills();
    if($("billSavedCnt")) $("billSavedCnt").textContent = invoices.length;
    var q = ($("billSearch") && $("billSearch").value || "").toLowerCase().trim();
    var filtered = invoices.filter(function(v){
      var matchStatus = billFilter === "all" || v.status === billFilter;
      var matchQ = !q || (v.customer||"").toLowerCase().includes(q) || (v.invNo||"").toLowerCase().includes(q);
      return matchStatus && matchQ;
    });
    if(q || billFilter !== "all"){
      $("invList").innerHTML = filtered.length ? filtered.map(function(v){
        return '<div class="row">'+
          '<div><strong>'+esc(v.invNo)+'</strong> · '+esc(v.customer)+' <span class="badge '+(v.status==="Paid"?"gr":"wn")+'">'+esc(v.status)+'</span>'+
          '<div class="mu">'+esc(v.date)+' · GST '+v.gstPct+'% ('+fmt2(v.tax)+')</div></div>'+
          '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">'+
            '<b style="margin-right:4px">'+fmt2(v.grand)+'</b>'+
            '<button class="btn sec sm" data-view="'+v.id+'">View / PDF</button>'+
            '<button class="btn btn-wa sm" data-wa="'+v.id+'">WhatsApp</button>'+
            '<button class="btn sm '+(v.status==="Paid"?"sec":"ok")+'" data-tog="'+v.id+'">'+(v.status==="Paid"?"Mark Pending":"Mark Paid")+'</button>'+
            '<button class="btn danger sm" data-rm="'+v.id+'">✕</button>'+
          '</div></div>';
      }).join("") : '<span class="mu">No matching invoices found.</span>';
      document.querySelectorAll("[data-view]").forEach(function(b){
        b.onclick=function(){ var v=invoices.find(function(x){ return x.id==b.dataset.view; }); if(v) openInvoicePreview(v); };
      });
      document.querySelectorAll("[data-tog]").forEach(function(b){
        b.onclick=async function(){
          var v=invoices.find(function(x){ return x.id==b.dataset.tog; }); if(!v) return;
          v.status = v.status==="Paid" ? "Pending" : "Paid";
          saveInvoices(); renderBills();
          var em=(typeof EMAIL_KEY!=="undefined")?localStorage.getItem(EMAIL_KEY):"";
          if(typeof sb!=="undefined"&&sb&&em&&v.invNo){try{await sb.from("invoices").update({status:v.status}).eq("invoice_no",v.invNo).eq("user_email",em);}catch(_){}}
        };
      });
      document.querySelectorAll("[data-rm]").forEach(function(b){
        b.onclick=async function(){
          var removed=invoices.find(function(x){ return x.id==b.dataset.rm; });
          invoices = invoices.filter(function(x){ return x.id!=b.dataset.rm; });
          saveInvoices(); renderBills();
          var em=(typeof EMAIL_KEY!=="undefined")?localStorage.getItem(EMAIL_KEY):"";
          if(typeof sb!=="undefined"&&sb&&em&&removed&&removed.invNo){try{await sb.from("invoices").delete().eq("invoice_no",removed.invNo).eq("user_email",em);}catch(_){}}
        };
      });
    } else {
      // Inject WhatsApp button onto each rendered saved invoice row
      $("invList").querySelectorAll(".row").forEach(function(row){
        var viewBtn = row.querySelector("[data-view]");
        if(viewBtn && !row.querySelector("[data-wa]")){
          var waBtn = document.createElement("button");
          waBtn.className = "btn btn-wa sm";
          waBtn.setAttribute("data-wa", viewBtn.dataset.view);
          waBtn.textContent = "WhatsApp";
          viewBtn.insertAdjacentElement("afterend", waBtn);
        }
      });
    }
    $("invList").querySelectorAll("[data-wa]").forEach(function(b){
      var v = invoices.find(function(x){ return x.id == b.dataset.wa; });
      var ok = hasValidWaPhone(v && v.cPhone);
      b.disabled = !ok;
      b.classList.toggle("wa-disabled", !ok);
      b.title = ok ? "Send bill on WhatsApp" : "No customer phone number on this bill";
      b.onclick = function(){
        if(!ok){ toast("No customer phone number saved on this bill."); return; }
        if(v) window.sendInvoiceWhatsApp(v);
      };
    });
  };

  if($("billSearch")) $("billSearch").addEventListener("input", function(){ renderBills(); });
  document.querySelectorAll("#billFilterPills .bill-pay-pill").forEach(function(b){
    b.onclick = function(){
      document.querySelectorAll("#billFilterPills .bill-pay-pill").forEach(function(x){ x.classList.remove("active"); });
      b.classList.add("active");
      billFilter = b.dataset.bf;
      renderBills();
    };
  });

  ["cName","cPhone","invNo","invDate","invStatus","invNotes","gstRate","bName","bAddr","bPhone","bGstin","bUpi"].forEach(function(id){
    var el = $(id);
    if(el){
      el.addEventListener("input", renderLiveBillPreview);
      el.addEventListener("change", renderLiveBillPreview);
    }
  });

  if($("cPhone")){
    $("cPhone").addEventListener("input", syncNewBillWaBtn);
    $("cPhone").addEventListener("keyup", syncNewBillWaBtn);
    $("cPhone").addEventListener("paste", function(){ setTimeout(syncNewBillWaBtn, 20); });
    $("cPhone").addEventListener("change", syncNewBillWaBtn);
    $("cPhone").addEventListener("blur", syncNewBillWaBtn);
  }

  // Initial sync
  renderCatalog();
  renderBills();
  renderLiveBillPreview();
  syncNewBillWaBtn();
})();

// === SSR AI Support & Live Feedback Widget ===
(function(){
  function initSsrAiWidget(){
  var OWNER_EMAILS_UI = ["tradezentrade@gmail.com", "sangireddyshashankr@gmail.com"];
  var fbRating = 5;

  function activePageName(){
    var ids = ["home","fin","sug","calc","bill","rep"];
    for(var i = 0; i < ids.length; i++){
      var el = $(ids[i]);
      if(el && !el.classList.contains("hide")) return ids[i];
    }
    return "app";
  }

  function isOwnerLoggedIn(){
    var em = (localStorage.getItem(EMAIL_KEY) || "").trim().toLowerCase();
    return OWNER_EMAILS_UI.indexOf(em) !== -1;
  }

  function syncOwnerTab(){
    var tab = $("ssrAiInboxTab");
    if(tab) tab.classList.toggle("hide", !isOwnerLoggedIn());
  }

  function setBotMsgHtml(el, text){
    if(!el) return;
    var safe = String(text || "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
    el.innerHTML = safe.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\n/g, "<br>");
  }

  function addAiMsg(text, who){
    var box = $("ssrAiMsgs");
    if(!box) return;
    var d = document.createElement("div");
    d.className = "ssr-ai-msg " + who;
    if(who === "bot") setBotMsgHtml(d, text);
    else d.textContent = text;
    box.appendChild(d);
    box.scrollTop = box.scrollHeight;
    return d;
  }

  async function askAi(preset){
    var inp = $("ssrAiInput");
    var q = String(preset != null ? preset : (inp ? inp.value : "")).trim();
    if(!q) return;
    if(inp && preset == null) inp.value = "";
    addAiMsg(q, "user");

    // Direct chat command: automatically save category rules typed in chat!
    if(window.tzTrySaveRuleFromChat){
      var autoReply = window.tzTrySaveRuleFromChat(q);
      if(autoReply){
        addAiMsg(autoReply, "bot");
        return;
      }
    }

    var typing = addAiMsg("Thinking...", "bot");
    try {
      var res = await fetch("/api/ai-chat", {
        method: "POST",
        headers: await window.tzAuthHeaders(),
        body: JSON.stringify({ message: q, page: activePageName() })
      });
      var data = await res.json();
      setBotMsgHtml(typing, (data && data.reply) ? data.reply : "Please try again or send us a note in the Feedback tab.");
    } catch(e){
      setBotMsgHtml(typing, "Couldn't reach AI Support right now. Please switch to the Feedback tab to message the owner directly.");
    }
  }

  async function loadOwnerInbox(){
    var box = $("ssrAiInboxList");
    if(!box || !sb) return;
    box.innerHTML = '<div class="mu">Loading live feedback...</div>';
    try {
      var s = await sb.auth.getSession();
      var token = s && s.data && s.data.session && s.data.session.access_token;
      if(!token){ box.innerHTML = '<div class="mu">Sign in again to view Owner Inbox.</div>'; return; }
      var res = await fetch("/api/feedback", { headers: { "Authorization": "Bearer " + token } });
      var data = await res.json();
      if(!res.ok || !data.ok){
        box.innerHTML = '<div class="mu">Inbox error (' + res.status + '): ' + esc(data.error || "Check Supabase client_feedback table") + '</div>';
        return;
      }
      var list = data.items || [];
      if(!list.length){
        box.innerHTML = '<div class="mu">No client feedback yet.</div>';
        return;
      }
      box.innerHTML = list.map(function(it){
        var st = Math.max(1, Math.min(5, Number(it.rating) || 5));
        var stars = "★★★★★".slice(0, st) + "☆☆☆☆☆".slice(0, 5 - st);
        var dt = it.created_at ? String(it.created_at).slice(0, 10) : "";
        return '<div class="ssr-ai-fbit">' +
          '<div style="display:flex;justify-content:space-between;gap:6px"><b>' + esc(it.category || "Feedback") + '</b><span class="mu" style="font-size:10.5px">' + esc(dt) + '</span></div>' +
          '<div style="color:#f59e0b;font-size:11.5px;margin:2px 0">' + stars + '</div>' +
          '<div>' + esc(it.message || "") + '</div>' +
          '<div class="mu" style="font-size:10.5px;margin-top:4px">' + esc(it.user_email || "anonymous") + ' · ' + esc(it.page || "app") + '</div>' +
        '</div>';
      }).join("");
    } catch(e){
      box.innerHTML = '<div class="mu">Network error loading feedback.</div>';
    }
  }

  if($("ssrAiFab")) $("ssrAiFab").onclick = function(){
    syncOwnerTab();
    $("ssrAiPanel").classList.toggle("open");
  };
  if($("ssrAiClose")) $("ssrAiClose").onclick = function(){ $("ssrAiPanel").classList.remove("open"); };

  document.querySelectorAll(".ssr-ai-tab").forEach(function(btn){
    btn.onclick = function(){
      document.querySelectorAll(".ssr-ai-tab").forEach(function(b){ b.classList.remove("active"); });
      document.querySelectorAll(".ssr-ai-pane").forEach(function(p){ p.classList.remove("active"); });
      btn.classList.add("active");
      var pane = $("aipane-" + btn.dataset.aitab);
      if(pane) pane.classList.add("active");
      if(btn.dataset.aitab === "inbox") loadOwnerInbox();
    };
  });

  if($("ssrAiSend")) $("ssrAiSend").onclick = function(){ askAi(); };
  if($("ssrAiInput")) $("ssrAiInput").onkeydown = function(e){ if(e.key === "Enter") askAi(); };
  document.querySelectorAll(".ssr-ai-q").forEach(function(b){ b.onclick = function(){ askAi(b.dataset.aiq); }; });

  document.querySelectorAll("#ssrAiStars .ssr-ai-star").forEach(function(st){
    st.onclick = function(){
      fbRating = Number(st.dataset.st) || 5;
      document.querySelectorAll("#ssrAiStars .ssr-ai-star").forEach(function(x){
        x.classList.toggle("on", Number(x.dataset.st) <= fbRating);
      });
    };
  });

  if($("ssrFbSend")) $("ssrFbSend").onclick = async function(){
    var msg = ($("ssrFbMsg") && $("ssrFbMsg").value || "").trim();
    if(!msg){ toast("Please enter a short feedback message."); return; }
    var btn = $("ssrFbSend");
    btn.disabled = true; btn.textContent = "Sending...";
    try {
      var res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: $("ssrFbCat").value,
          rating: fbRating,
          message: msg,
          page: activePageName(),
          user_email: localStorage.getItem(EMAIL_KEY) || "anonymous"
        })
      });
      var rawText = await res.text();
      var data = {};
      try { data = JSON.parse(rawText); } catch(e){}
      if(res.ok && data.ok){
        $("ssrFbMsg").value = "";
        toast("Thanks! Your feedback was sent to the owner.");
      } else {
        toast("Feedback error (" + res.status + "): " + (data.error || "Check app.py deploy & Supabase SQL"));
      }
    } catch(e){
      toast("Network error sending feedback.");
    } finally {
      btn.disabled = false; btn.textContent = "Send Live Feedback";
    }
  };

  syncOwnerTab();
  }
  if(document.readyState === "loading"){ document.addEventListener("DOMContentLoaded", initSsrAiWidget); } else { initSsrAiWidget(); }
})();
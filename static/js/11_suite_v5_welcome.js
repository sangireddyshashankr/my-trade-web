(function(){
  "use strict";

  var WEL_I18N = {
    en: { t:"Welcome to Trackosh!", s:"Step 2 of 2 · Money Tracker & Monthly Report are always included.", b:"← Back to Language",
          r:[["Business & Billing","Billing + Money Tracker + Monthly Report"],["Stock Trading","Intraday + Position Calc + Money Tracker + Monthly Report"],["Personal Money Only","Money Tracker + Monthly Report"],["Use All Tools","Trading + Billing + Money Tracker + Monthly Report"]] },
    de: { t:"Willkommen bei Trackosh!", s:"Schritt 2 von 2 · Geld-Tracker & Monatsbericht sind immer dabei.", b:"← Zurück zur Sprache",
          r:[["Business & Abrechnung","Abrechnung + Geld-Tracker + Monatsbericht"],["Aktienhandel","Intraday + Rechner + Geld-Tracker + Monatsbericht"],["Nur persönliche Finanzen","Geld-Tracker + Monatsbericht"],["Alle Tools nutzen","Handel + Abrechnung + Geld-Tracker + Monatsbericht"]] },
    te: { t:"Trackosh కు స్వాగతం!", s:"దశ 2/2 · మనీ ట్రాకర్ & నెలవారీ నివేదిక ఎల్లప్పుడూ ఉంటాయి.", b:"← భాషను మార్చండి",
          r:[["బిజినెస్ & బిల్లింగ్","బిల్లింగ్ + మనీ ట్రాకర్ + నెలవారీ నివేదిక"],["స్టాక్ ట్రేడింగ్","ఇంట్రాడే + కాలిక్యులేటర్ + మనీ ట్రాకర్ + నివేదిక"],["వ్యక్తిగత డబ్బు మాత్రమే","మనీ ట్రాకర్ + నెలవారీ నివేదిక"],["అన్ని టూల్స్ వాడండి","ట్రేడింగ్ + బిల్లింగ్ + మనీ ట్రాకర్ + నివేదిక"]] },
    hi: { t:"Trackosh में आपका स्वागत है!", s:"चरण 2/2 · मनी ट्रैकर और मासिक रिपोर्ट हमेशा शामिल हैं।", b:"← भाषा बदलें",
          r:[["बिज़नेस और बिलिंग","बिलिंग + मनी ट्रैकर + मासिक रिपोर्ट"],["स्टॉक ट्रेडिंग","इंट्राडे + कैलकुलेटर + मनी ट्रैकर + रिपोर्ट"],["सिर्फ पर्सनल मनी","मनी ट्रैकर + मासिक रिपोर्ट"],["सभी टूल्स उपयोग करें","ट्रेडिंग + बिलिंग + मनी ट्रैकर + रिपोर्ट"]] },
    ta: { t:"Trackosh-க்கு வரவேற்கிறோம்!", s:"படி 2/2 · மணி டிராக்கர் & மாதாந்திர அறிக்கை எப்போதும் இருக்கும்.", b:"← மொழிக்கு திரும்பவும்",
          r:[["வணிகம் & பில்லிங்","பில்லிங் + மணி டிராக்கர் + அறிக்கை"],["பங்கு வர்த்தகம்","இன்ட்ராடே + கணிப்பான் + மணி டிராக்கர் + அறிக்கை"],["தனிப்பட்ட பணம் மட்டும்","மணி டிராக்கர் + மாதாந்திர அறிக்கை"],["அனைத்து கருவிகள்","வர்த்தகம் + பில்லிங் + மணி டிராக்கர் + அறிக்கை"]] },
    kn: { t:"Trackosh ಗೆ ಸ್ವಾಗತ!", s:"ಹಂತ 2/2 · ಮನಿ ಟ್ರ್ಯಾಕರ್ ಮತ್ತು ತಿಂಗಳ ವರದಿ ಯಾವಾಗಲೂ ಇರುತ್ತದೆ.", b:"← ಭಾಷೆಗೆ ಹಿಂತಿರುಗಿ",
          r:[["ಬಿಸಿನೆಸ್ & ಬಿಲ್ಲಿಂಗ್","ಬಿಲ್ಲಿಂಗ್ + ಮನಿ ಟ್ರ್ಯಾಕರ್ + ವರದಿ"],["ಸ್ಟಾಕ್ ಟ್ರೇಡಿಂಗ್","ಇಂಟ್ರಾಡೇ + ಕ್ಯಾಲ್ಕುಲೇಟರ್ + ಮನಿ ಟ್ರ್ಯಾಕರ್ + ವರದಿ"],["ವೈಯಕ್ತಿಕ ಹಣ ಮಾತ್ರ","ಮನಿ ಟ್ರ್ಯಾಕರ್ + ತಿಂಗಳ ವರದಿ"],["ಎಲ್ಲಾ ಟೂಲ್ಸ್ ಬಳಸಿ","ಟ್ರೇಡಿಂಗ್ + ಬಿಲ್ಲಿಂಗ್ + ಮನಿ ಟ್ರ್ಯಾಕರ್ + ವರದಿ"]] },
    ml: { t:"Trackosh-ലേക്ക് സ്വാഗതം!", s:"ഘട്ടം 2/2 · മണി ട്രാക്കറും റിപ്പോർട്ടും എപ്പോഴും ഉൾപ്പെടും.", b:"← ഭാഷ മാറ്റുക",
          r:[["ബിസിനസ് & ബില്ലിംഗ്","ബില്ലിംഗ് + മണി ട്രാക്കർ + റിപ്പോർട്ട്"],["സ്റ്റോക്ക് ട്രേഡിംഗ്","ഇൻട്രാഡേ + കാൽക്കുലേറ്റർ + മണി ട്രാക്കർ + റിപ്പോർട്ട്"],["വ്യക്തിഗത പണം മാത്രം","മണി ട്രാക്കർ + പ്രതിമാസ റിപ്പോർട്ട്"],["എല്ലാ ടൂളുകളും","ട്രേഡിംഗ് + ബില്ലിംഗ് + മണി ട്രാക്കർ + റിപ്പോർട്ട്"]] },
    mr: { t:"Trackosh मध्ये स्वागत आहे!", s:"टप्पा 2/2 · मनी ट्रॅकर आणि मासिक अहवाल नेहमी समाविಷ್ಟ आहेत.", b:"← भाषेकडे परत जा",
          r:[["बिझनेस आणि बिलिंग","बिलिंग + मनी ट्रॅकर + अहवाल"],["स्टॉक ट्रेडिंग","इंट्राडे + कॅल्क्युलेटर + मनी ट्रॅकर + अहवाल"],["फक्त वैयक्तिक पैसे","मनी ट्रॅकर + मासिक अहवाल"],["सर्व टूल्स वापरा","ट्रेडिंग + बिलिंग + मनी ट्रॅकर + अहवाल"]] }
  };

  var BILL_I18N = {
    en: { save:"Save Bill", pdf:"Print / PDF", th:"🧾 Thermal", wa:"Send on WhatsApp" },
    de: { save:"Rechnung speichern", pdf:"Drucken / PDF", th:"🧾 Bondruck", wa:"Per WhatsApp senden" },
    te: { save:"బిల్లు సేవ్", pdf:"ప్రింట్ / PDF", th:"🧾 థర్మల్", wa:"WhatsApp లో పంపు" },
    hi: { save:"बिल सेव करें", pdf:"प्रिंट / PDF", th:"🧾 थर्मल", wa:"WhatsApp पर भेजें" },
    ta: { save:"பில் சேமி", pdf:"அச்சு / PDF", th:"🧾 தெர்மல்", wa:"WhatsApp-ல் அனுப்பு" },
    kn: { save:"ಬಿಲ್ ಉಳಿಸಿ", pdf:"ಪ್ರಿಂಟ್ / PDF", th:"🧾 ಥರ್ಮಲ್", wa:"WhatsApp ನಲ್ಲಿ ಕಳುಹಿಸಿ" },
    ml: { save:"ബിൽ സേവ്", pdf:"പ്രിന്റ് / PDF", th:"🧾 തെർമൽ", wa:"WhatsApp-ൽ അയയ്ക്കുക" },
    mr: { save:"बिल सेव्ह करा", pdf:"प्रिंट / PDF", th:"🧾 थर्मल", wa:"WhatsApp वर पाठवा" }
  };

  function applyWelcomeStep2Lang(code){
    var d = WEL_I18N[code] || WEL_I18N.en;
    function setT(id, t){ var el = document.getElementById(id); if(el) el.textContent = t; }
    setT("tzW2Title", d.t);
    setT("tzW2Sub", d.s);
    setT("tzWelBackBtn", d.b);
    for(var i = 0; i < 4; i++){
      setT("tzW2RT" + (i + 1), d.r[i][0]);
      setT("tzW2RS" + (i + 1), d.r[i][1]);
    }
  }

  function applyBillLang(code){
    var d = BILL_I18N[code] || BILL_I18N.en;
    function setT(id, t){ var el = document.getElementById(id); if(el) el.textContent = t; }
    setT("saveInv", d.save);
    setT("previewInv", d.pdf);
    setT("tzThermalBtn", d.th);
    setT("waSendInv", d.wa);
  }

  // Wire Step 1 -> Step 2 sequential wizard
  var step1 = document.getElementById("tzWelStep1");
  var step2 = document.getElementById("tzWelStep2");
  var backBtn = document.getElementById("tzWelBackBtn");

  document.querySelectorAll("#tzWelLangGrid [data-wlang]").forEach(function(b){
    b.addEventListener("click", function(){
      var code = b.dataset.wlang;
      localStorage.setItem("tz_lang_v1", code);
      if(typeof window.tzPushCloudPrefs === "function") window.tzPushCloudPrefs();
      applyWelcomeStep2Lang(code);
      if(step1) step1.style.display = "none";
      if(step2) step2.style.display = "block";
    });
  });
  if(backBtn){
    backBtn.onclick = function(){
      if(step2) step2.style.display = "none";
      if(step1) step1.style.display = "block";
    };
  }
  window.tzApplyWelcomeStep2Lang = applyWelcomeStep2Lang;
  applyWelcomeStep2Lang(localStorage.getItem("tz_lang_v1") || "en");

  // Reopen welcome always starts at Step 1
  var reopen = document.getElementById("tzReopenWelcome");
  if(reopen){
    reopen.addEventListener("click", function(){
      if(step1) step1.style.display = "block";
      if(step2) step2.style.display = "none";
    });
  }

  // Business Billing stays in English (separate Bill Language selector removed per user request)
  applyBillLang("en");

  // Wire Custom Pre-Designed Bill Header / Template Upload
  var desFile = document.getElementById("bizDesignFile");
  var desPrev = document.getElementById("bizDesignPreview");
  var desRm = document.getElementById("removeBizDesign");
  function syncDesignPreview(){
    var img = localStorage.getItem("tz_bill_design_v1") || "";
    if(desPrev){ desPrev.src = img; desPrev.style.display = img ? "inline-block" : "none"; }
    if(desRm){ desRm.style.display = img ? "inline-block" : "none"; }
  }
  syncDesignPreview();
  if(desFile){
    desFile.onchange = function(){
      var f = desFile.files && desFile.files[0];
      if(!f) return;
      var reader = new FileReader();
      reader.onload = function(){
        try{
          localStorage.setItem("tz_bill_design_v1", String(reader.result));
          syncDesignPreview();
        }catch(e){
          alert("Image is too large. Please upload a smaller PNG/JPG (under ~2 MB).");
        }
      };
      reader.readAsDataURL(f);
    };
  }
  if(desRm){
    desRm.onclick = function(){
      localStorage.removeItem("tz_bill_design_v1");
      if(desFile) desFile.value = "";
      syncDesignPreview();
    };
  }
})();

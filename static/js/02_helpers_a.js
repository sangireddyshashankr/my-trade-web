(function(){
  var POLICIES = {
    privacy: {
      title: "Privacy Policy",
      body: "<p><strong>Trackosh</strong> respects your privacy.</p>"
        + "<p><strong>Data we collect:</strong> Your email address (for Google or email magic-link login) and the money entries, business profile, items catalog, and invoices you choose to save inside the app.</p>"
        + "<p><strong>What we never ask for:</strong> We never ask for your bank password, UPI PIN, ATM PIN, or card details inside the app. Payments are processed securely through Razorpay.</p>"
        + "<p><strong>How we use your data:</strong> Only to sync your account across devices, generate GST invoices, and send your monthly expenditure report email. We never sell or rent your data to third parties.</p>"
        + "<p><strong>Data deletion:</strong> Email <strong>tradezentrade@gmail.com</strong> anytime or open <a href=\"/delete-account\" target=\"_blank\" rel=\"noopener\" style=\"color:#38bdf8\">/delete-account</a> to request export or permanent deletion of your account data.</p>"
    },
    terms: {
      title: "Terms & Conditions",
      body: "<p>By using <strong>Trackosh</strong>, you agree to the following terms:</p>"
        + "<p><strong>Educational use only:</strong> Intraday stock scan outputs and historical backtests are provided strictly for educational and informational purposes. They are <strong>not</strong> SEBI-registered investment advice or guaranteed returns.</p>"
        + "<p><strong>Trial &amp; subscription:</strong> New users receive a 3-month free trial (90 days) of all features. Afterwards, <strong>Money Tracker</strong> remains free forever, while paid packs are <strong>Trackosh Trader (&#8377;149/year)</strong>, <strong>Trackosh Business (&#8377;299/year)</strong>, and <strong>Trackosh Pro (&#8377;399/year)</strong>.</p>"
        + "<p><strong>Fair use:</strong> Users are responsible for verifying GST rates and invoice details before sharing bills with customers.</p>"
    },
    refund: {
      title: "Refund & Cancellation Policy",
      body: "<p>Because every new user receives a full <strong>3-month free trial</strong> before paying, we encourage testing all features thoroughly before upgrading.</p>"
        + "<p><strong>Duplicate or failed payments:</strong> If money is deducted twice or a payment fails to activate your Premium plan, email <strong>tradezentrade@gmail.com</strong> within <strong>7 days</strong> with your payment reference ID. Verified duplicate charges are refunded within 5–7 business days via Razorpay to your original payment method.</p>"
        + "<p><strong>Cancellation:</strong> Annual Premium plans do not auto-renew unexpectedly. You may choose whether to renew at the end of your 12-month term.</p>"
    },
    contact: {
      title: "Contact Us",
      body: "<p>Need help with your account, billing activation, or feedback?</p>"
        + "<p><strong>Service:</strong> Trackosh<br>"
        + "<strong>Operated by:</strong> Sangireddy Shashank Reddy<br>"
        + "<strong>Email:</strong> tradezentrade@gmail.com<br>"
        + "<strong>Location:</strong> India<br>"
        + "<strong>Response time:</strong> Usually within 24–48 hours</p>"
    }
  };
  var modal = document.getElementById("policyModal");
  var tEl = document.getElementById("polTitle");
  var bEl = document.getElementById("polBody");
  document.querySelectorAll("[data-pol]").forEach(function(btn){
    btn.addEventListener("click", function(){
      var key = btn.getAttribute("data-pol");
      var item = POLICIES[key];
      if(!item) return;
      tEl.textContent = item.title;
      bEl.innerHTML = item.body;
      modal.style.display = "flex";
    });
  });
  var closeBtn = document.getElementById("polCloseBtn");
  if(closeBtn) closeBtn.addEventListener("click", function(){ modal.style.display = "none"; });
  if(modal) modal.addEventListener("click", function(e){ if(e.target === modal) modal.style.display = "none"; });
})();

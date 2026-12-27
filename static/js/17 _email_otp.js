// Trackosh 6-Digit Email OTP Sign-In (works free with Supabase Auth + Resend SMTP noreply@trackosh.in)
(function(){
  "use strict";

  function initEmailOtp(){
    var form = document.getElementById("emailForm");
    if(!form || document.getElementById("tzOtpBtn")) return;

    var btn = document.createElement("button");
    btn.type = "button";
    btn.id = "tzOtpBtn";
    btn.className = "ssr-btn-soft";
    btn.style.marginTop = "8px";
    btn.textContent = "Sign in with 6-digit Email OTP";

    var box = document.createElement("div");
    box.id = "tzOtpBox";
    box.style.cssText = "display:none;margin-top:10px;padding:12px;border-radius:12px;border:1px solid rgba(99,102,241,0.35);background:rgba(99,102,241,0.08)";
    box.innerHTML =
      '<div style="font-size:12px;font-weight:700;margin-bottom:6px">Enter 6-digit code sent to your email</div>'+
      '<div style="display:flex;gap:8px;align-items:center">'+
        '<input id="tzOtpCode" type="text" inputmode="numeric" maxlength="6" placeholder="123456" autocomplete="one-time-code" style="flex:1;letter-spacing:0.25em;font-weight:800;text-align:center;font-size:16px">'+
        '<button type="button" id="tzOtpVerifyBtn" class="ssr-btn-indigo" style="width:auto;margin:0;padding:10px 14px;white-space:nowrap">Verify</button>'+
      '</div>'+
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px">'+
        '<span id="tzOtpMsg" class="mu" style="font-size:11.5px"></span>'+
        '<button type="button" id="tzOtpResendBtn" class="auth-link" style="font-size:11.5px">Resend code</button>'+
      '</div>';

    form.appendChild(btn);
    form.appendChild(box);

    var curOtpEmail = "";
    function setMsg(txt, err){
      var el = document.getElementById("tzOtpMsg");
      if(!el) return;
      el.textContent = txt || "";
      el.style.color = err ? "#f87171" : "";
    }
    function setTopMsg(txt){
      var el = document.getElementById("emailMsg");
      if(el) el.textContent = txt || "";
    }

    async function sendOtp(){
      if(typeof sb === "undefined" || !sb){
        setTopMsg("Login service is unavailable. Please refresh.");
        return;
      }
      var inp = document.getElementById("userEmail");
      var email = (inp ? inp.value : "").trim().toLowerCase();
      if(!email || email.indexOf("@") === -1){
        setTopMsg("Enter your email address above first.");
        if(inp) inp.focus();
        return;
      }
      curOtpEmail = email;
      btn.disabled = true;
      setTopMsg("Sending 6-digit code to " + email + "...");
      try{
        var r = await sb.auth.signInWithOtp({
          email: email,
          options: { shouldCreateUser: true }
        });
        if(r && r.error){
          setTopMsg(r.error.message || "Could not send code.");
          return;
        }
        setTopMsg("");
        box.style.display = "block";
        setMsg("Code sent! Check inbox & spam.");
        var codeEl = document.getElementById("tzOtpCode");
        if(codeEl){ codeEl.value = ""; codeEl.focus(); }
      }catch(e){
        setTopMsg("Could not send code. Please try again.");
      }finally{
        btn.disabled = false;
      }
    }

    btn.onclick = sendOtp;
    document.getElementById("tzOtpResendBtn").onclick = sendOtp;

    document.getElementById("tzOtpVerifyBtn").onclick = async function(){
      var codeEl = document.getElementById("tzOtpCode");
      var token = (codeEl ? codeEl.value : "").replace(/\D/g, "").slice(0, 6);
      if(token.length !== 6){
        setMsg("Enter all 6 digits.", true);
        if(codeEl) codeEl.focus();
        return;
      }
      var vBtn = document.getElementById("tzOtpVerifyBtn");
      vBtn.disabled = true;
      setMsg("Checking code...");
      try{
        var r = await sb.auth.verifyOtp({
          email: curOtpEmail,
          token: token,
          type: "email"
        });
        if(r && r.error){
          setMsg(r.error.message || "Invalid or expired code.", true);
          return;
        }
        if(r && r.data && r.data.session && typeof handleSignedIn === "function"){
          box.style.display = "none";
          await handleSignedIn(r.data.session);
        } else {
          setMsg("Verified! Please wait a moment...");
        }
      }catch(e){
        setMsg("Could not verify code. Try again.", true);
      }finally{
        vBtn.disabled = false;
      }
    };
  }

  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", initEmailOtp);
  else initEmailOtp();
})();

(function(){
  var form = document.getElementById("contactForm");
  if(!form || !window.fetch) return;
  var status = form.querySelector(".form-status");
  var button = form.querySelector('button[type="submit"]');
  function say(key, ok){
    var el = form.querySelector('[data-msg="' + key + '"]');
    status.textContent = el ? el.textContent : "";
    status.className = "form-status" + (ok === true ? " ok" : ok === false ? " err" : "");
  }
  form.addEventListener("submit", function(e){
    e.preventDefault();
    var bad = false;
    form.querySelectorAll("[required]").forEach(function(f){
      var invalid = !f.value.trim() || (f.type === "email" && !f.checkValidity());
      f.setAttribute("aria-invalid", invalid ? "true" : "false");
      if(invalid) bad = true;
    });
    if(bad){ say("invalid", false); return; }
    button.disabled = true; say("sending");
    fetch(form.action, { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } })
      .then(function(r){ if(!r.ok) throw new Error(r.status); form.reset(); say("ok", true); })
      .catch(function(){ say("error", false); })
      .then(function(){ button.disabled = false; });
  });
})();

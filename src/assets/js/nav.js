(function(){
  var toggle = document.getElementById("navToggle");
  var panel = document.getElementById("mobilePanel");
  if(!toggle || !panel) return;
  function close(){
    panel.classList.remove("open");
    toggle.setAttribute("aria-expanded", "false");
    toggle.classList.remove("is-open");
    document.body.style.overflow = "";
  }
  toggle.addEventListener("click", function(){
    var open = panel.classList.toggle("open");
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    toggle.classList.toggle("is-open", open);
    document.body.style.overflow = open ? "hidden" : "";
  });
  panel.querySelectorAll("a").forEach(function(a){ a.addEventListener("click", close); });
})();

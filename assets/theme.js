/* Theme bootstrap, loaded synchronously in <head> before the stylesheet
   so the first paint is already in the right theme (no flash). External
   file only: the live CSP is script-src 'self' https://auth.productbyronee.me
   with no 'unsafe-inline', so the old inline bootstrap was blocked live
   and the page was stuck dark. Stored choice wins, otherwise the
   operating system preference. Storage key kept as roi-theme so an
   existing visitor's choice still applies. */
(function () {
  var stored = null;
  try { stored = localStorage.getItem("roi-theme"); } catch (e) { stored = null; }
  var theme = stored === "dark" || stored === "light"
    ? stored
    : window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  document.documentElement.dataset.theme = theme;

  function syncToggle() {
    var toggle = document.getElementById("themeBtn");
    if (!toggle) return;
    var dark = document.documentElement.dataset.theme === "dark";
    toggle.setAttribute("aria-pressed", dark ? "true" : "false");
    toggle.textContent = dark ? "Light theme" : "Dark theme";
  }
  document.addEventListener("DOMContentLoaded", function () {
    syncToggle();
    var toggle = document.getElementById("themeBtn");
    if (!toggle) return;
    toggle.addEventListener("click", function () {
      var next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem("roi-theme", next); } catch (e) { /* theme still applies */ }
      syncToggle();
    });
  });
})();

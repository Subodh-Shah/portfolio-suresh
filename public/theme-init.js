// Apply the stored (or system) theme before first paint to prevent a flash.
(function () {
  var dark = Boolean(
    window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches,
  );
  try {
    var stored = localStorage.getItem("theme");
    if (stored === "dark") dark = true;
    else if (stored === "light") dark = false;
  } catch (error) {
    // Private mode can block storage; keep the system preference.
  }
  var root = document.documentElement;
  root.classList.toggle("dark", dark);
  root.style.colorScheme = dark ? "dark" : "light";
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", dark ? "#09090b" : "#ffffff");
})();

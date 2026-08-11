/**
 * Inline script run before React hydrates to prevent a flash of the wrong theme.
 * Reads localStorage("qu-theme") (values: "light" | "dark" | "system" | null).
 * An explicit "light"/"dark" wins; otherwise (including "system" or no value)
 * it follows the OS via prefers-color-scheme. Keeps <html> in sync before paint.
 */
export const THEME_SCRIPT = `
(function () {
  try {
    var stored = localStorage.getItem("qu-theme");
    var sys = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    var resolved = stored === "dark" || stored === "light" ? stored : sys;
    var d = document.documentElement;
    if (resolved === "dark") {
      d.classList.add("dark");
    } else {
      d.classList.remove("dark");
    }
    d.setAttribute("data-theme", resolved);
    d.style.colorScheme = resolved;
  } catch (e) {}
})();
`;


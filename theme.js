// Runs in <head> before the stylesheets so SSR and the editor use the same palette.
(() => {
  const key = "aonwiki-theme";
  const media = window.matchMedia?.("(prefers-color-scheme: dark)");
  const root = document.documentElement;
  const colorScheme = document.querySelector('meta[name="color-scheme"]');
  const themeColor = document.querySelector('meta[name="theme-color"]');
  let preference = "system";
  let picker;

  function apply(value) {
    preference = value === "light" || value === "dark" ? value : "system";
    const dark = preference === "system" ? Boolean(media?.matches) : preference === "dark";
    const theme = dark ? "dark" : "light";
    root.dataset.theme = theme;
    // The NamuMark renderer uses this class for paired light/dark images.
    root.classList.toggle("theseed-dark-mode", dark);
    colorScheme.content = theme;
    themeColor.content = dark ? "#000000" : "#1764d6";
    if (picker) picker.querySelector(`input[value="${preference}"]`).checked = true;
  }

  let stored;
  try { stored = localStorage.getItem(key); } catch { /* Storage can be disabled. */ }
  apply(stored);
  media?.addEventListener("change", () => {
    if (preference === "system") apply(preference);
  });
  window.addEventListener("storage", event => {
    if (event.key === key || event.key === null) apply(event.newValue);
  });
  document.addEventListener("DOMContentLoaded", () => {
    picker = document.getElementById("theme-picker");
    if (!picker) return;
    picker.querySelector(`input[value="${preference}"]`).checked = true;
    picker.addEventListener("change", event => {
      apply(event.target.value);
      try { localStorage.setItem(key, preference); } catch { /* Keep the session choice. */ }
    });
    // Let the native radio group handle arrows without navigating the account menu.
    picker.addEventListener("keydown", event => {
      if (["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) event.stopPropagation();
    });
  });
})();

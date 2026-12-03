// Presentation preference only; modules never read each other's database.
export function applyAppearance({ theme = "light", size = "normal" } = {}) {
  const value = {
    theme: theme === "dark" ? "dark" : "light",
    size: size === "large" ? "large" : "normal",
  };
  document.body.dataset.theme = value.theme;
  document.body.dataset.size = value.size;
  try {
    localStorage.setItem("sb-appearance", JSON.stringify(value));
  } catch {
    /* Appearance still applies for this session. */
  }
}
export function restoreAppearance() {
  try {
    applyAppearance(JSON.parse(localStorage.getItem("sb-appearance")) || {});
  } catch {
    applyAppearance();
  }
}

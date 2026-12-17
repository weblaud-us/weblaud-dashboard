export type ThemeChoice = "system" | "light" | "dark";
export const storageKey = "wl-dashboard-theme";

export function parseChoice(value: unknown): ThemeChoice {
  return value === "light" || value === "dark" ? value : "system";
}

export function resolveTheme(choice: ThemeChoice, prefersDark: boolean) {
  return choice === "system" ? (prefersDark ? "dark" : "light") : choice;
}

export function readChoice() {
  try {
    return parseChoice(localStorage.getItem(storageKey));
  } catch {
    return "system";
  }
}

// Run before the first paint of a signed-in document. The same attribute
// scopes tokens for the page and for Radix content mounted under body.
export const themeBootstrap = `(function(){
  var t;
  try { t=localStorage.getItem("${storageKey}") } catch(e) {}
  if(t!=="dark" && t!=="light") t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";
  document.documentElement.dataset.theme=t;
})()`;

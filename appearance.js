(() => {
  const root = document.documentElement;
  const system = matchMedia("(prefers-color-scheme: dark)");
  let mode = "auto", tint = 45;
  try {
    mode = localStorage.getItem("mode") || mode;
    tint = Number(localStorage.getItem("glass") ?? tint);
  } catch { /* Storage may be disabled. */ }
  function apply() {
    const dark = mode === "auto" ? system.matches : mode === "dark";
    root.dataset.theme = dark ? "dark" : "light";
    root.style.setProperty("--density", tint / 100);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0b1422" : "#f4f7fb");
  }
  apply();
  system.addEventListener("change", apply);
  document.addEventListener("DOMContentLoaded", () => {
    const select = document.querySelector("#mode");
    if (!select) return;
    const slider = document.querySelector("#tint");
    select.value = mode;
    slider.value = tint;
    function save() {
      mode = select.value;
      tint = slider.valueAsNumber;
      apply();
      try {
        localStorage.setItem("mode", mode);
        localStorage.setItem("glass", tint);
      } catch { /* Keep the in-memory preference. */ }
    }
    select.addEventListener("change", save);
    slider.addEventListener("input", save);
  });
})();

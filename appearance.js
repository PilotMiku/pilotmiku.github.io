(() => {
  const root = document.documentElement;
  const system = matchMedia("(prefers-color-scheme: dark)");
  let darkCovers = [];
  let mode = "auto", tint = 45;
  try {
    mode = localStorage.getItem("mode") || mode;
    tint = Number(localStorage.getItem("glass") ?? tint);
  } catch { /* Storage may be disabled. */ }
  function apply() {
    const dark = mode === "auto" ? system.matches : mode === "dark";
    root.dataset.theme = dark ? "dark" : "light";
    // Keep responsive image selection native even when overriding the system theme.
    const media = mode === "auto" ? system.media : dark ? "all" : "not all";
    for (const source of darkCovers) {
      if (source.media !== media) source.media = media;
    }
    root.style.setProperty("--density", tint / 100);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0b1422" : "#f4f7fb");
  }
  apply();
  system.addEventListener("change", apply);
  document.addEventListener("DOMContentLoaded", () => {
    darkCovers = document.querySelectorAll('.project-cover source[media="(prefers-color-scheme: dark)"]');
    apply();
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
    select.addEventListener("change", () => {
      if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) {
        save();
        return;
      }
      const bounds = select.getBoundingClientRect();
      const x = bounds.left + bounds.width / 2;
      const y = bounds.top + bounds.height / 2;
      const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      const transition = document.startViewTransition(save);
      transition.ready.then(() => {
        root.animate({
          clipPath: [0, radius].map(r => `circle(${r}px at ${x}px ${y}px)`)
        }, { duration: 780, easing: "cubic-bezier(.3,.02,.14,1)", pseudoElement: "::view-transition-new(root)" });
      }).catch(() => { /* A newer theme change can skip the transition. */ });
    });
    slider.addEventListener("input", save);
  });
})();

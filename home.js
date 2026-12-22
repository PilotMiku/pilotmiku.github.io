(() => {
  const get = id => document.getElementById(id);
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const line = get("line");
  const phrases = [line.textContent, "编程 / Development", "光学 / Optics"];
  let current = 0;
  setInterval(() => {
    if (document.hidden || motion.matches || line.getBoundingClientRect().bottom < 0) return;
    current = (current + 1) % phrases.length;
    line.textContent = phrases[current];
    line.animate([{ opacity: 0, transform: "translateY(16px) skewX(-14deg)" }, { opacity: 1, transform: "none" }], { duration: 550, easing: "cubic-bezier(.16,1,.3,1)" });
  }, 4800);

  const photos = window.PHOTO_GALLERY;
  const filters = get("filters");
  const thumbnails = get("photo-thumbnails");
  const category = photo => photo.category || "其他";
  for (const group of ["全部", ...new Set(photos.map(category))]) {
    const matches = photo => group === "全部" || category(photo) === group;
    const button = document.createElement("button");
    button.textContent = group + " " + photos.filter(matches).length;
    button.setAttribute("aria-pressed", group === "全部");
    button.onclick = () => {
      for (const item of filters.children) item.setAttribute("aria-pressed", item === button);
      photos.forEach((photo, i) => { thumbnails.children[i].hidden = !matches(photo); });
    };
    filters.append(button);
  }

  async function copy(button, text) {
    const original = button.dataset.label ||= button.textContent;
    try {
      await navigator.clipboard.writeText(text);
      button.textContent = "已复制";
      setTimeout(() => { button.textContent = original; }, 1800);
    } catch {
      window.prompt("请手动复制", text);
    }
  }
  get("copy-email").onclick = event => copy(event.currentTarget, get("email-text").textContent);
  get("share").onclick = event => {
    const url = new URL(location.href);
    url.search = "";
    url.searchParams.set("photo", get("photo-lightbox").dataset.photo);
    url.hash = "interests";
    copy(event.currentTarget, url.href);
  };

  const header = get("site-header");
  const links = [...get("site-nav").children];
  const sections = links.map(link => document.querySelector(link.hash));
  const progress = header.querySelector(".appearance");
  const timeline = document.querySelector(".timeline");
  function markSection() {
    const index = sections.findLastIndex(section => section.getBoundingClientRect().top <= innerHeight * .36);
    const distance = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const atBottom = scrollY >= distance - 3;
    const bounds = timeline.getBoundingClientRect();
    const fraction = Math.min(1, Math.max(0, (innerHeight * .75 - bounds.top) / bounds.height));
    const read = atBottom ? 1 : Math.max(0, scrollY / distance);
    progress.style.setProperty("--read", read * 360 + "deg");
    timeline.style.setProperty("--path", motion.matches ? 1 : fraction);
    links.forEach((link, i) => {
      if (i === (atBottom ? links.length - 1 : index)) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  }
  addEventListener("scroll", markSection, { passive: true });
  addEventListener("resize", markSection);
  motion.addEventListener("change", markSection);
  new ResizeObserver(markSection).observe(document.body);
  markSection();
  for (const glass of [header, document.querySelector(".gallery-controls")]) {
    glass.addEventListener("pointermove", event => {
      if (motion.matches) return;
      const rect = glass.getBoundingClientRect();
      glass.style.setProperty("--shine", (event.clientX - rect.left) + "px");
    });
    glass.addEventListener("pointerleave", () => glass.style.removeProperty("--shine"));
  }
})();

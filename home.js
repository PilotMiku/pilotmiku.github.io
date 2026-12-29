(() => {
  const get = id => document.getElementById(id);
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  for (const image of document.querySelectorAll(".project-cover img[data-fallback]")) {
    function useFallback() {
      image.removeAttribute("srcset");
      image.removeAttribute("sizes");
      image.src = image.dataset.fallback;
      image.alt = image.closest("a").getAttribute("aria-label");
    }
    // WebKit can report complete before a lazy image has a selected source.
    if (image.currentSrc && image.complete && !image.naturalWidth) useFallback();
    else image.addEventListener("error", useFallback, { once: true });
  }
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
  let currentSection;
  function markSection() {
    const index = sections.findLastIndex(section => section.getBoundingClientRect().top <= innerHeight * .36);
    const distance = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const atBottom = scrollY >= distance - 3;
    const bounds = timeline.getBoundingClientRect();
    const fraction = Math.min(1, Math.max(0, (innerHeight * .75 - bounds.top) / bounds.height));
    const read = atBottom ? 1 : Math.max(0, scrollY / distance);
    progress.style.setProperty("--read", read * 360 + "deg");
    timeline.style.setProperty("--path", motion.matches ? 1 : fraction);
    const active = atBottom ? links.at(-1) : links[index];
    if (active !== currentSection) {
      currentSection?.removeAttribute("aria-current");
      active?.setAttribute("aria-current", "location");
      currentSection = active;
    }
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

// Hold a mobile tab to slide the glass indicator between sections.
(() => {
  const nav = document.getElementById("site-nav");
  const tabs = [...nav.querySelectorAll("a")];
  const mobile = matchMedia("(max-width: 700px)");
  let press, timer, suppressUntil = 0;

  function preview(x, y) {
    const rect = nav.getBoundingClientRect();
    const width = rect.width / tabs.length;
    const outside = y < rect.top - 46 || y > rect.bottom + 28 ||
      x < rect.left - 20 || x > rect.right + 10;
    const center = Math.max(width / 2, Math.min(rect.width - width / 2, x - rect.left));
    press.target = outside ? null : tabs[Math.floor(center / width)];
    nav.style.setProperty("--lens-x", center - width / 2 + "px");
    nav.style.setProperty("--lens-width", width + "px");
    nav.classList.toggle("outside", outside);
    for (const tab of tabs) tab.classList.toggle("preview", tab === press.target);
  }

  function reset() {
    if (!press) return;
    clearTimeout(timer);
    const { id, active } = press;
    press = null;
    if (active) suppressUntil = performance.now() + 550;
    if (nav.hasPointerCapture(id)) nav.releasePointerCapture(id);
    nav.classList.remove("sliding", "outside");
    for (const tab of tabs) tab.classList.remove("preview");
  }

  nav.addEventListener("pointerdown", event => {
    if (!mobile.matches || !event.isPrimary || event.button !== 0 || !event.target.closest("a")) return;
    reset();
    suppressUntil = 0;
    press = { id: event.pointerId, x: event.clientX, y: event.clientY };
    timer = setTimeout(() => {
      press.active = true;
      nav.setPointerCapture(press.id);
      preview(press.x, press.y);
      nav.classList.add("sliding");
    }, 320);
  });
  nav.addEventListener("pointermove", event => {
    if (event.pointerId !== press?.id) return;
    if (press.active) preview(event.clientX, event.clientY);
    else if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > 10) {
      suppressUntil = performance.now() + 550;
      reset();
    }
  });
  nav.addEventListener("pointerup", event => {
    if (event.pointerId !== press?.id) return;
    if (press.active) preview(event.clientX, event.clientY);
    const target = press.target;
    reset();
    target?.click();
  });
  nav.addEventListener("click", event => {
    if (event.detail && performance.now() < suppressUntil) event.preventDefault();
  }, true);
  nav.addEventListener("contextmenu", event => {
    if (mobile.matches && press) event.preventDefault();
  });
  nav.addEventListener("dragstart", event => {
    if (mobile.matches) event.preventDefault();
  });
  nav.addEventListener("pointerleave", () => { if (!press?.active) reset(); });
  nav.addEventListener("pointercancel", reset);
  nav.addEventListener("lostpointercapture", event => {
    // Touch capture moves from the pressed link to the nav on long press.
    if (event.pointerId === press?.id && !nav.hasPointerCapture(event.pointerId)) reset();
  });
  window.addEventListener("blur", reset);
  window.addEventListener("resize", reset);
  document.addEventListener("visibilitychange", reset);
})();

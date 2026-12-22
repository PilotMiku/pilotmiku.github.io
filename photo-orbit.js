window.createPhotoOrbit = ({ photos, variant, schedule, openLightbox, showPhoto, current, busy }) => {
  const stage = document.getElementById("photo-orbit");
  const classic = document.querySelector(".gallery-stage");
  const toggle = document.getElementById("orbit-mode");
  const help = document.getElementById("gallery-help");
  const originalHelp = help.textContent;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const count = photos.length;
  const cards = [];
  let position = 0, frame, drag, ignoreClick = 0;
  const wrap = i => ((i % count) + count) % count;

  // Project the ring onto an ellipse. Near cards fan out faster than distant ones.
  function paint(value) {
    position = value;
    const front = wrap(Math.round(value));
    cards.forEach((card, i) => {
      const angle = (i - value) * 2 * Math.PI / count;
      const z = Math.cos(angle), side = Math.sin(angle);
      const depth = (z + 1) / 2;
      const scale = .25 + .33 * depth + .42 * depth ** 36;
      card.style.left = (50 + 34 * side / (1 - .51 * z)) + "%";
      card.style.top = (14 + 49 * depth) + "%";
      card.style.zIndex = Math.round(depth * 1000);
      card.firstChild.style.opacity = .5 + .5 * depth;
      card.style.transform = `translate(-50%,-50%) perspective(650px) rotateY(${-side * 48}deg) rotateZ(${side * 9}deg) scale(${scale})`;
      card.toggleAttribute("data-front", i === front);
    });
  }
  function select(index, instant = false) {
    if (stage.hidden) return;
    cancelAnimationFrame(frame);
    const start = position;
    const distance = wrap(index - start + count / 2) - count / 2;
    const focused = stage.contains(document.activeElement);
    cards.forEach((card,i) => {
      card.tabIndex = i === index ? 0 : -1;
      card.setAttribute("aria-current", i === index ? "true" : "false");
      const src = variant(photos[i], i === index ? 800 : 320);
      if (card.firstChild.getAttribute("src") !== src) card.firstChild.src = src;
    });
    if (focused) cards[index].focus({ preventScroll: true });
    if (instant || motion.matches || Math.abs(distance) < .01) return paint(index);
    const begin = performance.now();
    const duration = Math.min(1150, 460 + Math.abs(distance) * 85);
    function spin(now) {
      const t = Math.min(1, (now - begin) / duration);
      paint(start + distance * (1 - (1 - t) ** 4));
      if (t < 1) frame = requestAnimationFrame(spin);
    }
    frame = requestAnimationFrame(spin);
  }
  function build() {
    photos.forEach((photo,i) => {
      const card = document.createElement("button");
      card.type = "button";
      card.setAttribute("aria-label", photo.title);
      const image = new Image();
      image.alt = photo.alt;
      image.draggable = false;
      image.decoding = "async";
      card.append(image);
      card.onclick = event => {
        if (busy() || (event.detail && performance.now() < ignoreClick)) return;
        if (i === current()) openLightbox();
        else void showPhoto(i, true, false);
      };
      stage.append(card);
      cards.push(card);
    });
  }
  toggle.hidden = false;
  toggle.onclick = () => {
    const enabled = stage.hidden;
    if (!cards.length) build();
    cancelAnimationFrame(frame);
    drag = null;
    stage.hidden = !enabled;
    classic.hidden = enabled;
    toggle.setAttribute("aria-pressed", String(enabled));
    help.textContent = enabled ? "横向拖动星轨，或点一张照片转到正面。点正面的照片看大图。" : originalHelp;
    if (enabled) {
      select(current(), true);
      if (stage.getBoundingClientRect().bottom > innerHeight - 80) {
        toggle.closest("section").scrollIntoView({ block: "start", behavior: motion.matches ? "instant" : "smooth" });
      }
      if (!motion.matches) stage.animate([
        { clipPath: "circle(4%)", opacity: .2 },
        { clipPath: "circle(75%)", opacity: 1 }
      ], {duration: 640, easing: "cubic-bezier(.2,.75,.2,1)"});
    }
    schedule();
  };
  stage.addEventListener("pointerdown", e => {
    if (!e.isPrimary || e.button !== 0 || busy()) return;
    drag = { id: e.pointerId, x: e.clientX, last: e.clientX, time: e.timeStamp, speed: 0 };
    schedule();
  });
  stage.addEventListener("pointermove", e => {
    if (drag?.id !== e.pointerId) return;
    if (!drag.moved) {
      if (Math.abs(e.clientX - drag.x) < 7) return;
      stage.setPointerCapture(e.pointerId);
      cancelAnimationFrame(frame);
      drag.start = position;
      drag.moved = true;
    }
    const unit = Math.max(52, stage.clientWidth * .15);
    drag.speed = (drag.last - e.clientX) / unit / Math.max(8, e.timeStamp - drag.time);
    drag.last = e.clientX;
    drag.time = e.timeStamp;
    paint(drag.start + (drag.x - e.clientX) / unit);
  });
  async function release(e) {
    if (drag?.id !== e.pointerId) return;
    const { speed, time, moved } = drag;
    drag = null;
    schedule();
    if (!moved) return;
    ignoreClick = performance.now() + 300;
    if (e.type !== "pointerup") return select(current());
    const inertia = !motion.matches && e.timeStamp - time < 85 ? Math.max(-3, Math.min(3, speed * 145)) : 0;
    const target = wrap(Math.round(position + inertia));
    if (target !== current()) {
      await showPhoto(target, true, false);
      if (current() === target) return;
    }
    if (!drag) select(current());
  }
  for (const event of ["pointerup","pointercancel","lostpointercapture"]) stage.addEventListener(event, release);
  stage.addEventListener("pointerleave", e => {
    if (drag && !drag.moved) void release(e);
  });
  motion.addEventListener("change", () => select(current(), true));
  return { select, get enabled() { return !stage.hidden; }, get dragging() { return !!drag; } };
};

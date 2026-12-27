window.createPhotoOrbit = ({ photos, variant, schedule, openLightbox, showPhoto, current, busy }) => {
  const stage = document.getElementById("photo-orbit");
  const classic = document.querySelector(".gallery-stage");
  const toggle = document.getElementById("orbit-mode");
  const help = document.getElementById("gallery-help");
  const originalHelp = help.textContent;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const narrow = matchMedia("(max-width: 700px)");
  const count = photos.length;
  const cards = [];
  let position = 0, frame, drag, ignoreClick = 0;
  let bank = 0, lift = 0, sweep = 0, arrival;
  const wrap = i => ((i % count) + count) % count;

  // Separate the two nearest photos before they exchange depth. The incoming
  // one rises above the outgoing one, even when the rotation reverses.
  function paint(value, tilt = 0, bounce = 0, light = 0) {
    position = value;
    bank = tilt;
    lift = bounce;
    sweep = light;
    stage.style.setProperty("--sweep", (value * 360 / count + sweep) + "deg");
    const front = wrap(Math.round(value));
    cards.forEach((card, i) => {
      const angle = (i - value) * 2 * Math.PI / count;
      const z = Math.cos(angle), side = Math.sin(angle);
      const depth = (z + 1) / 2;
      const near = depth ** 20;
      const fan = Math.tanh(8 * side) * near;
      const rise = bank * fan;
      const spread = (narrow.matches ? 17 : 10) * Math.abs(bank) * fan;
      const scale = .25 + .33 * depth + (.42 + lift * .065) * depth ** 36 - .11 * Math.abs(bank) * near;
      card.style.left = (50 + 34 * side / (1 - .51 * z) + spread) + "%";
      card.style.top = (14 + 49 * depth - 9 * rise - 2 * lift * near) + "%";
      card.style.zIndex = Math.round(depth * 1000);
      card.firstChild.style.opacity = .5 + .5 * depth;
      const yaw = -side * 48 - 23 * fan * Math.abs(bank);
      const roll = side * 9 + 7 * bank * near;
      card.style.transform = `translate(-50%,-50%) perspective(650px) rotateY(${yaw}deg) rotateX(${rise * 12}deg) rotateZ(${roll}deg) scale(${scale})`;
      card.toggleAttribute("data-front", i === front);
    });
  }
  function stop() {
    cancelAnimationFrame(frame);
    arrival?.removeAttribute("data-arriving");
    arrival = null;
  }
  function settle(index) {
    stop();
    paint(index);
    // Retain the sharp outgoing image until it is safely behind the new one.
    cards.forEach((card, i) => {
      if (i !== index) setSource(i, 320);
    });
  }
  function setSource(i, width) {
    const image = cards[i].firstChild;
    const src = variant(photos[i], width);
    if (image.getAttribute("src") !== src) image.src = src;
  }
  function select(index, instant = false) {
    if (stage.hidden) return;
    stop();
    const start = position;
    const distance = wrap(index - start + count / 2) - count / 2;
    const focused = stage.contains(document.activeElement);
    cards.forEach((card,i) => {
      card.tabIndex = i === index ? 0 : -1;
      card.setAttribute("aria-current", i === index ? "true" : "false");
    });
    setSource(index, 800);
    if (focused) cards[index].focus({ preventScroll: true });
    if (instant || motion.matches || Math.abs(distance) < .01) return settle(index);
    const begin = performance.now();
    const duration = Math.min(1350, 490 + 360 * Math.sqrt(Math.abs(distance)));
    const strength = Math.max(-1, Math.min(1, distance));
    // Keep the intermediate photos on a flatter path during a long jump.
    const arc = strength / Math.max(1, Math.abs(distance) / 2);
    const initialBank = bank, initialLift = lift, initialSweep = sweep;
    // The four light arcs repeat every quarter turn. Finish on that boundary
    // so that resetting the extra rotation leaves the ring in the same place.
    const endSweep = 90 * Math.round(initialSweep / 90 + strength);
    arrival = cards[index];
    arrival.style.setProperty("--flight-time", duration + "ms");
    arrival.setAttribute("data-arriving", "");
    function spin(now) {
      const t = Math.max(0, (now - begin) / duration);
      if (t >= 1) return settle(index);
      const u = Math.min(1, t / .85);
      const progress = u * u * (3 - 2 * u);
      const blend = Math.max(0, 1 - t * 3);
      const turn = arc * Math.sin(Math.PI * progress);
      const rebound = Math.sin(Math.PI * Math.max(0, (t - .62) / .38)) ** 2;
      paint(start + distance * progress,
        initialBank * blend + turn,
        initialLift * blend + rebound * Math.abs(strength),
        initialSweep + (endSweep - initialSweep) * progress);
      frame = requestAnimationFrame(spin);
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
    stop();
    stage.getAnimations().forEach(animation => animation.cancel());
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
      stop();
      drag.start = position;
      drag.bank = bank;
      drag.lift = lift;
      drag.sweep = sweep;
      drag.moved = true;
    }
    const unit = Math.max(52, stage.clientWidth * .15);
    drag.speed = (drag.last - e.clientX) / unit / Math.max(8, e.timeStamp - drag.time);
    drag.last = e.clientX;
    drag.time = e.timeStamp;
    const delta = (drag.x - e.clientX) / unit;
    const blend = Math.max(0, 1 - Math.abs(delta) * 2);
    paint(drag.start + delta, drag.bank * blend, drag.lift * blend, drag.sweep);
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
  motion.addEventListener("change", () => {
    stage.getAnimations().forEach(animation => animation.cancel());
    select(current(), true);
  });
  return { select, get enabled() { return !stage.hidden; }, get dragging() { return !!drag; } };
};

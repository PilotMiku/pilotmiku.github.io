(() => {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const easing = "cubic-bezier(.16,1,.3,1)";
  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const el = entry.target;
      reveal.unobserve(el);
      if (motion.matches) continue;
      const delay = el.matches(".project-list li") ? [...el.parentNode.children].indexOf(el) * 95 : 0;
      el.animate([
        { opacity: 0, transform: "perspective(900px) translateY(55px) rotateX(-12deg)" },
        { opacity: 1, transform: "none" }
      ], { duration: 830, delay, fill: "backwards", easing });
    }
  });
  document.querySelectorAll(".project-list li, .section h2, .timeline li").forEach(el => reveal.observe(el));

  for (const card of document.querySelectorAll(".field-note, .project-card")) {
    const area = card.parentElement;
    area.addEventListener("pointermove", event => {
      if (motion.matches || event.pointerType !== "mouse") return;
      const rect = area.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;
      card.style.setProperty("--tilt", "rotateX(" + (0.5 - y) * 14 + "deg) rotateY(" + (x - 0.5) * 18 + "deg)");
      card.style.setProperty("--glint", x * 100 + "% " + y * 100 + "%");
    });
    area.addEventListener("pointerleave", () => {
      card.style.removeProperty("--tilt");
      card.style.removeProperty("--glint");
    });
  }

  const stage = document.querySelector(".quote-stage");
  const quotes = [...stage.querySelectorAll(".quotes a")];
  const controls = stage.querySelector(".quote-controls");
  const canvas = document.querySelector("#particles");
  const ctx = canvas.getContext("2d");
  let selected = 0, visible = false, frame = 0, angle = 0, lastTime = 0;
  let pointer = 0;
  const { sin, cos, PI } = Math;
  // Corresponding points on a torus, wave, sphere and twisted ribbon.
  const points = Array.from({ length: 2400 }, (_, i) => {
    const u = (i % 80) * PI / 40;
    const v = Math.floor(i / 80) * PI / 15;
    const r = .74 + .25 * cos(v);
    const t = (v / PI - 1) * .38;
    const shapes = [
      [r * cos(u), r * sin(u), .25 * sin(v)],
      [u / PI - 1, .28 * sin(2 * u + v) + t, .75 * cos(v)],
      [cos(u) * sin(v / 2), sin(u) * sin(v / 2), cos(v / 2)],
      [(.72 + t * cos(1.5 * u)) * cos(u), (.72 + t * cos(1.5 * u)) * sin(u), t * sin(1.5 * u)]
    ];
    return { shapes, pos: [...shapes[0]] };
  });
  function draw(time) {
    frame = 0;
    const dt = Math.min(50, time - lastTime);
    lastTime = time;
    if (!motion.matches) angle += dt * .00045;
    const blend = motion.matches ? 1 : 1 - Math.exp(-dt / 135);
    const size = canvas.width;
    const a = angle + pointer;
    const c = cos(a), s = sin(a);
    ctx.clearRect(0, 0, size, size);
    for (const { shapes, pos } of points) {
      for (let j = 0; j < 3; j++) pos[j] += (shapes[selected][j] - pos[j]) * blend;
      const [x,y,z] = pos;
      const X = c*x - s*z, Z = s*x + c*z;
      const Y = .8*y - .6*Z, depth = .6*y + .8*Z;
      const scale = size * .41 / (1 - .21 * depth);
      const dot = size * (.004 + depth * .002);
      ctx.fillStyle = depth > .4 ? "#affaff" : depth > -.2 ? "#42b5ff" : "#4266ee";
      ctx.globalAlpha = .64 + depth * .32;
      ctx.fillRect(size/2 + scale*X, size/2 + scale*Y, dot, dot);
    }
    if (visible && !motion.matches && !document.hidden) frame = requestAnimationFrame(draw);
  }
  function refresh() {
    cancelAnimationFrame(frame);
    if (visible && !document.hidden && ctx) frame = requestAnimationFrame(draw);
  }
  new ResizeObserver(() => {
    canvas.width = canvas.height = Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2));
    refresh();
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    refresh();
  }).observe(stage);
  motion.addEventListener("change", refresh);
  document.addEventListener("visibilitychange", refresh);
  stage.addEventListener("pointermove", event => {
    if (!motion.matches) pointer = (event.clientX / innerWidth - .5) * .8;
  });
  function select(direction) {
    selected = (selected + direction + quotes.length) % quotes.length;
    quotes.forEach((quote, i) => { quote.hidden = i !== selected; });
    controls.querySelector("output").textContent = [selected + 1, quotes.length].map(n => String(n).padStart(2,"0")).join(" / ");
    if (!motion.matches && direction) {
      quotes[selected].animate([
        { transform: "translateX(" + direction * 65 + "px)", opacity: 0, filter: "blur(12px)" },
        { transform: "none", opacity: 1, filter: "blur(0)" }
      ], { duration: 550, easing });
    }
    refresh();
  }
  controls.hidden = false;
  controls.firstElementChild.onclick = () => select(-1);
  controls.lastElementChild.onclick = () => select(1);
  select(0);
})();

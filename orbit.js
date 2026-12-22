(() => {
  const hero = document.querySelector(".hero");
  const portrait = hero.querySelector(".field-note");
  const canvas = document.getElementById("ribbons");
  const ctx = canvas.getContext("2d");
  const button = hero.querySelector(".ignite");
  const effects = document.getElementById("effects");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const { sin, cos, PI } = Math;
  const pulses = [];
  let width, height, cx, cy, radius, gradient;
  let frame, last = 0, phase = 0, kick = -Infinity, active = false;
  let aimX = 0, aimY = 0, x = 0, y = 0;
  try { effects.checked = localStorage.getItem("orbits") !== "off"; } catch {}
  const stars = Array.from({length: 110}, (_, i) => ({
    theta: i * 2.39996, offset: (i * .61803) % 1, speed: .04 + (i % 13) * .005,
    tint: ["#268dff","#40dae8","#9368ff","#0071fa"][i % 4]
  }));
  function measure() {
    const ratio = Math.min(devicePixelRatio, 1.6);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    cx = portrait.offsetLeft + portrait.offsetWidth / 2 + (width - hero.offsetWidth) / 2;
    cy = portrait.offsetTop + portrait.offsetHeight / 2 - canvas.parentElement.offsetTop;
    radius = portrait.offsetWidth / 2;
    gradient = ctx.createLinearGradient(0,0,width,0);
    ["#2776ff","#22d7ff","#346aff","#9154ff","#20ecff"].forEach((color,i) => gradient.addColorStop(i / 4, color));
    refresh();
  }
  // Snapshot each ray at launch. Its tail follows the same radial trajectory.
  function distanceAt(time, speed) {
    const t = Math.min(1, Math.max(0, time));
    return speed * (1 - (1 - t) ** 3 * (1 + 3 * t));
  }
  function drawPulse(now, pulse) {
    for (const ray of pulse.rays) {
      const t = (now - pulse.start - ray.delay) / ray.life;
      if (t <= 0 || t >= 1) continue;
      const head = ray.start + distanceAt(t, ray.speed);
      const tail = ray.start + distanceAt(t - .065, ray.speed);
      ctx.globalAlpha = sin(PI * t) ** 2 * .86;
      ctx.strokeStyle = ray.tint;
      ctx.lineWidth = ray.weight;
      ctx.beginPath();
      ctx.moveTo(cx + ray.dx * tail * radius, cy + ray.dy * tail * radius);
      ctx.lineTo(cx + ray.dx * head * radius, cy + ray.dy * head * radius);
      ctx.stroke();
    }
  }
  function render(now) {
    const dt = Math.min(50, now - last);
    last = now;
    const elapsed = Math.max(0, (now - kick) / 1550);
    const burst = elapsed < 1 ? sin(PI * elapsed) ** 2 : 0;
    phase += dt * .00056;
    x += (aimX - x) * .08;
    y += (aimY - y) * .08;
    ctx.clearRect(0,0,width,height);
    // A twisted sheet of curves passes behind the portrait.
    ctx.strokeStyle = gradient;
    for (let i = 0; i < 44; i++) {
      const t = i / 43;
      const u = phase + t * 3;
      const left = cy + radius * (.88 + .33 * cos(u) + y * .27);
      const right = cy + radius * (.8 * sin(u) - .4 + x * .25);
      const bend = radius * (1 + burst) * sin(u + 1);
      ctx.lineWidth = i % 11 ? .85 : 2;
      ctx.globalAlpha = .13 + .19 * t + .14 * burst;
      ctx.beginPath();
      ctx.moveTo(-5,left);
      ctx.bezierCurveTo(cx * .35, left + bend, cx * .65, cy + radius * (.76 - .55*t) - bend, cx,cy);
      ctx.bezierCurveTo(cx + radius * .6,cy - bend, width - radius * .4,right + bend,width + 5,right);
      ctx.stroke();
    }
    ctx.lineCap = "round";
    for (const star of stars) {
      const f = (phase * star.speed + star.offset) % 1;
      const angle = star.theta + phase * .18 + f * .28;
      const distance = radius * (.6 + f * 2.4);
      const tail = radius * (.009 + .015 * f);
      const dx = cos(angle), dy = sin(angle);
      ctx.globalAlpha = (.55 - .22 * burst) * sin(f * PI);
      ctx.strokeStyle = star.tint;
      ctx.lineWidth = 1.1 + 1.3 * star.offset;
      ctx.beginPath();
      ctx.moveTo(cx + dx * distance,cy + dy * distance);
      ctx.lineTo(cx + dx * (distance + tail),cy + dy * (distance + tail));
      ctx.stroke();
    }
    while (pulses.length && now - pulses[0].start > 1600) pulses.shift();
    for (const pulse of pulses) drawPulse(now, pulse);
    frame = requestAnimationFrame(render);
  }
  function refresh() {
    cancelAnimationFrame(frame);
    const on = effects.checked && !reduced.matches && !!ctx;
    hero.classList.toggle("live", on);
    effects.disabled = reduced.matches;
    button.hidden = !on;
    if (on && active && !document.hidden) frame = requestAnimationFrame(render);
  }
  if (!ctx) { effects.disabled = true; return; }
  hero.addEventListener("pointermove", event => {
    const rect = hero.getBoundingClientRect();
    aimX = (event.clientX - rect.left) / rect.width - .5;
    aimY = (event.clientY - rect.top) / rect.height - .5;
  });
  button.addEventListener("click", () => {
    const now = performance.now();
    if (now - kick < 260) return;
    kick = now;
    pulses.push({ start: now, rays: stars.map(star => {
      const f = (phase * star.speed + star.offset) % 1;
      const a = star.theta + phase * .18 + f * .28;
      return {
        dx: cos(a), dy: sin(a), tint: star.tint,
        start: .95 + .26 * f, speed: .84 + 1.35 * Math.random(),
        weight: .8 + f, delay: 260 * Math.random(), life: 940 + Math.random() * 380
      };
    }) });
    const ring = hero.querySelector(".dial");
    ring.getAnimations().forEach(animation => animation.cancel());
    ring.animate([{ scale:1, easing:"ease-in-out" },{ scale:1.16,offset:.4, easing:"ease-in-out" },{ scale:1 }],
      {duration:1450});
    button.animate([{ transform:"scale(.7)" },{ transform:"scale(1.35) rotate(180deg)" },{ transform:"scale(1) rotate(360deg)" }], 760);
  });
  effects.addEventListener("change", () => {
    try { localStorage.setItem("orbits",effects.checked ? "on" : "off"); } catch {}
    refresh();
  });
  const observer = new ResizeObserver(measure);
  observer.observe(canvas);
  observer.observe(portrait);
  new IntersectionObserver(([entry]) => { active = entry.isIntersecting; refresh(); }).observe(hero);
  reduced.addEventListener("change",refresh);
  document.addEventListener("visibilitychange",refresh);
  measure();
})();

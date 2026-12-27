(() => {
  const hero = document.querySelector(".hero");
  const portrait = hero.querySelector(".field-note");
  const canvas = document.getElementById("ribbons");
  const ctx = canvas.getContext("2d");
  const ring = portrait.querySelector(".orbit");
  const ink = ring.getContext("2d");
  const button = hero.querySelector(".ignite");
  const effects = document.getElementById("effects");
  if (!ctx || !ink) { effects.disabled = true; return; }
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const { sin, cos, PI } = Math;
  const pulses = [];
  const trail = [];
  let width, height, cx, cy, radius, gradient, skyX, skyY;
  let frame, last = 0, phase = 0, kick = -Infinity, active = false;
  let aimX = 0, aimY = 0, x = 0, y = 0;
  try { effects.checked = localStorage.getItem("orbits") !== "off"; } catch {}
  const stars = Array.from({length: 110}, (_, i) => ({
    theta: i * 2.39996, offset: (i * .61803) % 1, speed: .04 + (i % 13) * .005,
    tint: ["#268dff","#40dae8","#9368ff","#0071fa"][i % 4]
  }));
  function measure() {
    trail.length = 0;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const ratio = Math.min(devicePixelRatio, 1.6, 2400 / width);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    skyX = (width - hero.offsetWidth) / 2;
    skyY = -canvas.parentElement.offsetTop;
    cx = portrait.offsetLeft + portrait.offsetWidth / 2 + skyX;
    cy = portrait.offsetTop + portrait.offsetHeight / 2 + skyY;
    radius = portrait.offsetWidth / 2;
    ring.width = ring.height = Math.round(3.2 * radius * Math.min(devicePixelRatio, 2));
    const unit = ring.width / 3.2;
    ink.setTransform(unit, 0, 0, unit, ring.width / 2, ring.height / 2);
    gradient = ctx.createLinearGradient(0,0,1,0);
    gradient.addColorStop(0, "#ffffff");
    gradient.addColorStop(.16, "#63eaff");
    gradient.addColorStop(.55, "#6287ff88");
    gradient.addColorStop(1, "#866aff00");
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
  // The orbit is drawn in the portrait's coordinate system so that the
  // portrait and the near side of the ring tilt together under the pointer.
  const spark = document.createElement("canvas");
  spark.width = spark.height = 80;
  const brush = spark.getContext("2d");
  const halo = brush.createRadialGradient(40,40,0,40,40,40);
  halo.addColorStop(0, "#fff");
  halo.addColorStop(.12, "#efffff");
  halo.addColorStop(.26, "#5cffffc9");
  halo.addColorStop(.52, "#2686ff72");
  halo.addColorStop(1, "#493eff00");
  brush.fillStyle = halo;
  brush.fillRect(0,0,80,80);
  brush.fillStyle = "#fff";
  brush.fill(new Path2D("M40 0C42 36 44 38 80 40C44 42 42 44 40 80C38 44 36 42 0 40C36 38 38 36 40 0"));
  function shine(context, x, y, r) {
    context.drawImage(spark, x-r, y-r, 2*r, 2*r);
  }

  let revolution = 0;
  function drawOrbit(burst) {
    ink.clearRect(-1.6,-1.6,3.2,3.2);
    ink.save();
    ink.rotate(-.34 + .085 * sin(phase * 1.5) + y * .18);
    // Occlude only the far half of the ellipse behind the circular photo.
    ink.beginPath();
    ink.rect(-2,-2,4,4);
    ink.moveTo(-1,0);
    ink.arc(0,0,1,PI,PI*2);
    ink.closePath();
    ink.clip("evenodd");
    const a = 1.34 + .06 * burst, b = .61 + .04 * cos(phase) + .08 * burst;
    ink.lineCap = "round";
    function arc(scale, color, weight, start = 0, end = 2 * PI) {
      ink.strokeStyle = color;
      ink.lineWidth = weight;
      ink.beginPath();
      ink.ellipse(0,0,a*scale,b*scale,0,start,end);
      ink.stroke();
    }
    arc(1, "#345aff30", .057);
    arc(1, "#269fff88", .025);
    arc(1, "#b6ffff", .009);
    arc(.937, "#b2fdff9c", .004);
    arc(1.07, "#6778ff9c", .005);
    for (let i = 0; i < 3; i++) {
      const head = revolution + i * 2 * PI / 3;
      const scale = [1, 1.07, .937][i];
      const tint = ["#00eaff","#996aff","#fff2c9"][i];
      for (let j = 1; j <= 18; j++) {
        const t = j / 18;
        ink.globalAlpha = t * t;
        arc(scale, tint, .024 * t, head - (1-t) * 1.25 - .08, head - (1-t) * 1.25);
      }
      const px = a * scale * cos(head), py = b * scale * sin(head);
      shine(ink, px, py, (.075 + .024 * sin(head) + .035 * burst) * (i === 0 ? 1.4 : 1));
    }
    for (let i = 0; i < 92; i++) {
      const u = i * 2.39996 + revolution * (.38 + (i % 7) * .06);
      const scale = 1 + .09 * sin(i * 44);
      ink.fillStyle = i % 3 ? "white" : "#69e6ff";
      ink.globalAlpha = .63 + .37 * sin(i + phase * 6);
      ink.beginPath();
      ink.arc(a*scale*cos(u),b*scale*sin(u),.003 + (i % 4) * .0017,0,2*PI);
      ink.fill();
    }
    ink.restore();
  }

  // Sparse diagonal showers, with a short acceleration during ignition.
  function meteors(burst) {
    for (let i = 0; i < 7; i++) {
      const t = (phase * (.24 + i * .013) + i * .618) % 1;
      if (t > .28) continue;
      const u = t / .28;
      const travel = Math.min(480, width * .54);
      const px = width * (.18 + (i * .397 % 1)) - travel * u;
      const py = height * (.035 + (i * .137 % .45)) + travel * u * .48;
      const length = travel * (.25 + burst * .21);
      ctx.save();
      ctx.translate(px + x * 30, py + y * 15);
      ctx.rotate(-.448);
      ctx.globalAlpha = sin(PI * u) ** 2;
      ctx.scale(length, 1);
      ctx.fillStyle = gradient;
      ctx.fillRect(0,-1,1,2);
      ctx.restore();
      ctx.globalAlpha = sin(PI * u);
      shine(ctx,px + x * 30,py + y * 15,11 + burst * 8);
    }
  }

  function render(now) {
    const dt = Math.min(50, now - last);
    last = now;
    const elapsed = Math.max(0, (now - kick) / 1550);
    const burst = elapsed < 1 ? sin(PI * elapsed) ** 2 : 0;
    phase += dt * .00056 * (1 + burst * 2);
    revolution += dt * (.00085 + .005 * burst);
    const ease = 1 - Math.exp(-dt / 145);
    x += (aimX - x) * ease;
    y += (aimY - y) * ease;
    ctx.clearRect(0,0,width,height);
    drawOrbit(burst);
    meteors(burst);
    // Each sample is a position of the engine in the hero, independent of scroll.
    while (trail.length && now - trail[0].time > 530) trail.shift();
    for (let i = 1; i < trail.length; i++) {
      const prev = trail[i-1], point = trail[i];
      if (point.time - prev.time > 100 || point.outbound !== prev.outbound) continue;
      const power = Math.max(0, 1 - (now - point.time) / 530);
      ctx.beginPath();
      ctx.moveTo(prev.x,prev.y);
      ctx.lineTo(point.x,point.y);
      ctx.strokeStyle = "#795bff";
      ctx.globalAlpha = power * .22;
      ctx.lineWidth = 14 * power;
      ctx.stroke();
      ctx.strokeStyle = "#4ceaff";
      ctx.globalAlpha = power * .9;
      ctx.lineWidth = 4 * power;
      ctx.stroke();
    }
    ctx.lineCap = "round";
    for (const [i, star] of stars.entries()) {
      const f = (phase * star.speed + star.offset) % 1;
      const angle = star.theta + phase * .18 + f * .28;
      const distance = radius * (.8 + f * 3.8);
      const dx = cos(angle), dy = sin(angle);
      const px = cx + dx * distance + x * 85 * f;
      const py = cy + dy * distance + y * 65 * f;
      ctx.globalAlpha = sin(f * PI) * (.55 + .4 * sin(phase * 4 + i));
      if (i % 6 === 0) {
        shine(ctx,px,py,8 + 12 * f);
      } else {
        const tail = radius * (.002 + .026 * burst);
        ctx.strokeStyle = star.tint;
        ctx.lineWidth = 1 + 1.7 * star.offset;
        ctx.beginPath();
        ctx.moveTo(px,py);
        ctx.lineTo(px + dx * tail,py + dy * tail);
        ctx.stroke();
      }
    }
    while (pulses.length && now - pulses[0].start > 1600) pulses.shift();
    for (const pulse of pulses) {
      drawPulse(now, pulse);
      const t = Math.max(0,Math.min(1,(now - pulse.start) / 1150));
      ctx.globalAlpha = (1-t) ** 2;
      ctx.strokeStyle = "#9afcff";
      ctx.lineWidth = 1 + 9 * (1-t);
      ctx.beginPath();
      ctx.arc(cx,cy,radius * (1 + 2.8 * (1 - (1-t) ** 2)),0,2*PI);
      ctx.stroke();
    }
    frame = requestAnimationFrame(render);
  }
  function refresh() {
    cancelAnimationFrame(frame);
    const on = effects.checked && !reduced.matches;
    hero.classList.toggle("live", on);
    effects.disabled = reduced.matches;
    button.hidden = !on;
    if (on && active && !document.hidden) {
      frame = requestAnimationFrame(render);
    } else {
      trail.length = pulses.length = 0;
      kick = -Infinity;
      if (!on) drawOrbit(0);
    }
  }
  hero.addEventListener("flightpath", ({detail}) => {
    if (!active || document.hidden) return;
    trail.push({ ...detail, x: detail.x + skyX, y: detail.y + skyY });
  });
  hero.addEventListener("pointerleave", () => { aimX = aimY = 0; });
  hero.addEventListener("pointermove", event => {
    const rect = hero.getBoundingClientRect();
    aimX = (event.clientX - rect.left) / rect.width - .5;
    aimY = (event.clientY - rect.top) / rect.height - .5;
  });
  function ignite() {
    if (!hero.classList.contains("live")) return;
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
    const dial = hero.querySelector(".dial");
    dial.getAnimations().forEach(animation => animation.cancel());
    dial.animate([{ scale:1, easing:"ease-in-out" },{ scale:1.16,offset:.4, easing:"ease-in-out" },{ scale:1 }],
      {duration:1450});
    button.animate([{ transform:"scale(.7)" },{ transform:"scale(1.35) rotate(180deg)" },{ transform:"scale(1) rotate(360deg)" }], 760);
  }
  button.addEventListener("click", ignite);
  hero.querySelector(".shuttle").addEventListener("click", ignite);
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

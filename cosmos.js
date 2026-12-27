// The sky below the horizon and the accretion disk share one animation clock.
(() => {
  const main = document.querySelector("main");
  const sky = document.getElementById("starlight");
  const hole = document.querySelector(".black-hole");
  const disk = hole.querySelector("canvas");
  const field = sky.getContext("2d");
  const lens = disk.getContext("2d");
  if (!field || !lens) return;

  const { sin, cos, PI, random, sqrt } = Math;
  const tau = PI * 2;
  const clamp = x => Math.max(0, Math.min(1, x));
  const dark = () => document.documentElement.dataset.theme === "dark";
  function surface(width, height, scale = 1) {
    const layer = document.createElement("canvas");
    layer.width = width * scale;
    layer.height = height * scale;
    const context = layer.getContext("2d");
    context.scale(scale, scale);
    return context;
  }
  function glow(ctx, x, y, rx, ry, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rx, ry);
    const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    light.addColorStop(0, color);
    light.addColorStop(1, color.slice(0, 7) + "00");
    ctx.fillStyle = light;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  function makeStar(color) {
    const ctx = surface(64, 64);
    glow(ctx, 32, 32, 32, 32, color + "70");
    glow(ctx, 32, 32, 22, 22, color);
    glow(ctx, 32, 32, 32, 2, "#ffffff");
    glow(ctx, 32, 32, 2, 32, "#ffffff");
    glow(ctx, 32, 32, 7, 7, "#ffffff");
    return ctx.canvas;
  }
  const stars = ["#278fff", "#935aff", "#ff944b"].map(makeStar);
  function spark(ctx, x, y, r, color) {
    ctx.drawImage(stars[color], x - r, y - r, r * 2, r * 2);
  }

  // A single disk, seen directly in front and as two bent images behind
  // the shadow. Smooth the edge of each arc where it meets the outer arms.
  function project(angle, radius, image) {
    const x = cos(angle) * radius;
    const depth = sin(angle);
    if (depth >= 0) return [x, depth * radius * .125];
    const arc = image === 1 ? 49 + radius * .16 : 46 + radius * .085;
    const d = arc * arc - x * x;
    const bend = sqrt(.5 * (d + sqrt(d * d + 1200 ** 2)));
    return [x, depth * (bend + radius * .055) * image];
  }

  // Cache thousands of fine plasma filaments at double resolution. Only
  // the moving streams, orbiting dust and expanding waves change per frame.
  async function bakeDisk() {
    const ctx = surface(480, 300, 2);
    ctx.translate(240, 150);
    glow(ctx, 0, 0, 226, 130, "#4467ed8a");
    glow(ctx, 0, 1, 135, 109, "#32115deb");
    glow(ctx, 0, 0, 213, 42, "#151043");
    ctx.globalCompositeOperation = "lighter";
    glow(ctx, -64, 0, 162, 70, "#244ebe98");
    glow(ctx, 61, 0, 155, 65, "#9730cb62");
    for (const [radius, width, color, blur] of [
      [64, 9, "#ff793a40", 26], [54, 4, "#ffa754a8", 17],
      [51, 1.2, "#ffcf8ad9", 6], [50, .8, "#fff8d1", 2]
    ]) {
      ctx.shadowBlur = blur;
      ctx.shadowColor = color;
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, tau);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    ctx.globalCompositeOperation = "source-over";
    const shadow = ctx.createRadialGradient(0, 0, 22, 0, 0, 50);
    shadow.addColorStop(0, "#010212");
    shadow.addColorStop(.88, "#07051b");
    shadow.addColorStop(1, "#521e28");
    ctx.fillStyle = shadow;
    ctx.beginPath();
    ctx.arc(0, 0, 49.5, 0, tau);
    ctx.fill();

    const plasma = ctx.createLinearGradient(-216, 0, 216, 0);
    for (const [p, color] of [[0, "#396bff00"], [.13, "#499aff"], [.27, "#ffc995"],
      [.4, "#ff9f44"], [.64, "#ff792c"], [.77, "#ff803e"], [.87, "#bc5dfd"], [1, "#9a47ff00"]]) {
      plasma.addColorStop(p, color);
    }
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = plasma;
    ctx.lineCap = "round";
    glow(ctx, 0, 8, 208, 27, "#ff613763");
    glow(ctx, -68, 5, 113, 13, "#ffc3906b");
    for (let i = 0; i < 3400; i++) {
      // Let scrolling and the section entrance continue during the first draw.
      if (i && i % 250 === 0) await new Promise(requestAnimationFrame);
      const r = 85 + random() * 134;
      const image = i % 4 ? 1 : -1;
      const start = random() * tau;
      const length = .12 + random() ** 2 * 1.9;
      const haze = i % 5 === 0;
      const brightness = .12 + .88 * (1 - (r - 85) / 134) ** 2;
      const offset = (random() - .5) * (haze ? 16 : 4);
      ctx.lineWidth = haze ? random() * 6 + 2 : .25 + random() ** 3 * 1.3;
      ctx.globalAlpha = brightness * (haze ? .022 : .12) * (.3 + random());
      ctx.beginPath();
      for (let a = start; a <= start + length; a += .025) {
        const [x, y] = project(a, r + 2 * sin(5 * a + i), image);
        ctx.lineTo(x, y + offset);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    glow(ctx, -69, 0, 111, 1.7, "#ffdebbbd");
    glow(ctx, 70, 0, 132, 1.3, "#ff9464a6");
    return ctx.canvas;
  }

  let texture, aimX = 0, aimY = 0, tilt = 0, lift = 0, turn = 0;
  let burst = -Infinity, time = 0;
  const dust = Array.from({ length: 320 }, (_, i) => ({
    angle: random() * tau, radius: 78 + random() * 140, track: i % 5,
    size: .4 + random() ** 3 * 1.7, offset: (random() - .5) * 12
  }));
  function paintDisk(dt) {
    const wave = clamp((time - burst) / 2.6);
    const energy = wave < 1 ? sin(PI * sqrt(wave)) ** 2 : 0;
    tilt += (aimX - tilt) * Math.min(1, dt * 5);
    lift += (aimY - lift) * Math.min(1, dt * 5);
    turn += dt * (.53 + energy * 2.3);
    lens.setTransform(disk.width / 480, 0, 0, disk.height / 300, disk.width / 2, disk.height / 2);
    lens.clearRect(-240, -150, 480, 300);
    lens.save();
    lens.rotate(-.24 + sin(time * .37) * .045 + tilt * .15);
    const scale = 1 + .04 * energy;
    lens.scale(scale, scale + lift * .09);
    lens.drawImage(texture, -240, -150, 480, 300);
    lens.globalCompositeOperation = dark() ? "lighter" : "source-over";
    if (energy > 0) {
      lens.globalAlpha = .68 * energy;
      glow(lens, 0, 8, 224, 44, "#ff9d55");
    }

    // Split the orbit into near and far halves to occult distant dust.
    for (const { angle, radius, track, size, offset } of dust) {
      const a = angle + turn * (115 / radius) ** 1.5;
      let x, y;
      if (track < 3) {
        [x, y] = project(a, radius, track === 0 ? -1 : 1);
        y += offset;
      } else {
        x = radius * cos(a);
        y = radius * sin(a) * (track === 3 ? .32 : .49) + offset;
        if (sin(a) < 0 && x * x + y * y < 5100) continue;
      }
      lens.globalAlpha = (.58 + .38 * sin(angle * 37 + time * 2.3)) * clamp((222 - radius) / 40);
      lens.fillStyle = track < 3 ? "#ffe69e" : "#779fff";
      lens.fillRect(x, y, size, size);
      if (size > 1.82) spark(lens, x, y, size * 5, track < 3 ? 2 : track % 2);
    }
    for (let i = 0; i < 16; i++) {
      const r = 90 + i * 7;
      const a = i * 2.4 + turn * (115 / r) ** 1.5;
      lens.globalAlpha = .42 + .32 * sin(a * 4);
      lens.strokeStyle = i % 3 ? "#ffdb9f" : "#84dbff";
      lens.lineWidth = .85;
      lens.beginPath();
      for (let j = 0; j <= 18; j++) {
        const [x, y] = project(a - (18 - j) * .022, r, i % 4 ? 1 : -1);
        lens.lineTo(x, y);
        if (j === 18) spark(lens, x, y, 10, i % 3 ? 2 : 0);
      }
      lens.stroke();
    }
    lens.restore();

    for (let i = 0; i < 3; i++) {
      const t = clamp(wave * 1.45 - i * .22);
      if (!t || t === 1) continue;
      lens.save();
      lens.rotate(-.24);
      const radius = 52 + 186 * (1 - (1 - t) ** 2);
      lens.globalAlpha = sin(PI * t) * (1 - t);
      lens.strokeStyle = ["#6ccfff", "#ffa248", "#9264ff"][i];
      lens.shadowColor = lens.strokeStyle;
      lens.lineWidth = 2.8 * (1 - t);
      lens.shadowBlur = 8;
      lens.beginPath();
      lens.ellipse(0, 0, radius, radius * .57, 0, 0, tau);
      lens.stroke();
      lens.shadowBlur = 0;
      for (let j = 0; j < 36; j++) {
        const a = j * tau / 36 + t;
        const r = radius * (1 - .13 * sin(j * 5));
        spark(lens, r * cos(a), r * .57 * sin(a), 3 + j % 7, j % 3);
      }
      lens.restore();
    }
  }

  hole.addEventListener("pointermove", event => {
    const rect = disk.getBoundingClientRect();
    aimX = 2 * (event.clientX - rect.left) / rect.width - 1;
    aimY = 2 * (event.clientY - rect.top) / rect.height - 1;
  });
  hole.addEventListener("pointerleave", () => { aimX = aimY = 0; });
  hole.addEventListener("click", () => { if (time - burst > .8) burst = time; });

  const specks = Array.from({ length: 195 }, () => ({
    x: random(), y: random(), z: .3 + random() * .7, phase: random() * tau
  }));
  let width, height, pointer, panX = 0, panY = 0;
  function paintSky(dt) {
    const night = dark();
    const n = Math.min(specks.length, Math.ceil(width * height / 5200));
    const focus = pointer && time - pointer.at < 2.5;
    const drift = Math.min(1, dt * 2.5);
    panX += ((focus ? pointer.x / width - .5 : 0) - panX) * drift;
    panY += ((focus ? pointer.y / height - .5 : 0) - panY) * drift;

    field.setTransform(sky.width / width, 0, 0, sky.height / height, 0, 0);
    field.clearRect(0, 0, width, height);
    field.globalCompositeOperation = night ? "lighter" : "source-over";
    const phase = time * .2 + scrollY * .0012;
    // Spread the ribbons out towards the edges, away from body copy.
    const spectrum = field.createLinearGradient(0, 0, width, 0);
    spectrum.addColorStop(0, "#1bc6ff");
    spectrum.addColorStop(.32, "#577bff48");
    spectrum.addColorStop(.58, "#7036ff1f");
    spectrum.addColorStop(.81, "#9956ff95");
    spectrum.addColorStop(1, "#507dff");
    field.strokeStyle = spectrum;
    for (let i = 0; i < 30; i++) {
      const f = i / 30;
      const y = height * (.52 + .17 * sin(phase + f * .4)) + panY * 75;
      field.beginPath();
      field.moveTo(-10, y + height * (.2 + .17 * f));
      field.bezierCurveTo(width * .38, y + height * (.13 - .56 * f),
        width * .68, y + height * (.34 * cos(phase) + f * .42),
        width + 10, y - height * (.16 + .31 * f));
      field.globalAlpha = (night ? 1 : .76) * (i % 3 ? .065 : .019);
      field.lineWidth = i % 3 ? .9 : Math.min(74, width * .087);
      field.stroke();
    }

    field.strokeStyle = night ? "#77ccff" : "#2068df";
    field.fillStyle = night ? "#b5ecff" : "#4166e6";
    for (let i = 0; i < n; i++) {
      const { x, y, z, phase } = specks[i];
      const sx = x * width + 26 * z * panX + 6 * sin(phase + time * .23);
      const sy = ((y * height - scrollY * .09 * z - time * 2 * z) % height + height) % height;
      field.globalAlpha = (.54 + .4 * sin(time * 1.4 + phase)) * z;
      field.fillRect(sx, sy, z * 2, z * 2);
      if (i % 8 === 0) spark(field, sx, sy, 3 + z * 7, i % 3 === 0 ? 1 : 0);
      if (!focus) continue;
      const proximity = clamp(1 - Math.hypot(sx - pointer.x, sy - pointer.y) / 145);
      if (!proximity) continue;
      field.globalAlpha = proximity * clamp(2.5 - (time - pointer.at));
      spark(field, sx, sy, 12, i % 2);
      field.globalAlpha *= .65;
      field.beginPath();
      field.moveTo(sx, sy);
      field.lineTo(pointer.x, pointer.y);
      field.stroke();
    }
    // Brief meteor showers at different depths.
    for (let i = 0; i < 3; i++) {
      const t = (time + i * 2.55) % 7.65 / 1.85;
      if (t >= 1) continue;
      field.save();
      field.translate(width * (1.1 - i * .25) - t * width * .7, height * (.08 + i * .19 + t * .36));
      field.rotate(-.48);
      const tail = field.createLinearGradient(0, 0, 172, 0);
      tail.addColorStop(0, night ? "#d7faff" : "#3565ff");
      tail.addColorStop(.25, "#449cff9e");
      tail.addColorStop(1, "#884dff00");
      field.fillStyle = tail;
      field.globalAlpha = sin(PI * t) ** 2 * .92;
      field.fillRect(0, -.75, 172, 1.5);
      spark(field, 0, 0, 14, 0);
      field.restore();
    }
  }

  const gallery = document.getElementById("interests");
  const hero = document.querySelector(".hero");
  const dialog = document.getElementById("photo-lightbox");
  const reduced = matchMedia("(prefers-reduced-motion: reduce), (forced-colors: active)");
  let active = false, skyVisible = false, diskVisible = false, frame = 0, last = 0;
  function schedule() {
    if (frame || document.hidden || dialog.open || !(diskVisible || (active && skyVisible))) return;
    frame = requestAnimationFrame(render);
  }
  function render(now) {
    frame = 0;
    if (document.hidden || dialog.open) return;
    if (active && now - last < 1000 / 31) return schedule();
    const dt = active ? Math.min(.06, (now - last) / 1000) : 0;
    last = now;
    time += dt;
    if (active && skyVisible) paintSky(dt);
    if (diskVisible && texture) paintDisk(dt);
    if (active) schedule();
  }
  function positionSky() {
    const amount = clamp((height * .86 - gallery.getBoundingClientRect().top) / (height * .64));
    skyVisible = amount > 0;
    sky.style.opacity = amount;
    if (active) schedule();
  }
  function resize() {
    width = innerWidth;
    height = innerHeight;
    const scale = Math.min(devicePixelRatio, 1.5, 1450 / width, 1120 / height);
    sky.width = Math.round(width * scale);
    sky.height = Math.round(height * scale);
    disk.width = Math.round(disk.clientWidth * Math.min(2, devicePixelRatio));
    disk.height = Math.round(disk.clientHeight * Math.min(2, devicePixelRatio));
    positionSky();
    schedule();
  }
  function sync() {
    active = hero.classList.contains("live") && !reduced.matches;
    main.classList.toggle("cosmic", active);
    hole.disabled = !active;
    hole.title = active ? "点击触发引力波" : "";
    if (!active) {
      aimX = aimY = tilt = lift = 0;
      burst = -Infinity;
    }
    schedule();
  }
  document.addEventListener("pointermove", event => {
    if (!active || !skyVisible || event.pointerType !== "mouse") return;
    pointer = { x: event.clientX, y: event.clientY, at: time };
  }, { passive: true });
  document.addEventListener("pointerleave", () => { pointer = null; });

  hole.hidden = false;
  const preheat = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    preheat.disconnect();
    bakeDisk().then(image => {
      texture = image;
      schedule();
    });
  }, { rootMargin: "480px 0px" });
  preheat.observe(disk);
  const visible = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.target === disk) diskVisible = entry.isIntersecting;
      else entry.target.classList.toggle("in-view", entry.isIntersecting);
    }
    schedule();
  });
  visible.observe(disk);
  document.querySelectorAll(".section").forEach(section => visible.observe(section));
  new MutationObserver(sync).observe(hero, { attributes: true, attributeFilter: ["class"] });
  new MutationObserver(schedule).observe(dialog, { attributes: true, attributeFilter: ["open"] });
  new ResizeObserver(resize).observe(disk);
  reduced.addEventListener("change", sync);
  document.addEventListener("visibilitychange", schedule);
  addEventListener("resize", resize);
  addEventListener("scroll", positionSky, { passive: true });
  resize();
  sync();
})();

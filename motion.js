(() => {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const header = document.getElementById("site-header");
  const mobile = matchMedia("(max-width: 700px)");
  const targets = [...document.querySelectorAll(
    ".hero-copy > *, .profile-photo, .project-list li, .section h2, .timeline li"
  )];

  function popAnimation(el) {
    let frames, duration = 770, delay = 0;
    if (el.matches(".project-list li")) {
      const slot = [...el.parentNode.children].indexOf(el);
      const side = slot % 2 ? 1 : -1;
      const offset = mobile.matches ? 32 * side : -48 * side;
      frames = [
        { opacity: 0, transform: `perspective(980px) translate(${offset}%,100px) rotateY(${side * 54}deg) rotate(${-side * 19}deg) scale(.6)` },
        { opacity: 1, transform: `perspective(980px) translate(${side * 2}%, -8px) rotate(${side * 2}deg)`, offset: .72 },
        { opacity: 1, transform: "none" }
      ];
      duration = 930;
      delay = mobile.matches ? 0 : (slot % 2) * 75;
    } else if (el.matches(".profile-photo")) {
      frames = [
        { clipPath: "inset(46% 42% round 45px)", filter: "blur(13px)" },
        { clipPath: "inset(0 round 50%)", filter: "blur(0)" }
      ];
      duration = 1050;
    } else if (el.matches(".hero-copy > *")) {
      frames = [
        { opacity: 0, transform: "translateY(44px) skewY(5deg)", filter: "blur(10px)" },
        { opacity: 1, transform: "none", filter: "none" }
      ];
      delay = [...el.parentNode.children].indexOf(el) * 80;
    } else {
      frames = [
        { opacity: 0, transform: "perspective(900px) translateY(55px) rotateX(-12deg)" },
        { opacity: 1, transform: "none" }
      ];
    }
    const animation = el.animate(frames, {
      duration, delay, fill: "backwards", easing: "cubic-bezier(.28,.06,.18,1)"
    });
    animation.pause();
    animation.currentTime = 0;
    return animation;
  }

  // Measure layout boxes, never the animated bounds: a flying card must not
  // change its own threshold. Reversing the same playhead also handles flicks.
  let items = [], pending = 0;
  function updatePops() {
    pending = 0;
    if (motion.matches) return;
    const bar = header.getBoundingClientRect();
    const top = scrollY + (mobile.matches ? 0 : bar.bottom);
    const bottom = scrollY + (mobile.matches ? bar.top : innerHeight);
    for (const item of items) {
      const { el, animation, start, height } = item;
      const visible = Math.min(start + height, bottom) - Math.max(start, top);
      const ratio = visible / Math.max(1, Math.min(height, bottom - top));
      const focused = el.contains(document.activeElement);
      // Begin the longer card entrance as soon as its cover comes into view.
      const threshold = el.matches(".project-list li") ? .12 : .32;
      const show = focused || ratio >= (item.shown ? .03 : threshold);
      if (show === item.shown) {
        if (focused && animation.playState === "running") animation.finish();
        continue;
      }
      item.shown = show;
      el.toggleAttribute("data-pop-hidden", !show);
      animation.playbackRate = show ? 1 : -1.9;
      if (focused || (!show && ratio <= 0)) animation.finish();
      else animation.play();
    }
  }
  function requestPops() {
    if (!pending && !motion.matches) pending = requestAnimationFrame(updatePops);
  }
  function measurePops() {
    for (const item of items) {
      let start = 0;
      for (let node = item.el; node; node = node.offsetParent) start += node.offsetTop;
      item.start = start;
      item.height = item.el.offsetHeight;
    }
    requestPops();
  }
  function configurePops() {
    for (const { el, animation } of items) {
      animation.cancel();
      el.removeAttribute("data-pop-hidden");
    }
    items = [];
    if (motion.matches) return;
    items = targets.map(el => {
      el.setAttribute("data-pop-hidden", "");
      return { el, animation: popAnimation(el), shown: false };
    });
    measurePops();
  }
  const popSizes = new ResizeObserver(measurePops);
  popSizes.observe(document.body);
  for (const el of targets) popSizes.observe(el);
  addEventListener("scroll", requestPops, { passive: true });
  addEventListener("resize", measurePops);
  document.addEventListener("focusin", requestPops);
  document.addEventListener("focusout", requestPops);
  mobile.addEventListener("change", configurePops);
  motion.addEventListener("change", configurePops);
  configurePops();

  const projects = document.querySelector(".project-list");
  projects.addEventListener("pointermove", event => {
    if (event.pointerType !== "mouse" || motion.matches) return;
    for (const card of projects.querySelectorAll(".project-card")) {
      const bounds = card.getBoundingClientRect();
      card.style.setProperty("--beam", (event.clientX - bounds.left) + "px " + (event.clientY - bounds.top) + "px");
    }
  });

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
  const { sin, cos, PI } = Math;
  const tau = 2 * PI;
  const scenes = [drawBook, drawAttention, drawQuestion, drawGlobe];
  const blue = "#5286ff", ice = "#8ae6ff", violet = "#a089ff", gold = "#ffbf78";
  const aqua = "#4bffd6", pink = "#ff9fe4", lilac = "#d8b7ff";
  const particles = [];
  const duration = 2200;
  const previous = document.createElement("canvas");
  const layer = document.createElement("canvas");
  let used, elapsed, outgoing, turn = 1;
  let selected = 0, visible = false, frame = 0, lastTime = 0, clock = 0;
  let aimX = 0, aimY = 0, pointerX = 0, pointerY = 0, switched = -Infinity;

  function smooth(t) {
    t = Math.min(1, Math.max(0, t));
    return t * t * (3 - 2 * t);
  }

  // Small round cores, diffuse light and lens flares share cached textures.
  const lights = new Map();
  function light(x, y, radius, color, opacity, kind = "halo") {
    if (opacity <= 0 || radius <= 0) return;
    const key = color + kind;
    let texture = lights.get(key);
    if (!texture) {
      texture = document.createElement("canvas");
      const r = kind === "dot" ? 12 : 96;
      texture.width = texture.height = 2 * r;
      const brush = texture.getContext("2d");
      brush.translate(r, r);
      const gradient = brush.createRadialGradient(0, 0, 0, 0, 0, r);
      if (kind === "dot") {
        gradient.addColorStop(0, "#ffffff");
        gradient.addColorStop(.19, color);
        gradient.addColorStop(.33, color + "52");
        gradient.addColorStop(.58, color + "16");
      } else {
        gradient.addColorStop(0, color);
        gradient.addColorStop(.33, color + "85");
        gradient.addColorStop(.7, color + "20");
      }
      gradient.addColorStop(1, color + "00");
      brush.fillStyle = gradient;
      brush.fillRect(-r, -r, r * 2, r * 2);
      if (kind === "star") {
        brush.fillStyle = "white";
        brush.fill(new Path2D("M0 -94 Q3 -4 87 0 Q3 4 0 94 Q-3 4 -87 0 Q-3 -4 0 -94"));
      }
      lights.set(key, texture);
    }
    ctx.globalAlpha = Math.min(1, opacity);
    ctx.drawImage(texture, x - radius, y - radius, radius * 2, radius * 2);
  }

  // Keep the visible composite when a second click interrupts a transition.
  function startTurn(direction) {
    turn = direction;
    outgoing = performance.now() - switched < duration ? -1 : selected;
    switched = performance.now();
    if (outgoing < 0 && canvas.width) {
      previous.width = previous.height = canvas.width;
      previous.getContext("2d")?.drawImage(canvas, 0, 0);
    }
  }

  function dot(x, y, color, r, alpha, flare = 0) {
    const p = particles[used] ??= {};
    used++;
    p.x = x;
    p.y = y;
    p.color = color;
    p.r = r;
    p.alpha = alpha;
    p.flare = flare;
    return p;
  }

  function paintParticles() {
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < used; i++) {
      const p = particles[i];
      light(p.x, p.y, p.r, p.color, p.alpha, "dot");
      if (p.flare) light(p.x, p.y, p.flare, p.color, p.alpha, "star");
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    used = 0;
  }

  // A feathered diagonal reveal keeps both silhouettes visible as they pass.
  // Use complementary masks so the sky never flashes brighter in the middle.
  function reveal(t) {
    const buffer = layer.getContext("2d");
    if (!buffer || !layer.width) return;
    const scale = layer.width / 500;
    buffer.setTransform(scale, 0, 0, scale, layer.width / 2, layer.width / 2);
    buffer.globalCompositeOperation = "copy";
    const r = 250 - 20 * t;
    buffer.drawImage(outgoing < 0 ? previous : canvas, -r - turn * 23 * t, -r, r * 2, r * 2);
    buffer.globalCompositeOperation = "source-over";
  }

  function blend(t) {
    const buffer = layer.getContext("2d");
    if (!buffer || !layer.width) return;
    const edge = 325 * (1 - 2 * t);
    const gradient = ctx.createLinearGradient(turn * (edge - 125), -25, turn * (edge + 125), 25);
    gradient.addColorStop(0, "#0000");
    gradient.addColorStop(.22, "#00000017");
    gradient.addColorStop(.78, "#000000e8");
    gradient.addColorStop(1, "#000");
    for (const target of [ctx, buffer]) {
      target.globalCompositeOperation = target === ctx ? "destination-in" : "destination-out";
      target.fillStyle = gradient;
      target.fillRect(-250, -250, 500, 500);
      target.globalCompositeOperation = "source-over";
    }
    ctx.globalCompositeOperation = "lighter";
    ctx.drawImage(layer, -250, -250, 500, 500);
    // A loose veil of motes floats away from the dissolving edge.
    for (const { x, y, phase, depth } of dust) {
      const u = (turn * x + .2 * y - edge) / 108;
      if (Math.abs(u) > 1) continue;
      const brightness = (1 - u * u) ** 2;
      light(x - turn * 20 * u, y - u * 32 + sin(phase + u) * 9,
        depth > .94 ? 9 : 3 + depth * 3, depth < .4 ? lilac : ice,
        brightness * .84, depth > .94 ? "star" : "dot");
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  }

  // Fine continuous strands connect the points.
  function strand(count, stroke, width, sample, fill, opacity = 1) {
    ctx.beginPath();
    for (let i = 0; i <= count; i++) {
      const p = sample(i / count, i);
      if (p.alpha <= 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.globalAlpha = opacity;
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    ctx.lineWidth = width;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
  function disc(x, y, radius, stops) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    for (const [t, color] of stops) gradient.addColorStop(t, color);
    ctx.globalAlpha = 1;
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, tau);
    ctx.fill();
  }

  const dust = Array.from({ length: 170 }, (_, i) => {
    const a = i * 2.39996, r = 238 * Math.sqrt(Math.random());
    return { x: r * cos(a), y: r * sin(a), depth: Math.random(), phase: Math.random() * tau };
  });
  function draw(time) {
    frame = 0;
    const dt = Math.min(50, time - lastTime);
    lastTime = time;
    if (!motion.matches) clock += dt / 1000;
    const ease = 1 - Math.exp(-dt / 180);
    pointerX = motion.matches ? 0 : pointerX + (aimX - pointerX) * ease;
    pointerY = motion.matches ? 0 : pointerY + (aimY - pointerY) * ease;
    elapsed = motion.matches ? Infinity : Math.max(0, time - switched);
    const progress = Math.min(1, elapsed / duration);
    const t = .68 * progress + .32 * smooth(progress);
    if (t < 1) {
      // Keep the previous scene in motion until the new one covers it.
      if (outgoing >= 0) drawScene(outgoing, 0, 1);
      reveal(t);
    }
    drawScene(selected, dt, t);
    if (t < 1) blend(t);
    if (visible && !motion.matches && !document.hidden) frame = requestAnimationFrame(draw);
  }
  function drawScene(index, dt, t) {
    ctx.clearRect(-250, -250, 500, 500);
    for (const { x, y, depth, phase } of dust) {
      const shimmer = .55 + .4 * sin(phase + clock * 1.3);
      light(x + depth * (9 * pointerX + 4 * cos(phase + clock * .4)),
        y + depth * (9 * pointerY + 6 * sin(phase + clock * .5)),
        1.6 + 3.6 * depth, depth > .5 ? ice : violet, shimmer * .62, "dot");
    }
    ctx.save();
    ctx.translate(22 * turn * (1 - t), 0);
    ctx.scale(.93 + .07 * t, .93 + .07 * t);
    used = 0;
    scenes[index](dt);
    if (used) paintParticles();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawBook() {
    const yaw = .13 * sin(clock * .82 + .8) + pointerX * .17;
    const pitch = .65 + .04 * sin(clock) + pointerY * .09;
    const c = cos(yaw), s = sin(yaw), lift = cos(pitch), tilt = sin(pitch);
    const flip = PI * smooth((clock % 5 - .35) / 2.95);
    const curl = sin(flip);
    const y0 = 18 + 5 * sin(clock * 1.25);
    light(-80, y0, 168, blue, .22);
    light(83, y0, 161, violet, .18);
    light(0, y0 - 65, 105, gold, (.10 + .16 * curl));

    // A sheet bends around the spine. Project the edges, paper and ink together.
    function page(side, layer, moving = false) {
      const ink = moving ? gold : side < 0 ? ice : lilac;
      const intensity = moving ? curl : 1 / (1 + .44 * layer);
      const extent = 164 + 1.65 * layer;
      function leaf(u, v, brightness, radius, flare) {
        const a = moving ? flip + curl * (.56 * (u - .5) - .32 * (v - .5)) : 0;
        const x = side * extent * u * cos(a);
        const y = 5 * layer - 36 * u - 34 * sin(PI * u) - 111 * u * sin(a);
        const z = (v - .5) * 263;
        const depth = x * s + z * c;
        const scale = 1 / (1 + .00095 * (y * tilt - depth * lift));
        return dot((x * c - z * s) * scale, y0 + (y * lift + depth * tilt) * scale,
          layer ? (side < 0 ? blue : violet) : ink, radius, intensity * brightness, flare);
      }
      if (layer) {
        strand(90, side < 0 ? "#73bfff66" : "#a893ff66", .75, t =>
          t < .5 ? leaf(1, 2 * t, .6, 3) : leaf(2 - 2 * t, 1, .75, 3.4));
        return;
      }
      const paper = ctx.createLinearGradient(0, -108, 0, 120);
      paper.addColorStop(0, ink + (moving ? "38" : "26"));
      paper.addColorStop(.52, ink + "09");
      paper.addColorStop(1, ink + "32");
      strand(240, ink + "aa", 1.05, (t, i) => {
        const b = .45 + .42 * cos(t * 15 - clock * 2.1) ** 4;
        const flare = i === 60 || i === 120 ? 10 + 4 * sin(clock * 2) : 0;
        if (t < .25) return leaf(4 * t, 0, b, 4, flare);
        if (t < .5) return leaf(1, 4 * t - 1, b, 4, flare);
        if (t < .75) return leaf(3 - 4 * t, 1, b, 4, flare);
        return leaf(0, 4 - 4 * t, b * .45, 3.5);
      }, paper, intensity);
      for (let row = 0; row < 7; row++) {
        const end = [.63, .78, .72, .76, .46, .74, .56][row];
        const v = .15 + row * .112;
        strand(34, ink + "4b", .68, (t, i) => {
          const pulse = Math.max(0, 1 - Math.abs((clock * .48 - row * .17 + 2) % 1 - t) * 7);
          return leaf(.12 + end * t, v, (.33 + pulse * .54) * (.68 + .32 * sin(i * 13 + row)), 3 + pulse);
        }, null, intensity);
      }
    }
    for (const side of [-1, 1]) {
      for (let layer = 4; layer >= 0; layer--) page(side, layer);
    }
    light(0, y0 - 20, 62, gold, .24);
    // Motes rising from the fold follow the turning page.
    for (let i = 0; i < 104; i++) {
      const { phase, depth } = dust[i];
      const t = (i * .618 + clock * (.14 + .14 * depth)) % 1;
      const x = cos(phase) * (8 + 114 * t) + 19 * t * cos(clock * 1.25);
      const y = 16 * sin(phase) - t * (146 + 56 * depth);
      dot(x, y, i % 3 ? gold : ice, 2.1 + 3.6 * depth, sin(PI * t) * .86, i % 19 ? 0 : 11);
    }
    if (curl > .001) page(1, 0, true);
  }

  // Five inputs, three attention heads, one combined output for the current
  // query. Each row contains illustrative weights for a single query.
  const heads = [
    [[8,46,28,4,14], [51,6,34,3,6], [36,32,5,7,20], [4,6,10,12,68], [19,4,10,59,8]],
    [[12,4,19,6,59], [32,9,13,8,38], [14,8,6,13,59], [38,5,18,7,32], [54,5,26,8,7]],
    [[61,10,15,6,8], [7,52,17,8,16], [12,9,58,7,14], [9,6,16,53,16], [42,8,7,5,38]]
  ];
  const focus = [0, 0, 0, 0, 1];
  let attentionPhase = 4, hoverInput = -1;

  function attentionView() {
    return {
      bob: 5 * sin(clock * .83),
      tilt: pointerX * 13 + 8 * sin(clock * .66),
      height: 128 + pointerY * 12
    };
  }

  function drawAttention(dt) {
    if (hoverInput >= 0) attentionPhase = hoverInput;
    else if (!motion.matches && elapsed >= duration) attentionPhase = (attentionPhase + dt / 5600) % 5;
    const ease = motion.matches ? 1 : 1 - Math.exp(-dt / (hoverInput < 0 ? 600 : 310));
    focus.forEach((value, i) => {
      focus[i] += (Number(i === Math.floor(attentionPhase)) - value) * ease;
    });

    const { bob, tilt, height } = attentionView();
    const palette = [violet, ice, aqua];
    const angle = .73 + tilt * .017;
    const s = sin(angle), c = cos(angle);
    function beam(x1, y1, x2, y2, color, phase, power) {
      for (let k = -1; k <= 1; k++) {
        strand(40, color + (k ? "44" : "88"), k ? .7 : 1.3, t => {
          const x = x1 + (x2 - x1) * smooth(t) + k * sin(PI * t) * 6;
          const y = y1 + (y2 - y1) * t + bob;
          const pulse = Math.max(0, 1 - 5 * Math.abs(t - phase));
          return dot(x, y, color, 2.6 + 3.8 * pulse, power * (.29 + .71 * pulse));
        }, null, power);
      }
    }

    function block(x, y, r, color) {
      const project = (u, v, z) => [x + (c * u - s * v) * r, y + bob + ((s * u + c * v) * .45 - z) * r];
      function face(corners, fill) {
        ctx.globalAlpha = 1;
        ctx.beginPath();
        for (const p of corners) ctx.lineTo(...project(...p));
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.lineWidth = 1.35;
        ctx.strokeStyle = color;
        ctx.stroke();
      }
      face([[1,-1,1],[1,1,1],[1,1,-1],[1,-1,-1]], "#0c2557cc");
      face([[-1,1,1],[1,1,1],[1,1,-1],[-1,1,-1]], "#21377bcc");
      face([[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]], color + "ab");
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 4; j++) {
          const u = i * .5 - .75, v = j * .5 - .75;
          const shine = .55 + .45 * sin(i * 1.7 + j * .84 - clock * 1.08);
          light(...project(u, 1, v), r * .24, color, shine, "dot");
          light(...project(1, u, v), r * .24, color, shine, "dot");
        }
      }
      light(x, y + bob, 2.3 * r, color, .28);
      light(...project(1, 1, 1), r * .4, color, .95, "star");
    }

    // All heads draw on the same inputs. A pulse takes half a cycle to
    // reach the middle, then continues through the three output bundles.
    const cycle = clock / 6.4;
    heads.forEach((weights, j) => {
      const x = (j - 1) * 135;
      const phase = cycle + j * .14;
      for (let i = 0; i < 5; i++) {
        const weight = weights.reduce((sum, row, q) => sum + focus[q] * row[i], 0);
        const t = (phase + i * .045) % 1;
        beam((i - 2) * 81 - tilt, height - 18, x, 26, palette[j], t * 2, .32 + weight / 100);
      }
      for (let i = -1; i <= 1; i++) {
        const t = (phase + .09 + i * .045) % 1;
        beam(x + i * 17, -29, tilt + (j - 1) * 26 + i * 5, -height + 25, palette[j], t * 2 - 1, .96);
      }
    });
    paintParticles();
    palette.forEach((color, j) => block((j - 1) * 135, 0, 28, color));
    focus.forEach((amount, i) => {
      const x = (i - 2) * 81 - tilt;
      light(x, height + bob, 53, ice, amount * .38);
      block(x, height, 16 + 3 * amount, ice);
    });
    block(tilt, -height, 35, ice);
  }

  function drawQuestion() {
    const wave = 6 * sin(clock * 1.22);
    const yaw = .25 * sin(clock * .84) + .38 * pointerX;
    const phase = ((clock * .32) % 1) * 1.46 - .16;
    light(0, -42, 185, violet, .26);
    light(35, -110, 103, pink, .13);
    // Twist a band around a circular hook, then along the normal of its stem.
    for (let j = 0; j < 13; j++) {
      const ink = ["#965aff", lilac, "#ff82da", violet][j % 4];
      strand(142, ink + "77", .82, t => {
        let x, y, nx, ny;
        if (t < .77) {
          const a = PI * (.96 + 1.35 * t / .77);
          nx = cos(a);
          ny = sin(a);
          x = 82 * nx;
          y = -65 + 82 * ny;
        } else {
          const k = (t - .77) / .23;
          const v = .55 * k + .45 * k ** 3, u = 1 - v;
          x = 46.1 * u ** 3;
          y = 2.8 + 94 * v - 32 * v * v;
          const dx = -138.3 * u * u, dy = 94 - 64 * v;
          const length = Math.hypot(dx, dy);
          nx = dy / length;
          ny = -dx / length;
        }
        const angle = j * tau / 13 + t * 5.4 + clock * .58;
        const end = Math.max(0, 1 - Math.min(t, 1 - t) * 19);
        const radius = (23 + 6 * sin(PI * t) - 8 * t * t) * Math.sqrt(1 - end * end);
        const offset = radius * cos(angle), depth = radius * sin(angle);
        const pulse = Math.max(0, 1 - Math.abs(t - phase) * 7);
        return dot((x + nx * offset) * cos(yaw) - depth * sin(yaw),
          y + ny * offset + wave + depth * pointerY * .26, ink, 3 + pulse * 1.6,
          (.43 + .26 * sin(angle) + pulse * .38) * (1 - end * .88),
          j === 0 ? 17 * pulse ** 28 : 0);
      });
    }
    const y = wave + 123;
    const spark = Math.max(0, 1 - Math.abs(phase - 1.12) * 7);
    light(0, y, 70, violet, (.36 + .38 * spark));
    disc(0, y, 23, [[0, "#6434b9"], [.72, "#aa66ec"], [1, "#ffd4fa"]]);
    strand(70, "#ffdeff", 1, t => dot(23 * cos(t * tau), y + 23 * sin(t * tau), pink, 4, .72));
    dot(0, y, pink, 16, 1, 17 + 8 * spark);
  }

  function drawGlobe() {
    const yaw = clock * .35 + pointerX * .68;
    const tilt = .36 + .08 * sin(clock * .72) + pointerY * .25;
    const c = cos(tilt), s = sin(tilt);
    const r = 136;
    light(0, 0, 209, blue, .55);
    disc(0, 0, r, [[0, "#0a244a"], [.7, "#09316b"], [.92, "#145f9e"],
      [.984, "#298dd5"], [1, "#9befff"]]);
    function meridian(a, latitude) {
      const radius = r * cos(latitude);
      const x = radius * cos(a), y = r * sin(latitude), z = radius * sin(a);
      const depth = (y * s + z * c) / r;
      const glow = .5 + .5 * cos(4 * a + latitude * 3);
      return dot(x, y * c - z * s, depth < 0 ? blue : glow > .65 ? aqua : ice,
        3.15 + 1.35 * depth, .16 + smooth((depth + .12) * 2) * (.42 + .35 * glow));
    }
    for (let i = 0; i < 24; i++) {
      const a = i * tau / 24 + yaw;
      strand(56, "#60b3ff30", .68, t => meridian(a, PI * (t - .5)));
    }
    for (let i = 1; i < 12; i++) {
      const latitude = PI * (i / 12 - .5);
      strand(Math.round(146 * cos(latitude)), "#62deff33", .7, t => meridian(t * tau + yaw, latitude));
    }
    for (const side of [-1, 1]) {
      const angle = side * .49 - .18 + pointerX * .12;
      const color = side < 0 ? ice : aqua;
      strand(240, color + "55", .85, (t, i) => {
        const a = t * tau + clock * (side < 0 ? .83 : 1.07) + side * 1.7;
        const x = 193 * cos(a), y = 63 * sin(a);
        const front = smooth(2.5 * sin(a) + .5);
        const visibility = y < 0 ? smooth((Math.hypot(x, y) - r + 8) / 16) : 1;
        const trail = t ** 10;
        return dot(x * cos(angle) - y * sin(angle), y * cos(angle) + x * sin(angle),
          color, 3 + 4 * trail, visibility * (.2 + .42 * front + trail * .62), i === 240 ? 15 + 6 * front : 0);
      });
    }
  }

  function refresh() {
    cancelAnimationFrame(frame);
    if (visible && !document.hidden && ctx) frame = requestAnimationFrame(draw);
  }
  new ResizeObserver(() => {
    const size = Math.round(canvas.clientWidth * Math.min(Math.max(devicePixelRatio, 1.5), 2));
    canvas.width = canvas.height = size;
    layer.width = layer.height = size;
    ctx?.setTransform(size / 500, 0, 0, size / 500, size / 2, size / 2);
    refresh();
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    stage.toggleAttribute("data-visible", visible);
    refresh();
  }).observe(stage);
  motion.addEventListener("change", () => {
    switched = -Infinity;
    if (motion.matches) {
      clock = 0;
      stage.querySelectorAll(".quote-leave").forEach(copy => copy.remove());
      quotes[selected].getAnimations().forEach(animation => animation.cancel());
    }
    attentionPhase = 4;
    hoverInput = -1;
    aimX = aimY = 0;
    refresh();
  });
  document.addEventListener("visibilitychange", refresh);
  function inputAt(x, y) {
    const { bob, tilt, height } = attentionView();
    const i = Math.round((x + tilt) / 81) + 2;
    return i >= 0 && i < 5 && Math.abs(y - height - bob) <= 45 ? i : -1;
  }
  stage.addEventListener("pointermove", event => {
    if (motion.matches || event.pointerType === "touch") return;
    const bounds = canvas.getBoundingClientRect();
    aimX = Math.max(-1, Math.min(1, 2 * (event.clientX - bounds.left) / bounds.width - 1));
    aimY = Math.max(-1, Math.min(1, 2 * (event.clientY - bounds.top) / bounds.height - 1));
    hoverInput = selected === 1 ? inputAt(aimX * 250, aimY * 250) : -1;
  });
  stage.addEventListener("pointerup", event => {
    if (selected !== 1 || event.pointerType !== "touch" || motion.matches) return;
    const bounds = canvas.getBoundingClientRect();
    const row = inputAt((event.clientX - bounds.left) * 500 / bounds.width - 250,
      (event.clientY - bounds.top) * 500 / bounds.height - 250);
    if (row >= 0) attentionPhase = row;
  });
  stage.addEventListener("pointerleave", () => {
    aimX = aimY = 0;
    hoverInput = -1;
  });
  function leaveQuote(quote, direction) {
    // A visual copy lets the live region and link switch immediately.
    const style = getComputedStyle(quote);
    if (Number(style.opacity) < .05) return;
    const copy = document.createElement("div");
    copy.className = "quote-leave";
    copy.inert = true;
    copy.setAttribute("aria-hidden", "true");
    for (const child of quote.children) copy.append(child.cloneNode(true));
    quote.parentElement.append(copy);
    const animation = copy.animate([
      { opacity: style.opacity, transform: style.transform, filter: style.filter },
      { opacity: 0, transform: `translateX(${-direction * 16}px)`, filter: "blur(4px)" }
    ], { duration: 780, fill: "forwards", easing: "cubic-bezier(.38,0,.44,1)" });
    animation.onfinish = () => copy.remove();
  }
  function select(direction) {
    const animate = direction && !motion.matches;
    if (animate) {
      startTurn(direction);
      leaveQuote(quotes[selected], direction);
    }
    selected = (selected + direction + quotes.length) % quotes.length;
    if (selected === 1) {
      attentionPhase = 4;
      focus.fill(0);
      focus[attentionPhase] = 1;
    }
    hoverInput = -1;
    quotes.forEach((quote, i) => { quote.hidden = i !== selected; });
    controls.querySelector("output").textContent = [selected + 1, quotes.length].map(n => String(n).padStart(2,"0")).join(" / ");
    if (animate) {
      quotes[selected].getAnimations().forEach(animation => animation.cancel());
      quotes[selected].animate([
        { transform: `translateX(${direction * 22}px)`, opacity: 0, filter: "blur(4px)" },
        { transform: "none", opacity: 1, filter: "blur(0)" }
      ], { duration: 1290, delay: 460, fill: "backwards", easing: "cubic-bezier(.25,.65,.23,1)" });
    }
    refresh();
  }
  controls.hidden = false;
  controls.firstElementChild.onclick = () => select(-1);
  controls.lastElementChild.onclick = () => select(1);
  select(0);
})();

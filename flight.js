(() => {
  const hero = document.querySelector(".hero");
  const ship = hero.querySelector(".shuttle");
  const plume = ship.querySelector(".exhaust");
  let frame, entered = false;

  // Generate a small, reusable displacement map for the moving bow wave.
  // Browsers without SVG backdrop filters keep the translucent light arcs.
  function prepareLens() {
    const filter = 'url("#flight-lens")';
    if (!navigator.userAgent.includes("Chrome/") || !CSS.supports("backdrop-filter", filter)) return;
    const map = document.createElement("canvas");
    map.width = 192;
    map.height = 128;
    const ctx = map.getContext("2d");
    if (!ctx) return;
    const field = ctx.createImageData(map.width, map.height);
    for (let j = 0; j < map.height; j++) {
      for (let i = 0; i < map.width; i++) {
        const x = (i + .5) / 96 - 1;
        const y = (j + .5) / 64 - 1;
        const r = Math.hypot(x, y);
        const d = (r - .68) / .13;
        const bend = 255 * d * Math.exp(-d * d) / r;
        const k = (j * map.width + i) * 4;
        field.data[k] = 128 + bend * x;
        field.data[k + 1] = 128 + bend * y;
        field.data[k + 3] = 255;
      }
    }
    ctx.putImageData(field, 0, 0);
    const lens = document.getElementById("flight-lens");
    const image = lens.querySelector("feImage");
    image.setAttribute("href", map.toDataURL());
    new ResizeObserver(([entry]) => {
      // Match the untransformed bounds of the ship's ::before layer.
      for (const node of [lens, image]) {
        node.setAttribute("width", entry.contentRect.width * 2.7);
        node.setAttribute("height", entry.contentRect.height * 1.64);
      }
    }).observe(ship);
    ship.style.setProperty("--flight-lens", filter);
  }
  prepareLens();

  function dock() {
    cancelAnimationFrame(frame);
    ship.classList.remove("flying", "launching");
    ship.style.removeProperty("transform");
    ship.style.removeProperty("--thrust");
    ship.style.removeProperty("--warp");
    ship.disabled = !hero.classList.contains("live");
  }

  function fly(launch) {
    if (ship.classList.contains("flying")) return;
    const { left, top, width } = ship.getBoundingClientRect();
    const bounds = hero.getBoundingClientRect();
    const x = left + width / 2;
    const y = top + width / 2;
    const nozzle = ship.offsetWidth * .48;
    const pitch = Math.tan(22 * Math.PI / 180);
    const distance = x + 2 * width;
    const exit = innerWidth - x + 2 * width;
    const arc = Math.min(145, distance * .23);
    const outbound = launch ? 1050 : 0;
    const arrival = launch ? outbound + 240 : 0;
    // Continue from the current plume length, even during the hover transition.
    const initialThrust = launch ? new DOMMatrix(getComputedStyle(plume).transform).a : 0;
    const start = performance.now();
    ship.classList.add("flying");
    if (launch) ship.classList.add("launching");

    function draw(now) {
      const elapsed = Math.max(0, now - start);
      let dx, dy, angle, scale, thrust, warp;
      if (elapsed < outbound) {
        // Build thrust before accelerating away from the camera.
        const t = elapsed / outbound;
        const u = t ** 3;
        warp = Math.min(1, 4 * t * t);
        dx = exit * u;
        dy = -exit * (pitch * u + .32 * u * u);
        angle = Math.atan(-pitch - .64 * u);
        scale = 1 - .68 * u;
        thrust = initialThrust + (1.55 - initialThrust) * Math.sin(Math.min(1, t * 2) * Math.PI / 2);
      } else {
        const t = Math.max(0, (elapsed - arrival) / 2150);
        if (t >= 1) return dock();
        // A cubic approach with a level sweep below the Moon. The tangent
        // at the dock matches the resting pitch, even on narrow screens.
        const u = 1 - (1 - t) ** 2;
        const v = 1 - u;
        warp = Math.min(1, 1.55 * v);
        const brake = arc * pitch;
        dx = -distance * v ** 3 - 1.35 * distance * v ** 2 * u - 3 * arc * v * u ** 2;
        dy = arc * (-.85 * v ** 3 + 1.2 * v ** 2 * u) + 3 * brake * v * u ** 2;
        angle = Math.atan2(
          1.25 * arc * v * v + 2 * (brake - .4 * arc) * v * u - brake * u * u,
          .55 * distance * v * v + 2 * (.45 * distance - arc) * v * u + arc * u * u
        );
        scale = .32 + .68 * u + .25 * Math.sin(Math.PI * u);
        thrust = .23 + 1.25 * v;
      }
      hero.dispatchEvent(new CustomEvent("flightpath", { detail: {
        x: x - bounds.left + dx - Math.cos(angle) * scale * nozzle,
        y: y - bounds.top + dy - Math.sin(angle) * scale * nozzle,
        time: now, outbound: elapsed < outbound
      } }));
      ship.style.transform = `translate(${dx}px,${dy}px) rotate(${angle}rad) scale(${scale})`;
      ship.style.setProperty("--thrust", thrust);
      ship.style.setProperty("--warp", warp);
      frame = requestAnimationFrame(draw);
    }
    draw(start);
  }

  function sync() {
    dock();
    if (!entered && !ship.disabled) fly(false);
    entered = true;
  }
  ship.addEventListener("click", () => fly(true));
  new MutationObserver(sync).observe(hero, { attributes: true, attributeFilter: ["class"] });
  window.addEventListener("resize", dock);
  sync();
})();

// The nozzle is at (0, 0). Positive x points aft, independent of the ship's pitch.
(() => {
  const canvas = document.querySelector(".exhaust");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const hero = canvas.closest(".hero");
  const { sin, cos, PI } = Math;
  ctx.setTransform(-2, 0, 0, 2, 360, 60);

  function gradient(length, colors) {
    const g = ctx.createLinearGradient(0, 0, length, 0);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }
  const mantle = gradient(146, ["#40efff", "#118dffdb", "#594bffc4", "#b970ff75", "#7549ff00"]);
  const core = gradient(115, ["#fff", "#cefaff", "#55eaff", "#438bffaa", "#586aff00"]);
  const fringe = gradient(152, ["#faffff", "#48efff", "#a685ff", "#686aff00"]);
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  halo.addColorStop(0, "#bfffff");
  halo.addColorStop(.32, "#29cfff96");
  halo.addColorStop(1, "#404cff00");

  function glow(x, y, width, height, opacity) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(width, height);
    ctx.globalAlpha = opacity;
    ctx.fillStyle = halo;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }

  const layers = [[150, 10, mantle], [116, 6, core]];
  const sides = [1, -1];
  const sparks = Array.from({ length: 28 }, (_, i) => ({
    speed: 1.1 + i % 7 * .21,
    phase: i * .618,
    spread: sin(4.2 * i),
    color: ["#8fffff", "#fff", "#d0aaff"][i % 3],
    width: 1.5 + i % 5,
    height: .62 + .35 * (i % 3)
  }));

  function paint(t) {
    ctx.clearRect(-12, -30, 192, 60);
    glow(54, 0, 68, 26, .64);
    const pulse = 1 + .065 * sin(13 * t) + .045 * sin(21 * t);
    // Transport ripples down the stream. The narrowing shock cells stay near the nozzle.
    for (const [length, radius, fill] of layers) {
      ctx.beginPath();
      for (const side of sides) {
        for (let i = 0; i <= 48; i++) {
          const u = side === 1 ? i / 48 : 1 - i / 48;
          const x = u * length * pulse;
          const wave = sin(x * .18 - 17 * t + side) + .6 * sin(x * .32 - 23 * t);
          const spread = Math.min(1, x / 22);
          const width = radius * (1 - u) * (.56 + spread * (.31 + .21 * cos(x * .19) + .12 * wave));
          ctx.lineTo(x, side * width + u * (3 * wave + 4 * sin(.06 * x - 8 * t)));
        }
      }
      ctx.fillStyle = fill;
      ctx.fill();
    }
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 4; i++) {
      glow(14 + i * 25 + 2 * sin(12 * t + i), 0, 17, 8 - i, .85 - .16 * i);
    }
    // Fine strands curl out of the hot core and dissolve into separate sparks.
    ctx.strokeStyle = fringe;
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      for (let x = 0; x <= 150; x += 3) {
        const phase = 2.4 * i + x * .055 - t * (7 + i * .42);
        ctx.lineTo(x, Math.min(1, x / 22) * ((6 + x * .045) * sin(phase) + 2 * sin(phase * 2.7)));
      }
      ctx.lineWidth = i % 2 ? .8 : 1.4;
      ctx.globalAlpha = .45;
      ctx.stroke();
    }
    for (let i = 0; i < sparks.length; i++) {
      const spark = sparks[i];
      const u = (t * spark.speed + spark.phase) % 1;
      const x = 8 + u * 158;
      const y = (5 + 18 * u) * spark.spread + 2 * sin(7 * u + i);
      ctx.globalAlpha = .88 * sin(PI * u);
      ctx.fillStyle = spark.color;
      ctx.beginPath();
      ctx.ellipse(x, y, spark.width, spark.height, y / x, 0, 2 * PI);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    glow(4, 0, 12, 10, .82);
    ctx.globalCompositeOperation = "source-over";
  }

  let frame, visible = false;
  function animate(now) {
    paint(now / 1000);
    frame = requestAnimationFrame(animate);
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (visible && !document.hidden && hero.classList.contains("live")) {
      frame = requestAnimationFrame(animate);
    }
  }
  paint(0);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(hero);
  new MutationObserver(sync).observe(hero, { attributes: true, attributeFilter: ["class"] });
  document.addEventListener("visibilitychange", sync);
})();

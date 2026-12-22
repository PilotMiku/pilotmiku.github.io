(() => {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const easing = "cubic-bezier(.16,1,.3,1)";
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
      const show = focused || ratio >= (item.shown ? .4 : .6);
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
  let selected = 0, visible = false, frame = 0, angle = 0, lastTime = 0;
  let pointer = 0, aim = 0, switched = -Infinity;
  const { sin, cos, PI } = Math;
  const story = storyShapes();
  const palettes = [
    ["#8976ff", "#69cbff", "#ffebbb"],
    ["#4078ff", "#29e4ef", "#b0fff8"],
    ["#8662ff", "#bf9bff", "#ffd6fb"],
    ["#3568fc", "#44c7ff", "#8affeb"]
  ];
  const points = story[0].map((_,i) => ({
    shapes: story.map(shape => shape[i]), screen: [0,0,0], start: [0,0,0],
    sky: [0,0,0], lag: Math.random(), id: i
  }));
  // Pre-render one star texture for moving highlights and the scattered field.
  const sparkle = document.createElement("canvas");
  sparkle.width = sparkle.height = 64;
  const brush = sparkle.getContext("2d");
  const glow = brush.createRadialGradient(32,32,0,32,32,32);
  glow.addColorStop(0,"white");
  glow.addColorStop(.16,"#a6eeffcc");
  glow.addColorStop(1,"#266bff00");
  brush.fillStyle = glow;
  brush.fillRect(0,0,64,64);
  brush.fillStyle = "white";
  brush.fill(new Path2D("M32 1Q34 30 60 32Q34 34 32 63Q30 34 4 32Q30 30 32 1"));
  function gleam(x, y, diameter) {
    ctx.drawImage(sparkle,x-diameter/2,y-diameter/2,diameter,diameter);
  }
  function smooth(t) {
    t = Math.min(1, Math.max(0, t));
    return t * t * (3 - 2 * t);
  }
  function scatter() {
    // Preserve the last rendered positions even when a transition is interrupted.
    for (const point of points) {
      const a = Math.random() * 2 * PI;
      const radius = Math.sqrt(Math.random()) * .49;
      const target = [radius * cos(a), radius * sin(a), Math.random() * 1.8 - .9];
      for (let j = 0; j < 3; j++) {
        point.start[j] = point.screen[j];
        point.sky[j] = target[j];
      }
    }
  }
  function draw(time) {
    frame = 0;
    const dt = Math.min(50, time - lastTime);
    lastTime = time;
    if (!motion.matches) angle += dt * .00045;
    pointer += (aim - pointer) * (1 - Math.exp(-dt / 180));
    const size = canvas.width;
    const elapsed = motion.matches ? 2000 : Math.max(0, time - switched);
    const colors = palettes[selected];
    const globe = selected === 3;
    const rotation = globe ? angle + pointer : .22 * sin(angle * 1.7) + pointer * .38;
    const c = cos(rotation), s = sin(rotation);
    const flip = smooth(((angle / 2.2) % 1 - .34) / .62) * PI;
    const gaze = .12 * sin(angle * 2.4) + pointer * .24;
    const aperture = 1 + .09 * sin(angle * 5);
    const wave = sin(angle * 2.3) * .075;
    const orbit = angle * 2.6;
    ctx.clearRect(0, 0, size, size);
    for (const { shapes, screen, start, sky, lag, id } of points) {
      let [x,y,z] = shapes[selected];
      let highlight = 0;
      if (selected === 0 && id >= 2060) {
        // A single sheet curls around the spine, out of the plane of the book.
        const a = flip + sin(flip) * (.26 * x - .18 * y);
        z += x * sin(a) * .63;
        y -= x * sin(a) * .38;
        x *= cos(a);
        highlight = sin(flip);
      } else if (selected === 1) {
        if (id >= 880 && id < 1872) {
          const factor = id < 1200 ? aperture : 1;
          x = x * factor + gaze;
          y = y * factor + wave * .52;
        } else if (id >= 1872) {
          const q = (id - 1872) % 44;
          const flow = (angle * 1.75 + Math.floor(id / 44) * .29) % 1;
          const path = Math.max(0,(q-18)/26);
          x += gaze * path;
          highlight = Math.max(0,1 - Math.abs(flow - path) * 8);
        }
      } else if (selected === 2) {
        y += wave * .58;
        if (id >= 1920) {
          y += wave * .7;
          highlight = .5 + .5 * sin(angle * 5);
        } else {
          const along = (id % 160) / 160;
          highlight = Math.max(0, 1 - Math.abs(along - (angle * .8 % 1)) * 9);
        }
      } else if (globe && id >= 2100) {
        const a = x + orbit;
        x = .98*cos(a);
        y = y * .42*cos(a)+.19*sin(a);
        z = .93*sin(a);
        highlight = (id % 150) / 150;
      }
      const X = c*x - s*z, Z = s*x + c*z;
      const Y = globe ? .9*y - .436*Z : y;
      const depth = globe ? .436*y + .9*Z : Z;
      const scale = (globe ? .335 : .38) / (1 - .09 * depth);
      const out = smooth((elapsed - lag * 210) / 600);
      const into = smooth((elapsed - 910 - (1 - lag) * 270) / 740);
      const dust = out * (1 - into);
      const drift = elapsed < 1920 ? elapsed * .003 + lag * 24 : 0;
      const curl = dust * (.08 + lag * .09);
      const from = (1 - out) * (1 - into);
      screen[0] = start[0] * from + (sky[0] + curl * sin(drift)) * dust + scale * X * into;
      screen[1] = start[1] * from + (sky[1] + curl * cos(drift)) * dust + scale * Y * into;
      screen[2] = start[2] * from + sky[2] * dust + depth * into;
      const d = screen[2];
      const px = size * (.5 + screen[0]), py = size * (.5 + screen[1]);
      const shine = .5 + .5 * sin(angle * 5 + lag * 54);
      const glint = Math.max(0, 1 - Math.abs(screen[0] - .58 * sin(angle * 2.2)) * 10);
      const light = (highlight + glint * .65) * into;
      const dot = Math.max(1, size * (.004 + d * .0014 + light * .0018 + shine * .0008));
      ctx.fillStyle = light > .65 ? "#ffffff" : colors[d + light > .38 ? 2 : d + light > -.14 ? 1 : 0];
      ctx.globalAlpha = Math.min(1, .52 + d * .24 + light * .48 + shine * .27);
      ctx.fillRect(px-dot/2,py-dot/2,dot,dot);
      if (id % 71 === 0 && shine > .72) gleam(px,py,size * .047 * (shine-.72) / .28);
      if (globe && (id === 2249 || id === 2399)) gleam(px,py,size * .088 * into);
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
    if (motion.matches) return;
    const bounds = canvas.getBoundingClientRect();
    aim = Math.max(-.6, Math.min(.6, (event.clientX - bounds.left) / bounds.width - .5));
  });
  stage.addEventListener("pointerleave", () => { aim = 0; });
  function select(direction) {
    selected = (selected + direction + quotes.length) % quotes.length;
    quotes.forEach((quote, i) => { quote.hidden = i !== selected; });
    controls.querySelector("output").textContent = [selected + 1, quotes.length].map(n => String(n).padStart(2,"0")).join(" / ");
    if (!motion.matches && direction) {
      scatter();
      switched = performance.now();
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

  // Each drawing uses 2,400 points so a transition never drops a particle.
  function storyShapes() {
    const { sin, cos, PI } = Math;
    const tau = PI * 2;
    function trace(fn, length, target) {
      for (let i = 0; i < length; i++) target.push(fn(i / length));
    }
    const book = [], attention = [], question = [], globe = [];
    for (const sign of [-1,1]) {
      // Curved leaves, page edges and printed lines.
      const leaf = (u,v,layer=0) => [
        sign * u * (.93 + layer * .025),
        -.44 + v * 1.05 - .18 * sin(PI * u * .83) + layer * .052,
        .28 * sin(PI * u) - layer * .1
      ];
      for (const depth of [0,1,2]) {
        trace(t => leaf(t,1,depth),110,book);
        trace(t => leaf(1,t,depth),100,book);
      }
      trace(t => leaf(t,0),125,book);
      trace(t => leaf(0,t),85,book);
      for (let line=0; line<5; line++) {
        trace(t => leaf(.13 + (line === 4 ? .47 : .76) * t,.19 + .14 * line),38,book);
      }
    }
    for (const y of [-.44,.61]) trace(t => [.93*t,y-.18*sin(PI*t*.83),.28*sin(PI*t)],100,book);
    trace(t => [.93,t*1.05-.53,.02],140,book);
    // Token attention as an eye, with links converging on an iris.
    for (const sign of [-1,1]) {
      for (const layer of [0,1]) {
        trace(t => [1.92*t-.96,sign*(.52+layer*.055)*sin(PI*t),.08*sin(t*PI)],220,attention);
      }
    }
    for (const r of [.15,.19,.34,.38]) {
      trace(t => [r*cos(t*tau),r*sin(t*tau),.18],160,attention);
    }
    for(let i=0;i<22;i++) {
      const a = tau*i/22;
      trace(t => [(.2+.14*t)*cos(a+.3*t),(.2+.14*t)*sin(a+.3*t),.32],16,attention);
    }
    for (let i=0;i<12;i++) {
      const x = (i % 6 - 2.5)*.29, y = i<6 ? -.8 : .8;
      trace(t => [x+.041*cos(t*tau),y+.041*sin(t*tau),.1],18,attention);
      trace(t => [x*(1-t),y*(1-t)+Math.sign(y)*.36*t,0],26,attention);
    }
    // A tube along a curved hook. Offset the strands along its local normal.
    for (let j = 0; j < 12; j++) {
      const phi = tau*j/12;
      trace(t => {
        const r = .417 + .1*cos(phi), a = PI + 1.31*PI*t;
        return [r*cos(a),-.34+r*sin(a),.125*sin(phi)];
      },100,question);
      trace(t => {
        const u = 1-t;
        const x = .234*u*u*u;
        const y = .005 + .477*t - .147*t*t;
        const dx = -.702*u*u, dy = .477 - .294*t;
        const offset = .1*cos(phi)/Math.hypot(dx,dy);
        return [x+dy*offset,y-dx*offset,.125*sin(phi)];
      },60,question);
    }
    trace(t => {
      const h = 2*t-1, a = t*480*2.39996, r = .123*Math.sqrt(1-h*h);
      return [r*cos(a),.64+.123*h,r*sin(a)];
    },480,question);
    for(let i=0;i<12;i++) {
      const a = i*PI/12;
      trace(t => [.81*cos(a)*cos(t*tau),.81*sin(t*tau),.81*sin(a)*cos(t*tau)],100,globe);
    }
    for(let i=1;i<=9;i++) {
      const a = i*PI/10;
      trace(t => [.81*sin(a)*cos(t*tau),.81*cos(a),.81*sin(a)*sin(t*tau)],100,globe);
    }
    for (const sign of [-1,1]) {
      trace(t => [t*tau,sign,0],150,globe);
    }
    return [book,attention,question,globe];
  }
})();

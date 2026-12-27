// Orthographic Earth for "This is for everyone".
function decodeGlobeLand({ width, runs }) {
  const land = new Uint8Array(width * width / 2);
  let offset = 0;
  runs.forEach((length, i) => {
    if (i % 2) land.fill(1, offset, offset + length);
    offset += length;
  });
  return land;
}

// Rotate both the projected routes and the surface point under the pointer
// around the same polar axis. Positive depth is towards the camera.
function globeView(pitch, turn, radius) {
  const { cos, sin, sqrt } = Math;
  const cp = cos(pitch), sp = sin(pitch), a = cos(turn), b = sin(turn);
  function project([x, y, z]) {
    const depth = x*b + z*a;
    return [radius * (x*a - z*b), radius * (sp*depth - cp*y), cp*depth + sp*y];
  }
  function surfacePoint(x, y, roll) {
    const length = Math.max(1, Math.hypot(x, y));
    const u = (x * cos(roll) + y * sin(roll)) / length;
    const v = (y * cos(roll) - x * sin(roll)) / length;
    const z = sqrt(Math.max(0, 1 - u*u - v*v));
    const depth = sp*v + cp*z;
    return [u*a + depth*b, sp*z - cp*v, depth*a - u*b];
  }
  return { project, surfacePoint };
}

function createGlobeScene({ ctx, light, data, mobile }) {
  const { sin, cos, sqrt, PI } = Math;
  const tau = 2 * PI, rad = PI / 180;
  const radius = 144, pitch = 21 * rad;
  const cp = cos(pitch), sp = sin(pitch);
  const width = data.width, height = width / 2;
  const cyan = "#59eeff", blue = "#2686ff", mint = "#6fffe0";
  const violet = "#a877ff", amber = "#ffc477";
  const surface = document.createElement("canvas");
  const pen = surface.getContext("2d");
  let map, projection, pixels, time = 0, ready = false;
  let started = 0, turn = 0, roll = 0, pulse = null;
  const nextFrame = () => new Promise(requestAnimationFrame);

  // Paint the daylit coast, ocean grid and city lights once in longitude /
  // latitude space. No remote tiles or image readback from the page.
  async function buildMap() {
    const land = decodeGlobeLand(data);
    const atlas = document.createElement("canvas");
    atlas.width = width * 2;
    atlas.height = height;
    const brush = atlas.getContext("2d", { willReadFrequently: true });
    const base = brush.createImageData(width, height);
    let seed = 2012;
    const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let y = 0; y < height; y++) {
      if (y && y % 96 === 0) await nextFrame();
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        const inside = land[i];
        const coast = inside && !(land[i - 1] && land[i + 1] && land[i - width] && land[i + width]);
        const grid = x % 60 === 0 || y % 60 === 0;
        const noise = random();
        const dot = inside && x % 5 < 2 && y % 5 < 2;
        const shine = coast ? .85 : dot ? .28 + noise * .52 : grid ? .12 : 0;
        base.data[4*i] = 4 + inside * (9 + noise * 11) + 67 * shine;
        base.data[4*i+1] = 17 + inside * (40 + noise * 37) + 163 * shine;
        base.data[4*i+2] = 54 + inside * (59 + noise * 38) + 117 * shine;
        base.data[4*i+3] = 255;
      }
    }
    brush.putImageData(base, 0, 0);
    await nextFrame();
    brush.globalCompositeOperation = "lighter";
    // The city rank controls the size of each pool of warm light.
    const glow = document.createElement("canvas");
    glow.width = glow.height = 48;
    const lamp = glow.getContext("2d");
    const bloom = lamp.createRadialGradient(24, 24, 0, 24, 24, 24);
    bloom.addColorStop(0, "#ffb84e");
    bloom.addColorStop(.25, "#ff7e2348");
    bloom.addColorStop(1, "#ff730000");
    lamp.fillStyle = bloom;
    lamp.fillRect(0, 0, 48, 48);
    const cities = data.cities;
    for (let i = 0; i < cities.length; i += 3) {
      if (i && i % 1200 === 0) await nextFrame();
      const x = cities[i], y = cities[i + 1], rank = cities[i + 2];
      const r = rank * .86;
      brush.globalAlpha = .42 + rank / 30;
      brush.drawImage(glow, x-r, y-r, r*2, r*2);
      brush.fillStyle = "#ffbc3c";
      for (let j = 0; j < rank * 1.8; j++) {
        const distance = random() ** 2 * r * 1.3, angle = random() * tau;
        const dx = x + Math.round(distance * cos(angle));
        const dy = y + Math.round(distance * sin(angle));
        if (land[dy * width + dx]) brush.fillRect(dx, dy, 1.1, 1.1);
      }
    }
    brush.globalAlpha = 1;
    brush.globalCompositeOperation = "source-over";
    // Two copies let a moving longitude cross the date line continuously.
    brush.drawImage(atlas, 0, 0, width, height, width, 0, width, height);
    map = brush.getImageData(0, 0, width * 2, height).data;
  }

  async function prepare() {
    await buildMap();
    await nextFrame();
    const n = mobile.matches ? 320 : 512;
    surface.width = surface.height = n;
    pixels = pen.createImageData(n, n);
    projection = new Uint32Array(n * n);
    for (let j = 0; j < n; j++) {
      if (j && j % 128 === 0) await nextFrame();
      const y = (2 * j + 1) / n - 1;
      for (let i = 0; i < n; i++) {
        const x = (2 * i + 1) / n - 1;
        const z2 = 1 - x*x - y*y;
        if (z2 < 0) continue;
        const z = sqrt(z2);
        const latitude = Math.asin(sp*z - cp*y);
        const longitude = Math.atan2(x, sp*y + cp*z);
        const row = Math.min(height - 1, Math.floor((.5 - latitude / PI) * height));
        // Eight fractional bits retain subpixel motion at slow rotation.
        projection[j*n+i] = (row * 2 + .5 + longitude / tau) * width * 256;
        pixels.data[4*(j*n+i)+3] = 255;
      }
    }
    ready = true;
  }

  function paintMap(turn) {
    const shift = Math.floor((turn / tau % 1 + 1) % 1 * width * 256);
    const buffer = pixels.data;
    for (let i = 0; i < projection.length; i++) {
      if (!projection[i]) continue;
      const source = projection[i] + shift;
      const u = (source >>> 8) * 4, f = source & 255;
      buffer[4*i] = (map[u] * (256-f) + map[u+4] * f) >>> 8;
      buffer[4*i+1] = (map[u+1] * (256-f) + map[u+5] * f) >>> 8;
      buffer[4*i+2] = (map[u+2] * (256-f) + map[u+6] * f) >>> 8;
    }
    pen.putImageData(pixels, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(surface, -radius, -radius, radius*2, radius*2);
  }

  function stroke(color, thickness, alpha) {
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = thickness;
    ctx.stroke();
  }
  function ring(x, y, r, color, thickness, alpha) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    stroke(color, thickness, alpha);
  }
  function glow(x, y, rx, ry, color, power) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    light(0, 0, rx, color, power);
    ctx.restore();
  }
  function flare(x, y, r, color) {
    light(x, y, r * 2.5, color, .56);
    light(x, y, r, color, .96, "star");
    glow(x, y, r * 3.6, r * .11, color, .75);
  }
  function atmosphere() {
    const twilight = ctx.createLinearGradient(-116, -99, 77, 90);
    twilight.addColorStop(0, "#76a0ddcc");
    twilight.addColorStop(.12, "#285cee58");
    twilight.addColorStop(.48, "#07187510");
    twilight.addColorStop(1, "#03031a75");
    ctx.fillStyle = twilight;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, tau);
    ctx.fill();

    ctx.globalCompositeOperation = "lighter";
    const rim = ctx.createRadialGradient(0, 0, 0, 0, 0, radius + 24);
    for (const [stop, color] of [[0,"#418aff00"],[.49,"#033fff11"],[.75,"#1668ff50"],
      [.831,"#118ffeac"],[.855,"#7bd8ffdc"],[.872,"#3384ff5a"],[1,"#124dff00"]]) {
      rim.addColorStop(stop, color);
    }
    ctx.fillStyle = rim;
    ctx.fillRect(-168,-168,336,336);
    ring(0, 0, radius, cyan, 1.35, .81);
    ring(0, 0, radius + 3, blue, .75, .56);
    const a = -2.27 + .08 * sin(time * .49);
    const x = radius * cos(a), y = radius * sin(a);
    ctx.globalCompositeOperation = "source-over";
    light(x, y, 60, "#ff8337", .62);
    ctx.globalCompositeOperation = "lighter";
    light(x, y, 62, "#ff5a13", .32);
    light(x, y, 26, "#ff8828", .76);
    light(x, y, 15 + sin(time * 2.3), "#ffe08c", 1, "star");
    glow(x, y, 102, 1.55, amber, .92);
    glow(x, y, 46, 4, amber, .43);
  }

  // Illustrative links between cities. Each great-circle route rises above
  // the surface then meets its destination on the rotating Earth.
  const hubs = [
    [106.55,29.56], [139.69,35.68], [103.82,1.35], [151.21,-33.87],
    [77.21,28.61], [55.27,25.20], [36.82,-1.29], [18.42,-33.93],
    [31.24,30.04], [-.13,51.51], [29.01,41.01], [37.62,55.75],
    [-74.01,40.71], [-122.42,37.77], [-99.13,19.43], [-46.63,-23.55],
    [-77.04,-12.05], [-.20,5.60], [-157.86,21.31], [174.76,-36.85]
  ].map(([lng, lat]) => {
    const parallel = cos(lat * rad);
    return [parallel * sin(lng * rad), sin(lat * rad), parallel * cos(lng * rad)];
  });
  const routes = [
    [0,1],[0,2],[0,4],[0,11],[1,3],[1,13],[2,3],[2,6],[3,19],[3,18],[4,5],[4,10],
    [5,6],[5,8],[6,7],[7,15],[7,17],[8,9],[8,17],[9,10],[9,11],[9,12],[9,15],
    [10,11],[12,13],[12,14],[12,15],[13,18],[14,16],[15,16],[15,17],[18,19]
  ].map(([start,end], i) => {
    const a = hubs[start], b = hubs[end];
    const angle = Math.acos(a[0]*b[0] + a[1]*b[1] + a[2]*b[2]);
    const points = Array.from({ length: 41 }, (_, k) => {
      const t = k / 40, r = (1 + .24 * angle * sin(PI * t)) / sin(angle);
      return a.map((v,j) => r * (v * sin(angle * (1-t)) + b[j] * sin(angle * t)));
    });
    return { points, color: [mint, cyan, amber, "#a69aff"][i % 4] };
  });
  // Invert the current view so the clicked location stays on the rotating
  // Earth, even when the pointer moves away during the broadcast.
  function emit(x, y) {
    const origin = globeView(pitch, turn, radius).surfacePoint(x, y, roll);
    pulse = { origin, start: time };
  }

  function wave([x, y, z], angle, alpha) {
    if (angle <= 0 || angle >= PI) return;
    // A circle at a fixed angular distance projects to an ellipse. Only
    // draw the arc whose depth is in front of the horizon.
    const distance = Math.hypot(x, y), r = radius * sin(angle);
    const limit = z * cos(angle) / Math.max(.00001, distance * sin(angle) / radius);
    if (limit <= -1) return;
    const start = Math.acos(Math.min(1, limit));
    const fade = alpha * (1 - angle / PI);
    ctx.save();
    ctx.rotate(Math.atan2(y, x));
    ctx.translate(distance * cos(angle), 0);
    if (z < 0) ctx.scale(-1, 1);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * Math.abs(z), r, 0, start, tau - start);
    stroke(blue, 15, .18 * fade);
    stroke(cyan, 5, .26 * fade);
    stroke(mint, 1.6, fade);
    ctx.restore();
  }

  function network() {
    const { project: view } = globeView(pitch, turn, radius);
    routes.forEach(({ points, color }, i) => {
      const t = (time * (.14 + .026 * (i % 4)) + i * .618) % 1;
      let connected = false;
      ctx.beginPath();
      for (let k = 0; k < points.length; k++) {
        const [x,y,z] = view(points[k]);
        if (z < 0 && x*x + y*y < radius*radius) {
          connected = false;
          continue;
        }
        if (connected) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
        connected = true;
        const age = t * 40 - k;
        if (age > 0 && age <= 6) light(x,y,3.7,color,.58 * (1 - age / 6),"dot");
      }
      stroke(color, 3, .059);
      stroke(color, .86, .51);
      const p = Math.floor(t * 40);
      const [x,y,z] = view(points[p].map((v,j) => v + (points[p+1][j] - v) * (40*t - p)));
      if (z >= 0 || x*x + y*y >= radius*radius) {
        light(x, y, 7, color, .82);
        light(x, y, 4.8, color, .95, "dot");
      }
    });
    const angle = pulse ? (time - pulse.start) * 1.08 : 0;
    if (angle > PI + .22) pulse = null;
    if (pulse) {
      const origin = view(pulse.origin);
      wave(origin, angle, 1);
      wave(origin, angle - .14, .42);
      if (origin[2] > 0) light(origin[0], origin[1], 25, mint, 1 - angle, "star");
    }
    hubs.forEach((point,i) => {
      const [x, y, z] = view(point);
      if (z < 0) return;
      const t = (time * .34 + .48 * i) % 1;
      const color = i % 3 ? amber : mint;
      ring(x, y, 3 + 11 * t, color, .9, .87 * (1 - t) ** 2);
      light(x, y, 14, color, .45);
      light(x, y, 7, color, 1, "dot");
      if (i % 4 === 0) light(x, y, 8 + 2 * sin(time * 2), color, .89, "star");
      if (pulse) {
        const [u,v,w] = pulse.origin;
        const dot = u*point[0] + v*point[1] + w*point[2];
        const distance = Math.acos(Math.min(1, Math.max(-1, dot)));
        const flash = Math.max(0, 1 - Math.abs(angle - distance) / .22);
        light(x, y, 24, amber, flash, "star");
      }
    });
  }

  // A circular orbit projects to an ellipse. Draw its far side first so
  // both the satellite and its entire trail disappear behind the globe.
  function orbit(front, angle, span, height, color, phase) {
    ctx.save();
    ctx.rotate(angle);
    const start = front ? 0 : PI;
    for (const delta of [0, 5]) {
      ctx.beginPath();
      ctx.ellipse(0, 0, span+delta, height+delta*.45, 0, start, start+PI);
      stroke(color, delta ? .8 : 1.2, delta ? .24 : .56);
    }
    for (let i = 80; i >= 0; i--) {
      const a = phase - i * .011;
      if ((sin(a) > 0) !== front) continue;
      const x = span * cos(a), y = height * sin(a), u = 1 - i/80;
      light(x, y, 6, color, .31 * u*u);
      light(x, y, 3, color, .86 * u*u, "dot");
      if (!i) flare(x, y, 12, color);
    }
    ctx.restore();
  }

  function draw(clock, pointerX, pointerY) {
    if (!ready) return;
    time = clock - started;
    turn = 106 * rad - time * .108 + pointerX * .44;
    roll = -.21 + .045 * sin(time * .37) + pointerY * .19;
    ctx.globalCompositeOperation = "lighter";
    light(-38, -36, 212, blue, .63);
    light(54, 38, 178, violet, .45);
    const orbits = front => {
      orbit(front, -.42 + .35*roll, 217, 60, cyan, .67*time + .59);
      orbit(front, .39 + .22*roll, 194, 78, violet, .48*time + 2.8);
    };
    orbits(false);
    ctx.save();
    ctx.rotate(roll);
    paintMap(turn);
    atmosphere();
    network();
    ctx.restore();
    orbits(true);
  }
  return { draw, prepare, emit, reset(clock) { started = clock; pulse = null; } };
}

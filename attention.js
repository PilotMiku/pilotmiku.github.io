// A small, untrained encoder example. Word IDs and positions are separate:
// moving a word changes its sinusoid, but keeps its embedding.
function attentionHeads(tokens) {
  const width = 12, depth = 4;
  const words = [...new Set(tokens)].sort();
  const inputs = tokens.map((word, position) => Array.from({ length: width }, (_, i) => {
    const angle = position / 10000 ** (2 * Math.floor(i / 2) / width);
    const embedding = i === words.indexOf(word) ? Math.sqrt(width) : 0;
    return embedding + (i % 2 ? Math.cos(angle) : Math.sin(angle));
  }));
  const dot = (row, column) => row.reduce((sum, v, i) => sum + v * column[i], 0);

  // Fixed seeds give each head its own reproducible Q, K and V projections.
  return [1757, 2017, 8606].map(seed => {
    function project() {
      const columns = Array.from({ length: depth }, () => Array.from({ length: width }, () => {
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
        return seed / 2 ** 32 - .5;
      }));
      return inputs.map(x => columns.map(column => dot(x, column)));
    }
    const queries = project(), keys = project(), values = project();
    const weights = queries.map(query => {
      const scores = keys.map(key => dot(query, key) / Math.sqrt(depth));
      const max = Math.max(...scores);
      const exps = scores.map(score => Math.exp(score - max));
      const total = exps.reduce((a, b) => a + b);
      return exps.map(e => e / total);
    });
    const output = weights.map(row => row.reduce((sum, weight, i) =>
      sum.map((v, j) => v + weight * values[i][j]), Array(depth).fill(0)));
    return { queries, keys, values, weights, output };
  });
}

// Each lattice node is an actual entry of the attention matrix. Interpolate
// only between nodes and taper to zero one interval outside the matrix.
function attentionSurface(weights, steps) {
  const size = (weights.length + 1) * steps + 1;
  const surface = new Float32Array(size * size);
  const blend = v => (1 - Math.cos(Math.PI * v)) / 2;
  for (let i = 0; i < size; i++) {
    const row = Math.floor(i / steps) - 1, v = blend(i % steps / steps);
    for (let j = 0; j < size; j++) {
      const col = Math.floor(j / steps) - 1, u = blend(j % steps / steps);
      const sample = line => (line?.[col] ?? 0) * (1 - u) + (line?.[col + 1] ?? 0) * u;
      surface[i * size + j] = sample(weights[row]) * (1 - v) + sample(weights[row + 1]) * v;
    }
  }
  return surface;
}

function createAttentionScene({ stage, ctx, light, motion, mobile, refresh }) {
  const title = stage.querySelector(".attention-quote strong");
  const tools = stage.querySelector(".attention-tools");
  const detail = tools.querySelector(".attention-detail div");
  const description = tools.querySelector("#attention-values");
  const emphasis = title.querySelector("em");
  title.querySelector("br").replaceWith(" ");
  const tokens = title.textContent.trim().split(/\s+/);
  const heads = attentionHeads(tokens);
  const colors = ["#61f8ef", "#bb9aff", "#ffbd77"];
  const steps = 8, size = steps * (tokens.length + 1) + 1;
  const surfaces = heads.map(head => attentionSurface(head.weights, steps));
  const field = surfaces[0].slice();
  const xs = new Float32Array(field.length), ys = new Float32Array(field.length);
  const output = tools.querySelector(".attention-output");
  const bars = heads[0].output[0].map(() => output.appendChild(document.createElement("i")));
  let query = 0, scan = 0, head = 0, playTime = 0, pinned = false, lift = 0;
  const wordButtons = tokens.map((word, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.append(i ? word : emphasis);
    button.setAttribute("aria-describedby", "attention-help attention-values");
    button.onclick = () => choose(i, head);
    button.onpointerenter = event => {
      if (event.pointerType === "mouse" && !motion.matches) choose(i, head);
    };
    return button;
  });
  title.replaceChildren(...wordButtons.flatMap((button, i) =>
    [i === 2 ? document.createElement("br") : i ? " " : "", button]));

  const headButtons = heads.map((_, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.style.setProperty("--head-color", colors[i]);
    button.setAttribute("aria-label", "注意力头 " + (i + 1));
    button.setAttribute("aria-describedby", "attention-values");
    const map = document.createElement("canvas");
    map.width = map.height = 60;
    map.setAttribute("aria-hidden", "true");
    button.append(map, "H" + (i + 1));
    button.onclick = () => choose(query, i);
    return tools.querySelector(".attention-heads").appendChild(button);
  });

  function updateLabels() {
    stage.style.setProperty("--attention-color", colors[head]);
    wordButtons.forEach((button, i) => button.setAttribute("aria-pressed", i === query));
    headButtons.forEach((button, i) => {
      button.setAttribute("aria-pressed", head === i);
      const map = button.firstChild.getContext("2d");
      if (!map) return;
      map.clearRect(0, 0, 60, 60);
      heads[i].weights.forEach((row, y) => row.forEach((value, x) => {
        map.fillStyle = y === query ? "#ffffff" : colors[i];
        map.globalAlpha = Math.min(1, (y === query ? .3 : .11) + 1.35 * value);
        map.fillRect(1 + x * 12, 1 + y * 12, 9, 9);
      }));
    });
    const row = heads[head].weights[query], best = row.indexOf(Math.max(...row));
    const rate = document.createElement("b");
    rate.textContent = Math.round(row[best] * 100) + "%";
    detail.replaceChildren(tokens[query] + " → " + tokens[best] + " ", rate);
    description.textContent = "第 " + (head + 1) + " 头，" + tokens[query] + " 的示例权重为 " +
      tokens.map((word, i) => word + " " + (row[i] * 100).toFixed(1) + "%").join("，");
    // Four signed components of the selected row of softmax(QKᵀ/√dₖ)V.
    heads[head].output[query].forEach((value, i) => {
      const amplitude = Math.tanh(value * .9);
      bars[i].style.transform = "translateY(" + (-amplitude * 25) + "%) scaleY(" +
        (.1 + .5 * Math.abs(amplitude)) + ")";
    });
  }

  function choose(nextQuery, nextHead) {
    pinned = true;
    query = nextQuery;
    head = nextHead;
    updateLabels();
    if (motion.matches) refresh();
  }
  function reset() {
    query = scan = head = playTime = 0;
    pinned = false;
    field.set(surfaces[0]);
    updateLabels();
  }
  function show(active) {
    tools.hidden = false;
    tools.inert = !active;
    if (active) reset();
  }
  function resize(width) {
    // Leave space for the heatmaps below the graph on narrow cards.
    lift = Math.min(96, 40500 / Math.max(1, width) - 164);
  }

  const { sin, cos, PI } = Math;
  const last = size - 1;
  const tint = ["#b68aff", "#769aff", "#65f9ff", "#7bffcf", "#ffcd81"];
  function line(color, width, alpha = 1) {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  function trace(offset, stride = 1) {
    ctx.beginPath();
    for (let j = 0; j < size; j++) {
      const index = offset + j * stride;
      ctx.lineTo(xs[index], ys[index]);
    }
  }
  // Move the luminous cross section between rows without changing any of
  // the underlying weights. A settled scan hits the exact sampled row.
  const scanX = new Float32Array(size), scanY = new Float32Array(size);
  function highlight(dt, clock) {
    if (motion.matches || Math.abs(query - scan) < .002) scan = query;
    else scan += (query - scan) * (1 - Math.exp(-dt / 145));
    const row = (scan + 1) * steps, offset = size * Math.floor(row);
    const mix = row - Math.floor(row);
    ctx.beginPath();
    for (let j = 0; j < size; j++) {
      const k = offset + j;
      scanX[j] = xs[k] + mix * (xs[k + size] - xs[k]);
      scanY[j] = ys[k] + mix * (ys[k + size] - ys[k]);
      ctx.lineTo(scanX[j], scanY[j]);
    }
    line(colors[head], 9, .13);
    line(colors[head], 3.8, .36);
    line("#eefffd", 1.28, .91);
    for (let j = steps; j < last; j += steps) {
      const k = offset + j, weight = field[k] + mix * (field[k + size] - field[k]);
      ctx.beginPath();
      ctx.arc(scanX[j], scanY[j], 4.4 + weight * 6, 0, PI * 2);
      line(colors[head], 1.15, .86);
      light(scanX[j], scanY[j], 6 + 17 * weight, colors[head], .84, "star");
    }
    for (let i = 0; i < 3; i++) {
      const t = (clock * .24 + i / 3) % 1;
      const k = Math.floor(t * last), u = t * last - k;
      light(scanX[k] + u * (scanX[k + 1] - scanX[k]), scanY[k] + u * (scanY[k + 1] - scanY[k]),
        10, colors[head], sin(PI * t), "star");
    }
  }
  function draw(clock, pointerX, pointerY, dt, settled) {
    if (mobile.matches) {
      ctx.translate(0, -lift);
      if (lift < 16) ctx.scale(1, .92 + .005 * Math.max(0, lift));
    }
    if (!motion.matches && settled && !pinned && !tools.matches(":focus-within")) {
      playTime += dt;
      if (playTime >= 9000) {
        playTime = 0;
        head = (head + 1) % heads.length;
        updateLabels();
      }
    }
    const yaw = .51 + .14 * sin(clock * .42) + .12 * pointerX;
    const elevation = .36 + .042 * pointerY + .019 * cos(clock * .67);
    const origin = 35 + 4 * sin(clock * .78);
    const c = cos(yaw), s = sin(yaw), cell = 50;
    const project = (x, z, h) => [cell * (x * c - z * s), origin + cell * elevation * (x * s + z * c) - h];
    const target = surfaces[head];
    const ease = motion.matches ? 1 : 1 - Math.exp(-dt / (pinned ? 245 : 480));
    for (let i = 0; i < size; i++) {
      const z = i / steps - 3;
      for (let j = 0; j < size; j++) {
        const index = i * size + j, x = j / steps - 3;
        field[index] += (target[index] - field[index]) * ease;
        xs[index] = cell * (x * c - z * s);
        ys[index] = origin + cell * elevation * (x * s + z * c) - field[index] * 207;
      }
    }
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.globalCompositeOperation = "lighter";
    light(0, 0, 216, "#3651fa", .23);
    light(28, origin, 158, colors[head], .11);

    // A glass base carries the 25 weights underneath the interpolated grid.
    for (const height of [-9, 0]) {
      ctx.beginPath();
      for (const [x, z] of [[-3,-3],[3,-3],[3,3],[-3,3]]) ctx.lineTo(...project(x, z, height));
      ctx.closePath();
      line("#75cdff", 1.1, .62);
      line("#306bff", 6, .11);
    }
    for (let row = 0; row < tokens.length; row++) {
      for (let col = 0; col < tokens.length; col++) {
        const x = col - 2, z = row - 2, k = ((row + 1) * size + col + 1) * steps;
        ctx.beginPath();
        for (const [a, b] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
          ctx.lineTo(...project(x + a * .47, z + b * .47, -3));
        }
        ctx.closePath();
        ctx.fillStyle = row === query ? "#78ffed" : colors[head];
        ctx.globalAlpha = .04 + .58 * field[k];
        ctx.fill();
        line(ctx.fillStyle, .9, row === query ? .9 : .35);
        ctx.beginPath();
        ctx.moveTo(...project(x, z, -3));
        ctx.lineTo(xs[k], ys[k]);
        line(tint[col], 1, .24 + .38 * field[k]);
      }
    }

    const silk = ctx.createLinearGradient(-124, 0, 127, 0);
    tint.forEach((color, i) => silk.addColorStop(i / 4, color));
    const depth = ctx.createLinearGradient(0, -110, 0, 118);
    depth.addColorStop(0, "#297ba8");
    depth.addColorStop(.48, "#123360");
    depth.addColorStop(1, "#100f46");
    const sweep = (clock * .19) % 1;
    // Back to front strips let ridges hide distant grid lines. Batch the
    // grid into rows instead of issuing one stroke per small line segment.
    for (let i = 0; i < last; i++) {
      const start = i * size;
      ctx.globalCompositeOperation = "source-over";
      trace(start);
      for (let j = last; j >= 0; j--) ctx.lineTo(xs[start + size + j], ys[start + size + j]);
      ctx.fillStyle = depth;
      ctx.globalAlpha = .61;
      ctx.fill();
      ctx.globalCompositeOperation = "lighter";
      ctx.beginPath();
      for (let j = 0; j < size; j++) {
        const k = start + j;
        ctx.moveTo(xs[k], ys[k]);
        ctx.lineTo(xs[k + size], ys[k + size]);
      }
      line(colors[head], .74, .36);
      const pulse = Math.max(0, 1 - Math.abs(i / last - sweep) * 12);
      trace(start);
      line(silk, i % steps ? .88 : 1.24, .53 + .42 * pulse);
      if (pulse > 0) line(silk, 4, .12 * pulse);
    }
    for (let i = steps; i < last; i += steps) {
      trace(i, size);
      line(silk, 1, .41);
    }

    highlight(dt, clock);
    // Mark the strongest response in each key column.
    for (let i = 0; i < tokens.length; i++) {
      const index = steps * (i + 1);
      let top = index + steps * size;
      for (let row = 1; row < tokens.length; row++) {
        const p = index + (row + 1) * steps * size;
        if (field[p] > field[top]) top = p;
      }
      const power = field[top];
      const u = xs[top], v = ys[top], color = tint[i];
      const shimmer = .87 + .13 * sin(3 * clock + i);
      light(u, v, 19 + power * 43, color, power * .93);
      light(u, v, 4 + power * 16, color, shimmer, "star");
      for (let j = 0; j < 24; j++) {
        const t = (clock * (.22 + (j % 4) * .056) + j * .618) % 1;
        light(u + sin(39 * j + i) * (6 + 18 * t), v - t * (18 + 40 * power),
          1.8 + j % 3, color, (1 - t) * power, "dot");
      }
    }
  }
  return { draw, show, reset, resize };
}

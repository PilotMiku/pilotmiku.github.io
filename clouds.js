// Render only the moving atmosphere. The sky, sunlight and coastlines remain
// in the original still panorama, which also works without WebGL.
(() => {
  const canvas = document.getElementById("clouds");
  const hero = canvas.closest(".hero");
  const root = document.documentElement;
  let visible = false, frame, last = 0, seconds = 0, gl, program;

  function setup() {
    gl = canvas.getContext("webgl2", {
      antialias: false, depth: false, premultipliedAlpha: false, powerPreference: "low-power"
    });
    if (!gl) return;
    const pipeline = gl.createProgram();
    function attach(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(pipeline, shader);
      gl.deleteShader(shader);
    }
    attach(gl.VERTEX_SHADER, `#version 300 es
      out vec2 uv;
      void main() {
        vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
        uv = vec2(p.x - .5, 1. - p.y);
        gl_Position = vec4(2. * p - 1., 0., 1.);
      }`);
    attach(gl.FRAGMENT_SHADER, `#version 300 es
      precision highp float;
      uniform sampler2D cells;
      uniform float clock, night, span;
      in vec2 uv;
      out vec4 color;

      // Independent wind at two altitudes. Fine eddies move slightly faster
      // than the weather front, so its silhouette evolves as it travels.
      float cloud(vec2 p, float wind) {
        mat2 turn = mat2(1.62, 1.24, -1.24, 1.62);
        float density = 0., weight = .49;
        for (int i = 0; i < 6; ++i) {
          density += weight * texture(cells, p / 256.).r;
          p = turn * p + vec2(wind, .28 * wind);
          weight *= .53;
        }
        return density;
      }
      void main() {
        // The backdrop's horizon is a curved line at 47–49% of its height.
        float x = uv.x * span;
        float d = uv.y - mix(.064, .027, night) - .58 * x * x;
        float depth = 1. / (.45 + max(0., d));
        vec2 pos = vec2(14. * x, 4.2) * depth;
        float wind = clock * .21;
        pos.y += .48 * sin(.87 * pos.x - .85 * wind + .58 * pos.y);
        float low = cloud(pos - vec2(wind, .13 * wind), wind * .11);
        float high = cloud(pos * vec2(1.38, 2.) - vec2(1.9 * wind, -.21 * wind), wind * .2);
        float density = low * .75 + high * .42;
        float edge = smoothstep(.52, .78, density);
        // Backlit crests facing the sunrise, cooler shadows towards the camera.
        float slope = clamp(-dFdy(density) * 9. - dFdx(density) * x * 19., -1., 1.);
        float lit = clamp(.24 + .52 * edge + slope * .62, 0., 1.);
        float warmth = exp(-17. * x * x - max(0., d) * 1.5);
        vec3 shadow = mix(vec3(.42,.59,.84), vec3(.034,.10,.25), night);
        vec3 white = mix(vec3(.98,.98,1.), vec3(.52,.68,.99), night);
        vec3 crest = mix(white, vec3(1.,.75,.62), warmth);
        float opacity = smoothstep(.49, .72, density) * smoothstep(.015, .20, d);
        opacity *= mix(.92, .72, night) * (.45 + .55 * smoothstep(.0,.12,abs(x)));
        color = vec4(mix(shadow,crest,lit),opacity);
      }`);
    gl.linkProgram(pipeline);
    if (!gl.getProgramParameter(pipeline, gl.LINK_STATUS)) {
      gl.deleteProgram(pipeline);
      return;
    }
    gl.useProgram(pipeline);
    const noise = new Uint8Array(256 * 256);
    // Start with the same weather after reload and context restoration.
    let seed = 735;
    for (let i = 0; i < noise.length; i++) {
      seed = (1664525 * seed + 1013904223) >>> 0;
      noise[i] = seed >>> 24;
    }
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, noise);
    gl.generateMipmap(gl.TEXTURE_2D);
    program = {
      clock: gl.getUniformLocation(pipeline, "clock"),
      night: gl.getUniformLocation(pipeline, "night"),
      span: gl.getUniformLocation(pipeline, "span")
    };
  }

  function resize() {
    if (!program || !canvas.clientWidth) return;
    const scale = Math.min(1.25, devicePixelRatio, 1600 / canvas.clientWidth);
    canvas.width = Math.round(canvas.clientWidth * scale);
    canvas.height = Math.round(canvas.clientHeight * scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
    // Mobile crops the center of a 3:1 panorama with background-size: cover.
    const span = innerWidth <= 700 ? canvas.clientWidth / (3 * canvas.parentElement.clientHeight) : 1;
    gl.uniform1f(program.span, span);
  }
  function paint(now) {
    frame = requestAnimationFrame(paint);
    if (last && now - last < 40) return;
    if (last) seconds += Math.min(100, now - last) / 1000;
    last = now;
    gl.uniform1f(program.clock, seconds);
    gl.uniform1f(program.night, root.dataset.theme === "dark" ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function sync() {
    cancelAnimationFrame(frame);
    last = 0;
    if (!visible || document.hidden || !hero.classList.contains("live")) return;
    if (!gl) setup();
    if (!program) return;
    resize();
    frame = requestAnimationFrame(paint);
  }
  canvas.addEventListener("webglcontextlost", event => {
    event.preventDefault();
    cancelAnimationFrame(frame);
    program = null;
  });
  canvas.addEventListener("webglcontextrestored", () => { gl = null; sync(); });
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(canvas);
  new MutationObserver(sync).observe(hero, { attributeFilter: ["class"] });
  document.addEventListener("visibilitychange", sync);
})();

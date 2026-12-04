(() => {
  "use strict";

  const refraction = 'url("#nav-glass-refraction")';
  const spread = 'url("#nav-glass-spread")';
  // Safari and Firefox use the CSS bevel because accepting filter syntax
  // does not guarantee that the engine applies SVG filters to a backdrop.
  if (!navigator.userAgent.includes("Chrome/") || !CSS.supports("backdrop-filter", refraction)) return;

  const header = document.getElementById("site-header");
  const filter = document.getElementById("nav-glass-refraction");
  const field = filter.querySelector("feImage");
  const displacementScale = Number(filter.querySelector("feDisplacementMap").getAttribute("scale"));
  const samplingMargin = -Number(filter.getAttribute("x"));
  const solidGlass = window.matchMedia("(prefers-reduced-transparency: reduce), (forced-colors: active)");
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) return;

  function buildField(width, height, radius) {
    canvas.width = Math.ceil(width / 2);
    canvas.height = Math.ceil(height / 2);
    const image = context.createImageData(canvas.width, canvas.height);
    const innerWidth = width / 2 - radius;
    const innerHeight = height / 2 - radius;

    for (let row = 0; row < canvas.height; row++) {
      const y = ((row + 0.5) / canvas.height - 0.5) * height;
      const edgeY = Math.abs(y) - innerHeight;
      for (let col = 0; col < canvas.width; col++) {
        const x = ((col + 0.5) / canvas.width - 0.5) * width;
        const edgeX = Math.abs(x) - innerWidth;
        const cornerX = Math.max(edgeX, 0);
        const cornerY = Math.max(edgeY, 0);
        const cornerDistance = Math.hypot(cornerX, cornerY);
        const depth = radius - cornerDistance - Math.min(Math.max(edgeX, edgeY), 0);
        const normalX = cornerDistance ? cornerX / cornerDistance : Number(edgeX >= edgeY);
        const normalY = cornerDistance ? cornerY / cornerDistance : Number(edgeY > edgeX);
        const bevel = Math.min(radius, 16 + 22 * normalX);
        const depthRatio = Math.max(0, Math.min(depth / bevel, 1));
        // Sample a narrower area of the backdrop along the outer rim so
        // features spread apart toward the silhouette and settle on the face.
        const sampleDistance = bevel * (0.46 + 0.17 * normalX) * (1 - depthRatio) ** 2;
        const shift = sampleDistance * 255 / displacementScale;
        const offset = (row * canvas.width + col) * 4;
        image.data[offset] = 127.5 - Math.sign(x) * normalX * shift;
        image.data[offset + 1] = 127.5 - Math.sign(y) * normalY * shift;
        image.data[offset + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
    return canvas.toDataURL();
  }

  function updateRefraction() {
    if (solidGlass.matches) {
      header.style.removeProperty("--nav-glass-refraction");
      header.style.removeProperty("--nav-glass-spread");
      return;
    }
    const { width, height } = header.getBoundingClientRect();
    if (!width || !height) return;
    const radius = Math.min(parseFloat(getComputedStyle(header).borderTopLeftRadius), width / 2, height / 2);
    filter.setAttribute("width", width + 2 * samplingMargin);
    filter.setAttribute("height", height + 2 * samplingMargin);
    field.setAttribute("width", width);
    field.setAttribute("height", height);
    field.setAttribute("href", buildField(width, height, radius));
    header.style.setProperty("--nav-glass-refraction", refraction);
    header.style.setProperty("--nav-glass-spread", spread);
  }

  const observer = new ResizeObserver(updateRefraction);
  observer.observe(header, { box: "border-box" });
  solidGlass.addEventListener("change", updateRefraction);
})();

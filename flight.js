(() => {
  const hero = document.querySelector(".hero");
  const ship = hero.querySelector(".shuttle");
  let frame, entered = false;

  function dock() {
    cancelAnimationFrame(frame);
    ship.classList.remove("flying", "launching");
    ship.style.removeProperty("transform");
    ship.style.removeProperty("--thrust");
    ship.disabled = !hero.classList.contains("live");
  }

  function fly(launch) {
    if (ship.classList.contains("flying")) return;
    const { left, width } = ship.getBoundingClientRect();
    const x = left + width / 2;
    const distance = x + 2 * width;
    const exit = innerWidth - x + 2 * width;
    const arc = Math.min(145, distance * .23);
    const outbound = launch ? 1050 : 0;
    const arrival = launch ? outbound + 240 : 0;
    const start = performance.now();
    ship.classList.add("flying");
    if (launch) ship.classList.add("launching");

    function draw(now) {
      const elapsed = Math.max(0, now - start);
      let dx, dy, angle, scale, thrust;
      if (elapsed < outbound) {
        // Build thrust before accelerating away from the camera.
        const t = elapsed / outbound;
        const u = t ** 3;
        dx = exit * u;
        dy = -exit * (.625 * u + .32 * u * u);
        angle = Math.atan(-.625 - .64 * u);
        scale = 1 - .68 * u;
        thrust = .38 + 1.45 * Math.sin(Math.min(1, t * 2) * Math.PI / 2);
      } else {
        const t = Math.max(0, (elapsed - arrival) / 2150);
        if (t >= 1) return dock();
        // A cubic approach with a level sweep below the rings. The tangent
        // at the dock matches the resting pitch, even on narrow screens.
        const u = 1 - (1 - t) ** 2;
        const v = 1 - u;
        const brake = arc * .625;
        dx = -distance * v ** 3 - 1.35 * distance * v ** 2 * u - 3 * arc * v * u ** 2;
        dy = arc * (-.85 * v ** 3 + 1.2 * v ** 2 * u) + 3 * brake * v * u ** 2;
        angle = Math.atan2(
          1.25 * arc * v * v + 2 * (brake - .4 * arc) * v * u - brake * u * u,
          .55 * distance * v * v + 2 * (.45 * distance - arc) * v * u + arc * u * u
        );
        scale = .32 + .68 * u + .25 * Math.sin(Math.PI * u);
        thrust = .38 + 1.2 * v;
      }
      ship.style.transform = `translate(${dx}px,${dy}px) rotate(${angle}rad) scale(${scale})`;
      ship.style.setProperty("--thrust", thrust);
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

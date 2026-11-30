// Archived 2026-11-30: the first home hero. Thirty seats (one cohort) fly from a classroom grid to
// employer cities while the hero is pinned and scrubbed by scroll. Not loaded by the site.
// To restore: paste this function back into src/js/main.js, call heroStory(hero, canvas) where
// heroMap is called, and restore the hero markup from git history or the description in README.md.
// It expects gsap, ScrollTrigger, `mm` (gsap.matchMedia), `reduce` and `fine` in scope.

  function heroStory(hero, canvas) {
    const ctx = canvas.getContext("2d");
    const cols = Number(canvas.dataset.cols);
    const rows = Number(canvas.dataset.rows);
    const top = Number(canvas.dataset.top);
    const bytes = Uint8Array.from(atob(canvas.dataset.map), (c) => c.charCodeAt(0));
    const land = (i) => (bytes[i >> 2] >> ((i & 3) * 2)) & 3;
    const pitch = (2 * Math.PI) / cols;
    const miller = (lat) => 1.25 * Math.log(Math.tan(Math.PI / 4 + (0.4 * lat * Math.PI) / 180));
    const yTop = miller(top);
    const cellOf = (lon, lat) => [((lon + 180) / 360) * cols, (yTop - miller(lat)) / pitch];

    // Where a CIAT cohort goes next. Kabul first: local careers count.
    const cities = [
      ["Kabul", 69.17, 34.53], ["Herat", 62.2, 34.35], ["Mazar-i-Sharif", 67.11, 36.71], ["Kandahar", 65.71, 31.61], ["Jalalabad", 70.45, 34.43],
      ["Toronto", -79.38, 43.65], ["Ottawa", -75.7, 45.42], ["Montréal", -73.57, 45.5], ["Vancouver", -123.12, 49.28], ["Calgary", -114.07, 51.05], ["Waterloo", -80.52, 43.46],
      ["London", -0.13, 51.51], ["Berlin", 13.4, 52.52], ["Amsterdam", 4.9, 52.37], ["Paris", 2.35, 48.86], ["Stockholm", 18.07, 59.33], ["Dublin", -6.26, 53.35], ["Frankfurt", 8.68, 50.11], ["Warsaw", 21.01, 52.23], ["Zurich", 8.54, 47.38],
      ["Dubai", 55.27, 25.2], ["Abu Dhabi", 54.38, 24.45], ["Doha", 51.53, 25.29], ["Riyadh", 46.68, 24.71], ["Istanbul", 28.98, 41.01], ["Muscat", 58.41, 23.59],
      ["Singapore", 103.82, 1.35], ["Kuala Lumpur", 101.69, 3.14], ["Almaty", 76.89, 43.24], ["Tashkent", 69.24, 41.3],
    ];
    // Seat order across the 6 x 5 grid, so flights fan out instead of moving in rows.
    const order = [12, 3, 25, 9, 18, 5, 27, 1, 21, 14, 7, 29, 16, 0, 23, 10, 19, 4, 26, 8, 15, 22, 2, 28, 11, 6, 20, 13, 24, 17];
    const GOLD = 15; // "your seat": it flies to Toronto, the headquarters country.
    const KABUL = cities[0];

    let W = 0, H = 0, dpr = 1, k = 1, ox = 0, oy = 0, colMin = 0, colSpan = 1, seatSize = 18, gap = 10, gx = 0, gy = 0;
    const landLayer = document.createElement("canvas");
    const state = { p: reduce ? 1 : 0, intro: reduce ? 1 : 0 };
    const pointer = { x: -1e4, y: -1e4, on: 0 };
    let dirty = true;

    const project = (lon, lat) => { const [c, r] = cellOf(lon, lat); return [ox + (c - colMin) * k, oy + r * k]; };

    const measure = () => {
      const rect = canvas.getBoundingClientRect();
      W = rect.width; H = rect.height;
      if (!W || !H) return;
      dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      const narrow = W < 768;
      const lonMin = narrow ? -128 : -132, lonMax = narrow ? 108 : 112;
      colMin = ((lonMin + 180) / 360) * cols;
      colSpan = ((lonMax - lonMin) / 360) * cols;
      k = W / colSpan;
      const mapH = rows * k;
      ox = 0;
      oy = narrow ? Math.max(8, H * 0.2 - mapH * 0.35) : (H - mapH) / 2 - H * 0.04;
      // The classroom: right of the headline on wide screens, above it on phones.
      seatSize = Math.max(11, Math.min(26, W * (narrow ? 0.045 : 0.021)));
      gap = seatSize * 0.62;
      const gridW = 6 * seatSize + 5 * gap, gridH = 5 * seatSize + 4 * gap;
      gx = narrow ? (W - gridW) / 2 : W * 0.7 - gridW / 2;
      gy = narrow ? H * 0.2 - gridH / 2 : H * 0.42 - gridH / 2;
      // Land dots, drawn once per size.
      landLayer.width = canvas.width; landLayer.height = canvas.height;
      const l = landLayer.getContext("2d");
      l.setTransform(dpr, 0, 0, dpr, 0, 0);
      l.fillStyle = "rgb(157 176 255)";
      const dot = Math.max(1, k * 0.52);
      const c0 = Math.floor(colMin), c1 = Math.ceil(colMin + colSpan);
      for (let r = 0; r < rows; r++) {
        for (let c = c0; c <= c1; c++) {
          const cc = ((c % cols) + cols) % cols;
          if (!land(r * cols + cc)) continue;
          l.fillRect(ox + (c - colMin) * k, oy + r * k, dot, dot);
        }
      }
      dirty = true;
    };

    const seatXY = (i) => [gx + (i % 6) * (seatSize + gap), gy + Math.floor(i / 6) * (seatSize + gap)];
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const clamp01 = (v) => Math.max(0, Math.min(1, v));

    const roundRect = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); };

    const draw = () => {
      if (!W) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const p = state.p;
      const mapA = clamp01((p - 0.12) / 0.5);
      // World map
      if (mapA > 0) { ctx.globalAlpha = 0.32 * mapA; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(landLayer, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
      const [kx, ky] = project(KABUL[1], KABUL[2]);
      // Flight lines from Kabul
      ctx.lineWidth = 1;
      let hover = null;
      order.forEach((cityIndex, seat) => {
        const t = ease(clamp01((p - (seat / 30) * 0.42) / 0.5));
        const city = cities[cityIndex];
        const [tx, ty] = project(city[1], city[2]);
        if (t > 0.55 && cityIndex !== 0) {
          const a = (t - 0.55) / 0.45;
          const mx = (kx + tx) / 2, my = Math.min(ky, ty) - Math.hypot(tx - kx, ty - ky) * 0.28;
          ctx.globalAlpha = 0.28 * a * mapA;
          ctx.strokeStyle = seat === GOLD ? "rgb(245 184 61)" : "rgb(157 176 255)";
          ctx.beginPath(); ctx.moveTo(kx, ky); ctx.quadraticCurveTo(mx, my, tx, ty); ctx.stroke();
        }
      });
      // Seats becoming cities
      order.forEach((cityIndex, seat) => {
        const t = ease(clamp01((p - (seat / 30) * 0.42) / 0.5));
        const appear = clamp01(state.intro * 30 - seat * 0.85);
        if (appear <= 0) return;
        const [sx, sy] = seatXY(seat);
        const city = cities[cityIndex];
        const [tx, ty] = project(city[1], city[2]);
        const cx0 = sx + seatSize / 2, cy0 = sy + seatSize / 2;
        // Arc the flight a little, like a route on a map.
        const lift = Math.hypot(tx - cx0, ty - cy0) * 0.25;
        const qx = (cx0 + tx) / 2, qy = Math.min(cy0, ty) - lift;
        const u = 1 - t;
        const x = u * u * cx0 + 2 * u * t * qx + t * t * tx;
        const y = u * u * cy0 + 2 * u * t * qy + t * t * ty;
        // Pointer lifts nearby seats in the classroom state.
        let boost = 0;
        if (pointer.on > 0.01) {
          const d = Math.hypot(pointer.x - x, pointer.y - y);
          boost = Math.max(0, 1 - d / (seatSize * 4)) * pointer.on * (1 - t);
          if (t > 0.98 && d < 14 && !hover) hover = { x, y, name: city[0] };
        }
        const size = (seatSize * (1 - t) + 7 * t) * (0.4 + 0.6 * ease(appear)) * (1 + boost * 0.35);
        const radius = size * (0.26 + 0.24 * t);
        ctx.globalAlpha = (0.88 + 0.12 * boost) * Math.min(1, appear * 1.4);
        ctx.fillStyle = seat === GOLD ? "rgb(245 184 61)" : boost > 0.05 ? "rgb(255 255 255)" : t > 0.5 ? "rgb(220 228 255)" : "rgb(232 237 255)";
        roundRect(x - size / 2, y - size / 2, size, size, radius);
        if (t > 0.9) { ctx.globalAlpha = 0.18 * (t - 0.9) * 10; ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill(); }
      });
      // Kabul: the campus
      if (mapA > 0) {
        ctx.globalAlpha = mapA;
        ctx.strokeStyle = "rgb(245 184 61)"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(kx, ky, 11, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = "rgb(255 255 255)";
        ctx.font = "600 12px 'Instrument Sans', sans-serif";
        ctx.fillText("Kabul", kx + 16, ky + 4);
      }
      if (hover) {
        ctx.globalAlpha = 1;
        ctx.font = "600 13px 'Instrument Sans', sans-serif";
        const w = ctx.measureText(hover.name).width + 20;
        ctx.fillStyle = "rgb(255 255 255)";
        roundRect(hover.x - w / 2, hover.y - 38, w, 26, 13);
        ctx.fillStyle = "rgb(10 27 77)";
        ctx.fillText(hover.name, hover.x - w / 2 + 10, hover.y - 20.5);
      }
      ctx.globalAlpha = 1;
    };

    // Text follows the story: the second line lights up as the seats reach the world.
    const line2 = hero.querySelector('[data-hero-line="2"]');
    const hint2 = hero.querySelector('[data-hint="2"]');
    const hint1 = hero.querySelector('[data-hint="1"]');
    const syncText = () => {
      const a = clamp01((state.p - 0.3) / 0.45);
      if (line2) line2.style.color = `rgb(255 255 255 / ${0.28 + 0.72 * a})`;
      if (hint1) hint1.style.transform = `scaleX(${clamp01(state.intro)})`;
      if (hint2) hint2.style.transform = `scaleX(${state.p})`;
    };

    measure();
    new ResizeObserver(() => measure()).observe(canvas);
    gsap.ticker.add(() => { if (dirty) { draw(); syncText(); dirty = false; } });

    if (fine) {
      canvas.parentElement.addEventListener("pointermove", (e) => {
        const r = canvas.getBoundingClientRect();
        pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top;
        gsap.to(pointer, { on: 1, duration: 0.4, onUpdate: () => (dirty = true) });
        dirty = true;
      });
      canvas.parentElement.addEventListener("pointerleave", () => gsap.to(pointer, { on: 0, duration: 0.6, onUpdate: () => (dirty = true) }));
    }

    // Arrival: students take their seats, the headline rises, then the actions.
    const lines = hero.querySelectorAll("[data-hero-line]");
    const fades = hero.querySelectorAll("[data-hero-fade]");
    lines.forEach((l) => (l.style.visibility = "visible"));
    fades.forEach((f) => (f.style.visibility = "visible"));
    if (reduce) { dirty = true; return; }
    const intro = gsap.timeline({ delay: 0.15 });
    intro.from(lines, { yPercent: 60, opacity: 0, duration: 1.2, stagger: 0.12, ease: "expo.out" }, 0)
      .to(state, { intro: 1, duration: 1.6, ease: "power2.out", onUpdate: () => (dirty = true) }, 0.1)
      .from(fades, { y: 24, opacity: 0, duration: 1, stagger: 0.1 }, 0.5);

    // Scroll: the hero holds still while the cohort travels.
    mm.add("(min-width: 0px)", () => {
      gsap.to(state, {
        p: 1, ease: "none", onUpdate: () => (dirty = true),
        scrollTrigger: { trigger: hero, start: "top top", end: () => "+=" + Math.round(innerHeight * 1.1), pin: true, scrub: 0.8, anticipatePin: 1 },
      });
    });
  }

// CIAT site behaviour. Vanilla JS + GSAP (ScrollTrigger, SplitText).
// Every animation explains something: arrival, sequence, a state change or feedback.
// Reduced motion: no pinning, no scrubbing, final states shown at once.

(() => {
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const hasGsap = typeof window.gsap !== "undefined";
  const reveal = () => { root.classList.add("reveal-all"); window.__motionReady = true; };

  /* ---------- Header: solid after scrolling, hides on the way down ---------- */
  const header = document.querySelector("[data-header]");
  const darkHero = document.querySelector("[data-hero], [data-photo-hero], .hero-plain");
  let lastY = scrollY;
  const onScroll = () => {
    const y = scrollY;
    header?.classList.toggle("is-scrolled", y > 16);
    header?.classList.toggle("on-dark", !!darkHero && y < darkHero.offsetHeight - 40);
    const menuOpen = document.querySelector(".mega.is-open");
    if (y > lastY + 6 && y > innerHeight * 0.7 && !menuOpen) header?.classList.add("is-hidden");
    else if (y < lastY - 6) header?.classList.remove("is-hidden");
    lastY = y;
  };

  /* ---------- Schools mega menu ---------- */
  document.querySelectorAll("[data-mega]").forEach((wrap) => {
    const btn = wrap.querySelector("button");
    const panel = wrap.querySelector(".mega");
    let t;
    const set = (open) => { btn.setAttribute("aria-expanded", String(open)); panel.classList.toggle("is-open", open); };
    btn.addEventListener("click", () => { panel.dispatchEvent(new Event("mega:load")); set(btn.getAttribute("aria-expanded") !== "true"); });
    if (fine) {
      wrap.addEventListener("mouseenter", () => { clearTimeout(t); set(true); });
      wrap.addEventListener("mouseleave", () => { t = setTimeout(() => set(false), 160); });
    }
    // Preview photo follows the school under the pointer or focus.
    const preview = panel.querySelector("[data-mega-preview]");
    const rows = [...panel.querySelectorAll("[data-preview]")];
    let loaded = false;
    const load = () => { if (loaded) return; loaded = true; preview?.querySelectorAll("img[data-src]").forEach((im) => (im.src = im.dataset.src)); };
    wrap.addEventListener("pointerenter", load);
    panel.addEventListener("mega:load", load);
    btn.addEventListener("focus", load);
    const pick = (row) => {
      const i = Number(row.dataset.preview);
      rows.forEach((r) => r.classList.toggle("is-active", r === row));
      preview?.querySelectorAll("img").forEach((im, k) => im.classList.toggle("is-active", k === i));
      if (preview) { preview.href = row.href; preview.querySelector("[data-mp-name]").textContent = row.querySelector(".ms-name").textContent; }
    };
    rows.forEach((row) => { row.addEventListener("pointerenter", () => pick(row)); row.addEventListener("focus", () => pick(row)); });
    wrap.addEventListener("keydown", (e) => { if (e.key === "Escape") { set(false); btn.focus(); } });
    wrap.addEventListener("focusout", (e) => { if (!wrap.contains(e.relatedTarget)) set(false); });
    document.addEventListener("click", (e) => { if (!wrap.contains(e.target)) set(false); });
  });

  /* ---------- Phone menu ---------- */
  const sheet = document.querySelector("[data-sheet]");
  const openBtn = document.querySelector("[data-sheet-open]");
  if (sheet && openBtn) {
    const closeBtn = sheet.querySelector("[data-sheet-close]");
    const set = (open) => {
      sheet.classList.toggle("is-open", open);
      sheet.inert = !open;
      openBtn.setAttribute("aria-expanded", String(open));
      root.style.overflow = open ? "hidden" : "";
      if (window.__lenis) open ? window.__lenis.stop() : window.__lenis.start();
      (open ? closeBtn : openBtn).focus();
      if (open && hasGsap && !reduce) gsap.from(sheet.querySelectorAll(".sheet-link, .sheet-sub a"), { y: 24, opacity: 0, duration: 0.6, stagger: 0.04, ease: "power3.out", delay: 0.15 });
    };
    openBtn.addEventListener("click", () => set(true));
    closeBtn.addEventListener("click", () => set(false));
    sheet.addEventListener("click", (e) => { if (e.target.closest("a")) set(false); });
    sheet.addEventListener("keydown", (e) => {
      if (e.key === "Escape") set(false);
      if (e.key !== "Tab") return;
      const items = [...sheet.querySelectorAll("a, button")];
      if (e.shiftKey && document.activeElement === items[0]) { e.preventDefault(); items.at(-1).focus(); }
      else if (!e.shiftKey && document.activeElement === items.at(-1)) { e.preventDefault(); items[0].focus(); }
    });
  }

  /* ---------- Videos: play only while visible, never under reduced motion ---------- */
  document.querySelectorAll("video[data-autoplay]").forEach((v) => {
    if (reduce) { v.removeAttribute("autoplay"); v.pause(); return; }
    new IntersectionObserver(([e]) => { if (e.isIntersecting) v.play().catch(() => {}); else v.pause(); }, { threshold: 0.05 }).observe(v);
  });

  /* ---------- Forms (interest and contact) ---------- */
  document.querySelectorAll("[data-form]").forEach((form) => {
    const status = form.querySelector("[data-form-status]");
    const submit = form.querySelector("[type=submit]");
    const required = (form.dataset.required || "").split(",").filter(Boolean);
    const groups = (form.dataset.groups || "").split(",").filter(Boolean);
    const interest = new URLSearchParams(location.search).get("interest");
    if (interest) form.querySelectorAll(`input[name="interest"][value="${CSS.escape(interest)}"]`).forEach((i) => { i.checked = true; });
    const message = (name) => form.querySelector(`[data-error-for="${name}"]`)?.dataset.message || "Please complete this field.";
    const setError = (name, on) => {
      const box = form.querySelector(`[data-error-for="${name}"]`);
      if (!box) return;
      box.textContent = on ? message(name) : "";
      box.hidden = !on;
      box.closest(".field")?.classList.toggle("is-invalid", on);
      form.querySelectorAll(`[name="${name}"]`).forEach((i) => (on ? i.setAttribute("aria-invalid", "true") : i.removeAttribute("aria-invalid")));
    };
    const check = (name) => {
      let ok;
      if (groups.includes(name)) ok = form.querySelectorAll(`input[name="${name}"]:checked`).length > 0;
      else { const i = form.elements[name]; ok = i.checkValidity() && String(i.value).trim() !== ""; }
      setError(name, !ok);
      return ok;
    };
    required.forEach((n) => form.elements[n]?.addEventListener?.("blur", () => { if (form.elements[n].value) check(n); }));
    form.addEventListener("change", (e) => { if ([...required, ...groups].includes(e.target.name)) check(e.target.name); });
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const bad = [...required, ...groups].filter((n) => !check(n));
      if (bad.length) {
        const first = groups.includes(bad[0]) ? form.querySelector(`input[name="${bad[0]}"]`) : form.elements[bad[0]];
        first.focus();
        status.textContent = "";
        return;
      }
      const data = Object.fromEntries(new FormData(form));
      groups.forEach((g) => { data[g] = [...form.querySelectorAll(`input[name="${g}"]:checked`)].map((i) => i.value); });
      const first = String(data.name || "").trim().split(" ")[0];
      if (!form.dataset.endpoint) {
        status.textContent = `Thank you${first ? ", " + first : ""}. This preview is not connected yet, so nothing was sent.`;
        if (hasGsap && !reduce) gsap.from(status, { y: 8, opacity: 0, duration: 0.5, ease: "power3.out" });
        return;
      }
      submit.disabled = true;
      submit.setAttribute("aria-busy", "true");
      status.textContent = "Sending.";
      try {
        const res = await fetch(form.dataset.endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
        if (!res.ok) throw new Error(String(res.status));
        form.reset();
        status.textContent = form.dataset.success || "Thank you. We will be in touch.";
      } catch {
        status.textContent = "That did not send. Please try again in a moment.";
      } finally {
        submit.disabled = false;
        submit.removeAttribute("aria-busy");
      }
    });
  });

  /* ---------- About: Canada and Kabul. The panel under the pointer (or focus) opens. ---------- */
  document.querySelectorAll("[data-duo]").forEach((duo) => {
    const panels = [...duo.querySelectorAll(".duo-panel")];
    const open = (p) => panels.forEach((x) => x.classList.toggle("is-open", x === p));
    panels.forEach((p) => {
      if (fine) p.addEventListener("pointerenter", () => open(p));
      p.addEventListener("focus", () => open(p));
      p.addEventListener("click", () => open(p));
    });
  });

  /* ---------- FAQ: smooth open and close ---------- */
  document.querySelectorAll(".faq details").forEach((d) => {
    const summary = d.querySelector("summary");
    const answer = d.querySelector(".answer");
    summary.addEventListener("click", (e) => {
      if (!hasGsap || reduce) return;
      e.preventDefault();
      if (d.open) {
        gsap.to(answer, { height: 0, opacity: 0, duration: 0.35, ease: "power2.inOut", onComplete: () => { d.open = false; gsap.set(answer, { clearProps: "all" }); ScrollTrigger.refresh(); } });
      } else {
        d.open = true;
        gsap.from(answer, { height: 0, opacity: 0, duration: 0.5, ease: "power3.out", clearProps: "all", onComplete: () => ScrollTrigger.refresh() });
      }
    });
  });

  if (!hasGsap) { addEventListener("scroll", onScroll, { passive: true }); reveal(); return; }

  gsap.registerPlugin(ScrollTrigger, SplitText);
  gsap.defaults({ ease: "power3.out", duration: 0.9 });

  /* ---------- Smooth scrolling ----------
     Lenis eases the scroll position; ScrollTrigger reads it on the same GSAP tick, so pinned and scrubbed
     sections move in step with the page instead of chasing it. Off under reduced motion. */
  if (!reduce && typeof Lenis !== "undefined") {
    const lenis = new Lenis({ duration: 1.15, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true, touchMultiplier: 1.3 });
    window.__lenis = lenis;
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
    document.addEventListener("click", (e) => {
      const a = e.target.closest('a[href*="#"]');
      if (!a) return;
      const url = new URL(a.href, location.href);
      if (url.pathname !== location.pathname || !url.hash) return;
      const target = document.querySelector(url.hash);
      if (!target) return;
      e.preventDefault();
      lenis.scrollTo(target, { offset: -((header?.offsetHeight || 76) + 16), duration: 1.4 });
      history.replaceState(null, "", url.hash);
    });
  }
  // Header state is a class toggle, not an animation; a passive listener is the cheapest way to keep it exact.
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  const mm = gsap.matchMedia();

  /* ---------- Home hero ----------
     Set up before any pinned section so ScrollTrigger measures the page top to bottom. */
  const hero = document.querySelector("[data-hero]");
  const canvas = hero?.querySelector("[data-hero-canvas]");
  if (canvas) heroMap(hero, canvas);
  const codeCanvas = hero?.querySelector("[data-code-canvas]");
  if (codeCanvas) heroCode(hero, codeCanvas);
  addEventListener("load", () => { ScrollTrigger.sort(); ScrollTrigger.refresh(); });

  /* ---------- Magnetic buttons (feedback: the button leans toward the pointer) ---------- */
  if (fine && !reduce) {
    document.querySelectorAll("[data-magnetic]").forEach((el) => {
      const x = gsap.quickTo(el, "x", { duration: 0.5, ease: "power3.out" });
      const y = gsap.quickTo(el, "y", { duration: 0.5, ease: "power3.out" });
      el.addEventListener("pointermove", (e) => { const r = el.getBoundingClientRect(); x((e.clientX - r.left - r.width / 2) * 0.22); y((e.clientY - r.top - r.height / 2) * 0.3); });
      el.addEventListener("pointerleave", () => { gsap.to(el, { x: 0, y: 0, duration: 0.8, ease: "elastic.out(1, 0.4)" }); });
    });
  }

  /* ---------- Headings ---------- */
  const show = (el) => (el.style.visibility = "visible");
  document.fonts.ready.then(() => {
    // Page titles: words rise from their own line mask on load.
    document.querySelectorAll("[data-split]").forEach((el) => {
      show(el);
      if (reduce) return;
      const s = SplitText.create(el, { type: "lines,words", mask: "lines" });
      gsap.from(s.words, { yPercent: 115, duration: 1.1, stagger: 0.05, ease: "expo.out", delay: 0.1 });
    });
    // Section titles: the same rise, when the title scrolls into view.
    document.querySelectorAll("[data-words]").forEach((el) => {
      show(el);
      if (reduce) return;
      const s = SplitText.create(el, { type: "lines,words", mask: "lines" });
      gsap.from(s.words, { yPercent: 115, duration: 1, stagger: 0.04, ease: "expo.out", scrollTrigger: { trigger: el, start: "top 86%" } });
    });
    // The statement lights up word by word as it is read.
    document.querySelectorAll("[data-scrub-words]").forEach((el) => {
      if (reduce) return;
      const s = SplitText.create(el, { type: "words", wordsClass: "word" });
      gsap.fromTo(s.words, { opacity: 0.14 }, { opacity: 1, stagger: 0.08, ease: "none", scrollTrigger: { trigger: el, start: "top 78%", end: "bottom 42%", scrub: 1 } });
    });
    ScrollTrigger.refresh();
  });

  /* ---------- Fades and staggers on arrival ---------- */
  if (reduce) {
    gsap.set("[data-fade], [data-stagger] > *", { opacity: 1 });
  } else {
    gsap.utils.toArray("[data-fade]").forEach((el) => {
      gsap.fromTo(el, { opacity: 0, y: 28 }, { opacity: 1, y: 0, duration: 1, scrollTrigger: { trigger: el, start: "top 90%" } });
    });
    gsap.utils.toArray("[data-stagger]").forEach((group) => {
      gsap.fromTo(group.children, { opacity: 0, y: 36 }, { opacity: 1, y: 0, duration: 0.9, stagger: 0.07, scrollTrigger: { trigger: group, start: "top 85%" } });
    });
  }

  /* ---------- Counters ---------- */
  document.querySelectorAll("[data-count]").forEach((el) => {
    const end = Number(el.dataset.count);
    if (reduce) return;
    const o = { v: 0 };
    gsap.to(o, { v: end, duration: 1.6, ease: "power2.out", onUpdate: () => (el.textContent = Math.round(o.v)), scrollTrigger: { trigger: el, start: "top 88%" } });
  });

  if (!reduce) {
    /* Wide photo opens up as it enters (storytelling: from detail to scene). */
    document.querySelectorAll("[data-reveal-media]").forEach((el) => {
      const img = el.querySelector("img, video");
      const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: "top 92%", end: "top 25%", scrub: 1 } });
      tl.fromTo(el, { clipPath: "inset(10% 9% 10% 9% round 24px)" }, { clipPath: "inset(0% 0% 0% 0% round 24px)", ease: "none" }, 0)
        .fromTo(img, { scale: 1.22 }, { scale: 1, ease: "none" }, 0);
    });
    /* Gentle depth on tall photos. */
    document.querySelectorAll("[data-parallax] img").forEach((img) => {
      gsap.fromTo(img, { yPercent: -8 }, { yPercent: 0, ease: "none", scrollTrigger: { trigger: img.parentElement, start: "top bottom", end: "bottom top", scrub: 1 } });
    });
    document.querySelectorAll("[data-parallax-wrap] .media-fill").forEach((m) => {
      gsap.fromTo(m, { yPercent: -4 }, { yPercent: 4, ease: "none", scrollTrigger: { trigger: m.parentElement, start: "top bottom", end: "bottom top", scrub: 1 } });
    });
    /* Semester line fills as you read through it. */
    document.querySelectorAll("[data-timeline]").forEach((tl) => {
      gsap.fromTo(tl, { "--progress": 0 }, { "--progress": 1, ease: "none", scrollTrigger: { trigger: tl, start: "top 80%", end: "bottom 60%", scrub: 1 } });
    });
    /* Marquee: the one moving strip on a page. */
    document.querySelectorAll("[data-marquee]").forEach((m) => {
      const track = m.querySelector(".marquee-track");
      track.innerHTML += track.innerHTML;
      const tw = gsap.to(track, { xPercent: -50, duration: 40, ease: "none", repeat: -1 });
      m.addEventListener("mouseenter", () => gsap.to(tw, { timeScale: 0.2, duration: 0.6 }));
      m.addEventListener("mouseleave", () => gsap.to(tw, { timeScale: 1, duration: 0.6 }));
    });
  }

  /* ---------- Home: schools gallery scrolls sideways while pinned (desktop) ---------- */
  const gallery = document.querySelector("[data-gallery]");
  if (gallery && !reduce) {
    mm.add("(min-width: 1024px)", () => {
      const track = gallery.querySelector("[data-gallery-track]");
      const dist = () => Math.max(0, track.scrollWidth - innerWidth);
      gsap.to(track, { x: () => -dist(), ease: "none", scrollTrigger: { trigger: gallery, start: "top top", end: () => "+=" + dist(), pin: true, scrub: 1, invalidateOnRefresh: true, anticipatePin: 1 } });
    });
  }

  /* ---------- Home: how CIAT works. Each card settles back and dims as the next one slides over it. ---------- */
  const stack = document.querySelector("[data-stack]");
  if (stack && !reduce) {
    mm.add("(min-width: 1024px)", () => {
      const items = [...stack.querySelectorAll(".stack-item")];
      items.forEach((item, i) => {
        const next = items[i + 1];
        if (!next) return;
        const card = item.querySelector(".stack-card");
        gsap.to(card, {
          scale: 0.94, "--dim": 0.45, ease: "none",
          scrollTrigger: { trigger: next, start: "top bottom", end: () => "top " + (parseFloat(getComputedStyle(next).top) || 100), scrub: 1, invalidateOnRefresh: true },
        });
      });
      return () => gsap.set(stack.querySelectorAll(".stack-card"), { clearProps: "transform,--dim" });
    });
  }

  /* ---------- Inner page photo heroes: the photo settles in, then drifts slower than the page ---------- */
  document.querySelectorAll("[data-photo-hero]").forEach((hero) => {
    const fades = hero.querySelectorAll("[data-hero-fade]");
    fades.forEach((f) => (f.style.visibility = "visible"));
    if (reduce) return;
    const media = hero.querySelector("[data-photo-zoom]");
    gsap.fromTo(media.querySelector("img"), { scale: 1.14 }, { scale: 1, duration: 2.4, ease: "power2.out" });
    gsap.from(fades, { y: 24, opacity: 0, duration: 1.1, delay: 0.55, stagger: 0.1, ease: "power3.out" });
    gsap.to(media, { yPercent: 14, ease: "none", scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: 1 } });
  });

  /* ---------- Outcomes: from thirty to ten ----------
     The section holds still while the thirty seats rank themselves by their results and the top ten light up.
     Without scroll motion (phones, reduced motion) the final state shows instead. */
  const cohort = document.querySelector("[data-cohort]");
  if (cohort) {
    const countEl = cohort.querySelector("[data-cohort-count]");
    const unitEl = cohort.querySelector("[data-cohort-unit]");
    const showFinal = () => { countEl.textContent = "10"; unitEl.textContent = "of every 30 meet our partners"; };
    showFinal();
    if (!reduce) {
      mm.add("(min-width: 1024px)", () => {
        cohort.classList.add("is-scrubbed");
        const seats = [...cohort.querySelectorAll(".seat")];
        const steps = [...cohort.querySelectorAll(".cohort-step")];
        let seed = 11;
        const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        const scores = seats.map(() => rand());
        const order = seats.map((_, i) => i).sort((a, b) => scores[b] - scores[a]);
        const rank = [];
        order.forEach((seat, r) => (rank[seat] = r));
        const lo = Math.min(...scores), hi = Math.max(...scores);
        const shift = (i, axis) => seats[rank[i]][axis] - seats[i][axis];
        const top = seats.filter((_, i) => rank[i] < 10), rest = seats.filter((_, i) => rank[i] >= 10);
        const n = { v: 30 };
        countEl.textContent = "30"; unitEl.textContent = "students start";
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: cohort, start: "top top", end: "+=220%", pin: true, scrub: 1, anticipatePin: 1, invalidateOnRefresh: true,
            onUpdate: (self) => {
              const step = self.progress < 0.24 ? 0 : self.progress < 0.62 ? 1 : 2;
              steps.forEach((s, k) => s.classList.toggle("is-active", k === step));
            },
          },
        });
        tl.to({}, { duration: 0.5 })
          .to(seats, { x: (i) => shift(i, "offsetLeft"), y: (i) => shift(i, "offsetTop"), opacity: (i) => 0.4 + (0.6 * (scores[i] - lo)) / (hi - lo), duration: 1.5, ease: "power2.inOut", stagger: { each: 0.015, from: "random" } })
          .to(top, { "--on": 1, opacity: 1, duration: 0.6, stagger: 0.03 }, "+=0.15")
          .to(rest, { opacity: 0.1, duration: 0.6 }, "<")
          .to(n, { v: 10, duration: 0.6, ease: "none", onUpdate: () => { countEl.textContent = Math.round(n.v); unitEl.textContent = n.v < 10.5 ? "meet our partners" : "students start"; } }, "<")
          .to({}, { duration: 0.5 });
        return () => { cohort.classList.remove("is-scrubbed"); gsap.set(seats, { clearProps: "all" }); showFinal(); };
      });
    }
  }

  /* ---------- Schools index: a preview photo follows the pointer across the rows ---------- */
  const rows = document.querySelector("[data-rows]");
  if (rows && fine && !reduce) {
    const preview = document.createElement("div");
    preview.className = "row-preview";
    preview.setAttribute("aria-hidden", "true");
    rows.querySelectorAll(".school-row").forEach((row) => {
      const img = row.querySelector(".sr-thumb img").cloneNode();
      img.dataset.key = row.dataset.preview;
      img.style.opacity = 0;
      preview.append(img);
    });
    document.body.append(preview);
    const px = gsap.quickTo(preview, "x", { duration: 0.6, ease: "power3.out" });
    const py = gsap.quickTo(preview, "y", { duration: 0.6, ease: "power3.out" });
    const rot = gsap.quickTo(preview, "rotation", { duration: 0.8, ease: "power3.out" });
    let lastX = 0;
    rows.addEventListener("pointermove", (e) => { px(e.clientX + 28); py(e.clientY - 120); rot(gsap.utils.clamp(-8, 8, (e.clientX - lastX) * 0.6)); lastX = e.clientX; });
    rows.addEventListener("pointerleave", () => gsap.to(preview, { opacity: 0, scale: 0.8, duration: 0.35 }));
    rows.querySelectorAll(".school-row").forEach((row) => {
      row.addEventListener("pointerenter", () => {
        gsap.to(preview, { opacity: 1, scale: 1, duration: 0.45 });
        preview.querySelectorAll("img").forEach((im) => gsap.to(im, { opacity: im.dataset.key === row.dataset.preview ? 1 : 0, duration: 0.35 }));
      });
    });
  }

  window.__motionReady = true;
  root.classList.add("motion-ready");

  /* ---------- Home hero, code version: the decryption field ----------
     Real code from all six schools fills the hero, encrypted: dim ciphertext that keeps the shape of the code
     and keeps changing. Every second or two a block decrypts itself, typed out with a cursor, holds, then
     re-encrypts. The pointer is a decryption lens. Columns drift upward like live logs. Drawing is incremental: only cells whose look changed are repainted. */
  function heroCode(hero, canvas) {
    const data = JSON.parse(document.getElementById("hero-code-data").textContent);
    const KW = new Set(data.keywords);
    const CIPHER = "0123456789abcdefABCDEF#$%&*+=/<>?@[]{}|~^";
    const ctx = canvas.getContext("2d");

    // Colours: 0 cipher, 1 scramble, 2-6 code (text, keyword, string, comment, number), 7-11 the same, bright.
    const STYLES = [
      "rgba(104,128,204,0.44)", "rgba(180,196,255,0.95)",
      "rgba(196,207,240,0.82)", "rgba(154,177,255,0.95)", "rgba(247,192,78,0.88)", "rgba(136,152,204,0.9)", "rgba(216,225,255,0.88)",
      "rgba(240,244,255,1)", "rgba(176,195,255,1)", "rgba(252,204,104,1)", "rgba(168,182,226,1)", "rgba(226,233,255,1)",
    ];

    // Token classes per character: 0 text, 1 keyword, 2 string, 3 comment, 4 number.
    const classify = (line) => {
      const cls = new Uint8Array(line.length);
      const t = line.trimStart();
      if (/^(#|\/\/|--|!|<!--|-----)/.test(t) && !t.startsWith("#!")) { cls.fill(3); return cls; }
      const mark = (re, c) => { for (const m of line.matchAll(re)) for (let i = m.index; i < m.index + m[0].length; i++) if (!cls[i]) cls[i] = c; };
      mark(/"[^"]*"|'[^']*'/g, 2);
      if (t.startsWith("$ ")) { const i = line.indexOf("$"); cls[i] = 2; mark(/(?<=\$ )[\w-]+/g, 1); }
      mark(/<\/?[a-z]+|\/?>/g, 1);
      mark(/\b0x[0-9a-f]+\b|\b\d[\d.:/]*\b/gi, 4);
      mark(/\s-{1,2}[\w-]+/g, 4);
      for (const m of line.matchAll(/[A-Za-z_][\w]*/g)) if (KW.has(m[0])) for (let i = m.index; i < m.index + m[0].length; i++) if (!cls[i]) cls[i] = 1;
      return cls;
    };
    const blocksSrc = data.snippets.map((s) => ({ lines: s.lines, cls: s.lines.map(classify) }));

    let W = 0, H = 0, dpr = 1, fs = 13, cwD = 8, lhD = 18, colChars = 56, gapChars = 6;
    let columns = [], blocks = [], atlas = null, ready = false;
    const lens = { x: -1e4, y: -1e4, tx: -1e4, ty: -1e4, on: 0, target: 0 };
    let inView = true, nextReveal = 0.4;
    const rnd = (n) => (Math.random() * n) | 0;

    // One glyph sheet: every printable ASCII character in every colour, drawn once per size.
    const buildAtlas = () => {
      atlas = document.createElement("canvas");
      atlas.width = 95 * cwD; atlas.height = STYLES.length * lhD;
      const a = atlas.getContext("2d");
      a.font = `${fs * dpr}px "Geist Mono", ui-monospace, monospace`;
      a.textBaseline = "alphabetic";
      STYLES.forEach((st, row) => {
        a.fillStyle = st;
        for (let i = 0; i < 95; i++) a.fillText(String.fromCharCode(32 + i), i * cwD, row * lhD + Math.round(lhD * 0.74));
      });
    };

    // Lay the code out in columns. Each column is a tall strip that loops as it drifts upward.
    const layout = () => {
      const r = canvas.getBoundingClientRect();
      W = r.width; H = r.height;
      if (!W || !H) return false;
      dpr = Math.min(devicePixelRatio || 1, 2);
      fs = W < 420 ? 9.5 : W < 640 ? 10.5 : W < 1100 ? 12 : 13;
      ctx.font = `${fs}px "Geist Mono", ui-monospace, monospace`;
      const cw = ctx.measureText("M").width;
      cwD = Math.max(1, Math.round(cw * dpr));
      lhD = Math.round(fs * 1.62 * dpr);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      buildAtlas();
      const totalChars = Math.floor((W * dpr) / cwD);
      // As many columns as fit, each at least 54 characters (the longest line) and at most 60.
      const n = Math.max(1, Math.floor((totalChars + gapChars) / (54 + gapChars)));
      colChars = Math.max(54, Math.min(60, Math.floor((totalChars - (n - 1) * gapChars) / n)));
      const used = n * colChars + (n - 1) * gapChars;
      const left = Math.floor((totalChars - used) / 2);
      const viewRows = Math.ceil((H * dpr) / lhD);
      columns = []; blocks = [];
      for (let c = 0; c < n; c++) {
        // A different order of snippets in every column.
        const order = blocksSrc.map((_, i) => i).sort(() => Math.random() - 0.5);
        const rows = [];
        let k = 0;
        while (rows.length < viewRows * 1.7 || k < order.length * 0.6) {
          const src = blocksSrc[order[k % order.length]];
          const b = { col: c, row0: rows.length, src, state: 0, t0: 0, hold: 0 };
          blocks.push(b);
          src.lines.forEach((ln, li) => rows.push({ text: ln, cls: src.cls[li], block: b, li }));
          rows.push(null, null);
          k++;
        }
        const strip = document.createElement("canvas");
        strip.width = colChars * cwD; strip.height = rows.length * lhD;
        const count = rows.length * colChars;
        columns.push({
          x: (left + c * (colChars + gapChars)) * cwD, rows, strip, sctx: strip.getContext("2d"),
          off: Math.random() * rows.length * lhD, speed: (reduce ? 0 : 7 + c * 2.3 + Math.random() * 3) * dpr,
          glyph: new Uint8Array(count).map(() => rnd(CIPHER.length)), key: new Int16Array(count).fill(-1),
        });
      }
      columns.forEach((col) => { for (let r = 0; r < col.rows.length; r++) for (let x = 0; x < colChars; x++) paint(col, r, x, 0); });
      ready = true;
      return true;
    };

    // What one cell should look like right now: its style and its character.
    const look = (col, r, x, now, sx, sy) => {
      const row = col.rows[r];
      if (!row || x >= row.text.length || row.text[x] === " ") return -1;
      const real = row.text.charCodeAt(x) - 32;
      const cls = row.cls[x];
      const cipher = CIPHER.charCodeAt(col.glyph[r * colChars + x]) - 32;
      const scramble = CIPHER.charCodeAt(rnd(CIPHER.length)) - 32;
      let stage = 0; // 0 cipher, 1 scramble, 2 plain, 3 bright
      const b = row.block;
      if (b.state === 1) {
        const tc = b.t0 + row.li * 0.1 + x * 0.017;
        stage = now < tc ? 0 : now < tc + 0.2 ? 1 : 2;
      } else if (b.state === 2) stage = 2;
      else if (b.state === 3) {
        const te = b.t0 + row.li * 0.03 + (row.text.length - x) * 0.005;
        stage = now < te ? 2 : now < te + 0.18 ? 1 : 0;
      }
      if (sx !== undefined) {
        if (lens.on > 0.02) {
          const R = lens.r, d = Math.hypot(sx - lens.x, sy - lens.y) / dpr;
          if (d < R) stage = Math.max(stage, d < R * 0.62 ? 3 : d < R * 0.86 ? 2 : 1);
        }
      }
      if (stage === 0) return cipher;
      if (stage === 1) return 95 + scramble;
      return (stage === 3 ? 7 : 2) * 95 + cls * 95 + real;
    };

    // Repaint one cell if its look changed. Keys: style * 95 + glyph.
    const paint = (col, r, x, now, sx, sy) => {
      const i = r * colChars + x;
      const key = look(col, r, x, now, sx, sy);
      if (key === col.key[i]) return;
      col.key[i] = key;
      const dx = x * cwD, dy = r * lhD;
      col.sctx.clearRect(dx, dy, cwD, lhD);
      if (key < 0) return;
      const style = (key / 95) | 0, g = key % 95;
      col.sctx.drawImage(atlas, g * cwD, style * lhD, cwD, lhD, dx, dy, cwD, lhD);
    };

    // Screen y (device px) of a strip row, on the copy that is in view.
    const rowY = (col, r) => {
      const h = col.rows.length * lhD;
      let y = (((r * lhD - col.off) % h) + h) % h;
      if (y > h - lhD) y -= h;
      return y;
    };

    // Cells touched by the lens, this frame and last.
    let touched = [];
    const repaintArea = (now) => {
      const next = [];
      const areas = [];
      if (lens.on > 0.02) areas.push([lens.x, lens.y, (lens.r + 8) * dpr]);
      for (const [ax, ay, R, inner] of areas) {
        columns.forEach((col, ci) => {
          const x0 = Math.max(0, Math.floor((ax - R - col.x) / cwD)), x1 = Math.min(colChars - 1, Math.ceil((ax + R - col.x) / cwD));
          if (x0 > x1) return;
          const h = col.rows.length * lhD;
          for (let y = Math.max(-lhD, ay - R); y <= Math.min(H * dpr, ay + R); y += lhD) {
            const r = ((Math.floor((y + col.off) / lhD) % col.rows.length) + col.rows.length) % col.rows.length;
            const sy = rowY(col, r) + lhD / 2;
            for (let x = x0; x <= x1; x++) {
              const sx = col.x + x * cwD + cwD / 2;
              if (inner > 0 && Math.hypot(sx - ax, sy - ay) < inner) continue;
              next.push(ci, r, x);
            }
          }
        });
      }
      const seen = new Set();
      const run = (list) => {
        for (let n = 0; n < list.length; n += 3) {
          const ci = list[n], r = list[n + 1], x = list[n + 2], id = ci * 1e6 + r * colChars + x;
          if (seen.has(id)) continue;
          seen.add(id);
          const col = columns[ci];
          paint(col, r, x, now, col.x + x * cwD + cwD / 2, rowY(col, r) + lhD / 2);
        }
      };
      run(next);
      run(touched);
      touched = next;
    };

    // A block in view, still encrypted, away from the headline when possible.
    const pickBlock = () => {
      const vis = blocks.filter((b) => {
        if (b.state !== 0) return false;
        const col = columns[b.col];
        const y = rowY(col, b.row0) / dpr;
        const x = columns[b.col].x / dpr;
        const inHeadline = x < W * 0.5 && y + b.src.lines.length * (lhD / dpr) > H * 0.4;
        return !inHeadline && y > H * 0.08 && y + b.src.lines.length * (lhD / dpr) < H * 0.92;
      });
      if (!vis.length) return null;
      return vis[rnd(vis.length)];
    };

    const frame = (time, deltaMs) => {
      if (!inView || document.hidden || !ready) return;
      const now = time, dt = Math.min(0.05, deltaMs / 1000);
      // Pointer easing makes the lens glide.
      lens.x += (lens.tx - lens.x) * 0.22; lens.y += (lens.ty - lens.y) * 0.22; lens.on += (lens.target - lens.on) * 0.12;
      lens.r = Math.max(110, Math.min(170, Math.min(W, H) * 0.17)) * (0.6 + 0.4 * lens.on);

      // Drift.
      columns.forEach((col) => { col.off += col.speed * dt; });

      // Live encryption: a few cipher glyphs change every frame.
      if (!reduce) {
        for (let n = 0; n < 26; n++) {
          const col = columns[rnd(columns.length)];
          const r = rnd(col.rows.length), x = rnd(colChars);
          col.glyph[r * colChars + x] = rnd(CIPHER.length);
          paint(col, r, x, now, col.x + x * cwD + cwD / 2, rowY(col, r) + lhD / 2);
        }
        // Self-decrypting blocks.
        nextReveal -= dt;
        const active = blocks.filter((b) => b.state > 0).length;
        if (nextReveal <= 0 && active < (W < 640 ? 2 : 4)) {
          const b = pickBlock();
          if (b) { b.state = 1; b.t0 = now; b.hold = now + 0.1 * b.src.lines.length + 0.017 * 54 + 0.4; }
          nextReveal = 0.9 + Math.random() * 0.9;
        }
      }
      blocks.forEach((b) => {
        if (b.state === 0) return;
        if (b.state === 1 && now > b.hold) { b.state = 2; b.t0 = now + 3 + Math.random() * 2; }
        else if (b.state === 2 && now > b.t0) { b.state = 3; b.t0 = now; }
        else if (b.state === 3 && now > b.t0 + 0.6) b.state = 0;
        const col = columns[b.col];
        for (let li = 0; li < b.src.lines.length; li++) {
          const r = b.row0 + li, len = b.src.lines[li].length;
          for (let x = 0; x < len; x++) paint(col, r, x, now, col.x + x * cwD + cwD / 2, rowY(col, r) + lhD / 2);
        }
      });

      repaintArea(now);

      // Composite: each column strip, twice so it loops.
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      columns.forEach((col) => {
        const h = col.rows.length * lhD;
        const y = -(((col.off % h) + h) % h);
        ctx.drawImage(col.strip, col.x, y);
        if (y + h < canvas.height) ctx.drawImage(col.strip, col.x, y + h);
      });
      // Typing cursors on blocks that are decrypting.
      ctx.fillStyle = "rgba(157,176,255,0.95)";
      blocks.forEach((b) => {
        if (b.state !== 1) return;
        const col = columns[b.col];
        const t = now - b.t0;
        for (let li = b.src.lines.length - 1; li >= 0; li--) {
          const x = Math.floor((t - li * 0.1) / 0.017);
          if (x < 0) continue;
          const len = b.src.lines[li].length;
          ctx.fillRect(col.x + Math.min(x, len) * cwD, rowY(col, b.row0 + li) + lhD * 0.18, Math.max(2, cwD * 0.6), lhD * 0.68);
          break;
        }
      });
    };

    // Input: the lens follows a mouse.
    hero.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const r = canvas.getBoundingClientRect();
      lens.tx = (e.clientX - r.left) * dpr; lens.ty = (e.clientY - r.top) * dpr;
      if (lens.on < 0.05) { lens.x = lens.tx; lens.y = lens.ty; }
      lens.target = 1;
    });
    hero.addEventListener("pointerleave", () => (lens.target = 0));

    const start = () => {
      if (!layout()) return;
      new ResizeObserver(() => { const r = canvas.getBoundingClientRect(); if (Math.abs(r.width - W) > 2 || Math.abs(r.height - H) > 80) layout(); }).observe(canvas);
      new IntersectionObserver(([en]) => (inView = en.isIntersecting)).observe(hero);
      if (reduce) {
        // A still frame: a few blocks shown decrypted.
        blocks.filter((b) => rowY(columns[b.col], b.row0) / dpr < H * 0.7).slice(0, 4).forEach((b) => (b.state = 2));
        blocks.forEach((b) => { if (b.state === 2) b.t0 = Infinity; });
        frame(0, 16);
        return;
      }
      gsap.ticker.add(frame);
      // The opening move: the field fades in and the first two blocks start decrypting at once.
      gsap.fromTo(canvas, { opacity: 0 }, { opacity: 1, duration: 1.6, ease: "power2.out" });
      for (let n = 0; n < 2; n++) { const b = pickBlock(); if (b) { b.state = 1; b.t0 = gsap.ticker.time + 0.4 + n * 0.5; b.hold = b.t0 + 0.1 * b.src.lines.length + 1.3; } }
    };
    document.fonts.load(`13px "Geist Mono"`).then(start, start);

    const lines = hero.querySelectorAll("[data-hero-line]");
    const fades = hero.querySelectorAll("[data-hero-fade]");
    lines.forEach((l) => (l.style.visibility = "visible"));
    fades.forEach((f) => (f.style.visibility = "visible"));
    if (reduce) return;
    gsap.timeline({ delay: 0.15 })
      .from(lines, { yPercent: 70, opacity: 0, duration: 1.3, stagger: 0.12, ease: "expo.out" }, 0)
      .from(fades, { y: 24, opacity: 0, duration: 1.1, stagger: 0.1, ease: "power3.out" }, 0.4);
  }

  /* ---------- Home hero: a full-width world map you can drag ----------
     The world lights up outward from Kabul, flights leave for the cities graduates can work in,
     the pointer acts as a lens, hovering names a city and clicking sends a flight there. */
  function heroMap(hero, canvas) {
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

    const cities = [
      ["Kabul", "Afghanistan", 69.17, 34.53], ["Herat", "Afghanistan", 62.2, 34.35], ["Mazar-i-Sharif", "Afghanistan", 67.11, 36.71], ["Kandahar", "Afghanistan", 65.71, 31.61],
      ["Toronto", "Canada", -79.38, 43.65], ["Ottawa", "Canada", -75.7, 45.42], ["Montréal", "Canada", -73.57, 45.5], ["Vancouver", "Canada", -123.12, 49.28], ["Calgary", "Canada", -114.07, 51.05], ["Waterloo", "Canada", -80.52, 43.46],
      ["London", "United Kingdom", -0.13, 51.51], ["Berlin", "Germany", 13.4, 52.52], ["Amsterdam", "Netherlands", 4.9, 52.37], ["Paris", "France", 2.35, 48.86], ["Stockholm", "Sweden", 18.07, 59.33], ["Dublin", "Ireland", -6.26, 53.35], ["Frankfurt", "Germany", 8.68, 50.11], ["Warsaw", "Poland", 21.01, 52.23], ["Zurich", "Switzerland", 8.54, 47.38],
      ["Dubai", "United Arab Emirates", 55.27, 25.2], ["Abu Dhabi", "United Arab Emirates", 54.38, 24.45], ["Doha", "Qatar", 51.53, 25.29], ["Riyadh", "Saudi Arabia", 46.68, 24.71], ["Istanbul", "Türkiye", 28.98, 41.01], ["Muscat", "Oman", 58.41, 23.59],
      ["Singapore", "Singapore", 103.82, 1.35], ["Kuala Lumpur", "Malaysia", 101.69, 3.14], ["Almaty", "Kazakhstan", 76.89, 43.24], ["Tashkent", "Uzbekistan", 69.24, 41.3],
    ];
    const cells = cities.map((c) => cellOf(c[2], c[3]));
    const [kc, kr] = cells[0];

    let W = 0, H = 0, dpr = 1, k = 1, oy = 0, stripW = 0, placed = false;
    const strip = document.createElement("canvas");
    const st = { offset: 0, reveal: reduce ? 1 : 0 };
    const ptr = { x: -1e4, y: -1e4, tx: -1e4, ty: -1e4, on: 0, target: 0 };
    const flights = [];
    const pulses = [];
    let hovered = -1, visible = true, lastInput = -1e9, spawnIn = 1.2, throwing = null;
    const smooth = (t) => t * t * (3 - 2 * t);
    const wrapC = (v) => ((v % cols) + cols) % cols;

    const measure = () => {
      const r = canvas.getBoundingClientRect();
      W = r.width; H = r.height;
      if (!W || !H) return;
      dpr = Math.min(devicePixelRatio || 1, 1.75);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      const narrow = W < 768;
      // Cover: the map always fills the hero edge to edge.
      k = Math.max((H * (narrow ? 0.62 : 1.02)) / rows, W / cols);
      oy = narrow ? H * 0.06 : (H - rows * k) / 2;
      stripW = cols * k;
      strip.width = Math.ceil(stripW * dpr); strip.height = Math.ceil(rows * k * dpr);
      const g = strip.getContext("2d");
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.fillStyle = "rgb(157 176 255)";
      const rad = Math.max(0.7, k * 0.24);
      g.beginPath();
      for (let y = 0; y < rows; y++) {
        for (let c = 0; c < cols; c++) {
          if (!land(y * cols + c)) continue;
          const cx = c * k + k / 2, cy = y * k + k / 2;
          g.moveTo(cx + rad, cy); g.arc(cx, cy, rad, 0, Math.PI * 2);
        }
      }
      g.fill();
      if (!placed) { const centreLon = narrow ? 48 : 8; st.offset = ((centreLon + 180) / 360) * cols - W / k / 2; placed = true; }
    };

    // Screen position of a cell column, on the copy of the world that is in view.
    const x0 = () => -wrapC(st.offset) * k;
    const kabulX = () => { let x = kc * k + x0(); if (x < -W * 0.25) x += stripW; return x; };
    const cityXY = (i) => { const kx = kabulX(); return [kx + (cells[i][0] - kc) * k, oy + cells[i][1] * k]; };

    const arcPoint = (ax, ay, bx, by, t) => {
      const lift = Math.hypot(bx - ax, by - ay) * 0.3;
      const cx = (ax + bx) / 2, cy = Math.min(ay, by) - lift;
      const u = 1 - t;
      return [u * u * ax + 2 * u * t * cx + t * t * bx, u * u * ay + 2 * u * t * cy + t * t * by];
    };

    const launch = (i) => {
      if (i <= 0 || flights.some((f) => f.i === i && f.t < 1)) return;
      const [ax, ay] = cityXY(0), [bx, by] = cityXY(i);
      flights.push({ i, t: 0, fade: 1, dur: 1.1 + Math.hypot(bx - ax, by - ay) / 900 });
    };

    const draw = (dt) => {
      if (!W) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const xs = x0();
      const [kx, ky] = [kabulX(), oy + kr * k];

      // Land: the whole world strip, twice so it wraps.
      ctx.globalAlpha = 0.4;
      ctx.drawImage(strip, xs, oy, stripW, rows * k);
      if (xs + stripW < W) ctx.drawImage(strip, xs + stripW, oy, stripW, rows * k);
      // The world lights up outward from Kabul.
      if (st.reveal < 1) {
        const R = Math.hypot(W, H) * 1.1 * st.reveal;
        const g = ctx.createRadialGradient(kx, ky, Math.max(0, R * 0.7), kx, ky, R + 1);
        g.addColorStop(0, "rgba(0,0,0,1)"); g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = "destination-in";
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = "source-over";
      }

      // Lens: dots near the pointer grow, brighten and lean outward.
      if (ptr.on > 0.01) {
        const R = Math.max(110, Math.min(W, H) * 0.16);
        const c0 = Math.floor((ptr.x - R - xs) / k), c1 = Math.ceil((ptr.x + R - xs) / k);
        const r0 = Math.max(0, Math.floor((ptr.y - R - oy) / k)), r1 = Math.min(rows - 1, Math.ceil((ptr.y + R - oy) / k));
        const base = Math.max(0.7, k * 0.24);
        ctx.fillStyle = "rgb(177 194 255)";
        for (let y = r0; y <= r1; y++) {
          for (let c = c0; c <= c1; c++) {
            if (!land(y * cols + wrapC(c))) continue;
            const cx = xs + c * k + k / 2, cy = oy + y * k + k / 2;
            const dx = cx - ptr.x, dy = cy - ptr.y, d = Math.hypot(dx, dy);
            if (d >= R) continue;
            const f = smooth(1 - d / R) * ptr.on;
            const push = f * k * 0.9;
            const px = cx + (d ? (dx / d) * push : 0), py = cy + (d ? (dy / d) * push : 0);
            ctx.globalAlpha = 0.3 + 0.4 * f;
            ctx.beginPath(); ctx.arc(px, py, base * (1 + 1.4 * f), 0, Math.PI * 2); ctx.fill();
          }
        }
      }

      const reveal = st.reveal;
      // Routes and flights.
      ctx.lineCap = "round";
      for (let n = flights.length - 1; n >= 0; n--) {
        const f = flights[n];
        const [bx, by] = cityXY(f.i);
        let landed = false;
        if (f.t < 1) { f.t = Math.min(1, f.t + dt / f.dur); landed = f.t === 1; }
        else if (!reduce) { f.fade -= dt / 2.6; if (f.fade <= 0) { flights.splice(n, 1); continue; } }
        if (landed) pulses.push({ i: f.i, t: 0 });
        const e = f.t < 1 ? 1 - Math.pow(1 - f.t, 2.2) : 1;
        // Faint route behind the plane, which fades after landing.
        ctx.globalAlpha = 0.24 * f.fade * reveal;
        ctx.strokeStyle = "rgb(157 176 255)"; ctx.lineWidth = 1;
        ctx.beginPath();
        for (let s = 0; s <= 24; s++) { const [x, y] = arcPoint(kx, ky, bx, by, (s / 24) * e); s ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.stroke();
        if (f.t < 1) {
          // Bright tail and head.
          const tail = Math.max(0, e - 0.22);
          ctx.lineWidth = 2;
          for (let s = 0; s < 10; s++) {
            const a = tail + ((e - tail) * s) / 10, b = tail + ((e - tail) * (s + 1)) / 10;
            const [x1, y1] = arcPoint(kx, ky, bx, by, a), [x2, y2] = arcPoint(kx, ky, bx, by, b);
            ctx.globalAlpha = (s / 10) * 0.9 * reveal;
            ctx.strokeStyle = "rgb(220 228 255)";
            ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
          }
          const [hx, hy] = arcPoint(kx, ky, bx, by, e);
          ctx.globalAlpha = reveal; ctx.fillStyle = "#fff";
          ctx.beginPath(); ctx.arc(hx, hy, 2.4, 0, Math.PI * 2); ctx.fill();
        }
      }
      // Landing ripples.
      for (let n = pulses.length - 1; n >= 0; n--) {
        const p = pulses[n];
        p.t += dt / 1.1;
        if (p.t >= 1) { pulses.splice(n, 1); continue; }
        const [x, y] = cityXY(p.i);
        ctx.globalAlpha = (1 - p.t) * 0.8 * reveal;
        ctx.strokeStyle = "rgb(157 176 255)"; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(x, y, 3 + p.t * 18, 0, Math.PI * 2); ctx.stroke();
      }

      // Cities.
      for (let i = 1; i < cities.length; i++) {
        const [x, y] = cityXY(i);
        if (x < -20 || x > W + 20) continue;
        const h = i === hovered;
        ctx.globalAlpha = (h ? 1 : 0.85) * reveal;
        ctx.fillStyle = "#fff";
        ctx.beginPath(); ctx.arc(x, y, h ? 4 : 2.4, 0, Math.PI * 2); ctx.fill();
        if (h) { ctx.globalAlpha = 0.25 * reveal; ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.fill(); }
      }
      // Kabul: the campus, in gold.
      ctx.globalAlpha = Math.min(1, reveal * 3);
      ctx.strokeStyle = "rgb(245 184 61)"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(kx, ky, 9, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "rgb(245 184 61)";
      ctx.beginPath(); ctx.arc(kx, ky, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.font = "600 13px 'Instrument Sans', system-ui, sans-serif";
      ctx.fillStyle = "#fff";
      ctx.fillText("Kabul", kx + 15, ky + 4.5);

      // Label for the city under the pointer.
      if (hovered > 0) {
        const [x, y] = cityXY(hovered);
        const name = cities[hovered][0], region = cities[hovered][1];
        ctx.font = "600 13px 'Instrument Sans', system-ui, sans-serif";
        const w1 = ctx.measureText(name).width;
        ctx.font = "500 12px 'Instrument Sans', system-ui, sans-serif";
        const w2 = ctx.measureText(region).width;
        const w = Math.max(w1, w2) + 28, bx = Math.min(W - w - 8, Math.max(8, x - w / 2)), by = y - 66;
        ctx.globalAlpha = 1; ctx.fillStyle = "#fff";
        ctx.beginPath(); ctx.roundRect(bx, by, w, 48, 12); ctx.fill();
        ctx.fillStyle = "#0a1b4d"; ctx.font = "600 13px 'Instrument Sans', system-ui, sans-serif"; ctx.fillText(name, bx + 14, by + 21);
        ctx.fillStyle = "#4a5571"; ctx.font = "500 12px 'Instrument Sans', system-ui, sans-serif"; ctx.fillText(region, bx + 14, by + 37);
      }
      ctx.globalAlpha = 1;
    };

    const tick = (time, deltaMs) => {
      if (!visible || !W) return;
      const dt = Math.min(0.05, deltaMs / 1000);
      // Pointer easing keeps the lens fluid.
      ptr.x += (ptr.tx - ptr.x) * 0.2; ptr.y += (ptr.ty - ptr.y) * 0.2; ptr.on += (ptr.target - ptr.on) * 0.12;
      if (!reduce) {
        // A slow drift east when nobody is touching the map.
        if (!dragging && !throwing && time - lastInput > 3) st.offset += dt * (cols / 520);
        spawnIn -= dt;
        if (spawnIn <= 0 && st.reveal > 0.6) { launch(1 + Math.floor(Math.random() * (cities.length - 1))); spawnIn = 0.55 + Math.random() * 0.5; }
      }
      draw(dt);
    };

    // Dragging, with a short throw on release.
    let dragging = false, moved = 0, lastX = 0, lastT = 0, vel = 0;
    const toLocal = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const nearest = (x, y, max) => {
      let best = -1, bd = max;
      for (let i = 1; i < cities.length; i++) { const [cx, cy] = cityXY(i); const d = Math.hypot(cx - x, cy - y); if (d < bd) { bd = d; best = i; } }
      return best;
    };
    canvas.addEventListener("pointerdown", (e) => {
      dragging = true; moved = 0; lastX = e.clientX; lastT = performance.now(); vel = 0;
      throwing?.kill(); throwing = null;
      canvas.setPointerCapture(e.pointerId);
      hero.classList.add("is-dragging");
    });
    canvas.addEventListener("pointermove", (e) => {
      const [x, y] = toLocal(e);
      ptr.tx = x; ptr.ty = y;
      if (e.pointerType === "mouse") ptr.target = 1;
      lastInput = gsap.ticker.time;
      if (dragging) {
        const now = performance.now(), dx = e.clientX - lastX;
        moved += Math.abs(dx);
        st.offset -= dx / k;
        vel = dx / Math.max(1, now - lastT);
        lastX = e.clientX; lastT = now;
        hovered = -1;
      } else {
        hovered = nearest(x, y, 18);
        hero.classList.toggle("is-pointing", hovered > 0);
      }
    });
    const release = (e) => {
      if (!dragging) return;
      dragging = false;
      hero.classList.remove("is-dragging");
      lastInput = gsap.ticker.time;
      if (moved < 5) {
        const [x, y] = toLocal(e);
        launch(hovered > 0 ? hovered : nearest(x, y, 1e6));
      } else if (!reduce && Math.abs(vel) > 0.05) {
        throwing = gsap.to(st, { offset: st.offset - (vel * 380) / k, duration: 1.4, ease: "power3.out", onComplete: () => (throwing = null) });
      }
    };
    canvas.addEventListener("pointerup", release);
    canvas.addEventListener("pointercancel", () => { dragging = false; hero.classList.remove("is-dragging"); });
    hero.addEventListener("pointerleave", () => { ptr.target = 0; hovered = -1; hero.classList.remove("is-pointing"); });

    measure();
    new ResizeObserver(measure).observe(canvas);
    new IntersectionObserver(([en]) => (visible = en.isIntersecting)).observe(hero);
    if (reduce) { for (let i = 1; i < cities.length; i++) flights.push({ i, t: 1, fade: 1, dur: 1 }); draw(0); }
    gsap.ticker.add(tick);

    // Arrival: the world lights up from Kabul, then the words, then the actions.
    const lines = hero.querySelectorAll("[data-hero-line]");
    const fades = hero.querySelectorAll("[data-hero-fade]");
    lines.forEach((l) => (l.style.visibility = "visible"));
    fades.forEach((f) => (f.style.visibility = "visible"));
    if (reduce) return;
    gsap.timeline({ delay: 0.1 })
      .to(st, { reveal: 1, duration: 2.4, ease: "power2.inOut" }, 0)
      .from(lines, { yPercent: 70, opacity: 0, duration: 1.3, stagger: 0.12, ease: "expo.out" }, 0.25)
      .from(fades, { y: 24, opacity: 0, duration: 1.1, stagger: 0.1, ease: "power3.out" }, 0.6);
  }
})();

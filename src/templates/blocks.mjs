// HTML generators used by pages (<!-- @gen name {...} -->) and the generated school pages.
// Output may contain <!-- @icon --> and <!-- @include --> directives; the build expands them.

import { schools, bySlug } from "../data/schools.mjs";
import { snippets, keywords } from "../data/code.mjs";

// Home hero, code version: the canvas plus the code it shows, as inline JSON (no extra request).
function heroCode() {
  const json = JSON.stringify({ snippets, keywords }).replace(/</g, "\\u003c");
  return `<canvas class="hero-canvas" aria-hidden="true" data-code-canvas></canvas>
  <script type="application/json" id="hero-code-data">${json}</script>`;
}

const ALT = {
  intro: "Two students working through code together at a desk",
  cyber: "A dark workstation with several monitors showing code",
  ai: "Screens showing live data dashboards",
  software: "Two developers reviewing code on a monitor",
  cloud: "An engineer working on a laptop in a data centre",
  business: "A team planning around a whiteboard",
  infra: "Server cabinets with network cabling",
  merit: "A focused student looking at a computer screen",
  live: "A lecturer teaching a class in person",
  practice: "An instructor guiding students in a computer lab",
  employers: "A team collaborating around a computer screen",
  outcomes: "Graduates in blue caps and gowns",
  kabul: "Kabul at dusk, with the mountains behind the city",
  canada: "The Toronto skyline at night",
  lab: "Students working in a bright computer lab",
  coder: "A developer coding in a modern workspace",
  lecture: "Students listening in a lecture hall",
  grads: "Graduates throwing their caps in the air",
  world: "A city skyline at night",
  interview: "Two colleagues talking through work in a bright office",
  office: "A team working together around a table with laptops",
};

export function img(key, { cls = "", sizes = "(min-width: 1024px) 50vw, 100vw", eager = false, alt } = {}) {
  const a = alt ?? ALT[key] ?? "";
  return `<img class="${cls}" src="/assets/media/${key}-1800.webp" srcset="/assets/media/${key}-900.webp 900w, /assets/media/${key}-1800.webp 1800w" sizes="${sizes}" alt="${a}" width="1800" height="1200" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
}


// Home: horizontal gallery of school cards.
function schoolCards() {
  return schools
    .map(
      (s) => `<a class="school-card" href="/schools/${s.slug}/" data-card>
          <span class="sc-media">${img(s.photo, { sizes: "(min-width: 1024px) 30vw, 85vw" })}</span>
          <span class="sc-body">
            <span class="sc-icon" aria-hidden="true"><!-- @icon ${s.icon}:duotone --></span>
            <span class="sc-title">${s.name}</span>
            <span class="sc-text">${s.promise}</span>
            <span class="sc-go" aria-hidden="true"><!-- @icon arrow-up-right:bold --></span>
          </span>
        </a>`
    )
    .join("\n");
}

// Schools index: large rows with a cursor-following preview image.
function schoolRows() {
  return schools
    .map(
      (s) => `<a class="school-row" href="/schools/${s.slug}/" data-preview="${s.photo}">
          <span class="sr-name">${s.name}</span>
          <span class="sr-promise">${s.promise}</span>
          <span class="sr-meta"><span class="sr-go" aria-hidden="true"><!-- @icon arrow-right:bold --></span></span>
          <span class="sr-thumb" aria-hidden="true">${img(s.photo, { sizes: "40vw", alt: "" })}</span>
        </a>`
    )
    .join("\n");
}

// Header mega menu: the schools on the left, a photo of the one under the pointer on the right.
// Preview photos load on first open (data-src), so the menu costs nothing until it is used.
function schoolMenu() {
  const rows = schools
    .map(
      (s, i) => `<a class="menu-school${i === 0 ? " is-active" : ""}" href="/schools/${s.slug}/" data-preview="${i}">
                <span class="ms-name">${s.name}</span>
                <span class="ms-promise">${s.promise}</span>
                <span class="ms-arrow" aria-hidden="true"><!-- @icon arrow-right:bold --></span>
              </a>`
    )
    .join("\n");
  const photos = schools
    .map((s, i) => `<img data-src="/assets/media/${s.photo}-900.webp" alt="" width="900" height="600" decoding="async"${i === 0 ? ' class="is-active"' : ""}>`)
    .join("");
  return `<div class="mega-inner">
              <div class="mega-list">
                ${rows}
                <a class="mega-all" href="/schools/">All schools <!-- @icon arrow-right:bold --></a>
              </div>
              <a class="mega-preview" href="/schools/${schools[0].slug}/" tabindex="-1" aria-hidden="true" data-mega-preview>
                ${photos}
                <span class="mp-cap"><span class="mp-name" data-mp-name>${schools[0].name}</span><span class="mp-go">View school <!-- @icon arrow-right:bold --></span></span>
              </a>
            </div>`;
}

function otherSchools({ except }) {
  return schools
    .filter((s) => s.slug !== except)
    .map(
      (s) => `<a class="mini-school" href="/schools/${s.slug}/">
          <span class="mini-media">${img(s.photo, { sizes: "300px", alt: "" })}</span>
          <span class="mini-name">${s.name}</span>
          <span class="mini-go" aria-hidden="true"><!-- @icon arrow-right:bold --></span>
        </a>`
    )
    .join("\n");
}

export const blockGenerators = { img: ({ key, alt, sizes, eager, cls }) => img(key, { alt, sizes, eager, cls }), "school-cards": schoolCards, "school-rows": schoolRows, "school-menu": schoolMenu, "other-schools": otherSchools, "hero-code": heroCode, seats: ({ n = 30 }) => Array.from({ length: n }, () => '<span class="seat"></span>').join("") };

// A full school page body.
export function schoolPage(slug) {
  const s = bySlug[slug];
  const media = img(s.photo, { cls: "media-fill", eager: true, sizes: "(min-width: 1024px) 55vw, 100vw" });

  const facts = [["Length", "Two years"], ["Class size", "25 to 30"], ["Teaching", "Live, in English"], ["Qualification", "Canadian diploma*"]];

  const semesters = s.semesters
    ? `<section class="wrap section" aria-labelledby="sem-title">
      <h2 id="sem-title" class="h2 max-w-[16ch]" data-words>Four semesters. One direction.</h2>
      <ol class="timeline mt-14 lg:mt-20" data-timeline>
        ${s.semesters.map((m, i) => `<li class="tl-step"><span class="tl-num">0${i + 1}</span><h3 class="h4">${m.title}</h3><p class="text-ink-2">${m.text}</p></li>`).join("")}
      </ol>
    </section>`
    : "";

  return `
    <section class="wrap page-top" aria-labelledby="page-title">
      <nav class="crumbs" aria-label="Breadcrumb"><a href="/schools/">Schools</a><!-- @icon caret-right:bold --><span aria-current="page">${s.name}</span></nav>
      <div class="school-hero">
        <div class="sh-copy">
          <span class="icon-tile"><!-- @icon ${s.icon}:duotone --></span>
          <h1 id="page-title" class="h1 mt-6" data-split>${s.full}</h1>
          <p class="lead mt-6 max-w-[30ch]" data-fade>${s.promise}</p>
          <p class="text-ink-2 mt-4 max-w-[46ch]" data-fade>${s.intro}</p>
          <div class="mt-10 flex flex-wrap gap-3" data-fade>
            <a class="btn btn-primary" href="/admissions/?interest=${s.slug}#register" data-magnetic>Register interest</a>
            <a class="btn btn-ghost" href="#learn">What you will learn</a>
          </div>
        </div>
        <div class="sh-media" data-parallax-wrap>${media}</div>
      </div>
      <dl class="facts" data-stagger>
        ${facts.map(([k, v]) => `<div class="fact"><dt>${k}</dt><dd>${v}</dd></div>`).join("")}
      </dl>
      <p class="caption mt-4">*Canadian-issued qualification, subject to regulatory approval.</p>
    </section>

    <section class="wrap section" id="learn" aria-labelledby="learn-title">
      <h2 id="learn-title" class="h2 max-w-[18ch]" data-words>What you will learn.</h2>
      <div class="learn-grid mt-12 lg:mt-16" data-stagger>
        ${s.learn.map((l) => `<article class="learn-card"><span class="icon-tile"><!-- @icon ${l.icon}:duotone --></span><h3 class="h4 mt-10">${l.title}</h3><p class="text-ink-2 mt-2">${l.text}</p></article>`).join("")}
      </div>
    </section>

    ${semesters}

    <section class="panel-dark section-tight" aria-labelledby="roles-title">
      <div class="wrap">
        <div class="roles-layout">
          <div>
            <h2 id="roles-title" class="h2 text-white max-w-[14ch]" data-words>Where it leads.</h2>
            <p class="text-on-dark-2 mt-5 max-w-[40ch]">The roles this diploma prepares you for.</p>
          </div>
          <ul class="roles" data-stagger>
            ${s.roles.map((r) => `<li class="role">${r}</li>`).join("")}
          </ul>
        </div>
      </div>
    </section>

    <section class="wrap section" aria-labelledby="others-title">
      <div class="flex flex-wrap items-end justify-between gap-6">
        <h2 id="others-title" class="h3">Other schools</h2>
        <a class="link" href="/schools/">All schools <!-- @icon arrow-right:bold --></a>
      </div>
      <div class="mini-track mt-8">
        <!-- @gen other-schools {"except": "${s.slug}"} -->
      </div>
    </section>

    <!-- @include closing -->`;
}

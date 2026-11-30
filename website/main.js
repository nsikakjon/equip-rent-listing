// PrimeMach marketing site: links, live quote, and scroll motion. No libraries.
(function () {
  const config = window.PRIMEMACH || {};
  const appUrl = (config.appUrl || "").replace(/\/$/, "");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  // --- Links to the booking app, WhatsApp and email (all set in config.js) ---
  $$("[data-app]").forEach((a) => (a.href = appUrl + a.dataset.app));
  const waNumber = (config.whatsapp || "").replace(/\D/g, "");
  $$("[data-wa]").forEach((a) => {
    if (waNumber) {
      a.href = "https://wa.me/" + waNumber + "?text=Hi";
      a.target = "_blank";
      a.rel = "noopener";
    } else a.remove();
  });
  if (waNumber) $$("[data-wa-fallback]").forEach((a) => a.classList.add("btn-ghost"));
  $$("[data-email]").forEach((a) => {
    a.href = "mailto:" + config.email;
    a.textContent = config.email;
  });
  $$("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));

  // Hero search sends people to the app's equipment search
  const search = $("[data-search]");
  search?.addEventListener("submit", (e) => {
    e.preventDefault();
    const q = new FormData(search).get("q").toString().trim();
    window.location.href = appUrl + "/equipment" + (q ? "?q=" + encodeURIComponent(q) : "");
  });

  // --- Live quote. Same rules as src/lib/pricing.ts in the app ---
  const DAILY = 290000;
  const naira = (n) => "₦" + Math.round(n).toLocaleString("en-NG");
  const days = $("[data-days]");
  function updateQuote() {
    const d = Number(days.value);
    const rental = DAILY * d;
    const fee = rental * 0.05;
    const waiver = rental * 0.1;
    const deposit = DAILY;
    const set = (k, v) => ($(`[data-q="${k}"]`).textContent = naira(v));
    set("rental", rental);
    set("fee", fee);
    set("waiver", waiver);
    set("deposit", deposit);
    set("total", rental + fee + waiver + deposit);
    $("[data-days-out]").textContent = d;
    days.style.setProperty("--fill", ((d - 1) / 13) * 100 + "%");
  }
  if (days) {
    days.addEventListener("input", updateQuote);
    updateQuote();
  }

  // --- Mobile menu ---
  const menuBtn = $(".menu-btn");
  const menu = $("#mobile-menu");
  menuBtn?.addEventListener("click", () => {
    const open = menuBtn.getAttribute("aria-expanded") === "true";
    menuBtn.setAttribute("aria-expanded", String(!open));
    menu.hidden = open;
  });
  $$("#mobile-menu a").forEach((a) => a.addEventListener("click", () => {
    menuBtn.setAttribute("aria-expanded", "false");
    menu.hidden = true;
  }));

  // --- Page loaded: start the hero headline animation ---
  requestAnimationFrame(() => setTimeout(() => document.documentElement.classList.add("loaded"), reduceMotion ? 0 : 450));

  // --- Reveal on scroll ---
  const revealer = new IntersectionObserver(
    (entries) => entries.forEach((en) => {
      if (en.isIntersecting) {
        en.target.classList.add("in");
        revealer.unobserve(en.target);
      }
    }),
    { threshold: 0.15, rootMargin: "0px 0px -8% 0px" },
  );
  $$(".reveal").forEach((el, i) => {
    el.style.transitionDelay = (i % 4) * 0.08 + "s";
    revealer.observe(el);
  });

  // --- Count-up numbers ---
  const counter = new IntersectionObserver((entries) => entries.forEach((en) => {
    if (!en.isIntersecting) return;
    const el = en.target;
    const target = Number(el.dataset.count);
    counter.unobserve(el);
    if (reduceMotion || target === 0) return void (el.textContent = target);
    const start = performance.now();
    const tick = (t) => {
      const p = Math.min(1, (t - start) / 1400);
      el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }), { threshold: 0.6 });
  $$("[data-count]").forEach((el) => counter.observe(el));

  // --- WhatsApp chat plays when it scrolls into view ---
  const chat = $("[data-chat]");
  if (chat) {
    const msgs = $$(".msg", chat);
    new IntersectionObserver((entries, obs) => {
      if (!entries[0].isIntersecting) return;
      obs.disconnect();
      msgs.forEach((m, i) => setTimeout(() => m.classList.add("show"), reduceMotion ? 0 : i * 650));
    }, { threshold: 0.4 }).observe(chat);
  }

  if (reduceMotion) return;

  // --- Cursor spotlight in the hero ---
  const hero = $(".hero");
  hero?.addEventListener("pointermove", (e) => {
    const r = hero.getBoundingClientRect();
    hero.style.setProperty("--mx", e.clientX - r.left + "px");
    hero.style.setProperty("--my", e.clientY - r.top + "px");
  });

  // --- Quote card tilts toward the pointer ---
  $$(".tilt").forEach((card) => {
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      card.style.transform = `perspective(900px) rotateY(${x * 8}deg) rotateX(${-y * 8}deg)`;
    });
    card.addEventListener("pointerleave", () => (card.style.transform = ""));
  });

  // --- Magnetic buttons ---
  if (window.matchMedia("(pointer: fine)").matches) {
    $$(".magnetic").forEach((btn) => {
      btn.addEventListener("pointermove", (e) => {
        const r = btn.getBoundingClientRect();
        btn.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.25}px, ${(e.clientY - r.top - r.height / 2) * 0.35}px)`;
      });
      btn.addEventListener("pointerleave", () => (btn.style.transform = ""));
    });
  }

  // --- Scroll-driven motion: nav, digger boom, fleet rail, how-it-works meter ---
  const nav = $(".nav");
  const digger = $(".digger");
  const fleet = $(".fleet");
  const rail = $("[data-rail]");
  const railBar = $("[data-rail-bar]");
  const how = $(".how");
  const howBar = $("[data-how-bar]");
  const wideScreen = window.matchMedia("(min-width: 761px)");
  const clamp01 = (n) => Math.max(0, Math.min(1, n));

  function onScroll() {
    const y = window.scrollY;
    const vh = window.innerHeight;
    nav.classList.toggle("scrolled", y > 40);

    // Boom lifts and the arm curls as you scroll past the hero
    const heroP = clamp01(y / vh);
    digger.style.setProperty("--boom", -heroP * 16 + "deg");
    digger.style.setProperty("--arm", heroP * 28 + "deg");

    // Fleet: vertical scroll moves the cards sideways while the section is pinned
    if (wideScreen.matches) {
      const r = fleet.getBoundingClientRect();
      const p = clamp01(-r.top / (r.height - vh));
      const travel = rail.scrollWidth - window.innerWidth + 32;
      rail.style.transform = `translate3d(${-p * Math.max(0, travel)}px,0,0)`;
      railBar.style.setProperty("--p", p);
    } else rail.style.transform = "";

    const h = how.getBoundingClientRect();
    howBar.style.setProperty("--p", clamp01((vh * 0.6 - h.top) / h.height));
  }
  let ticking = false;
  window.addEventListener("scroll", () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      onScroll();
      ticking = false;
    });
  }, { passive: true });
  window.addEventListener("resize", onScroll);
  onScroll();
})();

// PrimeMach marketing site: links, live quote, mobile menu and a gentle fade-in. No libraries.
(function () {
  const config = window.PRIMEMACH || {};
  const appUrl = (config.appUrl || "").replace(/\/$/, "");
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  // Links to the booking app, WhatsApp and email (all set in config.js)
  $$("[data-app]").forEach((a) => (a.href = appUrl + a.dataset.app));
  const waNumber = (config.whatsapp || "").replace(/\D/g, "");
  $$("[data-wa]").forEach((a) => {
    if (!waNumber) return a.closest("li")?.remove() ?? a.remove();
    a.href = "https://wa.me/" + waNumber + "?text=Hi";
    a.target = "_blank";
    a.rel = "noopener";
  });
  $$("[data-email]").forEach((a) => {
    a.href = "mailto:" + config.email;
    a.textContent = config.email;
  });
  $$("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));

  // Hero search goes to the app's equipment search
  const search = $("[data-search]");
  search?.addEventListener("submit", (e) => {
    e.preventDefault();
    const q = String(new FormData(search).get("q") || "").trim();
    window.location.href = appUrl + "/equipment" + (q ? "?q=" + encodeURIComponent(q) : "");
  });

  // Live quote. Same rules as src/lib/pricing.ts in the app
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

  // Featured machines, sold to owners as a paid placement. Empty spots advertise themselves.
  const featuredGrid = $("[data-featured]");
  if (featuredGrid) {
    const slots = 4;
    const render = (items) => {
      items.slice(0, slots).forEach((it) => {
        const a = document.createElement("a");
        a.className = "fleet-item";
        a.href = it.url;
        const h = document.createElement("h3");
        h.textContent = it.title;
        const p = document.createElement("p");
        p.textContent = [it.area, naira(it.daily_rate_naira) + " / day", it.gold ? "★ Verified Gold" : ""].filter(Boolean).join(" · ");
        a.append(h, p);
        featuredGrid.append(a);
      });
      for (let i = items.length; i < slots; i++) {
        const a = document.createElement("a");
        a.className = "fleet-item ad-slot";
        a.href = appUrl + "/grow#visibility";
        a.innerHTML = "<span class=\"ad-tag\">Featured spot</span><div><h3>Your machine can be here</h3><p>Get featured from ₦7,500 a week. Advertise here →</p></div>";
        featuredGrid.append(a);
      }
    };
    fetch(appUrl + "/api/featured")
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then(({ items }) => render(items || []))
      .catch(() => render([]));
  }

  // Mobile menu
  const menuBtn = $(".menu-btn");
  const menu = $("#mobile-menu");
  const setMenu = (open) => {
    menuBtn.setAttribute("aria-expanded", String(open));
    menu.hidden = !open;
  };
  menuBtn?.addEventListener("click", () => setMenu(menuBtn.getAttribute("aria-expanded") !== "true"));
  $$("#mobile-menu a").forEach((a) => a.addEventListener("click", () => setMenu(false)));

  // Fade sections in as they scroll into view
  const revealer = new IntersectionObserver(
    (entries) => entries.forEach((en) => {
      if (!en.isIntersecting) return;
      en.target.classList.add("in");
      revealer.unobserve(en.target);
    }),
    { threshold: 0.12 },
  );
  $$(".reveal").forEach((el) => revealer.observe(el));
})();

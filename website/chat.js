// PrimeMach support chat. A small floating helper:
//  1. Instant answers, taken from the FAQ on the page (so there is one place to edit them).
//  2. Anything else is handed to a real person on WhatsApp or by email (set in config.js).
// No server, no tracking, nothing stored.
(function () {
  const config = window.PRIMEMACH || {};
  const waNumber = (config.whatsapp || "").replace(/\D/g, "");
  const email = config.email || "";
  const appUrl = (config.appUrl || "").replace(/\/$/, "");

  // Quick answers: every FAQ item on the page, plus two common asks
  const answers = Array.from(document.querySelectorAll("#faq details")).map((d) => ({
    q: d.querySelector("summary").textContent.trim(),
    a: d.querySelector("p").textContent.trim(),
  }));
  answers.push(
    { q: "How do I list my equipment?", a: "Listing is free. Add your machine, daily rate and yard location in the app, and we bring you vetted contractors.", link: ["List equipment", appUrl + "/list"] },
    { q: "I need help with a booking", a: "Send us your booking reference (it starts with PM-) and we will sort it out." },
  );

  // ---------- Build the widget ----------
  const root = document.createElement("div");
  root.className = "chat";
  root.innerHTML = `
    <section class="chat-panel glass" id="chat-panel" role="dialog" aria-label="PrimeMach support" hidden>
      <header class="chat-head">
        <img src="assets/logo-mark.png" alt="" width="36" height="36" />
        <div><p class="chat-title">PrimeMach support</p><p class="chat-sub">Quick answers, or talk to our team</p></div>
        <button class="chat-close" type="button" aria-label="Close chat">×</button>
      </header>
      <div class="chat-log" aria-live="polite"></div>
      <div class="chat-chips"></div>
      <form class="chat-form">
        <label class="sr" for="chat-input">Type your question</label>
        <input id="chat-input" autocomplete="off" placeholder="Type your question…" maxlength="500" />
        <button class="chat-send" type="submit" aria-label="Send">→</button>
      </form>
    </section>
    <button class="chat-toggle" type="button" aria-expanded="false" aria-controls="chat-panel">
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/></svg>
      <span>Help</span>
    </button>`;
  document.body.appendChild(root);

  const panel = root.querySelector(".chat-panel");
  const toggle = root.querySelector(".chat-toggle");
  const log = root.querySelector(".chat-log");
  const chips = root.querySelector(".chat-chips");
  const form = root.querySelector(".chat-form");
  const input = root.querySelector("#chat-input");

  // One chat bubble. Text is set with textContent so nothing typed can inject HTML.
  function say(text, from = "us") {
    const bubble = document.createElement("p");
    bubble.className = "chat-msg chat-" + from;
    bubble.textContent = text;
    log.appendChild(bubble);
    log.scrollTop = log.scrollHeight;
    return bubble;
  }

  // Buttons that hand the question to a person
  function handoff(question) {
    const row = document.createElement("div");
    row.className = "chat-actions";
    const message = question ? "Hi PrimeMach, " + question : "Hi PrimeMach";
    if (waNumber) {
      row.appendChild(actionLink("WhatsApp us", "https://wa.me/" + waNumber + "?text=" + encodeURIComponent(message), true));
    }
    if (email) {
      const mail = "mailto:" + email + "?subject=" + encodeURIComponent("Website question") + "&body=" + encodeURIComponent(message);
      row.appendChild(actionLink("Email " + email, mail, false));
    }
    log.appendChild(row);
    log.scrollTop = log.scrollHeight;
  }

  function actionLink(label, href, newTab) {
    const a = document.createElement("a");
    a.className = "chat-action";
    a.href = href;
    a.textContent = label;
    if (newTab) { a.target = "_blank"; a.rel = "noopener"; }
    return a;
  }

  function showChips() {
    chips.replaceChildren(...answers.map((item) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "chat-chip";
      chip.textContent = item.q;
      chip.addEventListener("click", () => answer(item));
      return chip;
    }));
  }

  function answer(item) {
    say(item.q, "you");
    say(item.a);
    if (item.link) {
      const row = document.createElement("div");
      row.className = "chat-actions";
      row.appendChild(actionLink(item.link[0], item.link[1], false));
      log.appendChild(row);
    }
    say("Anything else? Pick another question or type your own.");
  }

  // Typed questions: match a quick answer if the words clearly fit, otherwise hand off to a person
  const stop = new Set(["the", "a", "an", "i", "my", "do", "does", "is", "can", "you", "what", "how", "when", "which", "to", "of", "for", "on", "in", "and", "or", "it", "me", "we"]);
  const words = (text) => text.toLowerCase().match(/[a-z]+/g)?.filter((w) => w.length > 2 && !stop.has(w)) || [];
  function bestMatch(text) {
    const asked = new Set(words(text));
    let best = null, bestScore = 0;
    for (const item of answers) {
      const score = words(item.q + " " + item.a).filter((w) => asked.has(w)).length;
      if (score > bestScore) { best = item; bestScore = score; }
    }
    return bestScore >= 2 ? best : null;
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    input.value = "";
    say(text, "you");
    const match = bestMatch(text);
    if (match) {
      say(match.a);
      say("If that doesn't cover it, our team can help:");
    } else {
      say("Thanks. Our team will answer this personally. Send it to us here:");
    }
    handoff(text);
  });

  // Open and close
  let started = false;
  function setOpen(open) {
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    root.classList.toggle("open", open);
    if (open && !started) {
      started = true;
      say("Hi! 👋 How can we help with your equipment hire today?");
      showChips();
    }
    if (open) input.focus({ preventScroll: true });
  }
  toggle.addEventListener("click", () => setOpen(panel.hidden));
  root.querySelector(".chat-close").addEventListener("click", () => { setOpen(false); toggle.focus(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) { setOpen(false); toggle.focus(); } });
})();

// Общая аналитика сайта: атрибуция источника заявки, Яндекс Метрика и проверенные клики.
// Живёт в public/, чтобы правки аналитики не меняли HTML и чанки всех страниц сайта.
(function () {
  if (window.__nkAnalytics) return;

  var METRIKA_ID = 113548506;
  var CONSENT_COOKIE = "nk_analytics=yes";
  var LEAD_SOURCE_KEY = "nikalimp.lead-source.v1";
  var UTM_TAGS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];
  var VERIFIED_CLICK_URL = "/api/verified-click.php";

  function hasConsent() {
    try {
      return document.cookie.split("; ").includes(CONSENT_COOKIE);
    } catch {
      return false;
    }
  }

  function clean(value, max) {
    return typeof value === "string"
      ? Array.from(value.replace(/<[^>]*>|[\u0000-\u001f\u007f]/gu, "").trim()).slice(0, max).join("")
      : "";
  }

  function externalHost(value) {
    try {
      var url = new URL(value);
      var host = url.hostname.toLowerCase().replace(/\.$/, "");
      if (!["http:", "https:"].includes(url.protocol) || host === location.hostname ||
          host === "nikalimp.ru" || host.endsWith(".nikalimp.ru")) return "";
      return host;
    } catch {
      return "";
    }
  }

  function initLeadSource() {
    var saved;
    try { saved = JSON.parse(localStorage.getItem(LEAD_SOURCE_KEY)); } catch {}
    var valid = saved && typeof saved.landing === "string" && /^\/(?!\/)/.test(saved.landing);
    var landing = valid ? saved.landing : location.pathname;
    var source = {
      landing: clean(landing.split(/[?#]/, 1)[0], 300),
      referrer: externalHost(valid ? "https://" + (typeof saved.referrer === "string" ? saved.referrer : "") : document.referrer),
    };
    var params = new URLSearchParams(location.search);
    for (var i = 0; i < UTM_TAGS.length; i++) {
      var tag = UTM_TAGS[i];
      source[tag] = clean(valid ? saved[tag] : params.get(tag), 200);
    }
    window.leadSource = source;
    if (!valid) {
      try { localStorage.setItem(LEAD_SOURCE_KEY, JSON.stringify(source)); } catch {}
    }
  }

  function startMetrika() {
    (function (m, e, t, r, i, k, a) {
      m[i] = m[i] || function () { (m[i].a = m[i].a || []).push(arguments); };
      m[i].l = 1 * new Date();
      for (var j = 0; j < document.scripts.length; j++) {
        if (document.scripts[j].src === r) return;
      }
      k = e.createElement(t);
      a = e.getElementsByTagName(t)[0];
      k.async = 1;
      k.src = r;
      if (a && a.parentNode) a.parentNode.insertBefore(k, a);
      else if (e.head) e.head.appendChild(k);
      else if (e.documentElement) e.documentElement.appendChild(k);
    })(window, document, "script", "https://mc.yandex.ru/metrika/tag.js?id=" + METRIKA_ID, "ym");
    window.ym(METRIKA_ID, "init", {
      ssr: true,
      webvisor: true,
      clickmap: true,
      ecommerce: "dataLayer",
      referrer: "",
      url: location.origin + location.pathname,
      accurateTrackBounce: true,
      trackLinks: true,
    });
  }

  function start() {
    if (!hasConsent() || window.ym) return;
    initLeadSource();
    startMetrika();
  }

  function goal(name) {
    if (!hasConsent()) return;
    try {
      if (typeof window.ym === "function") window.ym(METRIKA_ID, "reachGoal", name);
    } catch {}
    if (name === "lead_submit" || name === "booking_confirmed") return;
    try {
      var bytes = crypto.getRandomValues(new Uint8Array(16));
      var id = Array.from(bytes, function (b) { return b.toString(16).padStart(2, "0"); }).join("");
      void fetch(VERIFIED_CLICK_URL, {
        method: "POST",
        keepalive: true,
        referrerPolicy: "no-referrer",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goal: name, id: id, consent: true }),
      }).catch(function () {});
    } catch {}
  }

  function contactClick(event) {
    if (!event || !event.isTrusted || !event.target || typeof event.target.closest !== "function") return;
    var link = event.target.closest("a[href]");
    if (!link || typeof link.protocol !== "string") return;
    if (link.protocol === "tel:") goal("click_phone");
    else if (link.protocol === "mailto:") goal("click_email");
    else if (link.hostname === "calendar.notion.so") goal("booking_external_click");
    else if (link.hostname === "t.me" && /^\/(nikalimp|nikitaa?alimpiev)\/?$/.test(link.pathname)) goal("click_telegram");
  }

  window.__nkAnalytics = {
    start: start,
    goal: goal,
    contactClick: contactClick,
  };

  window.addEventListener("analytics-accepted", start);
  document.addEventListener("click", contactClick, true);
  start();

  var queued = window.__nkAnalyticsQueue;
  if (Array.isArray(queued) && queued.length) {
    window.__nkAnalyticsQueue = [];
    for (var q = 0; q < queued.length; q++) goal(queued[q]);
  }
})();

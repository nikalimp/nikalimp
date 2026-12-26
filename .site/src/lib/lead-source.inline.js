// Запускается в head до переходов внутри сайта.
(function () {
  const key = "nikalimp.lead-source.v1";
  const tags = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];
  const clean = (value, max) => typeof value === "string"
    ? Array.from(value.replace(/<[^>]*>|[\u0000-\u001f\u007f]/gu, "").trim()).slice(0, max).join("")
    : "";

  function externalHost(value) {
    try {
      const url = new URL(value);
      const host = url.hostname.toLowerCase().replace(/\.$/, "");
      if (!["http:", "https:"].includes(url.protocol) || host === location.hostname ||
          host === "nikalimp.ru" || host.endsWith(".nikalimp.ru")) return "";
      return host;
    } catch { return ""; }
  }

  let saved;
  try { saved = JSON.parse(localStorage.getItem(key)); } catch {}
  const valid = saved && typeof saved.landing === "string" && /^\/(?!\/)/.test(saved.landing);
  const landing = valid ? saved.landing : location.pathname;
  const source = {
    landing: clean(landing.split(/[?#]/, 1)[0], 300),
    referrer: externalHost(valid ? "https://" + (typeof saved.referrer === "string" ? saved.referrer : "") : document.referrer),
  };
  const params = new URLSearchParams(location.search);
  for (const tag of tags) source[tag] = clean(valid ? saved[tag] : params.get(tag), 200);
  window.leadSource = source;
  if (!valid) {
    try { localStorage.setItem(key, JSON.stringify(source)); } catch {}
  }
})();

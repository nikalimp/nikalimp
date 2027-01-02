// Nginx хранит .js 45 дней. Этот загрузчик остаётся неизменным.
// Обновляемый файл без расширения обслуживает Apache с перепроверкой кеша.
(function () {
  function load() {
    if (window.__nkAnalytics || document.getElementById("nk-analytics-runtime")) return;
    if (!/(?:^|;\s*)nk_analytics=yes(?:;|$)/.test(document.cookie)) return;
    var script = document.createElement("script");
    script.id = "nk-analytics-runtime";
    script.src = "/analytics-runtime";
    script.onerror = function () { script.remove(); };
    document.head.appendChild(script);
  }
  window.addEventListener("analytics-accepted", load);
  load();
})();

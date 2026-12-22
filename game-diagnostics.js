// On-device diagnostic report: nothing is uploaded or sent automatically.
(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const stage = document.querySelector(".stage"), box = $("diagnostic-report");
  const errors = [];
  let startup = "Loading game", watchdog;
  const clean = value => String(value ?? "").replace(/(https?:\/\/[^\s?#]+)\?[^\s]+/g, "$1?[redacted]").slice(0, 1000);
  function record(kind, value) {
    errors.push({ kind, message: clean(value?.stack || value?.message || value), at: new Date().toISOString() });
    if (errors.length > 24) errors.shift();
    if ($("game-console").open) refresh();
  }
  function refresh() {
    const engine = stage?.dataset.graphics || "loading";
    $("diagnostic-status").textContent = engine === "3d" && startup === "3D ready" ? "3D ready" : startup;
    let game = null;
    try { game = (engine === "3d" ? window.ASPHALT_X_3D : window.ASPHALT_X_FALLBACK)?.diagnostics?.() ?? null; }
    catch (e) { game = { error: clean(e) }; }
    box.value = JSON.stringify({
      version: "diagnostics-1", engine, startup,
      viewport: { width: innerWidth, height: innerHeight, pixelRatio: devicePixelRatio },
      browser: navigator.userAgent, online: navigator.onLine,
      startDisabled: $("start-btn").disabled, game, errors
    }, null, 2);
    return box.value;
  }
  function mark(message) {
    startup = message;
    if (message === "3D ready" || stage.dataset.graphics === "2d") clearTimeout(watchdog);
    refresh();
  }
  function fallback(reason) {
    record("3D fallback", reason);
    if (stage.dataset.graphics === "2d") return;
    if (window.ASPHALT_X_FALLBACK?.enable) {
      window.ASPHALT_X_FALLBACK.enable();
      mark("2D compatibility mode — " + clean(reason?.message || reason));
    } else mark("Game failed to start — " + clean(reason?.message || reason));
    $("game-console").open = true;
  }
  window.ASPHALT_X_DIAGNOSTICS = { record, mark, fallback, refresh };
  window.addEventListener("error", e => {
    if (e.error || e.message) record("JavaScript error", e.error || e.message);
    else if (e.target?.tagName === "SCRIPT") record("Script load error", e.target.src);
  }, true);
  window.addEventListener("unhandledrejection", e => record("Promise rejection", e.reason));
  $("game-console").addEventListener("toggle", refresh);
  $("diagnostic-refresh").addEventListener("click", refresh);
  $("diagnostic-copy").addEventListener("click", async () => {
    const report = refresh();
    try {
      await navigator.clipboard.writeText(report);
      $("diagnostic-feedback").textContent = "Copied! Paste the report into our chat.";
    } catch {
      box.focus();box.select();
      let copied = false;
      try { copied = document.execCommand("copy"); } catch {}
      $("diagnostic-feedback").textContent = copied ? "Copied! Paste the report into our chat." : "Report selected. Long-press and choose Copy, then paste into our chat.";
    }
  });
  watchdog = setTimeout(() => {
    if (!stage.dataset.graphics) fallback("3D startup exceeded 15 seconds");
  }, 15000);
  refresh();
})();

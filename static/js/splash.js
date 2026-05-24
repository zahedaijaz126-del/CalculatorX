/**
 * CalculatorX — app-style launch splash
 */
(function () {
  const MIN_SHOW_MS = 1800;
  const MAX_WAIT_MS = 5000;
  const splash = document.getElementById("cx-splash");
  if (!splash) return;

  const start = Date.now();
  let done = false;

  function hideSplash() {
    if (done) return;
    done = true;
    splash.classList.add("is-hidden");
    document.body.classList.remove("cx-loading");
    setTimeout(() => splash.remove(), 600);
  }

  function tryHide() {
    const elapsed = Date.now() - start;
    const wait = Math.max(0, MIN_SHOW_MS - elapsed);
    setTimeout(hideSplash, wait);
  }

  document.body.classList.add("cx-loading");

  if (document.readyState === "complete") {
    tryHide();
  } else {
    window.addEventListener("load", tryHide);
  }

  setTimeout(hideSplash, MAX_WAIT_MS);
})();

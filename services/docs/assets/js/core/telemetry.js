(function () {
  var KEY = "umami.disabled";
  var root = document.documentElement;
  var temporaryOptOut = "data-telemetry-disabled";
  var warnings = document.querySelectorAll("[data-telemetry-warning]");
  var toggles = document.querySelectorAll("[data-umami-toggle]");
  if (!toggles.length) return;

  function sync(failed) {
    var temporary = root.hasAttribute(temporaryOptOut);
    var enabled = false;
    var blocked = [window.doNotTrack, navigator.doNotTrack, navigator.msDoNotTrack].some(
      function (value) { return value === "1" || value === 1 || value === "yes"; }
    );
    try {
      enabled = !blocked && !temporary && window.localStorage.getItem(KEY) === null;
    } catch (e) { blocked = true; }
    warnings.forEach(function (el) {
      el.hidden = !temporary && !failed;
      el.textContent = el.hidden ? "" : (temporary ? el.dataset.temporary : el.dataset.failed);
    });
    toggles.forEach(function (el) {
      el.checked = enabled;
      el.disabled = blocked;
    });
  }

  sync();

  toggles.forEach(function (el) {
    el.addEventListener("change", function () {
      var failed = false;
      root.toggleAttribute(temporaryOptOut, !el.checked);
      try {
        if (el.checked) {
          window.localStorage.removeItem(KEY);
        } else {
          window.localStorage.setItem(KEY, "1");
        }
        root.removeAttribute(temporaryOptOut);
      } catch (e) {
        failed = true;
      }
      // Revoke pending reports even when the preference could not be saved.
      window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
      sync(failed);
    });
  });

  window.addEventListener("storage", function (e) {
    if (e.key === KEY || e.key === null) {
      sync();
    }
  });
})();

// Sets data-theme before the first paint, so that the page does not flash (DES-11).
(function () {
  var pref = 'system';
  try {
    var s = JSON.parse(localStorage.getItem('ups.settings.v1') || '{}');
    if (s && s.theme) pref = s.theme;
  } catch {
    /* Use the system theme. */
  }
  var theme = pref;
  if (pref === 'system') {
    theme = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'paper';
  }
  document.documentElement.setAttribute('data-theme', theme);
})();

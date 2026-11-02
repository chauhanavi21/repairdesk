// Runs before first paint (classic script in <head>) so a saved dark theme never flashes white.
try {
  var t = localStorage.getItem('repairdesk-theme');
  if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t);
} catch (e) {}

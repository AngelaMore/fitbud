// Online, FitBud asks for the demo code before it opens. The key of a private plan link, after the #, is kept.
fetch('/api/status').then(r => r.json()).then(s => { if (s.locked) location.replace(`/api/enter?to=${location.pathname}${location.hash}`); }).catch(() => {});

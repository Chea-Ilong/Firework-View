// Page wiring: the New Year clock, taps in the sky, and the frame loop.
{
  const $ = id => document.getElementById(id), body = document.body;
  // Phnom Penh keeps UTC+7 all year. In January the show greets the year that has just begun.
  const ZONE = 7 * 3600e3, now = new Date(Date.now() + ZONE), year = now.getUTCFullYear() + (now.getUTCMonth() === 0 ? 0 : 1), midnight = Date.UTC(year, 0, 1) - ZONE;
  $('title').textContent = 'សួស្តីឆ្នាំថ្មី ' + String(year).replace(/\d/g, d => String.fromCharCode(0x17E0 + +d));

  // A name at the end of the link is written in the sky: /Dara, or ?name=Dara where the page is opened as a file.
  const guest = (() => {
    let s = new URLSearchParams(location.search).get('name') || '';
    if (!s && self === top && /^http/.test(location.protocol)) { s = location.pathname.split('/').pop(); try { s = decodeURIComponent(s); } catch {} if (/\.[a-z0-9]{2,5}$/i.test(s)) s = ''; }
    s = s.normalize('NFC').replace(/[_+\s]+/g, ' ').replace(/[\p{Cc}\u200E\u200F\u202A-\u202E\u2066-\u2069]/gu, '').trim();
    const marks = window.Intl && Intl.Segmenter ? Array.from(new Intl.Segmenter('km').segment(s), x => x.segment) : Array.from(s);      // whole letters, so Khmer is never cut in half
    s = marks.slice(0, 32).join('').trim(); if (!/[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(s)) return '';
    return s === s.toLowerCase() ? s.replace(/(^|[\s-])(\p{Script=Latin})/gu, (m, a, b) => a + b.toUpperCase()) : s;      // dara -> Dara
  })();
  if (guest) document.title = `Happy New Year, ${guest}`;

  if (!Render.ok) $('fail').hidden = false;
  else {
    const sky = $('sky'), still = matchMedia('(prefers-reduced-motion:reduce)').matches; let asleep = still, rang = Date.now() >= midnight;
    if (still) { Fire.calm = .35; Show.auto = false; }
    Show.year = year; Show.name = guest; Fire.cap = Math.min(innerWidth, innerHeight) < 500 || (navigator.hardwareConcurrency || 8) <= 4 ? 9000 : 17000;

    // the real countdown starts by itself on the night
    setInterval(() => { const ms = midnight - Date.now(); if (!rang && ms <= 10400) { rang = true; if (ms > 0) { asleep = false; Show.midnight(ms / 1000); } } }, 200);

    // tap or drag in the sky to launch
    const tapAt = (x, y) => { asleep = false; Fire.launch('any', x, Math.max(260 * Render.view.city, y), { T: .8, free: true, R: Fire.rnd(140, 185) }); };
    let last = null, rest;
    const stir = () => { body.classList.remove('idle'); clearTimeout(rest); rest = setTimeout(() => body.classList.add('idle'), 3000); };
    // Ask for sound right away. Most browsers refuse until the first tap or key, so ask again on each one, and when the page comes back into view.
    for (const e of ['pointerdown', 'pointerup', 'click', 'keydown', 'touchend']) addEventListener(e, () => Sound.start(), { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) Sound.start(); });
    sky.onpointerdown = e => { stir(); if (e.button) return; const p = Render.toWorld(e.clientX, e.clientY); last = p; try { sky.setPointerCapture(e.pointerId); } catch {} if (p[1] > 0) tapAt(...p); };
    sky.onpointermove = e => { stir(); if (!last || !(e.buttons & 1)) return; const p = Render.toWorld(e.clientX, e.clientY); if (Math.hypot(p[0] - last[0], p[1] - last[1]) > 130 && p[1] > 0) { last = p; tapAt(...p); } };
    sky.onpointerup = sky.onpointercancel = () => { last = null; };
    sky.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tapAt(Fire.rnd(-.75, .75) * Render.view.half, Render.view.top * Fire.rnd(.6, .92)); } };

    let prev = 0;
    const advance = dt => { Show.step(dt); Fire.step(dt); };
    function loop(t) {
      requestAnimationFrame(loop); const real = (t - prev) / 1000; prev = t; if (asleep || !(real > 0)) return;
      const dt = Math.min(real, .05); advance(dt); Render.frame(dt);
      if (real < .25) tune(real);
    }
    // If frames are late, draw fewer pixels. If that doesn't help, the browser is limiting the rate (Chrome does on
    // battery saver), so go back to full sharpness and leave it alone.
    let sum = 0, frames = 0, before = 0, settled = false;
    function tune(real) {
      if (settled) return; sum += real; if (++frames < 100) return;
      const mean = sum / frames, v = Render.view; sum = frames = 0;
      if (before && mean > before * .88) { v.scale = Math.min(1, v.scale / .8); settled = true; Render.resize(); return; }
      if (mean > .0215 && v.scale > .5) { before = mean; v.scale *= .8; Render.resize(); } else before = 0;
    }
    let wait; const refit = () => { clearTimeout(wait); wait = setTimeout(() => { Render.resize(); if (asleep) Render.frame(.001); }, 60); };
    if (window.ResizeObserver) new ResizeObserver(refit).observe(sky); addEventListener('resize', refit); addEventListener('orientationchange', refit); document.fonts.ready.then(refit);
    for (const e of ['gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(e, v => v.preventDefault(), { passive: false });      // no pinch, zoom or long-press menu over the show
    window.NewYear = { advance, frame: Render.frame, stop() { asleep = true; } };
    const fonts = Promise.all([document.fonts.load('110px Moul', 'សួស្តីឆ្នាំថ្មី'), document.fonts.load('600 110px "Kantumruy Pro"', '2027' + guest), document.fonts.load('110px Moul', guest || ' ')]).catch(() => {});
    Promise.all([Render.load(), Promise.race([fonts, new Promise(r => setTimeout(r, 2500))])]).then(() => {
      const { half, top } = Render.view, open = (k, x, y, o) => Fire.burst(k, x * half, y * top, o);
      if (still) { if (guest) { Show.named(.7, .84); open('rumduol', -.66, .42, { R: 110 }); open('peony', .66, .42, { R: 105, c: 'red' }); } else { open('willow', 0, .76, { R: 220 }); open('rumduol', -.58, .74, { R: 165 }); open('peony', .6, .76, { R: 160, c: 'red' }); } for (let i = 0; i < 70; i++) { Fire.step(1 / 60); Render.frame(1 / 60); } }
      else if (guest) Render.frame(1 / 60);                  // the name opens the show
      else { Render.frame(1 / 60); const lift = Render.view.sky < 1 ? .13 : 0; open('willow', -.4, .8 - lift, { R: 205 }); open('peony', .38, .82 - lift * .6, { R: 165, c: 'red' }); }
      stir(); requestAnimationFrame(t => { prev = t; loop(t); }); window.NewYear.ready = true;
      Sound.start();
    }).catch(e => { console.error(e); $('fail').hidden = false; });
  }
}

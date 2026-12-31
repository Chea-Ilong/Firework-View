// Every spark is a particle with drag and gravity; every shell is a recipe that throws sparks.
const Fire = (() => {
  const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
  const pick = a => a[Math.random() * a.length | 0];
  const TAU = Math.PI * 2;

  // Flame colours come from real chemistry: strontium, calcium, sodium, barium, copper and mixes of them.
  const C = { red: [1, .09, .07], orange: [1, .33, .05], gold: [1, .64, .19], amber: [1, .47, .10], lemon: [1, .85, .22], green: [.16, 1, .28], aqua: [.10, .85, .80],
    blue: [.13, .34, 1], violet: [.52, .16, 1], pink: [1, .20, .50], white: [1, .92, .80], silver: [.80, .88, 1] };
  const BRIGHT = ['red', 'green', 'blue', 'violet', 'pink', 'aqua', 'lemon', 'orange'];
  const MATCH = { red: 'white', green: 'violet', blue: 'gold', violet: 'lemon', pink: 'aqua', aqua: 'pink', lemon: 'blue', orange: 'aqua', gold: 'red', white: 'red', silver: 'blue' };

  // ---- sparks, stored as flat arrays and packed by swapping the last one into a gap
  let cap = 16000;
  const N = 30000, col = n => new Float32Array(N * (n || 1));
  const X = col(), Y = col(), PX = col(), PY = col(), VX = col(), VY = col(), LIFE = col(), SPAN = col(), SIZE = col(), DRAG = col(), GRAV = col(), WAIT = col(),
    RATE = col(), ELIFE = col(), GLOW = col(), A = col(3), B = col(3), TURN = col(), SEED = col(), KIND = new Uint8Array(N);
  const EMBER = 0, STAR = 1, STROBE = 2, CRACKLE = 4, SPLIT = 8, BEE = 16, GLITTER = 32, GHOST = 64;
  let n = 0;
  const shells = [], lights = [], jets = [], later = [];
  let time = 0, scale = 1, calm = 1;

  function spark(x, y, vx, vy, o) {
    if (n >= N || (n >= cap && !(o.kind & STAR))) return -1;
    const i = n++, a = o.a || C.gold, b = o.b || a;
    X[i] = PX[i] = x; Y[i] = PY[i] = y; VX[i] = vx; VY[i] = vy;
    LIFE[i] = SPAN[i] = o.life || 1; SIZE[i] = o.size || 1.5; DRAG[i] = o.drag === undefined ? 2 : o.drag; GRAV[i] = o.grav === undefined ? 70 : o.grav; WAIT[i] = o.wait || 0;
    RATE[i] = o.rate || 0; ELIFE[i] = o.elife || .6; GLOW[i] = o.glow === undefined ? 1.6 : o.glow; TURN[i] = o.turn === undefined ? 1 : o.turn; SEED[i] = Math.random(); KIND[i] = o.kind || 0;
    A[i * 3] = a[0]; A[i * 3 + 1] = a[1]; A[i * 3 + 2] = a[2]; B[i * 3] = b[0]; B[i * 3 + 1] = b[1]; B[i * 3 + 2] = b[2];
    return i;
  }
  function kill(i) {
    const j = --n; if (i === j) return;
    for (const a of [X, Y, PX, PY, VX, VY, LIFE, SPAN, SIZE, DRAG, GRAV, WAIT, RATE, ELIFE, GLOW, TURN, SEED, KIND]) a[i] = a[j];
    for (let k = 0; k < 3; k++) { A[i * 3 + k] = A[j * 3 + k]; B[i * 3 + k] = B[j * 3 + k]; }
  }
  const light = (x, y, c, e, fade = 2.4, s = 1) => { lights.push({ x, y, c, e: e * calm, fade, s }); };
  const puff = (x, y, r, d) => Render.state.puffs.push({ x, y, r, d });
  const after = (t, fn) => later.push({ t: time + t, fn });

  // Throw stars evenly over a sphere, seen from the ground.
  function sphere(x, y, count, speed, o, jitter = .05) {
    const off = Math.random() * TAU;
    for (let i = 0; i < count; i++) {
      const z = 1 - 2 * (i + .5) / count, r = Math.sqrt(1 - z * z), t = i * 2.39996 + off, v = speed * (1 + rnd(-jitter, jitter));
      spark(x, y, Math.cos(t) * r * v, (Math.sin(t) * r * .97 + z * .2) * v, { ...o, life: o.life * rnd(.86, 1.08) });
    }
  }
  function outline(x, y, pts, size, o) {
    const drag = o.drag || 3.2;
    for (const [px, py] of pts) spark(x, y, px * size * drag, py * size * drag, { ...o, drag, life: o.life * rnd(.92, 1.06) });
  }
  function ring(x, y, count, speed, tilt, spin, o) {
    for (let i = 0; i < count; i++) {
      const t = i / count * TAU, a = Math.cos(t) * speed, b = Math.sin(t) * speed * tilt;
      spark(x, y, a * Math.cos(spin) - b * Math.sin(spin), a * Math.sin(spin) + b * Math.cos(spin), o);
    }
  }
  const tone = c => C[c] || C.gold;
  const burstLight = (x, y, c, R, e = 1) => { light(x, y, c, 2.1 * e * (R / 170), 1.7, 1); light(x, y, C.white, 2.6 * e * calm, 9, .55); };

  // ---- the recipes. R is the burst radius in world units.
  const RECIPES = {
    peony(x, y, R, c) {
      const k = MATCH[c];
      sphere(x, y, 170, R * 2.3, { kind: STAR, a: tone(c), life: 1.9, size: 2.5, drag: 2.3, grav: 62, glow: 2.5 });
      sphere(x, y, 60, R * 1.05, { kind: STAR, a: tone(k), life: 1.6, size: 2.3, drag: 2.3, grav: 62, glow: 2.3 });
    },
    chrysanthemum(x, y, R, c) {
      sphere(x, y, 120, R * 2.3, { kind: STAR, a: C.gold, b: tone(c), turn: .38, life: 2.3, size: 2.2, drag: 2, grav: 55, rate: 34, elife: .55, glow: 2.3 });
    },
    willow(x, y, R) {
      sphere(x, y, 84, R * 1.75, { kind: STAR | GLITTER, a: C.gold, b: C.amber, turn: .6, life: 4.4, size: 1.9, drag: 1.45, grav: 66, rate: 34, elife: 2.1, glow: 2 }, .12);
    },
    palm(x, y, R, c) {
      const m = 15; for (let i = 0; i < m; i++) { const t = i / m * TAU + rnd(-.1, .1), v = R * 2 * rnd(.8, 1.1);
        spark(x, y, Math.cos(t) * v, Math.sin(t) * v * .9 + R * .35, { kind: STAR, a: C.gold, b: C.orange, life: rnd(2, 2.6), size: 4.2, drag: 1.5, grav: 85, rate: 120, elife: .7, glow: 3 }); }
      sphere(x, y, 46, R * .8, { kind: STAR, a: tone(c), life: 1.5, size: 2.4, drag: 2.3, grav: 60, glow: 2.3 });
    },
    ring(x, y, R, c) {
      const spin = rnd(-.5, .5), k = MATCH[c];
      sphere(x, y, 90, R * 1.35, { kind: STAR, a: tone(c), life: 1.8, size: 2.5, drag: 2.3, grav: 55, glow: 2.4 });
      ring(x, y, 64, R * 2.7, .3, spin, { kind: STAR, a: tone(k), life: 2, size: 2.6, drag: 2.3, grav: 55, glow: 2.6 });
      ring(x, y, 52, R * 2.25, .3, spin, { kind: STAR, a: C.white, life: 1.8, size: 1.8, drag: 2.3, grav: 55, glow: 1.7 });
    },
    crossette(x, y, R, c) {
      const m = 22; for (let i = 0; i < m; i++) { const t = i / m * TAU, v = R * 1.7 * (i % 2 ? 1 : .55);
        spark(x, y, Math.cos(t) * v, Math.sin(t) * v, { kind: STAR | SPLIT, a: C.white, b: tone(c), turn: .3, life: rnd(.92, 1.02), size: 3, drag: 1.3, grav: 45, rate: 46, elife: .4, glow: 2.6 }); }
    },
    crackle(x, y, R, c) {
      sphere(x, y, 130, R * 2.2, { kind: STAR | CRACKLE, a: tone(c), b: C.gold, turn: .6, life: 1.75, size: 2, drag: 2.1, grav: 55, glow: 1.9 }, .12);
      after(1.35, () => { Sound.crackle(x, 1); light(x, y - 20, C.gold, 1.2, 1.4); });
    },
    strobe(x, y, R) {
      sphere(x, y, 130, R * 2.1, { kind: STAR | STROBE, a: C.silver, life: 3.6, size: 2.7, drag: 2, grav: 34, glow: 4.6 }, .2);
      after(.4, () => light(x, y, C.silver, .9, .5));
    },
    ghost(x, y, R, c) {                       // a colour change that sweeps across the ball
      const from = tone(c), to = tone(MATCH[c]), m = 180, off = rnd(TAU);
      for (let i = 0; i < m; i++) { const z = 1 - 2 * (i + .5) / m, r = Math.sqrt(1 - z * z), t = i * 2.39996 + off, dx = Math.cos(t) * r, dy = Math.sin(t) * r, v = R * 2.4;
        spark(x, y, dx * v, dy * v, { kind: STAR | GHOST, a: from, b: to, turn: .42 + dx * .22, life: 2.5, size: 2.6, drag: 2.3, grav: 42, glow: 2.6 }); }
    },
    rumduol(x, y, R) {                        // Cambodia's national flower: three broad petals around three small ones
      const pts = [], inner = [], heart = [];
      for (let p = 0; p < 3; p++) for (let i = 0; i < 46; i++) { const u = i / 46 * TAU, t = p / 3 * TAU + Math.PI / 2, a = .52 - .46 * Math.cos(u), b = Math.sin(u) * .36 * (1 - .28 * Math.cos(u));
        pts.push([a * Math.cos(t) - b * Math.sin(t), a * Math.sin(t) + b * Math.cos(t)]);
        if (i % 2) { const t2 = t + Math.PI / 3, a2 = .3 - .24 * Math.cos(u), b2 = Math.sin(u) * .2; inner.push([a2 * Math.cos(t2) - b2 * Math.sin(t2), a2 * Math.sin(t2) + b2 * Math.cos(t2)]); } }
      for (let i = 0; i < 26; i++) { const t = i * 2.4, r = .075 * Math.sqrt(i / 26); heart.push([Math.cos(t) * r, Math.sin(t) * r]); }
      const o = { kind: STAR, life: 2.7, size: 2.6, grav: 40, wait: 1.1, glow: 2.4 };
      outline(x, y, pts, R * 1.15, { ...o, a: C.lemon }); outline(x, y, inner, R * 1.15, { ...o, a: C.white }); outline(x, y, heart, R * 1.15, { ...o, a: C.red });
    },
    heart(x, y, R) {
      const pts = []; for (let i = 0; i < 110; i++) { const t = i / 110 * TAU; pts.push([Math.pow(Math.sin(t), 3) * .95, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17]); }
      const o = { kind: STAR, life: 2.6, size: 2.7, grav: 40, wait: 1, glow: 2.6 };
      outline(x, y, pts, R, { ...o, a: C.red }); outline(x, y, pts.filter((_, i) => i % 2), R * .62, { ...o, a: C.pink });
    },
    bees(x, y, R, c) {
      sphere(x, y, 64, R * 1.2, { kind: STAR | BEE, a: C.white, b: tone(c), turn: .3, life: 2.7, size: 2.3, drag: .9, grav: 24, rate: 44, elife: .34, glow: 2.6 }, .5);
      Sound.fizz(x);
    },
    bouquet(x, y, R, c) {                     // one shell carrying seven more
      sphere(x, y, 40, R * 1.2, { kind: STAR, a: C.white, life: .9, size: 2, drag: 2, grav: 40, glow: 2.2 });
      const set = [c, MATCH[c], pick(BRIGHT)];
      for (let i = 0; i < 7; i++) { const t = i / 7 * TAU + .3, d = i ? R * .95 : 0;
        after(.45 + i * .1, () => { const bx = x + Math.cos(t) * d, by = y + Math.sin(t) * d * .8; sphere(bx, by, 58, R * 1.1, { kind: STAR, a: tone(set[i % 3]), life: 1.5, size: 2.2, drag: 2.3, grav: 58, glow: 2.4 }); burstLight(bx, by, tone(set[i % 3]), R * .5, .7); puff(bx, by, 26, .25); Sound.boom(bx, .35); }); }
    },
    salute(x, y, R) {                         // almost all flash and noise
      sphere(x, y, 70, R * 2.6, { kind: STAR, a: C.white, life: .7, size: 2, drag: 3.4, grav: 40, glow: 3.4 }, .4);
      light(x, y, C.white, 3.4, 7, 1.2);
    },
    fan(x, y, R, c) {                         // half gold willow, half colour
      sphere(x, y, 70, R * 2, { kind: STAR | GLITTER, a: C.gold, b: C.amber, life: 3.2, size: 2, drag: 1.7, grav: 58, rate: 30, elife: .8, glow: 1.9 });
      sphere(x, y, 90, R * 1.5, { kind: STAR, a: tone(c), life: 2, size: 2.7, drag: 2.2, grav: 58, glow: 2.6 });
      sphere(x, y, 36, R * .6, { kind: STAR, a: tone(MATCH[c]), life: 1.7, size: 2.5, drag: 2.2, grav: 58, glow: 2.5 });
    }
  };
  const FAVOURITES = ['peony', 'chrysanthemum', 'willow', 'palm', 'ring', 'crossette', 'crackle', 'strobe', 'ghost', 'rumduol', 'heart', 'bees', 'bouquet', 'fan'];
  const size = () => Math.min(1, .5 + Render.view.half / 1500);

  function burst(type, x, y, o = {}) {
    if (!RECIPES[type]) type = pick(FAVOURITES);
    const c = o.c || pick(BRIGHT), R = (o.R || rnd(130, 175)) * size() * scale;
    RECIPES[type](x, y, R, c);
    const main = type === 'willow' || type === 'palm' ? C.gold : type === 'strobe' ? C.silver : type === 'rumduol' ? C.lemon : type === 'heart' ? C.red : tone(c);
    if (type !== 'salute') burstLight(x, y, main, R, type === 'willow' ? 1.1 : 1);
    for (let i = 0; i < 5; i++) puff(x + rnd(-R, R) * .4, y + rnd(-R, R) * .35, R * rnd(.22, .4), .34);
    Sound.boom(x, R / 170 * (type === 'salute' ? 1.5 : 1));
  }

  // Send a shell up from behind the city to burst at (x, y).
  function launch(type, x, y, o = {}) {
    y = Math.min(y, o.free ? Render.view.top - 20 : Render.view.top * Render.view.sky - 95 * size());
    const x0 = o.from === undefined ? x + rnd(-60, 60) * size() : o.from, T = o.T || .85 + y / 900;
    shells.push({ type, x0, x1: x, y1: y, t: 0, T, o, px: x0, py: 20, tail: o.tail === undefined ? 1 : o.tail, w: rnd(TAU) });
    if (!o.quiet) Sound.lift(x0);
  }

  // Ground effects
  function comet(x, angle, power, c = 'gold', o = {}) {
    const v = power * size(), a = tone(c);
    spark(x, o.y || 40, Math.sin(angle) * v, Math.cos(angle) * v, { kind: STAR | (o.split ? SPLIT : 0), a, b: a, life: o.life || 1.25, size: 3.6, drag: .75, grav: 260, rate: 110, elife: .5, glow: 3 });
    light(x, 150, a, .35, 2.5);
  }
  function mine(x, c, power = 620, count = 60) {
    const a = tone(c), s = size();
    for (let i = 0; i < count; i++) { const t = rnd(-.3, .3), v = power * rnd(.45, 1.1) * s; spark(x, 40, Math.sin(t) * v, Math.cos(t) * v, { kind: STAR, a, life: rnd(1, 1.7), size: 2.4, drag: 1.1, grav: 210, rate: i % 4 ? 0 : 40, elife: .3, glow: 2.3 }); }
    light(x, 160, a, 1.3, 2.4); puff(x, 120, 40, .4); Sound.boom(x, .45);
  }
  // A stream of sparks for `dur` seconds: at() gives its position and direction.
  const jet = (dur, rate, at, beat) => jets.push({ t: 0, dur, rate, at, owe: 0, beat });     // beat: pulse in turn with the others

  // Write with sparks. Every lit pixel of the lettering becomes a star that flies out from the middle and hangs.
  const ink = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  function letters(text, o = {}) {
    const khmer = /[\u1780-\u17FF]/.test(text), px = 110, font = `${khmer ? 400 : 600} ${px}px ${khmer ? 'Moul,"Khmer OS Muol Light",' : ''}"Kantumruy Pro","Noto Sans Khmer",system-ui,sans-serif`;
    ink.font = font; const w = Math.ceil(ink.measureText(text).width) + 40, h = khmer ? 280 : 170;
    ink.canvas.width = w; ink.canvas.height = h; ink.font = font; ink.textBaseline = 'middle'; ink.textAlign = 'center'; ink.fillText(text, w / 2, h / 2);
    const data = ink.getImageData(0, 0, w, h).data, wide = Math.min(o.wide || 900, Render.view.half * 1.82), k = Math.min(wide / w, (o.tall || 230) / px);
    let area = 0; for (let i = 3; i < data.length; i += 4) if (data[i] > 128) area++;
    const most = o.max || 1500, step = Math.max(2.6, Math.sqrt(area / most), 4.9 / k), pts = [];
    for (let y = step / 2; y < h; y += step) for (let x = step / 2; x < w; x += step) {
      const jx = x + rnd(-.22, .22) * step, jy = y + rnd(-.22, .22) * step; if (data[((jy | 0) * w + (jx | 0)) * 4 + 3] > 128) pts.push([(jx - w / 2) * k, (h / 2 - jy) * k]);
    }
    return pts;
  }
  function write(text, x, y, o = {}) {
    const pts = letters(text, o), a = tone(o.c || 'gold'), b = tone(o.c2 || o.c || 'gold'), hold = o.hold || 2.6, drag = 5.5;
    const s = o.dot || 2.1, g = o.grow || 1;
    for (const [dx, dy] of pts) spark(x + dx * (1 - g), y + dy * (1 - g), dx * drag * g, dy * drag * g, { kind: STAR | (o.plain ? 0 : GLITTER), a, b, turn: .55, life: hold * rnd(.9, 1.12), size: s, drag, grav: 150, wait: hold * .72, glow: o.glow || 1.7 });
    light(x, y, a, 1.6, .9, 1.5); puff(x, y, 60, .16); Sound.boom(x, o.loud || .8);
  }

  // ---- one step of physics; also fills the renderer's batch
  function step(dt) {
    time += dt;
    for (let i = later.length - 1; i >= 0; i--) if (later[i].t <= time) later.splice(i, 1)[0].fn();
    for (let i = jets.length - 1; i >= 0; i--) { const j = jets[i]; j.t += dt; j.owe += j.rate * dt * (j.beat === undefined ? 1 : Math.max(0, Math.sin(j.t * 4.2 - j.beat * .9)) * 1.9 + .12); while (j.owe > 1) { j.owe--; const s = j.at(j.t / j.dur); spark(s.x, s.y, s.vx, s.vy, s); } if (j.t >= j.dur) jets.splice(i, 1); }
    for (let i = shells.length - 1; i >= 0; i--) {
      const s = shells[i]; s.t += dt / s.T; const u = Math.min(1, s.t), e = 1 - (1 - u) * (1 - u);
      const x = s.x0 + (s.x1 - s.x0) * u + Math.sin(u * 9 + s.w) * 2.5, y = 20 + (s.y1 - 20) * e;
      if (s.tail) for (let k = 0; k < 3; k++) { const f = Math.random(); spark(s.px + (x - s.px) * f, s.py + (y - s.py) * f, rnd(-9, 9), rnd(-26, 0), { a: C.gold, b: C.amber, life: rnd(.25, .75), size: 1.5, drag: 1, grav: 60, glow: 1.5 * (1 - u * .55) }); }
      s.px = x; s.py = y;
      if (u >= 1) { shells.splice(i, 1); burst(s.type, s.x1, s.y1, s.o); }
    }
    for (let i = lights.length - 1; i >= 0; i--) { const l = lights[i]; l.e *= Math.exp(-dt * l.fade); if (l.e < .015) lights.splice(i, 1); }

    const out = Render.batch; let m = 0, r = 0, g = 0, bl = 0;
    for (let i = n - 1; i >= 0; i--) {
      LIFE[i] -= dt; const kind = KIND[i];
      if (LIFE[i] <= 0) {
        if (kind & SPLIT) { const c = [B[i * 3], B[i * 3 + 1], B[i * 3 + 2]], x = X[i], y = Y[i], t = SEED[i] * TAU; for (let k = 0; k < 4; k++) { const q = t + k * TAU / 4; spark(x, y, Math.cos(q) * 125, Math.sin(q) * 125, { kind: STAR, a: C.white, b: c, turn: .15, life: .95, size: 2.4, drag: 1.5, grav: 50, rate: 40, elife: .35, glow: 2.6 }); } if (Math.random() < .25) Sound.snap(x); }
        if (kind & CRACKLE) { const x = X[i], y = Y[i]; for (let k = 0; k < 4; k++) { const q = rnd(TAU), v = rnd(40, 130); spark(x, y, Math.cos(q) * v, Math.sin(q) * v, { a: C.white, b: C.gold, life: rnd(.08, .5), size: 1.9, drag: 5, grav: 40, glow: 4.2 }); } }
        kill(i); continue;
      }
      const age = 1 - LIFE[i] / SPAN[i], f = 1 / (1 + DRAG[i] * dt);
      if (kind & BEE) { const q = Math.sin(time * (9 + SEED[i] * 8) + SEED[i] * 90) * 950 * dt, l = Math.hypot(VX[i], VY[i]) + 1; const vx = VX[i]; VX[i] += -VY[i] / l * q * 1.4; VY[i] += vx / l * q * 1.4; }
      VX[i] = VX[i] * f + 5 * dt; VY[i] *= f;
      if (SPAN[i] - LIFE[i] > WAIT[i]) VY[i] -= GRAV[i] * dt;
      PX[i] = X[i]; PY[i] = Y[i]; X[i] += VX[i] * dt; Y[i] += VY[i] * dt;
      if (Y[i] < 2) { kill(i); continue; }
      if (RATE[i]) {
        let k = RATE[i] * dt * (age > .75 ? (1 - age) * 4 : 1); k *= Math.min(1, Math.max(0, cap - n) / (cap * .35)); k = (k | 0) + (Math.random() < k % 1 ? 1 : 0);      // thin out evenly when the sky is full
        const w = age > TURN[i] ? B : A;
        while (k-- > 0) { const u = Math.random(), e = spark(PX[i] + (X[i] - PX[i]) * u, PY[i] + (Y[i] - PY[i]) * u, VX[i] * .12 + rnd(-7, 7), VY[i] * .12 + rnd(-7, 7), { life: ELIFE[i] * rnd(.4, 1.25), size: SIZE[i] * .56, drag: kind & GLITTER ? 3 : 1.4, grav: kind & GLITTER ? 26 : 42, glow: GLOW[i] * (kind & GLITTER ? .62 : .55), kind: kind & GLITTER });
          if (e >= 0) { for (let q = 0; q < 3; q++) { A[e * 3 + q] = w[i * 3 + q]; B[e * 3 + q] = w[i * 3 + q] * (q ? .6 : 1); } TURN[e] = .4; } }
      }
      let b = GLOW[i] * Math.min(1, LIFE[i] / SPAN[i] * (kind & STAR ? 3.2 : 1.6) / 1);
      if (age < .12 && kind & STAR) b *= 1.9 - age * 7.5;
      if (kind & STROBE) b *= age < .12 ? .5 : (Math.sin(time * (17 + SEED[i] * 9) + SEED[i] * 60) > .72 ? 1.5 * calm : .05);
      if (kind & GLITTER && age > .25) b *= Math.random() < .3 ? 1.7 : .72;
      let t = age <= TURN[i] ? 0 : Math.min(1, (age - TURN[i]) * 7), a3 = i * 3;
      if (kind & GHOST && t > 0 && t < .5) b *= .3;
      const cr = (A[a3] + (B[a3] - A[a3]) * t) * b, cg = (A[a3 + 1] + (B[a3 + 1] - A[a3 + 1]) * t) * b, cb = (A[a3 + 2] + (B[a3 + 2] - A[a3 + 2]) * t) * b;
      if (kind & STAR) { r += cr; g += cg; bl += cb; }
      if (m < N) { const o = m++ * 8; out[o] = PX[i]; out[o + 1] = PY[i]; out[o + 2] = X[i]; out[o + 3] = Y[i]; out[o + 4] = SIZE[i]; out[o + 5] = cr; out[o + 6] = cg; out[o + 7] = cb; }
    }
    const S = Render.state, ease = 1 - Math.exp(-dt * 5); S.count = m; S.lights = lights; S.time = time;
    [r, g, bl].forEach((v, k) => { const want = Math.min(1.6, v / 520) * (calm < 1 ? .5 : 1); S.amb[k] += (want - S.amb[k]) * ease; });
  }

  return { C, BRIGHT, MATCH, FAVOURITES, RECIPES, rnd, pick, burst, launch, comet, mine, jet, write, after, step, size, light, puff, spark, STAR, GLITTER,
    get busy() { return n + shells.length + later.length + jets.length; }, get count() { return n; }, get time() { return time; },
    set cap(v) { cap = v; }, get cap() { return cap; }, set calm(v) { calm = v; },
    fade() { for (let i = 0; i < n; i++) { LIFE[i] = Math.min(LIFE[i], SPAN[i] * .25, .9); RATE[i] = 0; KIND[i] &= ~(SPLIT | CRACKLE); } },      // let what is burning die away quickly
    clear() { later.length = 0; jets.length = 0; shells.length = 0; } };
})();

// The running order: a loop of short acts, a midnight sequence and a finale.
const Show = (() => {
  const { rnd, pick, launch, burst, comet, mine, jet, write, C, BRIGHT, MATCH } = Fire, V = Render.view;
  let cues = [], clock = 0, auto = true, mode = 'idle', order = [], year = new Date().getFullYear() + 1, name = '';
  const at = (t, fn) => cues.push({ t: clock + t, fn });
  const wide = () => Math.min(V.half * .8, 760);                    // how far out to the sides shells may go
  const X = f => f * wide(), Y = f => V.top * (V.sky < 1 ? .56 + (V.sky - .10 - .56) * f : .55 + .37 * f);       // f runs from low (0) to high (1)

  // The curved tower fires jets from its floors, the way real city countdowns do.
  function tower(dur, c1 = 'gold', c2 = 'white') {
    const s = Fire.size(), jetAt = (x, y, dir, c) => () => { const a = dir * rnd(.72, .92), v = rnd(250, 400) * s; return { x, y, vx: Math.sin(a) * v, vy: Math.cos(a) * v, a: C[c], b: C.gold, turn: .5, life: rnd(.35, .8), size: 1.5, drag: 1.3, grav: 230, glow: 1.5 }; };
    CITY.at.tower.filter(p => p[1] > 180).forEach((p, i) => { const [lx, y] = Render.at(p), [rx] = Render.at([CITY.at.towerRight, 0]);
      Fire.after(i * .22, () => { jet(dur, 60, jetAt(lx, y, -1, i % 2 ? c1 : c2), i); jet(dur, 60, jetAt(rx, y, 1, i % 2 ? c1 : c2), i); }); });
    const [tx, ty] = Render.at(CITY.at.tip);
    Fire.after(1.7, () => jet(dur, 110, () => { const a = rnd(-.3, .3), v = rnd(190, 335) * s; return { x: tx, y: ty, vx: Math.sin(a) * v, vy: Math.cos(a) * v, a: C.white, b: C.gold, turn: .3, life: rnd(.6, 1.3), size: 1.7, drag: 1.2, grav: 210, glow: 1.6 }; }));
    Fire.light(tx, ty, C[c1], 1.2, .5);
  }
  const fanOf = (x, c, count = 7, spread = .7, power = 900) => { for (let i = 0; i < count; i++) comet(x, (i / (count - 1) - .5) * 2 * spread, power * (1 - Math.abs(i / (count - 1) - .5) * .3), c); Sound.boom(x, .3); };

  const narrow = () => V.half < 420;
  const happy = () => { const o = { hold: 4, c: 'white', c2: 'pink', max: 1500 }; narrow() ? ['Happy', 'New Year'].forEach((l, i) => write(l, 0, V.top * (.86 - i * .15), { ...o, max: 800, tall: 110 })) : write('Happy New Year', 0, V.top * .78, { ...o, wide: 1250, tall: 180, max: 2300 }); };
  const khmer = () => write('សួស្តីឆ្នាំថ្មី', 0, V.top * .75, { hold: 4.6, c: 'gold', c2: 'red', wide: 1000, tall: 160, max: 2600, dot: 2 });
  const number = () => write(String(year), 0, V.top * .75, { tall: 300, wide: 820, max: 1700, hold: 4.4, c: 'gold', c2: 'red', dot: 2.5 });
  // The name from the link. A long one breaks at the space nearest its middle.
  function rows() {
    if (name.length <= (narrow() ? 10 : 18) || !name.includes(' ')) return [name];
    const mid = name.length / 2; let cut = -1; for (let i = 0; i < name.length; i++) if (name[i] === ' ' && (cut < 0 || Math.abs(i - mid) < Math.abs(cut - mid))) cut = i;
    return [name.slice(0, cut), name.slice(cut + 1)];
  }
  const under = () => V.top * (rows().length > 1 ? .16 : narrow() ? .09 : 0);       // how much lower the side shells burst, to keep off the name
  function named(y = .75, roof = .97) {                                             // roof: how high it may reach, 1 is the top of the sky
    const small = narrow(), km = /[\u1780-\u17FF]/.test(name), lines = rows();
    const two = lines.length > 1, tall = (two ? (small ? 112 : 130) : (small ? 170 : 240)) * (km ? .8 : 1), gap = tall * (km ? 1.7 : 1.12), high = (gap * (lines.length - 1) + tall * (km ? 1.6 : 1)) / 2;
    const mid = Math.min(V.top * y, V.top * roof - high);
    lines.forEach((l, i) => write(l, 0, mid + gap * ((lines.length - 1) / 2 - i), { hold: 5, c: 'gold', c2: 'pink', wide: 1150, tall, max: two ? 1300 : 2300, dot: 2.2, loud: i ? .3 : .8 }));
  }
  const say = t => { document.getElementById('count').textContent = t; }, wish = () => `Happy New Year ${year}` + (name ? `, ${name}` : '');
  const quiet = v => document.body.classList.toggle('wording', v);       // the title steps aside for words in the sky

  const ACTS = {
    hello() { at(.4, () => { named(.7, V.sky < 1 ? V.sky - .02 : .86); say(wish()); }); flanks(0, 5.6, .8, ['peony', 'ring', 'chrysanthemum', 'fan'], under()); return 7; },      // the title stays up, so together they read as one greeting
    greeting() { const more = name ? 5.8 : 0; quiet(true); at(.6, khmer); at(6.2, number); if (name) at(11.8, () => named()); at(1.2, () => tower(8 + more, 'gold', 'red')); flanks(1.6, 8, 1.4, ['peony', 'ring', 'fan']); if (name) flanks(10.4, 5, 1.2, ['peony', 'ring', 'fan'], under()); at(11.4 + more, () => quiet(false)); return 12.5 + more; },
    opening() { [[-.45, .7], [.4, .9], [0, .55]].forEach(([x, y], i) => at(i * 1.5, () => launch('chrysanthemum', X(x), Y(y), { R: 175 }))); return 6; },
    pairs() { const c = pick(BRIGHT); [[.85, .35], [.55, .65], [.25, .95]].forEach(([x, y], i) => at(i * .9, () => { launch('peony', X(-x), Y(y), { c, R: 130, T: 1.2 }); launch('peony', X(x), Y(y), { c, R: 130, T: 1.2 }); })); at(3.2, () => launch('ring', 0, Y(.75), { c: MATCH[c], R: 190 })); return 7; },
    willows() { [0, -.4, .4, -.8, .8].forEach((x, i) => at(i * .7, () => launch('willow', X(x), Y(.85 - Math.abs(x) * .4), { R: 200 }))); return 9; },
    comets() { for (let i = 0; i < 13; i++) at(i * .16, () => comet(X(-.95 + i * .158), (i - 6) * -.035, 960, i % 2 ? 'gold' : 'red')); for (let i = 0; i < 13; i++) at(2.4 + i * .16, () => comet(X(.95 - i * .158), (i - 6) * .035, 960, i % 2 ? 'gold' : 'blue')); at(4.4, () => { launch('crossette', X(-.4), Y(.7), { R: 175 }); launch('crossette', X(.4), Y(.7), { R: 175 }); }); return 8.5; },
    palms() { [-.5, .5, 0].forEach((x, i) => at(i * .8, () => launch('palm', X(x), Y(.6 + i * .15), { R: 185 }))); at(3, () => launch('crackle', X(-.3), Y(.5), { c: 'red' })); at(3.6, () => launch('crackle', X(.35), Y(.8), { c: 'green' })); return 8; },
    flowers() { at(0, () => launch('rumduol', X(-.55), Y(.6), { R: 165 })); at(1.1, () => launch('rumduol', X(.55), Y(.6), { R: 165 })); at(2.4, () => launch('rumduol', 0, Y(.9), { R: 200 })); at(4.6, () => launch('heart', 0, Y(.62), { R: 150 })); return 9; },
    silver() { at(0, () => launch('strobe', X(-.3), Y(.8), { R: 200 })); at(.8, () => launch('strobe', X(.4), Y(.6), { R: 190 })); at(3, () => launch('ghost', X(0), Y(.85), { R: 195, c: 'blue' })); at(4, () => launch('ghost', X(-.6), Y(.5), { c: 'violet' })); at(4.4, () => launch('ghost', X(.65), Y(.55), { c: 'aqua' })); return 8; },
    bouquets() { at(0, () => launch('bouquet', X(-.45), Y(.65), { R: 165 })); at(1.5, () => launch('bouquet', X(.45), Y(.75), { R: 165 })); at(3.2, () => launch('bees', 0, Y(.9), { R: 180 })); return 7.5; },
    tower() { at(0, () => tower(5)); at(3, () => launch('fan', X(-.55), Y(.7), { c: 'red', R: 175 })); at(4.2, () => launch('fan', X(-.1), Y(1), { c: 'blue', R: 175 })); return 10; },
    volley() { for (let i = 0; i < 9; i++) at(i * .42, () => launch(pick(['peony', 'ghost', 'chrysanthemum', 'fan']), X(rnd(-.9, .9)), Y(rnd(.2, 1)), { R: rnd(105, 165) })); return 8; },
    mines() { for (let k = 0; k < 3; k++) at(k * 1.1, () => [-.8, -.4, 0, .4, .8].forEach((x, i) => mine(X(x), ['red', 'blue', 'white', 'blue', 'red'][(i + k) % 5], 700 + k * 90, 40))); at(3.4, () => { launch('crossette', 0, Y(.7), { R: 210 }); }); return 7.5; }
  };


  function barrage(t0, dur, every, set, R = [100, 160]) { for (let t = 0; t < dur; t += every) at(t0 + t + rnd(-.1, .1), () => { const s = Math.random() < .5 ? -1 : 1; launch(pick(set), X(rnd(.05, 1) * s), Y(rnd(.1, 1)), { R: rnd(...R), quiet: Math.random() < .5, tail: Math.random() < .6 }); }); }
  function flanks(t0, dur, every, set, low = 0) { for (let t = 0; t < dur; t += every) at(t0 + t, () => [-1, 1].forEach(s => launch(pick(set), X(rnd(.72, 1.05) * s), Y(rnd(-.15, .18)) - low, { R: rnd(75, 105), quiet: true, tail: 0 }))); }

  function finaleCues(t) {
    for (let k = 0; k < 4; k++) at(t + k * .8, () => [-.9, -.45, 0, .45, .9].forEach((x, i) => (k % 2 ? mine : fanOf)(X(x), k % 2 ? pick(BRIGHT) : 'gold', k % 2 ? 860 : 5)));
    at(t + .5, () => tower(12, 'red', 'white'));
    barrage(t + 1, 9, .27, ['peony', 'ghost', 'ring', 'crackle', 'chrysanthemum', 'fan', 'crossette']);
    at(t + 5, () => { for (let i = 0; i < 9; i++) at(i * .09, () => comet(X(-.95 + i * .24), 0, 1060, 'white')); });
    barrage(t + 10.5, 2.6, .16, ['salute', 'crackle', 'strobe', 'peony']);
    [0, -.32, .32, -.64, .64, -.96, .96].forEach((x, i) => at(t + 13.6 + i * .16, () => launch('willow', X(x), Y(1.02 - Math.abs(x) * .4), { R: 235, T: 1.5 })));
    at(t + 15.8, () => [-.5, 0, .5].forEach((x, i) => at(i * .12, () => launch('salute', X(x), Y(.5), { T: .9 }))));
    return t + 22;
  }

  function begin(m) { cues = []; Fire.clear(); Fire.fade(); mode = m; }
  function done() { mode = 'idle'; Render.state.ledLevel = 1; quiet(false); }
  function finale() { begin('finale'); Render.state.ledLevel = 1; quiet(false); at(finaleCues(.1), done); }

  // `left` is the seconds still to run, so the same code follows the real clock on the night itself.
  function midnight(left = 10.4) {
    begin('midnight'); quiet(true);
    const S = Render.state, more = name ? 5.6 : 0;
    for (let k = Math.min(10, Math.floor(left)); k >= 1; k--) at(left - k, () => {
      S.ledLevel = .12 + .88 * (10 - k + 1) / 10; say(k);
      write(String(k), 0, V.top * .74, { tall: 300, wide: 420, max: 520, hold: .98, c: k < 4 ? 'red' : 'gold', c2: 'white', dot: 2.7, loud: .3, glow: 2.4, plain: true, grow: .4 });
      Sound.drum(k < 4 ? 1.3 : .9);
      if (k <= 5) [-1, 1].forEach(s => comet(X(.95 * s), -.12 * s, 700 + (5 - k) * 70, k < 4 ? 'red' : 'gold'));
    });
    at(0, () => { S.ledLevel = .05; });
    at(left, () => {
      S.ledLevel = 1; say(wish());
      [-.9, -.45, 0, .45, .9].forEach(x => fanOf(X(x), 'gold', 7, .6, 980)); [-.5, .5].forEach(x => burst('salute', X(x), Y(.5), {})); tower(16, 'gold', 'white');
    });
    const t = left; flanks(t + .4, 12, .8, ['peony', 'crackle', 'ghost', 'fan']);
    at(t + 1.5, number);
    at(t + 6.8, happy);
    at(t + 12, khmer);
    if (name) at(t + 17.6, () => named());
    flanks(t + 13, 3, 1, ['palm', 'ring']); if (name) flanks(t + 16.4, 5, 1, ['peony', 'ring', 'fan'], under()); at(t + 17.4 + more, () => quiet(false));
    at(finaleCues(t + 17.5 + more), done);
  }
  function step(dt) {
    clock += dt;
    if (cues.length) { const due = cues.filter(c => c.t <= clock); if (due.length) { cues = cues.filter(c => c.t > clock); due.sort((a, b) => a.t - b.t).forEach(c => c.fn()); } }
    else if (auto && mode === 'idle') {
      // every act once in a new order, the greeting half-way, then a finale; then round again
      if (!order.length) { order = Object.keys(ACTS).filter(k => !['opening', 'greeting', 'hello'].includes(k)).sort(() => Math.random() - .5); order.splice(5, 0, 'greeting'); order.push('finale'); }
      const next = order.shift(); if (next === 'finale') finale(); else { const len = ACTS[next](); at(len, () => {}); }
    }
    const S = Render.state, want = mode === 'finale' || (mode === 'midnight' && S.ledLevel === 1) ? 1 : 0; S.led += (want - S.led) * Math.min(1, dt * 1.5);
  }
  order = ['opening', 'pairs', 'willows', 'tower', 'greeting', 'flowers', 'comets', 'finale'];
  return { step, finale, midnight, named, ACTS, get mode() { return mode; }, get auto() { return auto; }, set auto(v) { auto = v; if (!v && mode === 'idle') cues = []; }, set year(v) { year = v; }, get name() { return name; }, set name(v) { name = v; if (v) order.unshift('hello'); }, get idle() { return !cues.length; } };
})();

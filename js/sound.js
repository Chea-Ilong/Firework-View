// Plays the recorded fireworks in sound-data.js, placed left to right and a moment after the flash.
const Sound = (() => {
  let ctx = null, out, wet, voices = 0; const bank = {};
  const R = Math.random, pick = k => bank[k] && bank[k][R() * bank[k].length | 0];
  const bytes = uri => Uint8Array.from(atob(uri.slice(uri.indexOf(',') + 1)), c => c.charCodeAt(0)).buffer;
  function start() {
    if (ctx) { if (ctx.state !== 'running') ctx.resume().catch(() => {}); return; }        // Safari also reports 'interrupted' after a call or a lock
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}      // like a video: heard even with the iPhone's silent switch on
    ctx = new AC(); if (ctx.state !== 'running') ctx.resume().catch(() => {}); out = ctx.createGain(); out.gain.value = .95;
    // Loud enough for a phone or a laptop turned low: lift the quiet parts, push the level up, then round off the peaks so nothing crackles.
    const press = ctx.createDynamicsCompressor(), push = ctx.createGain(), round = ctx.createWaveShaper(), curve = new Float32Array(4097);
    press.threshold.value = -30; press.knee.value = 18; press.ratio.value = 4; press.attack.value = .003; press.release.value = .22; push.gain.value = 1.2;
    for (let i = 0; i < 4097; i++) curve[i] = Math.tanh((i / 2048 - 1) * 1.8) * .97; round.curve = curve; round.oversample = '2x';
    out.connect(press).connect(push).connect(round).connect(ctx.destination);
    // a short city echo off the towers across the river
    const echo = ctx.createConvolver(), len = 1.8 * ctx.sampleRate | 0, b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let l = 0; for (let i = 0; i < len; i++) { const t = i / ctx.sampleRate; l += ((R() * 2 - 1) - l) * .2; d[i] = l * Math.exp(-t * 3.2) * Math.min(1, t * 9); } }
    echo.buffer = b; wet = ctx.createGain(); wet.gain.value = .32; wet.connect(echo).connect(out);
    for (const kind in SOUNDS) { bank[kind] = []; for (const uri of SOUNDS[kind]) new Promise((ok, no) => { const p = ctx.decodeAudioData(bytes(uri), ok, no); if (p && p.catch) p.catch(no); }).then(a => bank[kind].push(a), () => {}); }
  }
  function play(buffer, x, gain, { rate = 1, delay = 0, soft = 0, send = .3 } = {}) {
    if (!buffer || !ctx || ctx.state !== 'running' || voices > 40) return;
    const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(), w = ctx.createGain();
    s.buffer = buffer; s.playbackRate.value = rate; g.gain.value = gain; w.gain.value = send; if (p.pan) p.pan.value = Math.max(-.85, Math.min(.85, x / Render.view.half * .85));
    let node = s; if (soft) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = soft; node = s.connect(f); }
    node.connect(g).connect(p).connect(out); p.connect(w).connect(wet);
    voices++; s.onended = () => { voices--; p.disconnect(); w.disconnect(); }; s.start(ctx.currentTime + delay);
  }
  return {
    start, bank, get ready() { return !!ctx && ctx.state === 'running'; }, get voices() { return voices; }, get graph() { return { ctx, out }; },
    boom(x, s) {                              // s: about .3 for a small shell, 1 for a large one
      const delay = .14 + R() * .16; play(pick('boom'), x, .28 + .42 * Math.min(1.5, s), { rate: 1.22 - .22 * Math.min(1.3, s) + (R() - .5) * .16, delay, soft: 5200 + R() * 6000 });
      if (s > .75) play(pick('deep'), x, .5 * Math.min(1.4, s), { rate: .86 + R() * .2, delay: delay + .01, send: .4 });
    },
    lift(x) { play(pick('lift'), x, .34, { rate: .8 + R() * .3, send: .2 }); if (R() < .38) play(pick('whistle'), x, .05 + R() * .05, { rate: .82 + R() * .4, delay: .05, soft: 7000, send: .5 }); },
    crackle(x, s) { play(pick('crackle'), x, .55 * s, { rate: .9 + R() * .25, delay: .16 }); },
    snap(x) { play(pick('lift'), x, .3, { rate: 1.5 + R() * .6, delay: .15 }); },
    fizz(x) { play(pick('fizz'), x, .12, { rate: .9 + R() * .3, delay: .15, soft: 8000 }); },
    drum(s) { play(bank.deep && bank.deep[0], 0, .55 * s, { rate: 1.25, send: .2 }); }
  };
})();

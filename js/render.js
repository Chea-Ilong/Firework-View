// Draws the night: HDR spark trails, bloom, smoke, the lit city and its reflection in the river.
// World units: the view is 1000 units tall, x = 0 is the middle, y = 0 is the waterline.
const Render = (() => {
  const canvas = document.getElementById('sky');
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return { ok: false };

  const view = { w: 0, h: 0, half: 800, cw: 1, ch: 1, sky: 1, water: .2, top: 800, city: .95, scale: 1 };
  const FLOATS = 8, MAX = 30000, LIGHTS = 8, ART = { w: 2400, h: 562.5 };      // ART: the rendered city in world units at scale 1
  const batch = new Float32Array(MAX * FLOATS);
  const state = { count: 0, puffs: [], lights: [], amb: [0, 0, 0], led: 0, ledLevel: 1, time: 0, power: 1 };

  // ---- shaders
  const QUAD = `#version 300 es
  out vec2 uv; void main(){ vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1); uv=p; gl_Position=vec4(p*2.-1.,0,1); }`;
  const HEAD = `#version 300 es
  precision highp float; in vec2 uv; out vec4 o;`;

  // A spark is a line from where it was to where it is, softened by its size, so trails never break into dots.
  const SPARK_V = `#version 300 es
  layout(location=0) in vec4 seg; layout(location=1) in vec4 ink;
  uniform vec4 box; out vec2 q; flat out vec3 c; flat out vec2 k;
  void main(){
    vec2 d=seg.zw-seg.xy; float L=length(d), s=max(ink.x,box.w); vec2 t=L>1e-4?d/L:vec2(1,0);
    vec2 e=vec2(gl_VertexID&1,gl_VertexID>>1); float r=s*2.4;
    q=vec2(mix(-r,L+r,e.x),mix(-r,r,e.y)); k=vec2(L,s);
    c=ink.yzw*min(1.,ink.x*ink.x/(s*s));
    vec2 p=seg.xy+t*q.x+vec2(-t.y,t.x)*q.y;
    gl_Position=vec4(p.x/box.x,(p.y+box.y)/box.z*2.-1.,0,1);
  }`;
  const SPARK_F = `#version 300 es
  precision highp float; in vec2 q; flat in vec3 c; flat in vec2 k; out vec4 o;
  void main(){
    float s=k.y, a=(tanh(clamp(1.2*q.x/s,-8.,8.))-tanh(clamp(1.2*(q.x-k.x)/s,-8.,8.)))*.5;      // clamped: phone GPUs overflow tanh, and one bad pixel would stay in the trails
    float f=min(1.,k.x/(s*1.77));      // even exposure: a slow star must not burn brighter than a fast one
    a=(k.x<s*.03 ? exp(-q.x*q.x/(s*s)) : a/f)*mix(.15,1.,f);
    o=vec4(c*a*exp(-q.y*q.y/(s*s)),1);
  }`;

  const DOWN = HEAD + `uniform sampler2D t; uniform vec2 px; void main(){
    vec3 c=texture(t,uv).rgb*4.;
    c+=texture(t,uv+px*vec2(1,1)).rgb+texture(t,uv+px*vec2(-1,1)).rgb+texture(t,uv+px*vec2(1,-1)).rgb+texture(t,uv+px*vec2(-1,-1)).rgb;
    o=vec4(min(c/8.,vec3(40)),1); }`;
  const UP = HEAD + `uniform sampler2D t; uniform vec2 px; uniform float gain; void main(){
    vec3 c=texture(t,uv+px*vec2(2,0)).rgb+texture(t,uv-px*vec2(2,0)).rgb+texture(t,uv+px*vec2(0,2)).rgb+texture(t,uv-px*vec2(0,2)).rgb;
    c+=2.*(texture(t,uv+px).rgb+texture(t,uv-px).rgb+texture(t,uv+px*vec2(1,-1)).rgb+texture(t,uv+px*vec2(-1,1)).rgb);
    o=vec4(c/12.*gain,1); }`;

  const NOISE = `
  float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }`;

  const DRIFT = HEAD + NOISE + `uniform sampler2D t; uniform float dt,time,asp; void main(){
    vec2 w=uv*vec2(asp,1.)*7.;
    vec2 v=vec2(.018+.03*(noise(w+time*.1)-.5),.006+.03*(noise(w+31.+time*.1)-.5));
    v.x/=asp; o=vec4(max(texture(t,uv-v*dt).rgb*exp(-dt*.16)-.0004*dt*60.*.1,0.),1); }`;

  const SCENE = HEAD + NOISE + `
  uniform sampler2D sparks, bloom, smoke, night, relief, tint, mask;
  uniform vec4 box;            // half width, depth of river, view height (1000), px size
  uniform vec4 lp[${LIGHTS}]; uniform vec3 lc[${LIGHTS}]; uniform vec3 amb; uniform int lights;
  uniform float time, cityU, led, ledLevel, power;

  vec2 toUV(vec2 p){ return vec2(p.x/box.x*.5+.5,(p.y+box.y)/box.z); }
  vec3 glow(vec2 p,float reach){ vec3 s=vec3(0); for(int i=0;i<lights;i++){ vec2 d=(p-lp[i].xy)/(reach*lp[i].z); s+=lc[i]/(1.+dot(d,d)*(1.+dot(d,d))); } return s; }

  vec3 ledColour(float y,float x){
    vec3 gold=vec3(1.,.62,.16), red=vec3(1.,.07,.10), blue=vec3(.10,.25,1.), pale=vec3(1.,.86,.7);
    float w=sin(y*9.-time*1.1+x*1.5)*.5+.5;
    vec3 calm=mix(gold,mix(red,blue,step(.5,fract(y*1.5-time*.06))),smoothstep(.45,.75,w));
    float f=fract(y*4.-time*1.3); vec3 wild=f<.33?red:(f<.66?pale:blue);
    return mix(calm,wild*1.5,led)*step(y,ledLevel);
  }

  // The city was rendered in 3D three ways: lit at night, its bare colours, and how it answers white light
  // from the left (r), above (g) and right (b). Each firework picks its mix of the three by where it is.
  vec4 city(vec2 p,bool mirror,vec3 L){
    vec2 a=vec2(p.x/cityU/${ART.w.toFixed(1)}+.5,p.y/cityU/${ART.h.toFixed(1)}); if(a.y>1.) return vec4(0);
    vec4 k=texture(night,a); if(k.a<.004) return vec4(0);
    vec3 base=k.rgb/max(k.a,.02), col=texture(tint,a).rgb; base=base*base*(.12+.88*base)*3.*power; col*=col;
    if(!mirror){
      vec3 rel=texture(relief,a).rgb; rel*=rel; L=amb*.14*rel.g;
      for(int i=0;i<lights;i++){ vec2 d=lp[i].xy-p; float q=dot(d,d)/(460.*460.*lp[i].z), side=clamp(.5+d.x/760.,0.,1.);
        L+=lc[i]/(1.+q*(1.+.5*q))*(rel.r*(1.-side)*(1.-side)+rel.b*side*side+rel.g*.45); }
    }
    base+=col*L*.62; float led=texture(mask,a).r; if(led>.02) base+=led*ledColour((a.y-.05)/.75,a.x*40.)*1.1;
    return vec4(base,k.a);
  }
  vec3 heaven(vec2 p){                                   // deep violet overhead, warm city haze on the horizon
    float h=clamp(p.y/(box.z-box.y),0.,1.4); return mix(vec3(.030,.014,.046),vec3(.004,.005,.020),smoothstep(0.,.7,h))+vec3(.050,.018,.020)*exp(-h*5.)+amb*(.004+.012*exp(-h*3.));
  }
  vec3 scene(vec2 p){
    vec2 s=toUV(p); vec3 veil=texture(bloom,s).rgb; vec4 k=city(p,false,vec3(0)); if(k.a>.995) return k.rgb+veil*.035;      // solid wall: skip the sky behind it
    vec3 c=heaven(p); float h=clamp(p.y/(box.z-box.y),0.,1.4);
    vec2 g=p/11., i=floor(g); float r=hash(i);
    if(r>.955){ vec2 o2=vec2(hash(i+3.),hash(i+7.))*.7+.15; float d=length((fract(g)-o2)*11.);
      c+=vec3(.8,.85,1.)*exp(-d*d*1.1)*(.12+.45*fract(r*91.))*(.7+.3*sin(time*(1.+3.*fract(r*37.))+r*90.))*smoothstep(.25,.8,h); }
    c+=glow(p,260.)*.016;
    float m=texture(smoke,s).r;                          // smoke, lit from inside by whatever is burning
    if(m>.004){
      float n=noise(p*.011+vec2(-time*.05,0))*.55+noise(p*.027+vec2(time*.03,9.))*.3+noise(p*.06)*.15;
      m=1.-exp(-m*(.35+2.08*n*n)); c=mix(c,vec3(.020,.015,.030)+glow(p,190.)*.15+amb*.03,min(m,.8));
    }
    c+=texture(sparks,s).rgb+veil*.13;
    return mix(c,k.rgb,k.a)+veil*.035;
  }
  vec3 mirrored(vec2 p,vec3 L){                          // a cheaper view for the river, which blurs it anyway
    vec4 k=city(p,true,L); vec2 s=toUV(p); vec3 veil=texture(bloom,s).rgb*smoothstep(1.,.93,s.y);
    if(k.a>.995) return k.rgb;
    return mix(heaven(p)+(s.y<1.?texture(sparks,s).rgb*.45*smoothstep(1.,.93,s.y):vec3(0))+veil*.42,k.rgb,k.a);
  }

  void main(){
    vec2 p=vec2((uv.x*2.-1.)*box.x,uv.y*box.z-box.y); vec3 c;
    if(p.y>0.) c=scene(p);
    else {
      // looking down at the river: ripples tighten toward the far bank
      float d=-p.y, far=1./(d+9.), my=d*(1.7+d*.0135);
      vec2 r=vec2(p.x*far*2.6,far*560.);
      float n1=noise(r*vec2(1.,1.)+vec2(time*.25,time*1.1)), n2=noise(r*vec2(2.7,2.3)+vec2(-time*.4,time*1.7));
      float n=(n1-.5)*1.3+(n2-.5)*.7, amp=min(d*.55,46.);
      c=vec3(0); vec3 L=glow(vec2(p.x,my),430.)*.30+amb*.08; float j=(hash(p)-.5)*.28;
      for(int i=0;i<4;i++){ float f=(float(i)-1.5+j)*.55;
        c+=mirrored(vec2(p.x+n*amp*.20+f*d*.03,max(my+n*amp+f*(5.+d*.28),.5)),L); }
      c*=.25*mix(.85,.46,smoothstep(0.,170.,d))*(.86+.5*n);
      c+=vec3(.004,.005,.014)+glow(vec2(p.x,60.),420.)*.010*(1.+n);
    }
    // film-like curve on the strongest channel, so bright gold stays gold and only the very core goes white
    float l=max(c.r,max(c.g,c.b))+1e-5, t=1.-exp(-l*1.7);
    c=mix(c/l,vec3(1.,.97,.90),smoothstep(.8,6.5,l)*.85)*t; c=pow(c,vec3(1./2.1)); c=mix(c,c*c*(3.-2.*c),.55);
    vec2 v=uv-.5; c*=1.-dot(v,v)*.35;
    o=vec4(c+(hash(uv*913.+fract(time))-.5)/180.,1);
  }`;

  function program(vs, fs) {
    const p = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i).name; u[a.replace('[0]', '')] = gl.getUniformLocation(p, a); }
    return { p, u };
  }
  let spark, down, up, drift, compose, sparkVAO, sparkBuf, quadVAO, art = [], T = null;

  function target(w, h) {
    const tex = gl.createTexture(), fb = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fb, w, h };
  }
  const drop = t => { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); };

  function setup() {
    gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
    spark = program(SPARK_V, SPARK_F); down = program(QUAD, DOWN); up = program(QUAD, UP); drift = program(QUAD, DRIFT); compose = program(QUAD, SCENE);
    quadVAO = gl.createVertexArray(); sparkVAO = gl.createVertexArray(); sparkBuf = gl.createBuffer();
    gl.bindVertexArray(sparkVAO); gl.bindBuffer(gl.ARRAY_BUFFER, sparkBuf); gl.bufferData(gl.ARRAY_BUFFER, batch.byteLength, gl.DYNAMIC_DRAW);
    for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }
    gl.disable(gl.DEPTH_TEST); T = null;
  }

  function picture(url, alpha) {
    return new Promise((done, fail) => { const i = new Image(); i.onload = () => done(i); i.onerror = fail; i.src = url; }).then(img => ({ img, alpha }));
  }
  let images = null;
  function uploadArt() {
    art = images.map(({ img, alpha }) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, alpha);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    });
  }
  async function load() {
    images = await Promise.all([picture(CITY.night, true), picture(CITY.relief, false), picture(CITY.tint, false), picture(CITY.mask, false)]);
    setup(); uploadArt(); resize();
  }

  function resize() {
    // measure the canvas itself: in Safari the window size and the visible area differ while the bars slide
    const cw = canvas.clientWidth, ch = canvas.clientHeight; if (!cw || !ch) return;
    const phone = Math.min(cw, ch) < 500, dpr = Math.min(devicePixelRatio || 1, phone ? 2.6 : 2), k = Math.min(1, Math.sqrt((phone ? 2e6 : 2.3e6) / (cw * ch * dpr * dpr))) * dpr * view.scale;
    view.cw = cw; view.ch = ch;
    const w = Math.max(2, Math.round(cw * k)), h = Math.max(2, Math.round(ch * k));
    const asp = cw / ch;
    view.half = 500 * asp;
    // tall screens frame the palace and its neighbours; wide ones open out to the whole riverfront
    view.water = asp < .8 ? .22 : .2;
    view.top = 1000 * (1 - view.water);
    view.city = Math.max(Math.min(.95, Math.max(.80, .80 + (asp - .5) * .12)), view.half / (ART.w / 2 - 4));
    // how much of the sky is free below the title; tall screens keep their fireworks under it
    const t = document.getElementById('title').getBoundingClientRect(); view.sky = asp < .8 ? 1 - Math.min(.24, t.bottom / ch / (1 - view.water)) : 1;
    if (canvas.width === w && canvas.height === h && T) return;
    canvas.width = w; canvas.height = h; view.w = w; view.h = h;
    if (T) [T.trail, ...T.mips, ...T.smoke].forEach(drop);
    const mips = []; for (let i = 1, a = w, b = h; i <= 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); mips.push(target(a, b)); }
    const sh = 150, sw = Math.max(40, Math.round(sh * asp));
    T = { trail: target(w, h), mips, smoke: [target(sw, sh), target(sw, sh)] };
  }

  const into = t => { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fb : null); gl.viewport(0, 0, t ? t.w : view.w, t ? t.h : view.h); };
  const tex = (unit, t, loc) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(loc, unit); };
  const quad = () => { gl.bindVertexArray(quadVAO); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  const boxOf = (loc, px) => gl.uniform4f(loc, view.half, 1000 * view.water, 1000, px);
  function sparksInto(n, px) {
    gl.useProgram(spark.p); boxOf(spark.u.box, px);
    gl.bindVertexArray(sparkVAO); gl.bindBuffer(gl.ARRAY_BUFFER, sparkBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, batch, 0, n * FLOATS);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.disable(gl.BLEND);
  }

  const lp = new Float32Array(LIGHTS * 4), lc = new Float32Array(LIGHTS * 3);
  function frame(dt) {
    if (!T || gl.isContextLost()) return;
    const unit = 1000 / view.h;
    // old light fades (blue first, so trails cool to gold), new light is added
    into(T.trail); gl.useProgram(down.p); gl.enable(gl.BLEND);
    gl.blendColor(Math.exp(-dt * 5.6), Math.exp(-dt * 6.2), Math.exp(-dt * 7), 1); gl.blendFunc(gl.ZERO, gl.CONSTANT_COLOR);
    tex(0, T.mips[5].tex, down.u.t); gl.uniform2f(down.u.px, 0, 0); quad(); gl.disable(gl.BLEND);
    let n = state.count;                                   // red warning lights on the rooftops
    CITY.at.beacons.forEach(([x, y], i) => { if (n >= MAX) return; const o = n++ * FLOATS, b = Math.pow(Math.max(0, Math.sin(state.time * 1.9 + i * 2.4)), 4) * 1.5 + .06; batch[o] = batch[o + 2] = x * view.city; batch[o + 1] = batch[o + 3] = y * view.city + 1.5; batch[o + 4] = 1.7; batch[o + 5] = b; batch[o + 6] = b * .08; batch[o + 7] = b * .05; });
    sparksInto(n, unit * .62);
    // smoke
    const [a, b] = T.smoke; into(b); gl.useProgram(drift.p); tex(0, a.tex, drift.u.t);
    gl.uniform1f(drift.u.dt, dt); gl.uniform1f(drift.u.time, state.time); gl.uniform1f(drift.u.asp, view.half / 500); quad();
    if (state.puffs.length) {
      let n = 0; for (const p of state.puffs) { if (n >= 400) break; const i = n++ * FLOATS; batch[i] = batch[i + 2] = p.x; batch[i + 1] = batch[i + 3] = p.y; batch[i + 4] = p.r; batch[i + 5] = p.d; batch[i + 6] = batch[i + 7] = 0; }
      sparksInto(n, 4); state.puffs.length = 0;
    }
    T.smoke.reverse();
    // bloom
    gl.useProgram(down.p); let from = T.trail;
    for (const m of T.mips) { into(m); tex(0, from.tex, down.u.t); gl.uniform2f(down.u.px, 1 / from.w, 1 / from.h); quad(); from = m; }
    gl.useProgram(up.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.uniform1f(up.u.gain, .82);
    for (let i = T.mips.length - 1; i > 0; i--) { into(T.mips[i - 1]); tex(0, T.mips[i].tex, up.u.t); gl.uniform2f(up.u.px, .5 / T.mips[i].w, .5 / T.mips[i].h); quad(); }
    gl.disable(gl.BLEND);
    // picture
    into(null); gl.useProgram(compose.p); const u = compose.u;
    tex(0, T.trail.tex, u.sparks); tex(1, T.mips[0].tex, u.bloom); tex(2, T.smoke[0].tex, u.smoke); art.forEach((t, i) => tex(3 + i, t, [u.night, u.relief, u.tint, u.mask][i]));
    lp.fill(1); lc.fill(0);
    state.lights.sort((m, n) => n.e - m.e).slice(0, LIGHTS).forEach((l, i) => { lp.set([l.x, l.y, l.s, 0], i * 4); lc.set([l.c[0] * l.e, l.c[1] * l.e, l.c[2] * l.e], i * 3); });
    boxOf(u.box, unit); gl.uniform4fv(u.lp, lp); gl.uniform3fv(u.lc, lc); gl.uniform3fv(u.amb, state.amb); gl.uniform1i(u.lights, Math.min(LIGHTS, state.lights.length));
    gl.uniform1f(u.time, state.time % 3600); gl.uniform1f(u.cityU, view.city); gl.uniform1f(u.led, state.led); gl.uniform1f(u.ledLevel, state.ledLevel); gl.uniform1f(u.power, state.power);
    quad();
  }

  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); T = null; });
  canvas.addEventListener('webglcontextrestored', () => { setup(); uploadArt(); resize(); });

  return { ok: true, canvas, view, batch, state, FLOATS, MAX, load, resize, frame,
    at: ([x, y]) => [x * view.city, y * view.city],        // a point of the rendered city, in the world
    toWorld: (cx, cy) => [(cx / view.cw * 2 - 1) * view.half, (1 - cy / view.ch - view.water) * 1000] };
})();

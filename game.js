/* ForgeRush · Autor: Lucas da Conceição · CSForge */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const LX = [-2.4, 0, 2.4];

/* ---------- renderer ---------- */
const canvas = $('c');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  document.body.insertAdjacentHTML('beforeend', '<div style="position:fixed;inset:0;display:grid;place-items:center;padding:24px;text-align:center;z-index:99;background:#090514">Seu navegador não suporta WebGL, necessário para o ForgeRush.</div>');
  return;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
const FOG = 0x1b0838;
const scene = new THREE.Scene();
scene.background = new THREE.Color(FOG);
scene.fog = new THREE.Fog(FOG, 30, 165);
const camera = new THREE.PerspectiveCamera(68, 1, 0.1, 700);
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.userData.base = 68 + Math.max(0, 1 - w / h) * 34;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

/* ---------- sky / sun / stars ---------- */
const sky = new THREE.Mesh(new THREE.SphereGeometry(450, 24, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'varying vec3 vP;void main(){float h=normalize(vP).y;vec3 top=vec3(.02,.008,.07);vec3 mid=vec3(.28,.05,.38);vec3 hor=vec3(.95,.2,.62);vec3 c=mix(hor,mid,smoothstep(0.,.12,h));c=mix(c,top,smoothstep(.1,.55,h));if(h<0.)c=vec3(.106,.03,.22);gl_FragColor=vec4(c,1.);}'
}));
scene.add(sky);
const sunMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, fog: false,
  vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'varying vec2 vU;void main(){vec2 p=vU-.5;float d=length(p);if(d>.5)discard;float y=vU.y;if(y<.55&&fract(y*18.)<(.55-y)*1.5)discard;vec3 c=mix(vec3(1.,.15,.6),vec3(1.,.85,.25),smoothstep(.1,.9,y));float e=smoothstep(.5,.46,d);gl_FragColor=vec4(c,e);}'
});
const sun = new THREE.Mesh(new THREE.PlaneGeometry(130, 130), sunMat);
sun.position.set(0, 36, -300); scene.add(sun);
{
  const n = 420, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, e = rand(0.08, 1.2), r = 420;
    pos[i * 3] = Math.cos(a) * Math.cos(e) * r; pos[i * 3 + 1] = Math.sin(e) * r * 0.9; pos[i * 3 + 2] = -Math.abs(Math.sin(a)) * Math.cos(e) * r;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: .8 })));
}

/* ---------- floor ---------- */
const floorMat = new THREE.ShaderMaterial({
  uniforms: { uOff: { value: 0 } },
  vertexShader: 'varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 vP;uniform float uOff;
  void main(){float wz=-vP.y;float x=vP.x;float dist=-wz;
   float w=.05+max(dist,0.)*.0016;
   float dz=abs(fract((wz-uOff)/5.+.5)-.5)*5.;
   float dx=abs(fract((x+1.2)/2.4+.5)-.5)*2.4;
   float lz=1.-smoothstep(0.,w*1.4,dz);
   float lx=1.-smoothstep(0.,w,dx);
   float inT=1.-smoothstep(3.5,3.7,abs(x));
   vec3 base=mix(vec3(.035,.012,.09),vec3(.06,.02,.14),inT);
   vec3 c=base+vec3(1.,.15,.9)*lz*mix(.35,1.,inT)+vec3(.1,.8,1.)*lx*mix(.3,1.,inT);
   float edge=1.-smoothstep(0.,.18,abs(abs(x)-3.6));c+=vec3(1.,.2,.9)*edge*.9;
   float f=smoothstep(185.,35.,dist);
   c=mix(vec3(.106,.03,.22),c,f);gl_FragColor=vec4(c,1.);}`
});
const floor = new THREE.Mesh(new THREE.PlaneGeometry(110, 300), floorMat);
floor.rotation.x = -Math.PI / 2; floor.position.z = -140; scene.add(floor);

/* ---------- helpers: neon boxes ---------- */
const geoCache = {}, matCache = {};
function boxGeo(w, h, d) { const k = w + 'x' + h + 'x' + d; return geoCache[k] || (geoCache[k] = { g: new THREE.BoxGeometry(w, h, d), e: new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)) }); }
function fillMat(c) { const k = 'f' + c; return matCache[k] || (matCache[k] = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(.4) })); }
function lineMat(c) { const k = 'l' + c; return matCache[k] || (matCache[k] = new THREE.LineBasicMaterial({ color: c })); }
function neonBox(w, h, d, c, edge) {
  const b = boxGeo(w, h, d), g = new THREE.Group();
  g.add(new THREE.Mesh(b.g, fillMat(c)));
  g.add(new THREE.LineSegments(b.e, lineMat(edge || c)));
  return g;
}
// side rails
[[-3.6, 0xff3df2], [3.6, 0x22d3ee]].forEach(([x, c]) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(.14, .14, 300), new THREE.MeshBasicMaterial({ color: c, fog: true }));
  m.position.set(x, .07, -140); scene.add(m);
});

/* ---------- buildings ---------- */
const buildings = [];
const BLEN = 200;
function makeBuilding(side, z) {
  const w = rand(3, 7), h = rand(8, 34), d = rand(4, 8);
  const col = pick([0x22d3ee, 0xff3df2, 0x8b5cf6]);
  const g = neonBox(w, h, d, 0x120a2a, col);
  g.position.set(side * (rand(12, 26)), h / 2, z);
  g.userData = { side };
  // windows
  const wm = lineMat(col);
  scene.add(g); buildings.push(g);
  return g;
}
for (let i = 0; i < 26; i++) { makeBuilding(-1, -i * (BLEN / 26) - rand(0, 4)); makeBuilding(1, -i * (BLEN / 26) - rand(0, 4)); }

/* ---------- particles ---------- */
const PN = 500;
const pGeo = new THREE.BufferGeometry();
const pPos = new Float32Array(PN * 3), pCol = new Float32Array(PN * 3);
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
const parts = [];
for (let i = 0; i < PN; i++) { parts.push({ life: 0, max: 1, x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, r: 0, g: 0, b: 0 }); pPos[i * 3 + 1] = -99; }
const dotTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); const g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(.4, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
const pMesh = new THREE.Points(pGeo, new THREE.PointsMaterial({ map: dotTex, size: .5, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
pMesh.frustumCulled = false; scene.add(pMesh);
let pCursor = 0;
function emit(x, y, z, n, color, spread, vz, life) {
  const c = new THREE.Color(color);
  for (let i = 0; i < n; i++) {
    const p = parts[pCursor++ % PN];
    p.x = x; p.y = y; p.z = z;
    p.vx = rand(-1, 1) * spread; p.vy = rand(-.2, 1) * spread; p.vz = vz + rand(-1, 1) * spread * .5;
    p.life = p.max = rand(.5, 1) * (life || .7);
    p.r = c.r; p.g = c.g; p.b = c.b;
  }
}
function updateParticles(dt) {
  for (let i = 0; i < PN; i++) {
    const p = parts[i];
    if (p.life > 0) {
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= 6 * dt;
      const k = Math.max(p.life / p.max, 0);
      pPos[i * 3] = p.x; pPos[i * 3 + 1] = Math.max(p.y, .02); pPos[i * 3 + 2] = p.z;
      pCol[i * 3] = p.r * k; pCol[i * 3 + 1] = p.g * k; pCol[i * 3 + 2] = p.b * k;
    } else { pPos[i * 3 + 1] = -99; }
  }
  pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;
}

/* ---------- player ---------- */
const player = new THREE.Group();
const body = new THREE.Group();
player.add(body);
const torso = neonBox(.7, .8, .4, 0x08243a, 0x22d3ee); torso.position.y = .98; body.add(torso);
const head = neonBox(.44, .44, .44, 0x3a0a38, 0xff3df2); head.position.y = 1.62; body.add(head);
const legL = new THREE.Group(), legR = new THREE.Group();
[legL, legR].forEach((l, i) => { const m = neonBox(.24, .58, .28, 0x08243a, 0x22d3ee); m.position.y = -.29; l.add(m); l.position.set(i ? .17 : -.17, .58, 0); body.add(l); });
const shield = new THREE.Mesh(new THREE.SphereGeometry(1.35, 16, 12), new THREE.MeshBasicMaterial({ color: 0x22d3ee, wireframe: true, transparent: true, opacity: .45 }));
shield.position.y = 1.0; shield.visible = false; player.add(shield);
scene.add(player);

/* ---------- audio ---------- */
let AC = null, master = null, noiseBuf = null, muted = !!LS.get('forgerush_mute', false), musicOn = false, musicTimer = null, nextNote = 0, step = 0;
function initAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); master.gain.value = muted ? 0 : .8; master.connect(AC.destination);
    noiseBuf = AC.createBuffer(1, AC.sampleRate * .5, AC.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch (e) { AC = null; }
}
function tone(f, t, dur, type, vol, f2, dest) {
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g); g.connect(dest || master); o.start(t); o.stop(t + dur + .02);
}
function noise(t, dur, vol, hp) {
  const s = AC.createBufferSource(), g = AC.createGain(), f = AC.createBiquadFilter();
  s.buffer = noiseBuf; f.type = hp ? 'highpass' : 'lowpass'; f.frequency.value = hp || 900;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur);
}
function sfx(k) {
  if (!AC || muted) return; const t = AC.currentTime;
  if (k === 'coin') { tone(880, t, .09, 'square', .09); tone(1320, t + .06, .12, 'square', .09); }
  else if (k === 'jump') tone(260, t, .22, 'sine', .22, 620);
  else if (k === 'slide') tone(500, t, .25, 'sawtooth', .07, 120);
  else if (k === 'lane') tone(420, t, .05, 'triangle', .1, 300);
  else if (k === 'power') [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * .06, .14, 'square', .08));
  else if (k === 'shield') { noise(t, .3, .25); tone(300, t, .3, 'sawtooth', .12, 80); }
  else if (k === 'crash') { noise(t, .7, .5); tone(160, t, .6, 'sawtooth', .25, 30); }
}
const PROG = [[220, 261.63, 329.63], [174.61, 220, 261.63], [261.63, 329.63, 392], [196, 246.94, 293.66]];
const BASS = [55, 43.65, 65.41, 49];
function musicTick() {
  if (!AC || !musicOn) return;
  const sd = 60 / 124 / 4;
  while (nextNote < AC.currentTime + .15) {
    const t = nextNote, bar = Math.floor(step / 16) % 4, i = step % 16;
    if (!muted) {
      const ch = PROG[bar], n = ch[[0, 1, 2, 1][i % 4]] * (i % 8 >= 4 ? 2 : 1);
      tone(n, t, sd * .9, 'square', .035);
      if (i % 2 === 0) tone(BASS[bar], t, sd * 1.8, 'sawtooth', .07);
      if (i % 4 === 0) tone(140, t, .15, 'sine', .35, 40);
      if (i % 2 === 1) noise(t, .04, .05, 7000);
    }
    nextNote += sd; step++;
  }
}
function musicStart() { if (!AC || musicOn) return; musicOn = true; nextNote = AC.currentTime + .05; step = 0; musicTimer = setInterval(musicTick, 30); }
function musicStop() { musicOn = false; clearInterval(musicTimer); }
function setMute(m) {
  muted = m; LS.set('forgerush_mute', m);
  if (master) master.gain.value = m ? 0 : .8;
  $('bMute').textContent = m ? '🔇' : '🔊';
}
$('bMute').textContent = muted ? '🔇' : '🔊';

/* ---------- state ---------- */
let state = 'menu';
let speed = 12, dist = 0, t = 0, scoreF = 0, coinsN = 0;
let lane = 1, px = 0, py = 0, vy = 0, grounded = true, slideT = 0, queuedSlide = false;
let invul = 0, shake = 0, overT = 0, trailT = 0, lastRowZ = -40, gapNext = 20, bestBefore = 0;
const pow = { shield: 0, magnet: 0, x2: 0 };
const POWDEF = { shield: { c: 0x22d3ee, name: 'ESCUDO', dur: 12, css: '#22d3ee' }, magnet: { c: 0xff3df2, name: 'ÍMÃ', dur: 8, css: '#ff3df2' }, x2: { c: 0x39ff88, name: 'PONTOS x2', dur: 10, css: '#39ff88' } };
let obstacles = [], coinList = [], powList = [];
const coinGeo = new THREE.CylinderGeometry(.38, .38, .09, 14); coinGeo.rotateX(Math.PI / 2);
const coinMat = new THREE.MeshBasicMaterial({ color: 0xffd23f });
const octGeo = new THREE.OctahedronGeometry(.55);

/* ---------- spawning ---------- */
const OB = {
  block: { w: 1.9, h: 2.2, d: 1.6, c: 0xff3b5c },
  low: { w: 2.0, h: .8, d: .6, c: 0xffd23f },
  gate: { w: 2.1, h: 2.0, d: .5, c: 0x8b5cf6 }
};
function addObstacle(type, ln, z) {
  const def = OB[type]; let g;
  if (type === 'gate') {
    g = new THREE.Group();
    const bar = neonBox(2.1, .9, .4, 0x8b5cf6, 0xb794ff); bar.position.y = 1.5; g.add(bar);
    [-0.95, .95].forEach(x => { const p = neonBox(.2, 1.05, .3, 0x8b5cf6, 0xb794ff); p.position.set(x, .52, 0); g.add(p); });
  } else g = neonBox(def.w, def.h, def.d, def.c);
  if (type === 'block') g.position.y = def.h / 2; else if (type === 'low') g.position.y = def.h / 2;
  g.position.x = LX[ln]; g.position.z = z;
  scene.add(g);
  obstacles.push({ m: g, type, x: LX[ln], z, d: def.d });
}
function spawnRow(z, gap) {
  const diff = clamp(t / 60, 0, 1);
  const r = Math.random();
  let mult = 1;
  if (r < .5 - diff * .2) addObstacle(pick(['block', 'block', 'low', 'gate']), Math.floor(Math.random() * 3), z);
  else if (r < .68) { const f = Math.floor(Math.random() * 3); for (let i = 0; i < 3; i++) if (i !== f) addObstacle('block', i, z); mult = 1.3; }
  else if (r < .78) for (let i = 0; i < 3; i++) addObstacle('low', i, z);
  else if (r < .88) for (let i = 0; i < 3; i++) addObstacle('gate', i, z);
  else if (t > 20) { const ty = ['block', 'low', 'gate'].sort(() => Math.random() - .5); for (let i = 0; i < 3; i++) addObstacle(ty[i], i, z); mult = 1.2; }
  else addObstacle('low', Math.floor(Math.random() * 3), z);
  // items between this row and the previous one
  const zi = z + gap / 2, rr = Math.random(), ln = Math.floor(Math.random() * 3);
  if (rr < .1 && gap > 12) addPower(pick(Object.keys(POWDEF)), ln, zi);
  else if (rr < .75) for (let i = -2; i <= 2; i++) addCoin(ln, zi + i * 2);
  return mult;
}
function addCoin(ln, z) {
  const m = new THREE.Mesh(coinGeo, coinMat); m.position.set(LX[ln], 1, z); scene.add(m);
  coinList.push({ m, x: LX[ln], z });
}
function addPower(type, ln, z) {
  const m = new THREE.Group();
  m.add(new THREE.Mesh(octGeo, new THREE.MeshBasicMaterial({ color: POWDEF[type].c, transparent: true, opacity: .55 })));
  m.add(new THREE.LineSegments(new THREE.EdgesGeometry(octGeo), new THREE.LineBasicMaterial({ color: 0xffffff })));
  m.position.set(LX[ln], 1.2, z); scene.add(m);
  powList.push({ m, type, x: LX[ln], z });
}
function fillRows() {
  while (lastRowZ - gapNext > -155) {
    const z = lastRowZ - gapNext;
    const m = spawnRow(z, gapNext);
    lastRowZ = z;
    const early = 1 + Math.max(0, 1 - t / 20) * .5;
    gapNext = speed * rand(.78, 1.1) * m * early;
  }
}
function clearWorld() {
  [...obstacles, ...coinList, ...powList].forEach(o => scene.remove(o.m));
  obstacles = []; coinList = []; powList = [];
}

/* ---------- HUD / UI ---------- */
const hud = $('hud'), hScore = $('hScore'), hCoins = $('hCoins'), hCombo = $('hCombo'), hPow = $('hPow'), hSpeed = $('hSpeed');
const screens = ['menu', 'how', 'rank', 'pausa', 'over'];
let from = 'menu';
function showScreen(id) { screens.forEach(s => $(s).hidden = s !== id); hud.hidden = !(id === null); }
function hideScreens() { screens.forEach(s => $(s).hidden = true); }
let toastT;
function toast(msg) { const e = $('toast'); e.textContent = msg; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 1100); }
let chipEls = {};
function syncChips() {
  hPow.innerHTML = ''; chipEls = {};
  Object.keys(pow).forEach(k => {
    if (pow[k] > 0) {
      const c = document.createElement('div'); c.className = 'chip'; c.style.color = POWDEF[k].css;
      c.innerHTML = POWDEF[k].name + '<i></i>'; hPow.appendChild(c); chipEls[k] = c.querySelector('i');
    }
  });
  hCombo.hidden = !(pow.x2 > 0);
}
function getRank() { return LS.get('forgerush_rank', []); }
function renderRank(meId) {
  const l = getRank(), ol = $('rankList'); ol.innerHTML = '';
  if (!l.length) { ol.innerHTML = '<li><small>Nenhuma partida ainda. Seja o primeiro!</small></li>'; return; }
  l.forEach(r => {
    const li = document.createElement('li'); if (r.id === meId) li.className = 'me';
    const s = document.createElement('span'); s.textContent = r.n;
    const sm = document.createElement('small'); sm.textContent = r.m + ' m';
    const b = document.createElement('b'); b.textContent = r.s.toLocaleString('pt-BR');
    li.append(s, sm, b); ol.appendChild(li);
  });
}

/* ---------- game flow ---------- */
function resetRun() {
  clearWorld(); body.visible = true;
  speed = 20; dist = 0; t = 0; scoreF = 0; coinsN = 0;
  lane = 1; px = 0; py = 0; vy = 0; grounded = true; slideT = 0; queuedSlide = false; invul = 0; shake = 0;
  pow.shield = pow.magnet = pow.x2 = 0;
  lastRowZ = -30; gapNext = 26;
  syncChips(); fillRows();
}
function start() {
  initAudio(); musicStart();
  bestBefore = LS.get('forgerush_best', 0);
  resetRun(); state = 'play'; hideScreens(); hud.hidden = false;
  hScore.textContent = '0'; hCoins.textContent = '0';
}
function toMenu() {
  state = 'menu'; clearWorld(); body.visible = true; shield.visible = false; speed = 12; showScreen('menu'); hud.hidden = true;
  $('mBest').textContent = LS.get('forgerush_best', 0).toLocaleString('pt-BR');
}
function pause() { if (state !== 'play') return; state = 'paused'; showScreen('pausa'); hud.hidden = false; }
function resume() { if (state !== 'paused') return; state = 'play'; hideScreens(); }
let lastEntry = null;
function gameOver() {
  state = 'dying'; overT = 0; shake = .9; sfx('crash');
  emit(px, 1, 0, 70, 0xff3b5c, 6, 2, 1.1); emit(px, 1, 0, 50, 0x22d3ee, 5, 1, 1);
  body.visible = false; shield.visible = false;
}
function finishOver() {
  state = 'over'; musicStop();
  const sc = Math.floor(scoreF), m = Math.floor(dist / 2);
  const best = LS.get('forgerush_best', 0), isNew = sc > best;
  if (isNew) LS.set('forgerush_best', sc);
  const name = LS.get('forgerush_name', '') || 'Jogador';
  const rank = getRank(); lastEntry = { id: Date.now(), n: name, s: sc, m };
  rank.push(lastEntry); rank.sort((a, b) => b.s - a.s); LS.set('forgerush_rank', rank.slice(0, 10));
  $('oScore').textContent = sc.toLocaleString('pt-BR');
  $('oDist').textContent = m; $('oCoins').textContent = coinsN;
  $('oBest').textContent = Math.max(best, sc).toLocaleString('pt-BR');
  $('oNew').hidden = !isNew;
  $('nameIn').value = LS.get('forgerush_name', '');
  hud.hidden = true; showScreen('over');
}
$('nameForm').addEventListener('submit', e => {
  e.preventDefault();
  const n = $('nameIn').value.trim().slice(0, 12) || 'Jogador';
  LS.set('forgerush_name', n);
  if (lastEntry) { const rk = getRank(); const r = rk.find(x => x.id === lastEntry.id); if (r) { r.n = n; LS.set('forgerush_rank', rk); } }
  $('bSave').textContent = 'Salvo ✓'; setTimeout(() => $('bSave').textContent = 'Salvar', 1400);
  $('nameIn').blur();
});

/* ---------- input ---------- */
function moveLane(d) {
  if (state !== 'play') return;
  const n = clamp(lane + d, 0, 2); if (n === lane) return;
  lane = n; sfx('lane');
  emit(px, .3, 0, 8, 0xff3df2, 1.5, speed * .6, .4);
}
function jump() {
  if (state !== 'play' || !grounded) return;
  vy = 9.5; grounded = false; slideT = 0; sfx('jump');
  emit(px, .1, 0, 10, 0x22d3ee, 2, speed * .5, .5);
}
function slide() {
  if (state !== 'play') return;
  if (!grounded) { vy = -22; queuedSlide = true; return; }
  if (slideT <= 0) { slideT = .7; sfx('slide'); }
}
addEventListener('keydown', e => {
  if (e.target && e.target.tagName === 'INPUT') return;
  const k = e.key;
  if (k === 'ArrowLeft' || k === 'a' || k === 'A') moveLane(-1);
  else if (k === 'ArrowRight' || k === 'd' || k === 'D') moveLane(1);
  else if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === ' ') { e.preventDefault(); jump(); }
  else if (k === 'ArrowDown' || k === 's' || k === 'S') { e.preventDefault(); slide(); }
  else if (k === 'p' || k === 'P' || k === 'Escape') { state === 'play' ? pause() : resume(); }
  else if (k === 'm' || k === 'M') { initAudio(); setMute(!muted); }
  else if (k === 'Enter') {
    if (state === 'menu') start(); else if (state === 'over') start(); else if (state === 'paused') resume();
  }
});
let sx = 0, sy = 0, sActive = false;
canvas.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; sActive = true; });
canvas.addEventListener('pointermove', e => {
  if (!sActive) return;
  const dx = e.clientX - sx, dy = e.clientY - sy;
  if (Math.abs(dx) < 28 && Math.abs(dy) < 28) return;
  if (Math.abs(dx) > Math.abs(dy)) moveLane(dx > 0 ? 1 : -1); else if (dy < 0) jump(); else slide();
  sx = e.clientX; sy = e.clientY;
});
addEventListener('pointerup', () => sActive = false);
addEventListener('pointercancel', () => sActive = false);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
addEventListener('blur', () => pause());

$('bPlay').onclick = start; $('bAgain').onclick = start;
$('bRestart').onclick = start;
$('bResume').onclick = resume; $('bPause').onclick = pause;
$('bMenu').onclick = toMenu; $('bMenu2').onclick = toMenu;
$('bMute').onclick = () => { initAudio(); setMute(!muted); };
$('bHow').onclick = () => { from = 'menu'; showScreen('how'); };
$('bRank').onclick = () => { from = 'menu'; renderRank(); showScreen('rank'); };
$('bRank2').onclick = () => { from = 'over'; renderRank(lastEntry && lastEntry.id); showScreen('rank'); };
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => showScreen(from));

/* ---------- update loop ---------- */
function collect(kind) { }
function update(dt) {
  const playing = state === 'play';
  if (playing) { t += dt; speed = Math.min(46, 20 + t * .35); }
  else if (state === 'dying') { speed = Math.max(0, speed - 60 * dt); overT += dt; if (overT > 1.1) finishOver(); }
  else if (state === 'menu') speed = 12;
  const dtw = speed * dt;
  floorMat.uniforms.uOff.value += dtw;
  sunMat.uniforms; 

  buildings.forEach(b => { b.position.z += dtw; if (b.position.z > 14) { b.position.z -= BLEN + rand(0, 10); b.position.x = b.userData.side * rand(12, 26); } });

  if (playing) {
    dist += dtw; lastRowZ += dtw; fillRows();
    scoreF += dtw * .6 * (pow.x2 > 0 ? 2 : 1);
    ['shield', 'magnet', 'x2'].forEach(k => { if (pow[k] > 0) { pow[k] -= dt; if (pow[k] <= 0) { pow[k] = 0; syncChips(); } else if (chipEls[k]) chipEls[k].style.width = (pow[k] / POWDEF[k].dur * 100) + '%'; } });
    invul = Math.max(0, invul - dt);

    // vertical
    if (!grounded) {
      vy -= 28 * dt; py += vy * dt;
      if (py <= 0) { py = 0; vy = 0; grounded = true; emit(px, .1, 0, 8, 0x22d3ee, 2, speed * .4, .4); if (queuedSlide) { queuedSlide = false; slideT = .7; sfx('slide'); } }
    }
    if (slideT > 0) slideT -= dt;
    px += (LX[lane] - px) * Math.min(1, dt * 16);
    const sliding = slideT > 0 && grounded, h = sliding ? .7 : 1.75;

    trailT -= dt; if (trailT <= 0) { trailT = .035; emit(px + rand(-.2, .2), .15, .2, 1, pow.x2 > 0 ? 0x39ff88 : 0x22d3ee, .6, speed * .9, .5); }

    // obstacles
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i]; o.z += dtw; o.m.position.z = o.z;
      if (o.z > 12) { scene.remove(o.m); obstacles.splice(i, 1); continue; }
      if (Math.abs(o.z) < o.d / 2 + .35 && Math.abs(o.x - px) < .95) {
        let hit = false;
        if (o.type === 'block') hit = true;
        else if (o.type === 'low') hit = py < .8;
        else hit = py + h > 1.05;
        if (hit) {
          if (invul > 0) continue;
          if (pow.shield > 0) {
            pow.shield = 0; invul = .8; syncChips(); sfx('shield'); shake = .5;
            emit(o.x, 1, o.z, 40, OB[o.type].c, 5, 3, .8);
            scene.remove(o.m); obstacles.splice(i, 1); toast('ESCUDO!');
          } else { gameOver(); return; }
        }
      }
    }
    // coins
    for (let i = coinList.length - 1; i >= 0; i--) {
      const c = coinList[i]; c.z += dtw;
      if (pow.magnet > 0 && c.z > -22 && c.z < 3) {
        c.x += (px - c.x) * Math.min(1, dt * 9);
        c.z += (0 - c.z) * Math.min(1, dt * 3);
      }
      c.m.position.set(c.x, 1, c.z); c.m.rotation.y += dt * 4;
      if (c.z > 8) { scene.remove(c.m); coinList.splice(i, 1); continue; }
      if (Math.abs(c.z) < 1 && Math.abs(c.x - px) < 1) {
        coinsN++; scoreF += 50 * (pow.x2 > 0 ? 2 : 1); hCoins.textContent = coinsN; sfx('coin');
        emit(c.x, 1, c.z, 6, 0xffd23f, 2, 0, .4);
        scene.remove(c.m); coinList.splice(i, 1);
      }
    }
    // powerups
    for (let i = powList.length - 1; i >= 0; i--) {
      const p = powList[i]; p.z += dtw; p.m.position.z = p.z; p.m.rotation.y += dt * 2.5; p.m.rotation.x += dt * 1.3;
      if (p.z > 8) { scene.remove(p.m); powList.splice(i, 1); continue; }
      if (Math.abs(p.z) < 1.1 && Math.abs(p.x - px) < 1.1) {
        pow[p.type] = POWDEF[p.type].dur; syncChips(); sfx('power'); toast(POWDEF[p.type].name + '!');
        emit(p.x, 1.2, p.z, 30, POWDEF[p.type].c, 4, 0, .8);
        scene.remove(p.m); powList.splice(i, 1);
      }
    }
    // HUD
    hScore.textContent = Math.floor(scoreF).toLocaleString('pt-BR');
    hSpeed.style.width = ((speed - 20) / 26 * 100) + '%';
    shield.visible = pow.shield > 0; shield.rotation.y += dt * 2;
    if (invul > 0) body.visible = Math.floor(invul * 20) % 2 === 0; else body.visible = true;
    body.scale.y = sliding ? .5 : 1;
  } else {
    // non-play: keep moving existing things
    obstacles.forEach(o => { o.z += dtw; o.m.position.z = o.z; });
    coinList.forEach(c => { c.z += dtw; c.m.position.z = c.z; });
    powList.forEach(p => { p.z += dtw; p.m.position.z = p.z; });
  }
  // player pose
  player.position.set(px, py, 0);
  const run = playing || state === 'menu';
  const ph = performance.now() * .001 * (8 + speed * .25);
  legL.rotation.x = run && grounded ? Math.sin(ph) * .9 : -.5;
  legR.rotation.x = run && grounded ? -Math.sin(ph) * .9 : .5;
  body.position.y = run && grounded ? Math.abs(Math.sin(ph)) * .08 : 0;
  body.rotation.z = (LX[lane] - px) * -.12;
  if (state === 'menu') { px += (0 - px) * .1; }
  updateParticles(dt);

  // camera
  shake = Math.max(0, shake - dt * 1.8);
  const sh = shake * shake * .6;
  const portrait = camera.aspect < .8 ? (1 - camera.aspect) : 0;
  camera.position.set(px * .55 + rand(-1, 1) * sh, 3.3 + portrait * 2.2 + py * .35 + rand(-1, 1) * sh, 6.4 + portrait * 2.5);
  camera.lookAt(px * .3, 1.2 + py * .3, -12);
  const tf = camera.userData.base + (speed - 20) * .22;
  if (Math.abs(camera.fov - tf) > .05) { camera.fov += (tf - camera.fov) * Math.min(1, dt * 4); camera.updateProjectionMatrix(); }
  sun.position.x = 0;
}
let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (state !== 'paused') update(dt); 
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

toMenu();
requestAnimationFrame(frame);

/* debug hook (somente leitura) */
window.ForgeRush = {
  get state() { return state; }, get score() { return Math.floor(scoreF); }, get speed() { return speed; },
  get dist() { return dist; }, get coins() { return coinsN; }, get lane() { return lane; },
  get py() { return py; }, get power() { return { ...pow }; },
  upcoming() { return obstacles.map(o => ({ type: o.type, x: o.x, z: o.z })).concat(powList.map(p => ({ type: 'pow:' + p.type, x: p.x, z: p.z }))); }
};

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
})();

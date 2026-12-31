'use strict';
// The gauge on this page plays pictures drawn by the gauge's own code (tools/site_images.py): 48 steps of a pull per design.
const V = '?v=7f51a8cc';  // which pictures these are: tools/site_version.py keeps it, so no phone lays a new screen on an old, saved photo
const $ = id => document.getElementById(id);
const DESIGNS = [[5, 'My car'], [1, 'Drive'], [0, 'Miami'], [3, 'M Sport'], [2, 'Digital'], [4, 'Night']];
const LAST = 47;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ctx = $('screen').getContext('2d');
let design = 5, at = 0, held = false, auto = 0, shown = '', raf = 0, then = 0, booting = false, old = null, since = 0;

function picture(src) {
  const im = new Image();
  im.src = src;
  im.ok = im.decode().then(() => true, () => false);
  return im;
}
const steps = {};
const step = (d, i) => (steps[d] ??= [])[i] ??= picture(`img/${d}/${String(i).padStart(2, '0')}.webp${V}`);
const smooth = f => { f = Math.min(1, Math.max(0, f)); return f * f * (3 - 2 * f); };
const ready = im => im.complete && im.naturalWidth > 0;

function draw() {
  const i = Math.round(at), key = `${design}/${i}`, im = step(design, i);
  if (booting || key === shown && !old) return;
  if (ready(im)) { ctx.drawImage(im, 0, 0); shown = key; light(i); if (old) wipe(); }
  else im.ok.then(ok => { if (ok && design + '/' + Math.round(at) === key) draw(); });
}
// A new design comes in over the old one from the left.
function wipe() {
  since ||= performance.now();
  const f = smooth((performance.now() - since) / 520), x = Math.round(800 * f);
  if (f >= 1) { old = null; return; }
  ctx.drawImage(old, x, 0, 800 - x, 480, x, 0, 800 - x, 480);
  ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--mark');
  ctx.fillRect(x - 3, 0, 4, 480);
  requestAnimationFrame(draw);
}
// The trim in front of the screen takes its light: brighter with the revs, red at the shift point.
function light(i) {
  $('stage').style.setProperty('--glow', i >= 44 ? '#ff2a20' : 'var(--light)');
  $('stage').style.setProperty('--power', i >= 44 ? 1 : .45 + i / 110);
}

// Lays a picture of 800 x 480 on the screen in a photo: where its corners lie comes from tools/site_render.py.
const CORNERS = {
  wide: [[0.5355, 0.33006], [0.79744, 0.1634], [0.8617, 0.46658], [0.6246, 0.75338]],
  tall: [[0.27433, 0.53673], [0.67991, 0.43222], [0.7794, 0.62234], [0.41229, 0.8022]],
  near: [[0.35529, 0.48116], [0.63562, 0.42001], [0.67319, 0.59868], [0.39065, 0.67176]],
  far: [[0.40282, 0.57991], [0.55233, 0.51468], [0.57237, 0.70526], [0.42168, 0.78321]],
};
function lay(el, box, corners) {
  const { clientWidth: w, clientHeight: h } = box;
  const [a, b, c, d] = corners.map(([x, y]) => [x * w, y * h]);
  const [dx1, dx2, dx3] = [b[0] - c[0], d[0] - c[0], a[0] - b[0] + c[0] - d[0]];
  const [dy1, dy2, dy3] = [b[1] - c[1], d[1] - c[1], a[1] - b[1] + c[1] - d[1]];
  const n = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / n, k = (dx1 * dy3 - dx3 * dy1) / n;
  const m = [[b[0] - a[0] + g * b[0], b[1] - a[1] + g * b[1], g], [d[0] - a[0] + k * d[0], d[1] - a[1] + k * d[1], k]];
  const [x, y] = [m[0].map(v => v / 800), m[1].map(v => v / 480)];
  el.style.transform = `matrix3d(${x[0]},${x[1]},0,${x[2]},${y[0]},${y[1]},0,${y[2]},0,0,1,0,${a[0]},${a[1]},0,1)`;
}
const small = matchMedia('(max-width: 36rem)');
for (const [el, box, corners] of [['screen', 'stage', () => small.matches ? CORNERS.tall : CORNERS.wide], ['face', 'near', () => CORNERS.near], ['lamp', 'far', () => CORNERS.far]]) {
  new ResizeObserver(() => lay($(el), $(box), corners())).observe($(box));
}

async function load(d) {  // the one on the screen first, then the rest of the pull
  await step(d, Math.round(at)).ok;
  if (d !== design) return;
  for (let i = 0; i <= LAST; i++) step(d, i);
}

function move(now) {
  const s = Math.min(.05, (now - then) / 1000);
  then = now;
  const push = held || auto > now;
  at = Math.min(LAST, Math.max(0, at + s * (push ? 13 * (1 - at / 80) : -11)));
  draw();
  raf = push && at < LAST || !push && at > 0 || auto > now ? requestAnimationFrame(move) : 0;
}
function go() {
  if (raf || booting) return;
  then = performance.now();
  raf = requestAnimationFrame(move);
}

// The start-up logo, in the same steps and times as on the gauge.
async function boot() {
  if (booting) return;
  booting = true;
  cancelAnimationFrame(raf);
  raf = at = 0;
  const [colours, dial, needle] = ['colours', 'dial', 'needle'].map(n => picture(`img/boot/${n}.webp${V}`));
  $('stage').classList.add('asleep');  // the car is dark, and the logo lights it
  const all = await Promise.all([colours.ok, dial.ok, needle.ok]);
  if (!all.every(Boolean) || held) { booting = false; $('stage').classList.remove('asleep'); shown = ''; draw(); return; }
  const ramp = (e, a, b) => smooth((e - a) / (b - a));
  const start = performance.now();
  light(0);
  await new Promise(done => {
    const frame = now => {
      const e = now - start;
      if (e > 3900 || held) return done();
      $('stage').style.setProperty('--power', (.35 * ramp(e, 0, 650) + .65 * ramp(e, 650, 2000)).toFixed(3));
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, 800, 480);
      ctx.globalAlpha = ramp(e, 0, 650);
      ctx.drawImage(colours, 0, 0);
      ctx.globalAlpha = ramp(e, 650, 2000) ** 1.6;
      ctx.drawImage(dial, 0, 0);
      const a = (180 - 178 * ramp(e, 1900, 2750) + 18.3 * ramp(e, 2750, 3250)) * Math.PI / 180;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, 800, 244);  // the letters stand in front of the needle's hub
      ctx.clip();
      ctx.globalAlpha = ramp(e, 0, 650);
      ctx.translate(414, 244);
      ctx.rotate(-a);
      ctx.scale(1 / 229 / Math.hypot(Math.cos(a) / 242, Math.sin(a) / 172), 1);
      ctx.drawImage(needle, 0, -20);
      ctx.restore();
      ctx.globalAlpha = 1;
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  ctx.globalAlpha = 1;
  booting = false;
  $('stage').classList.remove('asleep');
  shown = '';
  draw();
  if (!held) auto = performance.now() + 3600;  // one short pull by itself, then it is yours
  go();
}

function press(on) {
  if (on === held) return;
  held = on;
  auto = 0;
  if (on) navigator.vibrate?.(15);  // Android: the pedal is felt going down
  $('pedal').classList.toggle('down', on);
  go();
}
const pedal = $('pedal');
pedal.addEventListener('pointerdown', e => { if (e.button === 0) { pedal.setPointerCapture(e.pointerId); press(true); } });
for (const end of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) pedal.addEventListener(end, () => press(false));
pedal.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); press(true); } });
pedal.addEventListener('keyup', () => press(false));
// A screen reader or voice control only clicks: that is one short pull.
pedal.addEventListener('click', e => { if (!e.detail && !held) { auto = performance.now() + 2000; go(); } });
pedal.addEventListener('contextmenu', e => e.preventDefault());

function choose(d) {
  if (!calm && !booting && shown && d !== design) {
    old = Object.assign(document.createElement('canvas'), { width: 800, height: 480 });
    old.getContext('2d').drawImage($('screen'), 0, 0);
    since = 0;
  }
  design = d;
  document.body.dataset.design = d;
  for (const b of $('designs').children) b.setAttribute('aria-pressed', b.value === String(d));
  load(d);
  draw();
}
for (const [d, name] of DESIGNS) {
  const b = document.createElement('button');
  b.type = 'button';
  b.value = d;
  b.innerHTML = `<img src="img/${d}/small.webp${V}" width="240" height="144" alt="">${name}`;
  b.onclick = () => choose(d);
  $('designs').append(b);
}
// Six questions, one gauge: the question in the middle of the window decides what it shows.
const asks = [...$('asks').children];
for (const li of asks) {
  const im = new Image(800, 480);
  im.src = `img/${li.dataset.shot}.webp${V}`;
  im.alt = '';
  $('face').append(im);
}
const ask = k => asks.forEach((li, i) => { li.classList.toggle('on', i === k); $('face').children[i].classList.toggle('on', i === k); });
const seen = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting && !matchMedia('(max-width: 52rem)').matches) ask(asks.indexOf(e.target)); }, { rootMargin: '-58% 0px -41% 0px' });
// A narrow screen has the picture pinned on top: there the question lit is the first whose heading is in sight below it.
// Asked each time, so it holds when the phone is turned.
const narrow = matchMedia('(max-width: 52rem)');
const under = () => {
  const y = document.querySelector('.bench').getBoundingClientRect().bottom - 30, k = asks.findIndex(li => li.querySelector('h2, h3').getBoundingClientRect().top >= y);
  ask(k < 0 ? asks.length - 1 : k);
};
addEventListener('scroll', () => { if (narrow.matches) under(); }, { passive: true });
const watch = () => { seen.disconnect(); if (!narrow.matches) asks.forEach(li => seen.observe(li)); };
narrow.addEventListener('change', watch);
watch();
ask(0);

// What the scroll turns: the fitting, 72 pictures that end in a photo, and the evening that comes. It follows a little behind, so that it runs evenly.
// Under reduced motion it still turns, since only the reader's own scroll moves it (Windows with animations off asks for that), but without the lag.
const TOUR = 72, tour = $('tour').getContext('2d'), frames = [], stops = [0, .38, .7], END = .88;
const parts = ['.fitting', '.dark'].map(s => ({ box: document.querySelector(s), now: 0 }));
let turned = -1, turning = 0;
function follow() {
  turning = 0;
  let still = true;
  for (const p of parts) {
    const { top, height } = p.box.getBoundingClientRect(), want = Math.min(1, Math.max(0, -top / (height - innerHeight)));
    p.now = calm || Math.abs(want - p.now) < .0008 ? want : p.now + (want - p.now) * .16;
    still &&= p.now === want;
  }
  turn(parts[0].now);
  parts[1].box.style.setProperty('--late', smooth((parts[1].now - .12) / .6).toFixed(3));
  if (!still) again();
}
const again = () => { turning ||= requestAnimationFrame(follow); };
function turn(f) {
  const k = stops.findLastIndex(s => f >= s);
  [...$('steps').children].forEach((li, i) => li.classList.toggle('on', i === k));
  let i = Math.round(Math.min(1, f / END) * (TOUR - 1));
  while (i > 0 && !(frames[i] && ready(frames[i]))) i--;
  if (i !== turned && frames[i] && ready(frames[i])) { tour.drawImage(frames[i], 0, 0); turned = i; }
  $('real').style.opacity = smooth((f - END) / (1 - END) * 1.25);
}
addEventListener('scroll', again, { passive: true });
new IntersectionObserver(([e], me) => {
  if (!e.isIntersecting) return;
  me.disconnect();
  const fine = innerWidth >= 1024 && innerWidth * devicePixelRatio > 1700;  // a large window gets the large ones
  if (fine) { tour.canvas.width = 2560; tour.canvas.height = 1440; }
  for (let i = 0; i < TOUR; i++) (frames[i] = picture(`img/tour${fine ? '_xl' : ''}/${String(i).padStart(2, '0')}.webp${V}`)).ok.then(again);
}, { rootMargin: '200% 0px' }).observe(document.querySelector('.fitting'));

const NO = document.documentElement.lang === 'no';  // the Norwegian page (no.html) shares this file
const button = (text, act) => Object.assign(document.createElement('button'), { type: 'button', textContent: text, onclick: act });
const press1 = (group, b) => { for (const c of group.children) c.setAttribute('aria-pressed', c === b); };

$('start').onclick = boot;  // asked for, so it plays with reduced motion too
if (calm) { at = 26; $('stage').classList.remove('asleep'); }
choose(5);
if (!calm) boot();

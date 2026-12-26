'use strict';
// The gauge on this page plays pictures drawn by the gauge's own code (tools/site_images.py): 48 steps of a pull per design.
const $ = id => document.getElementById(id);
const DESIGNS = [[3, 'M Digital'], [5, 'My car'], [1, 'Drive'], [0, 'Miami'], [2, 'Digital'], [4, 'Night']];
const LAST = 47;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ctx = $('screen').getContext('2d');
let design = 3, at = 0, held = false, auto = 0, shown = '', raf = 0, then = 0, booting = false;

function picture(src) {
  const im = new Image();
  im.src = src;
  im.ok = im.decode().then(() => true, () => false);
  return im;
}
const steps = {};
const step = (d, i) => (steps[d] ??= [])[i] ??= picture(`img/${d}/${String(i).padStart(2, '0')}.webp`);
const ready = im => im.complete && im.naturalWidth > 0;

function draw() {
  const i = Math.round(at), key = `${design}/${i}`, im = step(design, i);
  if (key === shown || booting) return;
  if (ready(im)) { ctx.drawImage(im, 0, 0); shown = key; light(i); }
  else im.ok.then(ok => { if (ok && design + '/' + Math.round(at) === key) draw(); });
}
// The trim in front of the screen takes its light: brighter with the revs, red at the shift point.
function light(i) {
  $('stage').style.setProperty('--glow', i >= 44 ? '#ff2a20' : 'var(--light)');
  $('stage').style.setProperty('--power', i >= 44 ? 1 : .45 + i / 110);
}

// Lays the canvas on the screen in the picture: where its corners lie comes from tools/site_render.py.
const CORNERS = {
  wide: [[.44631, .39103], [.75085, .30952], [.79783, .62813], [.4889, .73433]],
  tall: [[.1894, .59276], [.5813, .54728], [.64231, .7137], [.24585, .77207]],
};
function lay() {
  const { clientWidth: w, clientHeight: h } = $('stage');
  const [a, b, c, d] = CORNERS[matchMedia('(max-width: 36rem)').matches ? 'tall' : 'wide'].map(([x, y]) => [x * w, y * h]);
  const [dx1, dx2, dx3] = [b[0] - c[0], d[0] - c[0], a[0] - b[0] + c[0] - d[0]];
  const [dy1, dy2, dy3] = [b[1] - c[1], d[1] - c[1], a[1] - b[1] + c[1] - d[1]];
  const n = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / n, k = (dx1 * dy3 - dx3 * dy1) / n;
  const m = [[b[0] - a[0] + g * b[0], b[1] - a[1] + g * b[1], g], [d[0] - a[0] + k * d[0], d[1] - a[1] + k * d[1], k]];
  const [x, y] = [m[0].map(v => v / 800), m[1].map(v => v / 480)];
  $('screen').style.transform = `matrix3d(${x[0]},${x[1]},0,${x[2]},${y[0]},${y[1]},0,${y[2]},0,0,1,0,${a[0]},${a[1]},0,1)`;
}
new ResizeObserver(lay).observe($('stage'));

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
  const [colours, dial, needle] = ['colours', 'dial', 'needle'].map(n => picture(`img/boot/${n}.webp`));
  const all = await Promise.all([colours.ok, dial.ok, needle.ok]);
  if (!all.every(Boolean) || held) { booting = false; shown = ''; draw(); return; }
  const ramp = (e, a, b) => { const f = Math.min(1, Math.max(0, (e - a) / (b - a))); return f * f * (3 - 2 * f); };
  const start = performance.now();
  light(0);
  await new Promise(done => {
    const frame = now => {
      const e = now - start;
      if (e > 3900 || held) return done();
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
  shown = '';
  draw();
  if (!held) auto = performance.now() + 3600;  // one short pull by itself, then it is yours
  go();
}

function press(on) {
  if (on === held) return;
  held = on;
  auto = 0;
  $('pedal').classList.toggle('down', on);
  go();
}
const pedal = $('pedal');
pedal.addEventListener('pointerdown', e => { if (e.button === 0) { pedal.setPointerCapture(e.pointerId); press(true); } });
for (const end of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) pedal.addEventListener(end, () => press(false));
pedal.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); press(true); } });
pedal.addEventListener('keyup', () => press(false));
pedal.addEventListener('contextmenu', e => e.preventDefault());

function choose(d) {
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
  b.innerHTML = `<img src="img/${d}/small.webp" width="240" height="144" alt="">${name}`;
  b.onclick = () => choose(d);
  $('designs').append(b);
}
// Six questions, one gauge: the question in the middle of the window decides what it shows.
const asks = [...$('asks').children];
for (const li of asks) {
  const im = new Image(800, 480);
  im.src = `img/${li.dataset.shot}.webp`;
  im.alt = '';
  $('face').append(im);
}
const ask = k => asks.forEach((li, i) => { li.classList.toggle('on', i === k); $('face').children[i].classList.toggle('on', i === k); });
const seen = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) ask(asks.indexOf(e.target)); }, { rootMargin: '-58% 0px -41% 0px' });
asks.forEach(li => seen.observe(li));
ask(0);

// The fitting: 72 pictures, turned by the scroll.
const TOUR = 72, tour = $('tour').getContext('2d'), frames = [], stops = [0, .42, .76];
let turned = -1;
function turn() {
  const box = document.querySelector('.fitting').getBoundingClientRect(), f = Math.min(1, Math.max(0, -box.top / (box.height - innerHeight)));
  const k = stops.findLastIndex(s => f >= s);
  [...$('steps').children].forEach((li, i) => li.classList.toggle('on', i === k));
  let i = Math.round(f * (TOUR - 1));
  while (i > 0 && !(frames[i] && ready(frames[i]))) i--;
  if (i !== turned && frames[i] && ready(frames[i])) { tour.drawImage(frames[i], 0, 0); turned = i; }
}
addEventListener('scroll', () => requestAnimationFrame(turn), { passive: true });
new IntersectionObserver(([e], me) => {
  if (!e.isIntersecting) return;
  me.disconnect();
  for (let i = 0; i < TOUR; i++) (frames[i] = picture(`img/tour/${String(i).padStart(2, '0')}.webp`)).ok.then(turn);
}, { rootMargin: '200% 0px' }).observe(document.querySelector('.fitting'));

// Model -> the engines it came with -> what each one tells (the table in the README).
const DIESEL = n => `Oil, Boost and target, Rail pressure and target, Torque, Exhaust temperature, Soot, ${n} injectors`;
const DIRECT = 'Oil, Torque, Air flow, Fuel use, Lambda, Rail pressure, Ignition timing';
const ENGINES = [
  ['M47', '318d 320d', 'to 2007', DIESEL('Four'), 4700],
  ['N47', '316d 318d 320d', 'from 2007', DIESEL('Four'), 5000],
  ['M57', '325d 330d 335d', 'six cylinders', DIESEL('Six'), 4700],
  ['N57', '325d 330d', 'from 2008', DIESEL('Six'), 5000],
  ['N45', '316i 320si', 'to 2011', 'Air flow, Fuel use, Ignition timing', 7000],
  ['N46', '318i 320i', 'to 2011', 'Air flow, Fuel use, Ignition timing', 6500],
  ['N43', '316i 318i 320i', 'from 2007', DIRECT, 7000],
  ['N52', '323i 325i 328i 330i', 'also the N51', 'Oil, Torque, Air flow, Fuel use, Lambda, Ignition timing', 7000],
  ['N53', '325i 330i', 'from 2007', DIRECT, 7000],
  ['N54', '335i 335is', 'to 2013', DIRECT.replace('Torque', 'Boost and target, Torque'), 7000],
  ['N55', '335i', 'from 2010', DIRECT.replace('Torque', 'Boost and target, Torque'), 7000],
  ['S65', 'M3', 'V8', 'Oil, Torque, Air flow, Fuel use, Lambda, Ignition timing', 8300],
];
const MODELS = ['316d', '318d', '320d', '325d', '330d', '335d', '316i', '318i', '320i', '320si', '323i', '325i', '328i', '330i', '335i', '335is', 'M3'];
const button = (text, act) => Object.assign(document.createElement('button'), { type: 'button', textContent: text, onclick: act });
const press1 = (group, b) => { for (const c of group.children) c.setAttribute('aria-pressed', c === b); };

function engine(e, model) {
  const [name, , when, shows, red] = e;
  press1($('tabs'), [...$('tabs').children].find(b => b.value === name));
  $('engine-pic').src = `img/engine/${name}.webp`;
  $('engine-pic').alt = `The Engine page as the ${name} shows it`;
  $('engine-name').textContent = `${model}, red line at ${red}`;
  $('engine-shows').replaceChildren(...[...shows.split(', '), 'Water', 'Intake air', 'Battery'].map(t => Object.assign(document.createElement('li'), { textContent: t })));
  $('engine-proof').textContent = "The readings follow BMW's own diagnostic files.";
}
function model(m) {
  press1($('models'), [...$('models').children].find(b => b.textContent === m));
  const fit = ENGINES.filter(e => e[1].split(' ').includes(m));
  $('tabs').replaceChildren(...fit.map(e => Object.assign(button(`${e[0]}, ${e[2]}`, () => engine(e, m)), { value: e[0] })));
  engine(fit[fit.length - 1], m);
}
for (const m of MODELS) $('models').append(button(m, () => model(m)));
model('320d');

$('start').onclick = boot;  // asked for, so it plays with reduced motion too
if (calm) at = 26;
choose(3);
if (!calm) boot();

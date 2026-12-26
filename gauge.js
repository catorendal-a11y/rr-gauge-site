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
  if (ready(im)) { ctx.drawImage(im, 0, 0); shown = key; }
  else im.ok.then(ok => { if (ok && design + '/' + Math.round(at) === key) draw(); });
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
  const [colours, dial, needle] = ['colours', 'dial', 'needle'].map(n => picture(`img/boot/${n}.webp`));
  const all = await Promise.all([colours.ok, dial.ok, needle.ok]);
  if (!all.every(Boolean) || held) { booting = false; shown = ''; draw(); return; }
  const ramp = (e, a, b) => { const f = Math.min(1, Math.max(0, (e - a) / (b - a))); return f * f * (3 - 2 * f); };
  const start = performance.now();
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
  for (const im of document.querySelectorAll('[data-page]')) im.src = `img/${d}/${im.dataset.page}.webp`;
  load(d);
  draw();
}
for (const [d, name] of DESIGNS) {
  const b = document.createElement('button');
  b.type = 'button';
  b.value = d;
  b.textContent = name;
  b.onclick = () => choose(d);
  $('designs').append(b);
}
for (const im of document.querySelectorAll('[data-page]')) { im.loading = 'lazy'; im.width = 800; im.height = 480; }

const slide = by => $('rail').scrollBy({ left: by * ($('rail').firstElementChild.offsetWidth + 24), behavior: calm ? 'auto' : 'smooth' });
$('prev').onclick = () => slide(-1);
$('next').onclick = () => slide(1);

// What each engine tells: the table in the README.
const DIESEL = 'Oil, boost and rail pressure with their targets, torque, exhaust temperature, soot and a correction for each of the ';
const ENGINES = [
  ['M47', '318d, 320d', 'to 2007', DIESEL + 'four injectors.', 4700],
  ['N47', '316d, 318d, 320d', 'from 2007', DIESEL + 'four injectors.', 5000],
  ['M57', '325d, 330d, 335d', 'six cylinders', DIESEL + 'six injectors.', 4700],
  ['N57', '325d, 330d', 'from 2008', DIESEL + 'six injectors.', 5000],
  ['N45', '316i, 320si', 'to 2011', 'Air flow, fuel use and ignition timing.', 7000],
  ['N46', '318i, 320i', 'to 2011', 'Air flow, fuel use and ignition timing.', 6500],
  ['N43', '316i, 318i, 320i', 'from 2007', 'Oil, torque, air flow, fuel use, lambda, rail pressure and ignition timing.', 7000],
  ['N52', '323i to 330i', 'also the N51', 'Oil, torque, air flow, fuel use, lambda and ignition timing.', 7000],
  ['N53', '325i, 330i', 'from 2007', 'Oil, torque, air flow, fuel use, lambda, rail pressure and ignition timing.', 7000],
  ['N54', '335i, 335is', 'to 2013', 'Oil, boost with its target, torque, air flow, fuel use, lambda, rail pressure and ignition timing.', 7000],
  ['N55', '335i', 'from 2010', 'Oil, boost with its target, torque, air flow, fuel use, lambda, rail pressure and ignition timing.', 7000],
  ['S65', 'M3', 'V8', 'Oil, torque, air flow, fuel use, lambda and ignition timing.', 8300],
];
function engine(k) {
  const [name, cars, , shows, red] = ENGINES[k];
  [...$('engines').children].forEach((b, i) => b.setAttribute('aria-pressed', i === k));
  $('engine-pic').src = `img/engine/${name}.webp`;
  $('engine-pic').alt = `The Engine page as an ${name} shows it`;
  $('engine-name').textContent = `${name} in the ${cars}`;
  $('engine-shows').textContent = `${shows} Red line at ${red} rpm. Engine speed, road speed, water, intake air and battery come with every engine.`;
  $('engine-proof').textContent = name === 'N47' ? 'Driven in a 2008 E91 320d.' : "Checked against BMW's own files and a simulated car. Not yet in a real one.";
}
ENGINES.forEach(([name, cars, when], k) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.innerHTML = `<b>${name}</b><span>${cars}</span><span>${when}</span>`;
  b.onclick = () => { engine(k); $('engine-pic').scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }); };
  $('engines').append(b);
});
engine(1);

$('start').onclick = boot;  // asked for, so it plays with reduced motion too
if (calm) at = 26;
choose(3);
if (!calm) boot();

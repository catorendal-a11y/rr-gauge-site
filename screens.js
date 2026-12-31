'use strict';
// Every screen of the gauge, the cars it can show and the driver's own shift text. Shares V, NO, DESIGNS, button and press1 with gauge.js.
{
  // Number of the picture (tools/site_images.py), English, Norwegian
  const SCREENS = [[6, 'Cluster', 'Hovedskjermen'], [12, 'Home', 'Hjem'], [3, 'Boost', 'Ladetrykk'], [2, 'Temperatures', 'Temperaturer'], [10, 'Engine', 'Motor'],
    [0, 'Speed', 'Fart og forbruk'], [1, 'Tach', 'Turtall'], [5, 'Dash', 'Oversikt'], [9, 'Faults', 'Feilkoder'], [8, 'Performance', 'Akselerasjon'],
    [11, 'Injectors', 'Dyser'], [7, 'Battery', 'Batteri'], [4, 'Particulate filter', 'Partikkelfilter']];
  const wall = $('wall'), section = $('screens');
  let theme = 5;
  const shown = [...SCREENS];  // the first one is the large one; a tap swaps the two
  const large = document.createElement('figure'), title = document.createElement('figcaption');
  large.append(Object.assign(new Image(800, 480), { loading: 'lazy' }), title);
  const tiles = SCREENS.slice(1).map((_, i) => {
    const b = button('', () => { [shown[0], shown[i + 1]] = [shown[i + 1], shown[0]]; paint(); large.scrollIntoView({ block: 'nearest' }); });
    b.append(Object.assign(new Image(800, 480), { alt: '', loading: 'lazy' }), document.createElement('span'));
    return b;
  });
  wall.append(large, ...tiles);
  function paint() {
    section.dataset.design = theme;
    [large, ...tiles].forEach((box, i) => {
      const [n, en, no] = shown[i];
      box.firstChild.src = `img/all/${theme}-${n}.webp${V}`;
      box.lastChild.textContent = NO ? no : en;
    });
    large.firstChild.alt = title.textContent;
  }
  for (const [d, name] of DESIGNS) {
    const b = button(name, () => { theme = d; press1($('all-designs'), b); paint(); });
    b.setAttribute('aria-pressed', d === theme);
    $('all-designs').append(b);
  }
  paint();

  // The car: the same choices and the same rules as on the gauge (src/ui_cars.inc). The number of a picture is Look::byte().
  const look = { body: 1, front: 1, year: 0, paint: 0 };
  const CHOICES = {
    body: NO ? ['Sedan', 'Touring', 'Coupé', 'Cabriolet'] : ['Saloon', 'Touring', 'Coupé', 'Convertible'],
    year: NO ? ['Før facelift', 'Facelift'] : ['Before facelift', 'Facelift'],
    front: ['Standard', 'M Sport', 'M3'],
  };
  const PAINTS = [['White', 'Hvit', '#eef0f2'], ['Silver', 'Sølv', '#a8acb0'], ['Graphite', 'Grafitt', '#54585e'], ['Black', 'Svart', '#0d0e11'], ['Light blue', 'Lys blå', '#2a68b0'], ['Blue', 'Blå', '#163c96'],
    ['Dark blue', 'Mørk blå', '#0c183a'], ['Red', 'Rød', '#a00e14'], ['Orange', 'Oransje', '#d6540e'], ['Bronze', 'Bronse', '#705e4a'], ['Yellow', 'Gul', '#e8b216'], ['Green', 'Grønn', '#16422e']];
  const two = n => String(n).padStart(2, '0');
  const rows = Object.fromEntries(Object.entries(CHOICES).map(([key, names]) => {
    const row = Object.assign(document.createElement('div'), { className: 'chips' });
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', (NO ? { body: 'Karosseri', year: 'Årsmodell', front: 'Front' } : { body: 'Body', year: 'Year', front: 'Front' })[key]);
    row.append(...names.map((t, i) => button(t, () => {
      look[key] = i;
      if (key === 'body' && i === 1 && look.front === 2) look.front = 1;  // there never was an M3 touring
      if (key === 'front' && i === 2 && look.body === 1) look.body = 0;
      dress();
    })));
    $('look').append(row);
    return [key, row];
  }));
  const paints = Object.assign(document.createElement('div'), { className: 'paints' });
  paints.setAttribute('role', 'group');
  paints.setAttribute('aria-label', NO ? 'Farge' : 'Colour');
  paints.append(...PAINTS.map(([en, no, colour], i) => {
    const b = button('', () => { look.paint = i; dress(); });
    b.style.background = colour;
    b.setAttribute('aria-label', NO ? no : en);
    return b;
  }));
  $('look').append(paints);
  function dress() {
    const m3 = look.front === 2;
    for (const [key, row] of Object.entries(rows)) press1(row, row.children[key === 'year' && m3 ? 0 : look[key]]);
    rows.year.children[1].disabled = m3;  // one front of each M3
    press1(paints, paints.children[look.paint]);
    $('look-pic').src = `img/car/${two(look.body | look.front << 2 | (m3 ? 0 : look.year) << 4)}-${two(look.paint)}.webp${V}`;
    $('look-pic').alt = [CHOICES.body[look.body], CHOICES.front[look.front], paints.children[look.paint].getAttribute('aria-label')].join(', ');
  }
  dress();

  // The shift banner as the gauge draws it (shift_banner_init in src/ui_settings_home.inc), without the flashing.
  const back = picture(`img/shift.webp${V}`), pen = $('shift-pic').getContext('2d');
  const font = px => { pen.font = `600 ${px}px "Barlow Condensed"`; pen.letterSpacing = '1px'; };
  function banner() {
    pen.drawImage(back, 0, 0);
    const text = $('shift-text').value.toUpperCase().trim();
    if (!text) return;
    let lines = [text], px = 56;
    font(px);
    if (pen.measureText(text).width > 540) {
      font(px = 44);
      lines = text.split(' ').reduce((all, w) => {
        const last = all.at(-1), more = last ? `${last} ${w}` : w;
        return pen.measureText(more).width <= 540 ? [...all.slice(0, -1), more] : [...all, w];
      }, ['']);
    }
    // the top bar: a row of shift lights, and the words in a tab hanging from a red line
    const wide = Math.max(...lines.map(l => pen.measureText(l).width));
    const h = lines.length > 1 ? 124 : 96, y = 56, half = Math.min(350, Math.max(150, wide / 2 + 62)), l = 400 - half, r = 400 + half;
    const box = (x, w, colour) => { pen.fillStyle = colour; pen.beginPath(); pen.roundRect(x, 22, w, 18, 4); pen.fill(); };
    pen.fillStyle = '#000';
    pen.fillRect(0, 0, 800, y);
    for (let k = 0; k < 10; k++) box(14 + k * 18, 14, '#6cb0f5');
    for (let k = 0; k < 3; k++) box(194 + k * 18, 14, '#5c1a1e'), box(553 + k * 18, 14, '#5c1a1e');
    for (let k = 0; k < 3; k++) box(249 + k * 102, 96, '#ff4545');
    for (let k = 0; k < 9; k++) box(625 + k * 18, 14, '#34383f');
    const tab = () => {
      pen.beginPath();
      pen.moveTo(6, y);
      pen.lineTo(l - 46, y);
      pen.bezierCurveTo(l - 6, y + 6, l - 8, y + h, l + 24, y + h);
      pen.lineTo(r - 24, y + h);
      pen.bezierCurveTo(r + 8, y + h, r + 6, y + 6, r + 46, y);
      pen.lineTo(794, y);
    };
    const red = pen.createLinearGradient(0, y, 0, y + h);
    red.addColorStop(0, '#1c0507');
    red.addColorStop(1, '#4a0d10');
    tab();
    pen.fillStyle = red;
    pen.fill();
    tab();
    pen.strokeStyle = '#ff4545';
    pen.lineWidth = 3;
    pen.stroke();
    pen.fillStyle = '#ff4545';
    for (const x of [l + 30, r - 30]) {
      pen.beginPath();
      pen.moveTo(x, y + h / 2 - 11);
      pen.lineTo(x + 13, y + h / 2 + 11);
      pen.lineTo(x - 13, y + h / 2 + 11);
      pen.fill();
    }
    pen.fillStyle = '#fff';
    pen.textAlign = 'center';
    lines.forEach((t, i) => {
      const { actualBoundingBoxAscent: up } = pen.measureText('H');
      pen.fillText(t, 400, y + h / 2 + up / 2 + (i - (lines.length - 1) / 2) * px);
    });
  }
  $('shift-text').addEventListener('input', banner);
  Promise.all([back.ok, document.fonts.load('600 72px "Barlow Condensed"')]).then(banner);
}

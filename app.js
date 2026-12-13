(function () {
  const { P0, pipeLitres, maxAirLitres, start, step, BRANCH } = Physics;
  const $ = id => document.getElementById(id);
  const fmt = (n, d = 0) => n.toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const litres = n => fmt(n, n < 100 ? 1 : 0) + ' L';
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Sayaç kadranı
  for (let i = 0; i < 40; i++) {
    const a = i * Math.PI / 20, r = i % 5 ? 73 : 69;
    el('line', { x1: 170 + 77 * Math.sin(a), y1: 150 - 77 * Math.cos(a), x2: 170 + r * Math.sin(a), y2: 150 - r * Math.cos(a), class: 'tick' }, $('ticks'));
  }
  const digits = [...Array(7)].map((_, i) => {
    const x = 170 - 59 + i * 17;
    el('rect', { x, y: 106, width: 15.5, height: 25, rx: 2, class: i > 3 ? 'dig r' : 'dig' }, $('digits'));
    return el('text', { x: x + 7.75, y: 125, class: 'digt' }, $('digits'));
  });

  // Hava tanecikleri: K mutfak kolu, B ana hat ve banyo kolu. Su varsa yalnızca havalı bölümde görünürler.
  const paths = {};
  for (const [k, from, bend] of [['K', 125, 110], ['B', 0, 330]]) {
    const e = $('path' + k); paths[k] = { e, from, bend, L: e.getTotalLength() };
  }
  let dots = [], bubbles = [];
  let air = { M: 1, K: 1, B: 1 }; // bölümlerin hava oranı
  const place = d => {
    const { bend, L } = paths[d.k], s = Math.max(0, Math.min(L, d.s)), x0 = 240 + bend;
    const down = Math.max(0, s - bend - 15) / (L - bend - 15), inBranch = s > bend + 15;
    const part = inBranch ? air[d.k] : air.M;
    const x = inBranch ? x0 + d.o * 11 : 240 + Math.min(s, bend + 10);
    const y = inBranch ? 165 + down * 60 * part : 139 + (d.o + 1) / 2 * Math.max(0, 30 * part - 8);
    d.e.setAttribute('cx', x); d.e.setAttribute('cy', y);
    d.e.setAttribute('visibility', part > .15 && d.rank < part ? 'visible' : 'hidden');
  };
  const addDot = (k, spread) => {
    const { from, L } = paths[k], target = from + Math.random() * (L - from);
    const d = { k, s: spread ? target : 0, target, o: Math.random() * 2 - 1, rank: Math.random(), ph: Math.random() * 6, e: el('circle', { r: 3, class: 'dot' }, $('dots')) };
    dots.push(d); place(d);
  };
  const pickPath = () => Math.random() < .16 ? 'K' : 'B';

  // Su önce musluk kollarını, sonra ana hattı doldurur; boşalırken tersi olur
  function drawWater() {
    const V = cfg.volume, two = 2 * BRANCH * V, main = Math.max(0, s.water - two);
    const full = Math.min(cfg.water, two) / 2, low = s.water - main; // low: kollardaki toplam su
    const kept = cfg.leak === 2 ? 0 : full * (2 - cfg.leak);
    air = { M: 1 - main / (V - two) };
    for (const k of ['K', 'B']) air[k] = 1 - (cfg.leaks.includes(k) ? Math.max(0, low - kept) / cfg.leak : full) / (BRANCH * V);
    for (const [k, top, h] of [['M', 135, 30], ['K', 165, 60], ['B', 165, 60]]) {
      $('w' + k).setAttribute('y', top + h * Math.max(0, air[k])); $('w' + k).setAttribute('height', h * Math.min(1, 1 - air[k]));
    }
  }
  const mains = [...Array(26)].map(() => ({ x: Math.random() * 90, e: el('circle', { r: 3, cy: 150 + (Math.random() - .5) * 22, class: 'dot' }, $('dots')) }));

  mains.forEach(m => m.e.setAttribute('cx', m.x));

  let cfg, s, t, hist, statusKey, last = 0, raf = 0, running = false;

  function readCfg() {
    const len = +$('len').value, dia = +$('dia').value, gauge = +$('bar').value, pct = +$('water').value;
    cfg = { len, dia, gauge, volume: pipeLitres(len, dia), leaks: ['K', 'B'].filter(k => document.querySelector(`[name=tap${k}]:checked`).value === 'leak') };
    cfg.leak = cfg.leaks.length;
    cfg.water = cfg.volume * pct / 100;
    cfg.room = cfg.volume - cfg.water;
    cfg.max = maxAirLitres(cfg.room, gauge);
    $('oLen').value = len + ' m'; $('oDia').value = dia + ' mm';
    $('oBar').value = fmt(gauge, 1) + ' bar'; $('oWater').value = `%${pct} · ${litres(cfg.water)}`;
    $('rMaxL').textContent = `${litres(cfg.max).replace(' L', '')} litre`;
    $('rMax').textContent = fmt(cfg.max / 1000, 3) + ' m³';
  }

  // Başlangıç durumuna döner ve düğmeye basılmasını bekler
  function reset() {
    cancelAnimationFrame(raf); running = false;
    readCfg();
    s = start(cfg); t = 0; hist = [[0, 0]]; statusKey = '';
    dots.forEach(d => d.e.remove()); bubbles.forEach(b => b.e.remove()); dots = []; bubbles = [];
    drawWater(); fillDots(true); draw();
  }

  function run() {
    reset(); running = true;
    if (still) { // hareketsiz tercih: sonucu doğrudan göster
      while (t < 14) advance(1 / 60);
      drawWater();
      dots.forEach(d => { d.s = d.target; place(d); });
      draw();
    } else { last = 0; raf = requestAnimationFrame(frame); }
  }

  function fillDots(spread) {
    const want = Math.round(13 * s.p / P0);
    while (dots.length < want) addDot(pickPath(), spread);
  }

  function advance(dt) {
    t += dt;
    step(s, cfg, dt);
    if (t - hist[hist.length - 1][0] > Math.max(.05, t / 300)) hist.push([t, s.read]);
    fillDots(false);
  }

  function move(dt) {
    drawWater();
    const gone = [];
    for (const d of dots) {
      const out = cfg.leaks.includes(d.k);
      if (out) d.target += s.qOut / cfg.leak * 260 * dt;
      d.s += (d.target - d.s) * Math.min(1, dt * 1.6) + Math.sin(t * 5 + d.ph) * .25;
      if (out && d.s >= paths[d.k].L) gone.push(d); else place(d);
    }
    if (gone.length) { // çıkan havanın yerine aynı hatta şebekeden yenisi girer
      dots = dots.filter(d => !gone.includes(d));
      gone.forEach(d => { d.e.remove(); addDot(d.k, false); });
    }
    for (const m of mains) { m.x = (m.x + s.qIn * 130 * dt) % 90; m.e.setAttribute('cx', m.x); }
    for (const k of cfg.leaks) {
      const c = k === 'K' ? 350 : 570, side = Math.random() < .5 ? -1 : 1;
      if (Math.random() < s.qOut / cfg.leak * 30 * dt) bubbles.push({ c, side, x: c + side * 4, y: 338, e: el('circle', { r: 3 + Math.random() * 3, class: 'bub' }, $('bub' + k)) });
    }
    bubbles = bubbles.filter(b => {
      b.x += b.side * (Math.abs(b.x - b.c) < 22 ? 45 : 6) * dt; b.y -= 42 * dt;
      b.e.setAttribute('cx', b.x); b.e.setAttribute('cy', b.y);
      return b.y > 308 || (b.e.remove(), false);
    });
  }

  function draw() {
    const txt = String(Math.round(s.read) % 1e7).padStart(7, '0');
    digits.forEach((d, i) => { if (d.textContent !== txt[i]) d.textContent = txt[i]; });
    $('needle').setAttribute('transform', `rotate(${(s.read * 36) % 360} 170 186)`);
    $('rP').textContent = `${fmt(s.p - P0, 1)} / ${fmt(cfg.gauge, 1)} bar`;
    $('rRoom').textContent = litres(cfg.volume - s.water);
    $('rQ').textContent = litres(s.read);
    const from = cfg.leak === 2 ? 'iki musluktan da' : cfg.leaks[0] === 'K' ? 'mutfak musluğundan' : 'banyo musluğundan';
    const key = !running ? 'idle' : cfg.leak ? (s.draining ? 'drain' : 'leak') : cfg.room < 1e-9 ? 'full' : s.p >= P0 + cfg.gauge - 1e-4 ? 'stop' : 'run';
    if (key !== statusKey) {
      statusKey = key; $('status').className = 'status ' + ({ idle: 'stop', full: 'stop', drain: 'leak' }[key] || key);
      $('status').textContent = { idle: 'Ayarları seçin, başlatmak için düğmeye basın', run: 'Hava giriyor, sayaç dönüyor', full: 'Borular su dolu, havaya yer yok: sayaç dönmüyor', drain: 'Önce borudaki su çıkıyor, yerine hava giriyor: sayaç dönüyor', stop: 'Basınç eşitlendi, sayaç durdu', leak: `Hava ${from} çıkıyor, sayaç dönmeye devam ediyor` }[key];
    }
    chart();
  }

  function chart() {
    const c = $('chart'), w = c.clientWidth, h = c.clientHeight, l = 6, r = 6, top = 24, b = 24;
    const X = Math.max(12, t), Y = Math.max(cfg.max * 1.15, s.read * 1.08, .5);
    const x = v => l + v / X * (w - l - r), y = v => h - b - v / Y * (h - top - b);
    if (!c.firstChild) {
      c.ax = el('line', { class: 'ax' }, c); c.a0 = el('text', { class: 'axt' }, c); c.a1 = el('text', { class: 'axt', 'text-anchor': 'end' }, c);
      c.lim = el('line', { class: 'lim' }, c); c.limt = el('text', { class: 'limt' }, c); c.ln = el('polyline', { class: 'ln' }, c);
      c.a0.textContent = 'Başlangıç'; c.a1.textContent = 'Zaman →';
    }
    c.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const set = (e, o) => { for (const k in o) e.setAttribute(k, o[k]); };
    set(c.ax, { x1: l, x2: w - r, y1: y(0), y2: y(0) });
    set(c.a0, { x: l, y: h - 6 }); set(c.a1, { x: w - r, y: h - 6 });
    set(c.lim, { x1: l, x2: w - r, y1: y(cfg.max), y2: y(cfg.max) });
    set(c.limt, { x: cfg.leak ? w - r : l, y: y(cfg.max) - 7, 'text-anchor': cfg.leak ? 'end' : 'start' });
    c.limt.textContent = `Kapalı tesisatın sınırı: ${litres(cfg.max)}`;
    c.ln.setAttribute('points', [...hist, [t, s.read]].map(p => x(p[0]).toFixed(1) + ',' + y(p[1]).toFixed(1)).join(' '));
  }

  function frame(now) {
    const dt = last ? Math.min(.05, (now - last) / 1000) : 1 / 60; last = now;
    advance(dt); move(dt); draw();
    raf = requestAnimationFrame(frame);
  }

  ['len', 'dia', 'bar', 'water'].forEach(id => $(id).addEventListener('input', reset));
  document.querySelectorAll('.seg input').forEach(r => r.addEventListener('change', reset));
  $('replay').addEventListener('click', run);
  addEventListener('resize', chart);
  reset();
})();

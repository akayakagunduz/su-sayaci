(function () {
  const { P0, pipeLitres, maxAirLitres, step } = Physics;
  const $ = id => document.getElementById(id);
  const fmt = (n, d = 0) => n.toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d });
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

  // Hava tanecikleri
  const house = $('house'), L = house.getTotalLength();
  let dots = [], bubbles = [];
  const place = d => {
    const p = house.getPointAtLength(Math.max(0, Math.min(L, d.s)));
    const vertical = p.y > 151 && p.y < 244;
    d.e.setAttribute('cx', p.x + (vertical ? d.o : 0));
    d.e.setAttribute('cy', p.y + (vertical ? 0 : d.o));
  };
  const addDot = s => {
    const d = { s, target: Math.random() * L, o: (Math.random() - .5) * 32, ph: Math.random() * 6, e: el('circle', { r: 3, class: 'dot' }, $('dots')) };
    dots.push(d); return d;
  };
  const mains = [...Array(26)].map(() => ({ x: Math.random() * 90, e: el('circle', { r: 3, cy: 150 + (Math.random() - .5) * 32, class: 'dot' }, $('dots')) }));

  mains.forEach(m => m.e.setAttribute('cx', m.x));

  let cfg, s, t, hist, statusKey, last = 0, raf = 0;

  function readCfg() {
    const len = +$('len').value, dia = +$('dia').value, gauge = +$('bar').value, tank = +$('tank').value;
    cfg = { len, dia, gauge, volume: pipeLitres(len, dia) + tank, leak: document.querySelector('[name=tap]:checked').value === 'leak' };
    cfg.max = maxAirLitres(cfg.volume, gauge);
    $('oLen').value = len + ' m'; $('oDia').value = dia + ' mm';
    $('oBar').value = fmt(gauge, 1) + ' bar'; $('oTank').value = tank + ' L';
    $('rMax').textContent = fmt(cfg.max / 1000, 3) + ' m³';
  }

  function restart() {
    readCfg();
    s = { p: P0, read: 0, qIn: 0, qOut: 0 }; t = 0; hist = [[0, 0]]; statusKey = '';
    dots.forEach(d => d.e.remove()); bubbles.forEach(b => b.e.remove()); dots = []; bubbles = [];
    if (still) { // hareketsiz tercih: sonucu doğrudan göster
      while (t < 14) advance(1 / 60);
      dots.forEach(d => { d.s = d.target; place(d); });
      draw();
    } else { last = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); }
  }

  function advance(dt) {
    t += dt;
    step(s, cfg, dt);
    if (t - hist[hist.length - 1][0] > Math.max(.05, t / 300)) hist.push([t, s.read]);
    const want = Math.round(18 * s.p / P0);
    while (dots.length < want) addDot(t < .1 ? Math.random() * L : 0);
  }

  function move(dt) {
    for (const d of dots) {
      if (cfg.leak) d.target += s.qOut * 260 * dt;
      d.s += (d.target - d.s) * Math.min(1, dt * 1.6) + Math.sin(t * 5 + d.ph) * .25;
      if (d.s < L) place(d);
    }
    dots = dots.filter(d => d.s < L || !cfg.leak || (d.e.remove(), false));
    for (const m of mains) { m.x = (m.x + s.qIn * 130 * dt) % 90; m.e.setAttribute('cx', m.x); }
    if (s.qOut > .03 && Math.random() < s.qOut * 30 * dt) bubbles.push({ x: 386 + Math.random() * 8, y: 340, e: el('circle', { r: 3 + Math.random() * 3, class: 'bub' }, $('bubbles')) });
    bubbles = bubbles.filter(b => {
      b.x += (b.x < 412 ? 34 : 8) * dt; b.y -= 42 * dt;
      b.e.setAttribute('cx', b.x); b.e.setAttribute('cy', b.y);
      return b.y > 308 || (b.e.remove(), false);
    });
  }

  function draw() {
    const txt = String(Math.round(s.read) % 1e7).padStart(7, '0');
    digits.forEach((d, i) => { if (d.textContent !== txt[i]) d.textContent = txt[i]; });
    $('needle').setAttribute('transform', `rotate(${(s.read * 36) % 360} 170 186)`);
    $('rP').textContent = `${fmt(s.p - P0, 1)} / ${fmt(cfg.gauge, 1)} bar`;
    $('rQ').textContent = fmt(s.read) + ' L';
    const key = cfg.leak ? 'leak' : s.p >= P0 + cfg.gauge - 1e-4 ? 'stop' : 'run';
    if (key !== statusKey) {
      statusKey = key; $('status').className = 'status ' + key;
      $('status').textContent = { run: 'Hava giriyor, sayaç dönüyor', stop: 'Basınç eşitlendi, sayaç durdu', leak: 'Hava musluktan çıkıyor, sayaç dönmeye devam ediyor' }[key];
    }
    chart();
  }

  function chart() {
    const c = $('chart'), w = c.clientWidth, h = 170, l = 6, r = 6, top = 24, b = 24;
    const X = Math.max(12, t), Y = Math.max(cfg.max * 1.15, s.read * 1.08);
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
    set(c.limt, { x: l, y: y(cfg.max) - 7 });
    c.limt.textContent = `Kapalı tesisatın sınırı: ${fmt(cfg.max)} L`;
    c.ln.setAttribute('points', [...hist, [t, s.read]].map(p => x(p[0]).toFixed(1) + ',' + y(p[1]).toFixed(1)).join(' '));
  }

  function frame(now) {
    const dt = last ? Math.min(.05, (now - last) / 1000) : 1 / 60; last = now;
    advance(dt); move(dt); draw();
    raf = requestAnimationFrame(frame);
  }

  ['len', 'dia', 'bar', 'tank'].forEach(id => $(id).addEventListener('input', restart));
  document.querySelectorAll('[name=tap]').forEach(r => r.addEventListener('change', restart));
  $('replay').addEventListener('click', restart);
  addEventListener('resize', chart);
  restart();
})();

// node test.js
const assert = require('assert'); require('./physics.js');
const { P0, pipeLitres, maxAirLitres, start, step } = globalThis.Physics;
const near = (a, b, e = 1e-2) => assert(Math.abs(a - b) <= e * Math.abs(b) + 1e-9, `${a} != ${b}`);
const run = (c, T) => { const s = start(c); for (let t = 0; t < T; t += 1 / 60) step(s, c, 1 / 60); return s; };
near(pipeLitres(50, 20), 15.708);
near(maxAirLitres(15.708, 5), 77.53);
for (const volume of [0.2, 1.57, 12]) for (const gauge of [1, 5, 10]) for (const f of [0, .1, .5, .95, 1]) {
  const c = { volume, gauge, water: volume * f, leak: 0 };
  const a = run(c, 15), b = run(c, 60);
  near(a.read, maxAirLitres(volume * (1 - f), gauge), 1e-6); near(a.read, b.read, 1e-9); // sınırda durur
  assert.strictEqual(a.water, c.water);
  for (const leak of [1, 2]) {
    const l = { ...c, leak }, x = run(l, 60), y = run(l, 90), z = run(l, 120);
    near(z.read - y.read, y.read - x.read); assert(y.read > x.read + a.read); // kaçakta sabit hızla sürer
    assert(!x.draining && x.p > P0 && x.p < P0 + gauge);
    if (leak === 2) near(x.water, 0);
  }
}
console.log('tamam');

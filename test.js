// node test.js
const assert = require('assert'); require('./physics.js');
const { P0, pipeLitres, maxAirLitres, step } = globalThis.Physics;
const near = (a, b, e = 1e-2) => assert(Math.abs(a - b) <= e * Math.abs(b), `${a} != ${b}`);
const run = (cfg, T) => { const s = { p: P0, read: 0 }; for (let t = 0; t < T; t += 1 / 60) step(s, cfg, 1 / 60); return s; };
near(pipeLitres(50, 20), 15.708);
near(maxAirLitres(15.708, 5), 77.53);
for (const [v, g] of [[2, 1], [15.7, 5], [460, 10]]) {
  const a = run({ volume: v, gauge: g, leak: false }, 15), b = run({ volume: v, gauge: g, leak: false }, 60);
  near(a.read, maxAirLitres(v, g), 1e-6); assert.strictEqual(a.read, b.read); // sınırda durur
  const c = run({ volume: v, gauge: g, leak: true }, 30), d = run({ volume: v, gauge: g, leak: true }, 60), e = run({ volume: v, gauge: g, leak: true }, 90);
  near(e.read - d.read, d.read - c.read); assert(e.read - d.read > maxAirLitres(v, g)); // kaçakta sabit hızla sürer
}
console.log('tamam');

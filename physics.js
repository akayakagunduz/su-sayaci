// Fizik modeli: sabit sıcaklıkta sıkışma (Boyle yasası). Basınçlar bar, hacimler litre.
(function (root) {
  const P0 = 1.013; // atmosfer basıncı (mutlak)

  // Boru iç hacmi: uzunluk m, iç çap mm
  const pipeLitres = (lengthM, diaMm) => Math.PI * (diaMm / 2000) ** 2 * lengthM * 1000;

  // volumeL: havaya kalan yer (boru hacmi - su). Tesisat atmosfer basıncındayken, şebeke basıncına (gösterge) ulaşana
  // kadar girebilecek ek hava; atmosfer basıncındaki hacmiyle. Sayaçtaki basınç
  // atmosferin altına inmediği için, sayaçtan geçen gerçek hacmin de üst sınırıdır.
  const maxAirLitres = (volumeL, gaugeBar) => volumeL * gaugeBar / P0;

  const RATE = 0.22;  // görsel zaman ölçeği (1/s)
  const LEAK = 0.4;   // kaçıran her musluğun açıklığının girişe oranı

  const BRANCH = 0.13; // her musluk kolunun toplam hacimdeki payı (çizimdeki oran)

  // cfg: {volume: boru hacmi L, water: başlangıçtaki su L, gauge: bar, leak: kaçıran musluk sayısı}
  // s: {p: mutlak basınç, air: atmosfer basıncındaki karşılığıyla içerideki hava L, water: L, read: sayaçtan geçen L}
  function start(cfg) {
    const air = cfg.volume - cfg.water;
    return { p: air > 1e-9 ? P0 : P0 + cfg.gauge, air, water: cfg.water, read: 0, qIn: 0, qOut: 0, draining: false };
  }
  // Kaçırmayan musluğun kolundaki su yerinde kalır
  const trapped = cfg => (2 - cfg.leak) / 2 * Math.min(cfg.water, 2 * BRANCH * cfg.volume);

  function step(s, cfg, dt) {
    const pm = P0 + cfg.gauge, k = RATE * pm * cfg.volume / P0; // k: litre/s
    const out = cfg.leak ? k * LEAK * cfg.leak * Math.sqrt(Math.max(0, s.p ** 2 - P0 ** 2)) / pm : 0;
    // Musluk kaçırıyorsa önce borudaki su çıkar, hava ancak ondan sonra
    const spare = cfg.leak ? s.water - trapped(cfg) : 0;
    s.draining = spare > 1e-9;
    if (s.draining) s.water -= Math.min(spare, out * dt); else s.air -= out * dt;
    const room = cfg.volume - s.water, cap = room * pm / P0;
    if (room <= 1e-9) { s.p = pm; s.qIn = 0; s.qOut = out / k; return s; }
    const p = Math.max(P0, P0 * s.air / room);
    const dIn = Math.min(k * Math.sqrt(Math.max(0, 1 - (p / pm) ** 2)) * dt, Math.max(0, cap - s.air));
    s.air += dIn; s.read += dIn;
    s.p = Math.min(pm, Math.max(P0, P0 * s.air / room));
    s.qIn = dIn / dt / k; s.qOut = s.draining ? 0 : out / k; // 0..1, görsel hız
    return s;
  }
  root.Physics = { P0, pipeLitres, maxAirLitres, start, step, BRANCH };
})(typeof window === 'undefined' ? globalThis : window);

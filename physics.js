// Fizik modeli: sabit sıcaklıkta sıkışma (Boyle yasası). Basınçlar bar, hacimler litre.
(function (root) {
  const P0 = 1.013; // atmosfer basıncı (mutlak)

  // Boru iç hacmi: uzunluk m, iç çap mm
  const pipeLitres = (lengthM, diaMm) => Math.PI * (diaMm / 2000) ** 2 * lengthM * 1000;

  // Tesisat atmosfer basıncında havayla doluyken, şebeke basıncına (gösterge) ulaşana
  // kadar girebilecek ek hava; atmosfer basıncındaki hacmiyle. Sayaçtaki basınç
  // atmosferin altına inmediği için, sayaçtan geçen gerçek hacmin de üst sınırıdır.
  const maxAirLitres = (volumeL, gaugeBar) => volumeL * gaugeBar / P0;

  const RATE = 0.22;  // görsel zaman ölçeği (1/s)
  const LEAK = 0.4;   // kaçıran her musluğun açıklığının girişe oranı

  // cfg.leak: hava kaçıran musluk sayısı
  // s = {p: ev içi mutlak basınç, read: sayaçtan geçen litre}
  function step(s, cfg, dt) {
    const pm = P0 + cfg.gauge, k = RATE * pm;
    const pIn = k * Math.sqrt(Math.max(0, 1 - (s.p / pm) ** 2));
    const pOut = cfg.leak ? k * LEAK * cfg.leak * Math.sqrt(Math.max(0, (s.p ** 2 - P0 ** 2) / pm ** 2)) : 0;
    const dIn = cfg.leak ? pIn * dt : Math.min(pIn * dt, pm - s.p);
    s.p = Math.min(pm, s.p + dIn - pOut * dt);
    s.read += dIn * cfg.volume / P0;
    s.qIn = dIn / dt / k;   // 0..1, görsel hız
    s.qOut = pOut / k;
    return s;
  }
  root.Physics = { P0, pipeLitres, maxAirLitres, step };
})(typeof window === 'undefined' ? globalThis : window);

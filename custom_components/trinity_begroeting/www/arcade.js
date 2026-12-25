// Trinity Begroeting – de arcadescènes: neonlijnen, pixels en 16-bit.
// Dit bestand laadt pas als er zo'n scène komt. Het blijven animaties: je speelt ze niet, en je sterrenbeeld verandert er
// nooit van. Alleen Game over heeft een echte knop. Schepen, figuren en vormen zijn zelf bedacht.
//
// Een scène geeft { duur, teken(t, dt) } en vult het hele doek. inlijsten() maakt daar de overgang van en naar de hemel bij.

export function maakArcade(H) {
  const { TAU, klem, fase, glad, tussen, toeval, husselen, doekje, wolkenruis, perPunt, rgbVan, mengrgb, lichtvlek, optellen, sprankel, V } = H;
  const zacht = (t, a, b) => glad(fase(t, a, b));
  const een = (l) => l[Math.floor(Math.random() * l.length)];
  const SCENES = {};

  // ------------------------------------------------------------------ letters van blokjes
  const LETTERS = {
    A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30], E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16], G: [14, 17, 16, 23, 17, 17, 15],
    H: [17, 17, 17, 31, 17, 17, 17], I: [14, 4, 4, 4, 4, 4, 14], J: [7, 2, 2, 2, 2, 18, 12], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31], M: [17, 27, 21, 21, 17, 17, 17], N: [17, 17, 25, 21, 19, 17, 17],
    O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16], Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4], U: [17, 17, 17, 17, 17, 17, 14],
    V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 21, 10], X: [17, 17, 10, 4, 10, 17, 17], Y: [17, 17, 10, 4, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31], É: [2, 4, 31, 16, 30, 16, 31],
    0: [14, 17, 19, 21, 25, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14], 2: [14, 17, 1, 2, 4, 8, 31], 3: [31, 2, 4, 2, 1, 17, 14], 4: [2, 6, 10, 18, 31, 2, 2], 5: [31, 16, 30, 1, 1, 17, 14], 6: [6, 8, 16, 30, 17, 17, 14], 7: [31, 1, 2, 4, 8, 8, 8],
    8: [14, 17, 17, 14, 17, 17, 14], 9: [14, 17, 17, 15, 1, 2, 12], "!": [4, 4, 4, 4, 4, 0, 4], "?": [14, 17, 1, 2, 4, 0, 4], "-": [0, 0, 0, 31, 0, 0, 0], "+": [0, 4, 4, 31, 4, 4, 0], ".": [0, 0, 0, 0, 0, 12, 12], ",": [0, 0, 0, 0, 12, 4, 8],
    ":": [0, 12, 12, 0, 12, 12, 0], "/": [1, 1, 2, 4, 8, 16, 16], "'": [4, 4, 8, 0, 0, 0, 0], "%": [24, 25, 2, 4, 8, 19, 3], "♥": [0, 10, 31, 31, 14, 4, 0], "…": [0, 0, 0, 0, 0, 0, 21],
  };
  const breed = (t, S = 1) => (String(t).length * 6 - 1) * S;
  // zet(x, y, b, h, kleur) vult een blokje; kleur mag per rij verschillen.
  function letters(zet, t, x, y, S, kleur, rand) {
    x = Math.round(x);
    y = Math.round(y);
    const vul = (dx, dy, k) => [...String(t)].forEach((l, i) => (LETTERS[l] || []).forEach((r, j) => {
      for (let b = 0; b < 5; b++) if (r & (16 >> b)) zet(x + (i * 6 + b) * S + dx, y + j * S + dy, S, S, typeof k === "function" ? k(j) : k);
    }));
    if (rand) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [0, 2]]) vul(dx, dy, rand);
    vul(0, 0, kleur);
  }
  // Vier bij vier beeldpunten die een verloop in stapjes laten overlopen.
  const MAT4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((q) => q / 16 - 0.47);
  const raster = (x, y) => MAT4[((y & 3) << 2) | (x & 3)];

  // ------------------------------------------------------------------ waar een scène in speelt
  function omgeving(w) {
    const { W, H: h } = w, z = w.camera().z || 1, tel = W < 560;
    const T = w.trinity || { x: W - 90, y: h - 70 };
    const lijven = w.lichamen.map((p) => ({ ...p, x: p.sx, y: p.sy, r: p.r * z }));
    const op = new Map(lijven.map((p) => [p.id, p]));
    return { w, c: w.doeken[1], W, H: h, dpr: w.dpr, tel, z, T, lijven, lijnen: w.lijnen.map(([a, b]) => [op.get(a.id), op.get(b.id)]), planeten: lijven.filter((p) => p.soort === "planeet"), sterren: lijven.filter((p) => p.soort === "ster"), schieten: w.schieten !== false };
  }
  // Het hele doek als beeld van één scherm, in gewone schermmaten.
  const recht = (A) => {
    A.c.setTransform(A.dpr, 0, 0, A.dpr, 0, 0);
    A.c.globalAlpha = 1;
    A.c.globalCompositeOperation = "source-over";
  };

  const DUUR = { pixel: 0.95, zestien: 1.1, neon: 0.85 };
  function inlijsten(A, stijl, s) {
    const O = DUUR[stijl], duur = O + s.duur + O, wissel = { pixel: haperen, zestien: mozaiek, neon: lichtlijn }[stijl];
    // Zwaar rekenwerk (een grot, een racebaan) gaat vooraf in kleine stukjes; zolang zie je gewoon je hemel.
    let foto = null, weg = null, laatste = 0, klaar = s.voor?.(), wacht = 0;
    const E = {
      duur: klaar ? 1e9 : duur, snel: stijl !== "neon",
      // Voortijdig eruit: dezelfde overgang, maar korter.
      weg: () => (weg ??= { t: E.nu || 0, l: laatste }),
      nu: 0,
      teken(t, dt) {
        if (klaar) {
          const tot = performance.now() + (A.w.haast ? 1e6 : 9);
          while (klaar && performance.now() < tot) if (klaar.next().done) klaar = null;
          wacht = t;
          E.duur = t + duur + 1;
          if (weg) A.w.stop();
          if (klaar || weg) return;
        }
        t -= wacht;
        E.nu = t;
        foto ??= A.w.foto(0.5);
        let l = t - O, u = 1;
        if (weg) (l = weg.l), (u = 1 - (t - weg.t) / 0.45);
        else if (l < 0) u = t / O;
        else if (l > s.duur) u = 1 - (l - s.duur) / O;
        if (u <= 0) return void ((weg || l > s.duur) && A.w.stop());
        laatste = l;
        A.w.dicht = u >= 1;
        s.teken(klem(l, 0, s.duur), weg || l < 0 || l > s.duur ? 0 : dt, A);
        if (u < 1) wissel(A, u, foto, s, t);
      },
    };
    return E;
  }
  const scene = (naam, stijl, maak) => (SCENES[naam] = (w) => {
    const A = omgeving(w), s = maak(A);
    return s ? inlijsten(A, stijl, s) : null;
  });

  // Naar pixels: het beeld hapert, kleurt uit elkaar en valt per strook om. u: 0 = de hemel, 1 = de scène.
  const [hk, hc] = doekje(1, 1), [hk2, hc2] = doekje(1, 1);
  function haperen(A, u, foto, s, t) {
    const { c, W, H: h } = A, k = s.scherm.k, p = s.scherm.p, z = Math.max(2, tussen(2, p, u * 1.5)), gw = Math.ceil(W / z), gh = Math.ceil(h / z), stap = Math.floor(t * 12);
    for (const q of [hk, hk2]) if (q.width < gw || q.height < gh) (q.width = Math.ceil(W / 2) + 2), (q.height = Math.ceil(h / 2) + 2);
    recht(A);
    // De scène staat al op het doek; eerst weg ermee, dan stroken van beide.
    c.clearRect(0, 0, W, h);
    hc.globalCompositeOperation = "copy";
    hc.drawImage(foto, 0, 0, foto.width, foto.height, 0, 0, gw, gh);
    c.imageSmoothingEnabled = false;
    if (u > 0.12) {
      c.fillStyle = "#050815";
      c.fillRect(0, 0, W, h);
      c.globalCompositeOperation = "lighter";
      for (const [i, kl] of ["#ff0000", "#00ff00", "#0000ff"].entries()) {
        hc2.globalCompositeOperation = "copy";
        hc2.drawImage(hk, 0, 0, gw, gh, 0, 0, gw, gh);
        hc2.globalCompositeOperation = "multiply";
        hc2.fillStyle = kl;
        hc2.fillRect(0, 0, gw, gh);
        c.drawImage(hk2, 0, 0, gw, gh, (i - 1) * u * 8 * (husselen(stap, 2) > 0.5 ? 1 : -1), 0, gw * z, gh * z);
      }
      c.globalCompositeOperation = "source-over";
    }
    const N = 26, sh = h / N;
    for (let i = 0; i < N; i++) {
      const r = husselen(i, stap + 40);
      if (husselen(i, 40) * 0.7 + r * 0.3 < fase(u, 0.3, 0.95)) c.drawImage(k, 0, (i * sh) / p, W / p, sh / p, 0, i * sh, W, sh + 0.5);
      else if (r > 1 - Math.min(0.55, u * 1.2)) c.drawImage(hk, 0, (i * sh) / z, gw, sh / z, (husselen(i, stap + 80) - 0.5) * 130 * u, i * sh, gw * z, sh + 0.5);
    }
    c.imageSmoothingEnabled = true;
  }
  // Naar 16-bit: steeds grovere blokken, omschakelen, en weer fijner.
  function mozaiek(A, u, foto, s) {
    const { c, W, H: h } = A, p = s.scherm.p, bron = u < 0.5 ? foto : s.scherm.k, m = Math.max(1, Math.round(1 + glad(klem(u < 0.5 ? u * 2 : 2 - u * 2)) * (A.tel ? 15 : 14)));
    recht(A);
    const z = p * m, gw = Math.ceil(W / z), gh = Math.ceil(h / z), bb = u < 0.5 ? foto.width : W / p, hh = u < 0.5 ? foto.height : h / p;
    if (hk.width < gw || hk.height < gh) (hk.width = Math.ceil(W / 2) + 2), (hk.height = Math.ceil(h / 2) + 2);
    // Eerst iets te ruim, dan precies: zo blijft er aan de rand geen strook over.
    hc.globalCompositeOperation = "copy";
    hc.drawImage(bron, 0, 0, bb, hh, 0, 0, gw, gh);
    hc.globalCompositeOperation = "source-over";
    hc.drawImage(bron, 0, 0, bb, hh, 0, 0, W / z, h / z);
    c.imageSmoothingEnabled = false;
    c.drawImage(hk, 0, 0, gw, gh, 0, 0, gw * z, gh * z);
    c.imageSmoothingEnabled = true;
  }
  // Naar neon: een lijn licht trekt over de hemel; erboven is alles neon.
  function lichtlijn(A, u) {
    const { c, W, H: h } = A, y = glad(u) * (h + 30) - 15;
    recht(A);
    c.clearRect(0, y, W, h - y + 2);
    optellen(c, () => {
      for (const [b, a, k] of [[70, 0.16, "90,120,255"], [26, 0.4, "140,190,255"], [7, 0.9, "220,240,255"]]) {
        const g = c.createLinearGradient(0, y - b, 0, y + b);
        g.addColorStop(0, `rgba(${k},0)`);
        g.addColorStop(0.5, `rgba(${k},${a})`);
        g.addColorStop(1, `rgba(${k},0)`);
        c.fillStyle = g;
        c.fillRect(0, y - b, W, b * 2);
      }
    });
  }

  // ------------------------------------------------------------------ pixels (8-bit): een klein doek van blokjes
  const [lijntjes, lc] = doekje(4, 16);
  function Blokken(A) {
    const { W, H: h, dpr, tel } = A, p = tel ? 3 : klem(Math.round(Math.min(W / 236, h / 168)), 3, 6), B = Math.ceil(W / p), Hb = Math.ceil(h / p), [k, b] = doekje(B, Hb);
    const zet = (x, y, br, hg, kl) => {
      b.fillStyle = kl;
      b.fillRect(Math.round(x), Math.round(y), br, hg);
    };
    lijntjes.height = Math.round(p * dpr);
    lc.fillStyle = "rgba(0,0,10,.28)";
    lc.fillRect(0, Math.round((p - 1) * dpr), 4, Math.max(1, dpr));
    const S = {
      k, b, p, B, H: Hb, zet, tel,
      scan: A.c.createPattern(lijntjes, "repeat"),
      stip: (x, y, kl) => zet(x, y, 1, 1, kl),
      tekst: (t, x, y, s, kl, rand = "#0A0618") => letters(zet, t, x, y, s, kl, rand),
      midden: (t, y, s, kl, rand = "#0A0618") => letters(zet, t, B / 2 - breed(t, s) / 2, y, s, kl, rand),
      plaat: (q, x, y, kant = 1) => {
        x = Math.round(x);
        y = Math.round(y);
        if (kant > 0) return b.drawImage(q, x, y);
        b.save();
        b.translate(x + q.width, y);
        b.scale(-1, 1);
        b.drawImage(q, 0, 0);
        b.restore();
      },
      lijn(x1, y1, x2, y2, kl, om = 1) {
        const n = Math.max(1, Math.round(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1))));
        for (let i = 0; i <= n; i += om) zet(tussen(x1, x2, i / n), tussen(y1, y2, i / n), 1, 1, kl);
      },
      // Een pixelexplosie: blokjes die uitwaaieren en verkleuren. a van 0 tot 1.
      poef(x, y, r, a, zaad = 0, KL = ["#FFFFFF", "#FFF3B0", "#FFB03A", "#F0603C", "#8A3A5C"]) {
        if (a <= 0 || a >= 1) return;
        const n = Math.round(8 + r * 1.6);
        for (let i = 0; i < n; i++) {
          const h2 = husselen(zaad + i, 1) * TAU, v = r * (0.25 + husselen(zaad + i, 2) * 0.9) * (1 - (1 - a) ** 2.4), m = a < 0.35 ? 3 : a < 0.65 ? 2 : 1;
          zet(x + Math.cos(h2) * v - m / 2, y + Math.sin(h2) * v - m / 2, m, m, KL[Math.min(KL.length - 1, Math.floor(a * KL.length + husselen(zaad + i, 3) * 0.8))]);
        }
      },
      toon() {
        const c = A.c;
        recht(A);
        c.imageSmoothingEnabled = false;
        c.drawImage(k, 0, 0, B * p, Hb * p);
        c.imageSmoothingEnabled = true;
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.fillStyle = S.scan;
        c.fillRect(0, 0, c.canvas.width, c.canvas.height);
        recht(A);
      },
    };
    return S;
  }
  const plaat = (rijen, P) => {
    const b = Math.max(...rijen.map((r) => r.length)), [k, x] = doekje(b, rijen.length);
    rijen.forEach((r, j) => [...r].forEach((l, i) => {
      if (!P[l]) return;
      x.fillStyle = P[l];
      x.fillRect(i, j, 1, 1);
    }));
    return k;
  };
  const P8 = { w: "#F4F7FF", l: "#BFC9E6", d: "#6C789E", b: "#2C6FD0", h: "#A8E4FF", r: "#F0603C", R: "#A82A3C", g: "#5FD88A", G: "#2E8F5C", k: "#0B0C22", y: "#FFD24A", o: "#FF9A2E", O: "#B8541E", p: "#FF8AC8", P: "#B0407E", v: "#B07CFF", V: "#6A3FB8", t: "#4FE0D0", T: "#1E8A90", s: "#3C467E" };
  const POP = Object.fromEntries(Object.entries({
    zit: ["...wwwww..", "..wwwwwww.", "..wbbbbbw.", "..wbhbbbw.", "..wwbbbww.", "...wwwww..", "..ldwwdl..", ".llwrwwll.", ".llwwwwll.", "..wwwwwww.", "..ww...ww."],
    spring: ["l..wwwww..l", "ll.wwwww.ll", "ll.bbbbb.ll", ".lwbhbbbwl.", "..wwbbbww..", "...wwwww...", "...dwwwd...", "...wrwww...", "...wwwww...", "..ww...ww..", ".ww.....ww."],
    loop1: ["...wwwww...", "..wwwwwww..", "..wwbbbbb..", "..wwbhbbb..", "...wwwww...", "..ddwwww...", "..ddwrww...", "..ddwwww...", "...wwwww...", "...ww.ww...", "...ww..ww.."],
    loop2: ["...wwwww...", "..wwwwwww..", "..wwbbbbb..", "..wwbhbbb..", "...wwwww...", "..ddwwww...", "..ddwrww...", "..ddwwww...", "...wwwww...", "....www....", "...ww......"],
    kijk: [".y...y...y.", ".g...g...g.", "..g..g..g..", "..ggggggg..", ".ggggggggg.", ".gwkgggwkg.", ".ggggggggg.", ".gggGGGggg.", ".ggGgggGgg.", "..ggggggg..", "..GG...GG.."],
    juich: ["gy...y...yg", "gg...g...gg", ".g.g.g.g.g.", ".ggggggggg.", "..ggggggg..", "..kwgggkw..", "..ggggggg..", "..gGggGgg..", "...gGGgg...", "..gg...gg..", ".GG.....GG."],
  }).map(([k, r]) => [k, plaat(r, P8)]));
  // Een munt die ronddraait.
  function munt(S, x, y, f) {
    const br = [9, 7, 3, 7][((Math.floor(f) % 4) + 4) % 4], hg = 11, { zet } = S;
    for (let j = 0; j < hg; j++) {
      const e = Math.sqrt(1 - (((j + 0.5) / hg) * 2 - 1) ** 2), q = Math.max(1, Math.round((br * e) / 2)), Y = y - hg / 2 + j;
      zet(x - q, Y, q * 2 + 1, 1, "#7A3E08");
      if (q > 1) zet(x - q + 1, Y, q * 2 - 1, 1, j < 2 || j > hg - 3 ? "#D98A1E" : "#FFC83A");
      if (q > 2 && j > 1 && j < hg - 3) zet(x - q + 2, Y, 1, 1, "#FFF6C0"), br > 6 && j > 2 && j < hg - 4 && zet(x, Y, 1, 1, "#B8640E");
    }
  }
  const hexje = (q) => `#${q.map((k) => Math.round(klem(k, 0, 255)).toString(16).padStart(2, "0")).join("")}`;
  // Vijf tinten uit de kleur van een hemellichaam.
  const vijf = (p) => {
    if (p.soort === "zon") return p.maan ? ["#FFFFFF", "#DCE6FF", "#A8B6DE", "#6E7CAC", "#3E4A7A"] : ["#FFF6C8", "#FFD24A", "#FF9A2E", "#D9501E", "#8A2616"];
    const [l, k, d] = (p.tint || ["#CDEBFF", "#4E8FE0", "#0E2A66"]).map(rgbVan);
    return [mengrgb(l, [255, 255, 255], 0.45), mengrgb(l, k, 0.45), k, mengrgb(k, d, 0.55), d].map(hexje);
  };
  const UIT5 = ["#343A5E", "#2A2F4E", "#20243E", "#171A30", "#111325"];
  // Een hemellichaam als plaatje van blokjes, belicht vanaf de zon. Voor elke soort een eigen vorm.
  function lijfplaat(A, p, P, K) {
    const zon = A.lijven.find((q) => q.soort === "zon") || { x: 0, y: 0 }, r = Math.max(3, Math.round((p.r * { nevel: 1.25, ster: 0.62, satelliet: 0.62, zon: 1.05 }[p.soort] || p.r) / P)), d = Math.hypot(zon.x - p.x, zon.y - p.y) || 1, lx = (zon.x - p.x) / d, ly = (zon.y - p.y) / d, n = wolkenruis(7 + p.id.length), D = r * 2 + 1, [k, x] = doekje(D * 2 + 1, D * 2 + 1), m = D;
    const zet = (i, j, q) => {
      x.fillStyle = q;
      x.fillRect(m + i, m + j, 1, 1);
    };
    if (p.soort === "ster") {
      for (let i = -r - 1; i <= r + 1; i++) zet(i, 0, K[Math.abs(i) < 2 ? 0 : 1]), zet(0, i, K[Math.abs(i) < 2 ? 0 : 1]);
      for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) zet(i, j, K[2]);
      if (p.vorm === "komeet") for (let i = 2; i < r * 3; i++) zet(-i, -Math.round(i * 0.3), K[Math.min(4, 1 + Math.floor(i / r))]);
    } else if (p.soort === "satelliet" && p.vorm !== "supernova") {
      for (let i = -Math.round(r * 2); i <= r * 2; i++) zet(i, -Math.round(i * 0.2), i & 1 ? "#FFB25C" : "#FFE2A8");
      for (let j = -r; j <= r; j++) {
        const e = Math.round(Math.sqrt(r * r - j * j));
        for (let i = -e - 1; i <= e + 1; i++) zet(i, j, Math.abs(i) > e ? "#FF8A3C" : "#020208");
      }
    } else {
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
        const dx = i / (r + 0.3), dy = j / (r + 0.3), e = dx * dx + dy * dy;
        if (e > 1) continue;
        if (p.soort === "nevel" && n(i * 0.28, j * 0.28, 1e6, 3) + (1 - e) * 0.42 < 0.62) continue;
        const zz = Math.sqrt(1 - e);
        let v = p.soort === "zon" ? 0.25 + e * 2.4 : p.soort === "nevel" ? 0.5 + n(i * 0.3 + 9, j * 0.3, 1e6, 3) * 4.2 : p.vorm === "supernova" ? e * 4.4 : 3.6 - (dx * lx + dy * ly + zz * 0.5) * 3.4;
        if (p.soort === "planeet") v += { banden: Math.sin(dy * 9 + dx * 1.6) * 0.75, ring: Math.sin(dy * 9 + dx) * 0.7, wolken: (n(i * 0.33, j * 0.33, 1e6, 3) - 0.5) * 3, kraters: n(i * 0.5, j * 0.5, 1e6, 2) > 0.62 ? 1 : 0 }[p.vorm] ?? (n(i * 0.4, j * 0.4, 1e6, 2) - 0.5) * 2;
        zet(i, j, K[klem(Math.round(v + raster(i + 64, j + 64) * 0.9), 0, 4)]);
      }
      if (p.soort === "planeet" && p.vorm === "ring") for (let i = -Math.round(r * 1.8); i <= r * 1.8; i++) {
        const j = Math.round(-i * 0.32 + Math.sqrt(Math.max(0, 1 - (i / (r * 1.8)) ** 2)) * r * 0.34);
        zet(i, j, K[1]);
        if (Math.abs(i) > r) zet(i, Math.round(-i * 0.32 - Math.sqrt(Math.max(0, 1 - (i / (r * 1.8)) ** 2)) * r * 0.34), K[2]);
      }
    }
    return { k, m, r };
  }
  // Het hele sterrenbeeld in blokjes: teken(aan) krijgt per lichaam of het licht nog brandt.
  function pixelhemel(A, S) {
    const L = A.lijven.map((p) => ({ p, x: p.x / S.p, y: p.y / S.p, aan: lijfplaat(A, p, S.p, vijf(p)), uit: lijfplaat(A, p, S.p, UIT5) }));
    const sterren = Array.from({ length: Math.round((S.B * S.H) / 210) }, (_, i) => [Math.floor(husselen(i, 21) * S.B), Math.floor(husselen(i, 22) * S.H), husselen(i, 23), husselen(i, 24) * TAU]);
    return {
      L,
      ruimte(t, dicht = 0, kl = "#07081C", snel = 1) {
        S.zet(0, 0, S.B, S.H, kl);
        for (const [x, y, e, f] of sterren) {
          if (e < dicht * 0.62 || (e > 0.8 && Math.sin(t * 2.2 + f) < -0.55)) continue;
          S.stip((((x - Math.floor(t * (0.4 + e * 1.4) * snel)) % S.B) + S.B) % S.B, y, e > 0.93 ? "#FFFFFF" : e > 0.75 ? "#8B9AE0" : "#3C467E");
        }
      },
      lijnen(kl = "#4A5BA8") {
        for (const [a, b] of A.lijnen) S.lijn(a.x / S.p, a.y / S.p, b.x / S.p, b.y / S.p, kl, 3);
      },
      lijf(q, aan = true) {
        const v = aan ? q.aan : q.uit;
        S.b.drawImage(v.k, Math.round(q.x) - v.m, Math.round(q.y) - v.m);
      },
    };
  }
  // Trinity in blokjes: twee armen van licht die ronddraaien.
  function pixelstelsel(S, x, y, t, fel, maat = 1) {
    const K = ["#FFFFFF", "#FFE9A8", "#FFC83A", "#C89BFF", "#7F9CFF"];
    for (let i = 0; i < 74; i++) {
      const f = i / 74, r = 1 + f * (S.tel ? 10 : 13) * maat, a = (i % 2) * Math.PI + (r / maat) * 0.33 - t * 0.9;
      if (husselen(i, Math.floor(t * 3)) > 0.93) continue;
      S.stip(x + Math.cos(a) * r * 1.25, y + Math.sin(a) * r * 0.55 - Math.cos(a) * r * 0.3, K[Math.min(4, Math.max(0, Math.floor(f * 5 + (fel ? -1 : 0.4))))]);
    }
    S.zet(x - 1, y - 1, 3, 3, "#FFFFFF");
  }
  const VUURKL = ["#FFF6C0", "#FFE27A", "#FFC83A", "#FF9A2E", "#F0603C", "#D13A3A", "#9A2440"];
  const GOUDKL = ["#FFFDE8", "#FFF6C0", "#FFE27A", "#FFD24A", "#FFB52E", "#E88A1E", "#B8601A"];

  // ------------------------------------------------------------------ Game over
  // Een schip botst op een rotsblok, het beeld valt uiteen en de lichten gaan uit. Een echte knop zet alles weer aan;
  // drukt niemand, dan gooit Trinity na tien seconden zelf een munt in.
  const rotsen = (R, dpr, [lx, ly]) => Array.from({ length: 16 }, (_, f) => {
    const r = R * dpr, d = Math.ceil(r * 2.3), h = (f / 16) * TAU, v = wolkenruis(71), ca = Math.cos(h), sa = Math.sin(h);
    const hoogte = (x, y) => v(x * 2.4 + 9, y * 2.4 + 9, 1e6, 4) + 0.35 * v(x * 8 + 3, y * 8 + 3, 1e6, 2);
    return perPunt(d, d, (X, Y) => {
      const dx = (X - d / 2) / r, dy = (Y - d / 2) / r, x2 = dx * ca + dy * sa, y2 = -dx * sa + dy * ca, q = Math.hypot(dx, dy), rand = 0.7 + 0.34 * v((Math.atan2(y2, x2) / TAU + 0.5) * 7, 1.7, 7, 3), a = klem((rand - q) * r + 0.5);
      if (a <= 0) return null;
      const z = Math.sqrt(Math.max(0, 1 - (q / rand) ** 2)), h0 = hoogte(x2, y2), gx = (hoogte(x2 + 0.03, y2) - h0) * 16, gy = (hoogte(x2, y2 + 0.03) - h0) * 16;
      const nx = dx / rand - (gx * ca - gy * sa) * 0.55, ny = dy / rand - (gx * sa + gy * ca) * 0.55, nl = (nx * lx * 0.85 + ny * ly * 0.85 + z * 0.52) / Math.hypot(nx, ny, z), li = 0.04 + 1.25 * glad(klem((nl + 0.05) / 0.95)), al = 0.55 + 0.7 * h0;
      return [168 * li * al + 10 * (1 - z), 140 * li * al + 12 * (1 - z), 122 * li * al + 26 * (1 - z), 255 * a];
    });
  });
  SCENES.arcade_over = (w) => {
    const A = omgeving(w), S = Blokken(A), P = pixelhemel(A, S), { W, H: h, tel, T: TR, dpr } = A, { zet, stip, tekst, p, B, H: Hb } = S, s = w.s, c = A.c;
    const KLAP = 3.45, STOOR = 4.6, PIX = 5.55, TEL = PIX + 1.55, AUTO = TEL + 10, RING = 2.5;
    const mx = B / 2, titelS = Math.max(1, Math.min(4, Math.floor((B - (tel ? 6 : 26)) / 53))), hoogte = titelS * 7 + 28 + 26 + 22, yT = Math.max(24, Math.round((Hb - hoogte) * 0.36)), yG = yT + titelS * 7 + Math.round(Hb * 0.05), yK = yG + 28 + Math.round(Hb * 0.05), kb = 76, kh = 20, grond = Hb - 11, kx = Math.round(mx - kb / 2);
    const midden = [mx * p, (yG + 14) * p], ver = Math.hypot(Math.max(midden[0], W - midden[0]), Math.max(midden[1], h - midden[1])) + 60, knal = [W * 0.47, h * (tel ? 0.45 : 0.47)], RB = tel ? 24 : 30, blok = rotsen(RB, dpr, w.naarZon(...knal));
    const volgorde = [...P.L].sort((a, b) => a.x - b.x), uitOp = (i) => 0.25 + (i / Math.max(1, volgorde.length - 1)) * 1.1;
    const groei = (v) => ver * klem(v / RING) ** 1.35, straalOp = (d) => RING * (d / ver) ** (1 / 1.35), muntduur = () => (E.wie === "jij" ? 0.75 : 1.45);
    let foto = null, knop = null, weg = null;
    const E = { snel: true, duur: 1e9, alleenLichaam: true, tm: null, wie: null, nu: 0, weg: () => (weg ??= E.nu), klaar: () => knop?.weg() };
    const gooi = (wie) => {
      if (E.tm != null) return;
      E.tm = E.nu;
      E.wie = wie;
      knop?.weg();
      knop = null;
    };

    // Het verhaal vooraf speelt zich af in de gewone hemel.
    const vooraf = (t) => {
      const f = zacht(t, 0, 2.5), sx = tussen(-90, knal[0] - 26 * s, f), sy = knal[1] + Math.sin(t * 1.6) * 5, r = fase(t, 0.7, KLAP), rx = tussen(W + 70, knal[0] + 24, r ** 0.9), ry = tussen(h * 0.3, knal[1], r), na = Math.max(0, t - KLAP);
      w.zet(W * 0.74 + Math.sin(t) * 6, knal[1] + 58 * s + Math.sin(t * 1.7) * 5 + na * 26, "ufo", { hoek: Math.sin(t * 2) * 0.08 + (na ? Math.sin(t * 22) * 0.12 * Math.exp(-na * 2) : 0) });
      if (!na) {
        const k = blok[Math.floor(t * 7) % 16], d = RB * 2.3;
        w.c.drawImage(k, rx - d / 2, ry - d / 2, d, d);
        if (A.schieten) for (const t0 of [1.6, 2, 2.4, 2.8]) {
          const u = (t - t0) / 0.32, dx = tussen(W + 70, knal[0] + 24, fase(t0 + 0.32, 0.7, KLAP) ** 0.9) - RB;
          if (u > 0 && u < 1) w.schicht(tussen(sx + 40 * s, dx, u), tussen(sy, ry, u), 0, s * 1.1, "#FFA63D");
          if (w.eens(`ping${t0}`, t0 + 0.32)) w.vonk(dx, ry, { n: 7, kleur: ["#FFD27A", "#fff"], kracht: 60, leven: 0.5, maat: 1.8 });
        }
        w.zet(sx, sy, "shuttle", { schaal: 1.25, hoek: Math.cos(t * 1.6) * 0.03 - Math.max(0, t - 2.7) * 0.16 });
      }
      if (w.eens("klap", KLAP)) {
        w.knal(...knal, 1.5);
        w.vonk(...knal, { n: 26, kleur: ["#C9D5E8", "#E0693A", "#8C9AB6"], kracht: 130, leven: 1.7, maat: 4, hoekig: true });
      }
    };

    function knopje(druk, over, t) {
      const y = yK + (druk ? 2 : 0), vlak = over ? "#FFE27A" : "#FFC83A";
      zet(kx + 1, yK + 2, kb - 2, kh, "#0A0618");
      zet(kx, yK + 3, kb, kh - 2, "#0A0618");
      if (!druk) zet(kx + 2, yK + 5, kb - 4, kh - 4, "#8A3E10");
      zet(kx + 2, y + 1, kb - 4, kh - 5, vlak);
      zet(kx + 1, y + 2, kb - 2, kh - 7, vlak);
      zet(kx + 2, y + 1, kb - 4, 1, "#FFF6C0");
      zet(kx + 2, y + kh - 5, kb - 4, 1, "#D9801E");
      const gl = ((t * 46) % 150) - 14;
      for (let j = 0; j < kh - 6; j++) for (let i = 0; i < 5; i++) {
        const X = gl + i - Math.floor(j / 2);
        if (X > 1 && X < kb - 3) zet(kx + X, y + 2 + j, 1, 1, i === 2 ? "#FFFFFF" : "#FFF0A8");
      }
      munt(S, kx + 11, y + 8, t * 5);
      letters(zet, "CONTINUE", kx + 21, y + 5, 1, "#4A1C06");
    }
    // t: seconden sinds de wereld in blokjes viel, tm: seconden sinds de munt.
    function wereld(t, tm) {
      P.ruimte(t, klem((t - 0.2) / 1.2));
      const op = new Map(volgorde.map((q, i) => [q.p.id, t - uitOp(i)]));
      for (const [a, b] of A.lijnen) S.lijn(a.x / p, a.y / p, b.x / p, b.y / p, op.get(a.id) < 0 ? "#6F84D8" : "#1D2140", 3);
      for (const q of volgorde) {
        const u = op.get(q.p.id), r = q.p.r / p;
        P.lijf(q, u < 0 || (u < 0.16 && u > 0.08));
        if (u > 0 && u < 0.5) for (let j = 0; j < 6; j++) stip(q.x + Math.cos(j * 1.05) * (r + u * 16), q.y + Math.sin(j * 1.05) * (r + u * 16), u < 0.25 ? "#FFF3B0" : "#8A5A3C");
      }
      pixelstelsel(S, TR.x / p, TR.y / p, t, tm != null);
      // De maanbodem, met de twee die het zagen gebeuren.
      for (let x = 0; x < B; x++) {
        const y = grond + Math.round(Math.sin(x * 0.07) * 1.6 + Math.sin(x * 0.19 + 2) * 0.9);
        zet(x, y, 1, Hb - y, "#1C2042");
        stip(x, y, "#4A5490");
        if (husselen(x, 5) > 0.6) stip(x, y + 2 + Math.floor(husselen(x, 6) * 7), "#2A3060");
      }
      const blij = tm != null && tm > 0.35, spring = (i) => (blij ? Math.round(Math.abs(Math.sin(tm * 7 + i)) * 7) : 0), px = Math.round(B * (tel ? 0.09 : 0.2));
      S.plaat(blij ? POP.spring : POP.zit, px, grond - 10 - spring(0));
      S.plaat(blij ? POP.juich : POP.kijk, px + 14, grond - 10 - spring(1));
      if (!blij && t > 2.4 && t % 3.4 < 1.1) letters(zet, "...", px + 10, grond - 22, 1, "#8B9AE0");
      // De stand. De hoogste score is natuurlijk van Trinity.
      if (t > 0.5) {
        tekst("SCORE", 5, 4, 1, "#F0603C");
        tekst("004210", 5, 13, 1, "#F4F7FF");
        tekst("TRINITY", B - 5 - breed("TRINITY"), 4, 1, "#FFC83A");
        tekst("999999", B - 5 - breed("999999"), 13, 1, "#F4F7FF");
      }
      const TI = "GAME OVER";
      if (tm == null || tm < 0.2) [...TI].forEach((l, i) => {
        const u = (t - 0.35 - i * 0.075) / 0.5;
        if (u <= 0 || l === " ") return;
        const val = u >= 1 ? 0 : u < 0.6 ? (1 - (u / 0.6) ** 2) * -(yT + 24) : -Math.sin(((u - 0.6) / 0.4) * Math.PI) * 5;
        tekst(l, mx - breed(TI, titelS) / 2 + i * 6 * titelS, yT + val, titelS, (j) => VUURKL[j]);
      });
      const teller = t - (TEL - PIX);
      if (tm == null && teller >= 0) {
        const n = Math.max(0, 10 - Math.floor(teller)), laatst = n <= 3, S2 = teller % 1 < 0.09 ? 5 : 4;
        tekst(n, mx - breed(n, S2) / 2, yG + 14 - S2 * 3.5, S2, (j) => (laatst ? ["#FFD0B0", "#FF9A7A", "#FF6A4A", "#F0403C", "#D12A3A", "#A81C3A", "#7A1236"] : ["#FFFFFF", "#E8F4FF", "#C0E4FF", "#8FCBFF", "#5FA8F4", "#3F80DC", "#2C5CB8"])[j]);
        knopje(knop?.druk, knop?.over, t);
        for (let i = 0; i < 10; i++) zet(mx - 30 + i * 6, yK + kh + 5, 5, 3, i < 10 - teller ? (laatst ? "#F0603C" : "#5FD88A") : "#20243E");
      }
      if (tm == null) return;
      if (E.wie === "jij" && tm < 0.16) knopje(true, true, t);
      // De gleuf waar de munt in valt.
      const g = yG - 1, erin = tm > muntduur();
      zet(mx - 17, g + 1, 35, 30, "#0A0618");
      zet(mx - 16, g + 2, 33, 28, "#8C97C0");
      zet(mx - 15, g + 3, 32, 27, "#343A5E");
      zet(mx - 15, g + 3, 31, 26, "#59648E");
      for (const [X, Y] of [[-13, 5], [12, 5], [-13, 25], [12, 25]]) zet(mx + X, g + Y, 2, 2, "#BFC9E6"), stip(mx + X + 1, g + Y + 1, "#343A5E");
      zet(mx - 6, g + 5, 13, 21, "#2A3052");
      zet(mx - 1, g + 7, 3, 17, "#05040E");
      zet(mx + 2, g + 7, 1, 17, "#8C97C0");
      for (const X of [-12, 10]) zet(mx + X, g + 14, 3, 3, erin ? "#8CFFB0" : "#D13A3A");
      const u = tm / muntduur();
      if (u >= 1) {
        const e = tm - muntduur();
        for (let i = 0; i < 22; i++) {
          const a = i * 0.286, r = 9 + e * 74 * (0.5 + husselen(i, 9));
          stip(mx + Math.cos(a) * r, yG + 14 + Math.sin(a) * r, e < 0.25 ? "#FFFFFF" : "#FFC83A");
        }
      } else if (E.wie === "jij") munt(S, mx, tussen(-8, yG + 14, u ** 1.7), tm * 14);
      else {
        // Trinity gooit hem met een boog uit haar hoek.
        const op2 = (o) => [tussen(TR.x / p, mx, o), tussen(TR.y / p, yG + 14, o) - Math.sin(o * Math.PI) * Hb * 0.34];
        for (let i = 1; i < 16; i++) if (u - i * 0.022 > 0) {
          const [X, Y] = op2(glad(u - i * 0.022));
          stip(X + (husselen(i, 3) - 0.5) * 5, Y + (husselen(i, 4) - 0.5) * 5, i < 5 ? "#FFF6C0" : i < 10 ? "#FFC83A" : "#C86A1E");
        }
        munt(S, ...op2(glad(u)), tm * 14);
      }
      const zs = titelS > 2 ? 2 : 1;
      if (tm > 0.3) [V(E.wie === "jij" ? "JIJ REDT" : "TRINITY REDT"), V("HET HEELAL!")].forEach((q, i) => S.midden(q, yT - 2 + i * (zs > 1 ? 18 : 11), zs, (j) => VUURKL[Math.min(4, j)]));
    }
    // De gouden ring: erbinnen staat je hemel er weer zoals hij was.
    function goud(v) {
      const r = groei(v), u = klem(v / RING), [x, y] = midden;
      optellen(c, () => {
        c.save();
        c.translate(x, y);
        for (let i = 0; i < 18; i++) {
          const a = (i / 18) * TAU + v * 0.22 + husselen(i, 1) * 0.2, L = r * (0.72 + husselen(i, 2) * 0.28) + 1, b2 = 0.018 + husselen(i, 3) * 0.05, g = c.createRadialGradient(0, 0, 0, 0, 0, L);
          g.addColorStop(0, `rgba(255,232,170,${0.34 * (1 - u)})`);
          g.addColorStop(1, "rgba(255,190,90,0)");
          c.fillStyle = g;
          c.beginPath();
          c.moveTo(0, 0);
          c.arc(0, 0, L, a - b2, a + b2);
          c.fill();
        }
        c.restore();
        lichtvlek(c, x, y, 190 * (1 + v * 0.4), "255,214,130", 0.95 * (1 - u) ** 0.8);
        const al = klem((1 - u) * 4);
        for (const [b2, a, k] of [[46, 0.1, "255,154,46"], [22, 0.2, "255,184,74"], [9, 0.45, "255,217,138"], [2.4, 1, "255,251,234"]]) {
          c.strokeStyle = `rgba(${k},${a * al})`;
          c.lineWidth = b2;
          c.beginPath();
          c.arc(x, y, r, 0, TAU);
          c.stroke();
        }
        for (let i = 0; i < 70; i++) {
          const a = husselen(i, 11) * TAU + v * (husselen(i, 12) - 0.5), q = r - husselen(i, 13) ** 2 * 90 * klem(v * 2);
          if (q > 4) lichtvlek(c, x + Math.cos(a) * q, y + Math.sin(a) * q, 3 + husselen(i, 14) * 8, "255,222,150", al * (0.4 + 0.6 * Math.abs(Math.sin(v * 9 + i))));
        }
      });
    }
    const naderhand = (v, t) => {
      for (const q of A.lijven) {
        const na = v - straalOp(Math.hypot(q.x - midden[0], q.y - midden[1])), l = na > 0 ? Math.min(1, na * 5) * Math.exp(-na * 1.1) : 0;
        if (l > 0.01) w.duw(q, { licht: 1 + l * 1.1, schaal: 1 + l * 0.18 });
      }
      const e = Math.max(0, v - 0.2), pad = (k) => [midden[0] + W * (0.02 * k + 0.021 * k * k) + Math.sin(k * 1.5) * W * 0.1, midden[1] + Math.sin(k * 1.15) * h * 0.12], [x, y] = pad(e), [x2, y2] = pad(e + 0.05);
      w.zet(W + 90 - zacht(v, 1.2, 3.8) * W * 0.32 + Math.max(0, v - 5) ** 2 * 60, midden[1] + 40 + Math.sin(t * 1.7) * 6, "ufo", { hoek: Math.sin(t * 2.6) * 0.16 });
      w.zet(x, y, "shuttle", { schaal: 1.25 * Math.max(0.01, zacht(v, 0.15, 0.95)), hoek: Math.atan2(y2 - y, x2 - x) * 0.75 });
    };

    E.scherm = S;
    E.teken = (t) => {
      E.nu = t;
      const pix = t >= PIX, open = E.tm == null && t >= TEL && t < AUTO;
      if (weg != null) {
        const u = 1 - (t - weg) / 0.45;
        if (u <= 0) return w.stop();
        w.dicht = false;
        if (weg < STOOR || E.los) return void (c.globalAlpha = 1);
        return haperen(A, u * (weg < PIX ? 0.5 : 1), foto, E, t);
      }
      if (t < STOOR) return vooraf(t);
      if (!foto) {
        // Wat er nog aan rook hangt, gaat mee de pixels in.
        foto = w.foto(0.5);
        foto.getContext("2d").setTransform(1, 0, 0, 1, 0, 0);
        foto.getContext("2d").drawImage(c.canvas, 0, 0, foto.width, foto.height);
        w.vonken = [];
        w.knallen = [];
      }
      if (!pix) {
        wereld(0.02 + (t - STOOR) * 0.2, null);
        return haperen(A, (t - STOOR) / (PIX - STOOR), foto, E, t);
      }
      if (open && !knop) knop = w.knop({ x: kx * p, y: yK * p, b: kb * p, h: (kh + 2) * p, tekst: "Continue", klik: () => gooi("jij") });
      if (E.tm == null && t >= AUTO) gooi("trinity");
      const ring = E.tm == null ? -1 : t - E.tm - muntduur() - 0.18;
      w.dicht = ring < 0;
      if (ring < RING) {
        wereld(t - PIX, E.tm == null ? null : t - E.tm);
        S.toon();
      }
      if (ring < 0) return;
      E.los = true;
      if (ring < RING) {
        c.globalCompositeOperation = "destination-out";
        c.fillStyle = "#000";
        c.beginPath();
        c.arc(...midden, groei(ring), 0, TAU);
        c.fill();
        c.globalCompositeOperation = "source-over";
      }
      naderhand(ring, t);
      if (ring < RING) goud(ring);
      if (ring > RING + 4.4) w.stop();
    };
    return E;
  };

  // ------------------------------------------------------------------ neon: gloeiende lijnen op een donkere buis
  const NL = {
    A: "06,02,20,42,46;04,44", B: "00,30,41,42,33,03;33,44,45,36,06,00", C: "40,00,06,46", D: "00,20,42,44,26,06,00", E: "40,00,06,46;03,33", F: "40,00,06;03,33", G: "42,40,00,06,46,44,24", H: "00,06;40,46;03,43", I: "00,40;20,26;06,46", J: "40,46,26,04",
    K: "00,06;40,03,46", L: "00,06,46", M: "06,00,22,40,46", N: "06,00,46,40", O: "00,40,46,06,00", P: "06,00,40,43,03", Q: "00,40,44,26,06,00;24,46", R: "06,00,40,43,03;13,46", S: "40,00,03,43,46,06", T: "00,40;20,26", U: "00,06,46,40", V: "00,26,40",
    W: "00,06,24,46,40", X: "00,46;40,06", Y: "00,22,40;22,26", Z: "00,40,06,46", 0: "00,40,46,06,00;40,06", 1: "11,20,26", 2: "00,40,43,03,06,46", 3: "00,40,46,06;03,43", 4: "00,03,43;40,46", 5: "40,00,03,43,46,06", 6: "00,06,46,43,03", 7: "00,40,46",
    8: "00,40,46,06,00;03,43", 9: "46,40,00,03,43", "!": "20,24;26,26", "?": "01,00,40,43,23,24;26,26", ".": "26,26", ",": "25,17", "-": "03,43", "+": "03,43;21,25", ":": "21,21;25,25", "/": "06,40", "%": "06,40;00,11;35,46", "'": "20,22", "…": "06,06;26,26;46,46", É: "40,00,06,46;03,33;1-,3~",
  };
  const _nl = {};
  const nletter = (l) => (_nl[l] ??= (NL[l] || "").split(";").filter(Boolean).map((d) => d.split(",").map(([x, y]) => [+x, y === "-" ? -1.1 : y === "~" ? -2.4 : +y])));
  function Neon(A) {
    // Gloed is zacht: op een heel groot of heel scherp scherm hoeft het doek niet mee te groeien.
    const { W, H: h, c } = A, dpr = Math.min(A.dpr, 1500 / Math.max(W, h)), [k, n] = doekje(W * dpr, h * dpr), lagen = {};
    n.fillStyle = "#03040C";
    n.fillRect(0, 0, k.width, k.height);
    const trek = (q, kleur, p, f, dik) => {
      q.lineJoin = q.lineCap = "round";
      for (const [b, al] of [[8, 0.09], [4.4, 0.18], [2, 0.6]]) {
        q.strokeStyle = kleur;
        q.globalAlpha = al * f;
        q.lineWidth = b * dik;
        q.stroke(p);
      }
      q.strokeStyle = "#FFFFFF";
      q.globalAlpha = 0.82 * f;
      q.lineWidth = 0.85 * dik;
      q.stroke(p);
      q.globalAlpha = 1;
    };
    // Een lijn door punten. dicht: terug naar het begin.
    const lijnpad = (P, dicht) => {
      const p = new Path2D();
      P.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
      if (dicht) p.closePath();
      if (P.length === 1 || (P.length === 2 && P[0][0] === P[1][0] && P[0][1] === P[1][1])) p.lineTo(P[0][0] + 0.01, P[0][1]);
      return p;
    };
    const N = {
      n, lijnpad, trek,
      // Een nieuw beeld: wat er stond dooft langzaam uit, zoals op een oude buis.
      begin(dt) {
        n.setTransform(1, 0, 0, 1, 0, 0);
        n.globalCompositeOperation = "source-over";
        n.globalAlpha = 1;
        n.fillStyle = `rgba(3,4,12,${dt ? klem(1 - Math.exp(-dt * 13), 0.06, 0.9) : 1})`;
        n.fillRect(0, 0, k.width, k.height);
        n.setTransform(dpr, 0, 0, dpr, 0, 0);
        n.globalCompositeOperation = "lighten";
      },
      pad: (p, kleur, f = 1, dik = 1) => trek(n, kleur, p, f, dik),
      lijn: (P, kleur, f = 1, dik = 1, dicht = false) => trek(n, kleur, lijnpad(P, dicht), f, dik),
      vorm: (P, kleur, f = 1, dik = 1) => trek(n, kleur, lijnpad(P, true), f, dik),
      // Punten van een vorm, gedraaid en verplaatst.
      op: (P, x, y, hoek = 0, S = 1) => P.map(([a, b]) => [x + (a * Math.cos(hoek) - b * Math.sin(hoek)) * S, y + (a * Math.sin(hoek) + b * Math.cos(hoek)) * S]),
      kring(x, y, r, kleur, f = 1, dik = 1, r2 = r, hoek = 0, van = 0, tot = TAU) {
        const p = new Path2D();
        p.ellipse(x, y, Math.max(0, r), Math.max(0, r2), hoek, van, tot);
        trek(n, kleur, p, f, dik);
      },
      breed: (t, S) => ([...String(t)].length * 6 - 2) * S,
      // S: hoeveel schermpunten één stap van de letter is (een letter is vier breed en zes hoog).
      tekst(t, x, y, S, kleur, f = 1, plek = "midden") {
        const s = String(t), b = N.breed(s, S), x0 = plek === "midden" ? x - b / 2 : plek === "rechts" ? x - b : x, p = new Path2D();
        [...s].forEach((l, i) => nletter(l).forEach((L) => L.forEach(([a, q], j) => {
          const X = x0 + (i * 6 + a) * S, Y = y + q * S;
          if (j) p.lineTo(X, Y);
          else p.moveTo(X, Y);
          if (L.length === 2 && L[0][0] === L[1][0] && L[0][1] === L[1][1] && j) p.lineTo(X + 0.6 * S, Y);
        })));
        trek(n, kleur, p, f, klem(S / 2.6, 0.75, 1.5));
      },
      // Een roep die opstijgt en uitdooft.
      roep: (t, x, y, S, kleur, u, duur = 1.8) => u > 0 && u < duur && N.tekst(V(t), klem(x, N.breed(V(t), S) / 2 + 8, W - N.breed(V(t), S) / 2 - 8), y - u * 12, S, kleur, 1 - (u / duur) ** 3),
      gloed: (x, y, r, kleur, f = 1) => lichtvlek(n, x, y, r, rgbVan(kleur).join(), f),
      // Een laag die niet elk beeld opnieuw hoeft: teken(q) krijgt het doek van die laag.
      laag(naam, t, f, teken) {
        const L = (lagen[naam] ??= { d: doekje(W * dpr, h * dpr) }), [ak, a] = L.d;
        if (L.t === undefined || t - L.t > 0.09 || t < L.t) {
          L.t = t;
          a.setTransform(1, 0, 0, 1, 0, 0);
          a.clearRect(0, 0, ak.width, ak.height);
          a.setTransform(dpr, 0, 0, dpr, 0, 0);
          a.globalCompositeOperation = "lighter";
          teken(a);
        }
        n.setTransform(1, 0, 0, 1, 0, 0);
        n.globalAlpha = f;
        n.drawImage(ak, 0, 0);
        n.globalAlpha = 1;
        n.setTransform(dpr, 0, 0, dpr, 0, 0);
      },
      // Het sterrenbeeld als draadmodel, op de achtergrond.
      hemel(t, f = 0.5, verberg = []) {
        N.laag("hemel", t, f, (a) => {
          a.setLineDash([2, 7]);
          for (const [p, q] of A.lijnen) trek(a, "#5A6CFF", lijnpad([[p.x, p.y], [q.x, q.y]]), 0.45, 0.8);
          a.setLineDash([]);
          for (const p of A.lijven) if (!verberg.includes(p.id)) draadlijf(a, trek, p, t);
          draadstelsel(a, trek, A.T.x, A.T.y, t, A.tel ? 0.7 : 1);
        });
      },
      toon() {
        recht(A);
        c.drawImage(k, 0, 0, W, h);
        // Donkere hoeken en een zweem van beeldlijnen.
        const g = c.createRadialGradient(W / 2, h / 2, Math.min(W, h) * 0.35, W / 2, h / 2, Math.hypot(W, h) * 0.56);
        g.addColorStop(0, "rgba(0,0,8,0)");
        g.addColorStop(1, "rgba(0,0,8,.6)");
        c.fillStyle = g;
        c.fillRect(0, 0, W, h);
        c.fillStyle = "rgba(0,0,8,.16)";
        for (let y = 0; y < h; y += 3) c.fillRect(0, y, W, 1);
      },
    };
    return N;
  }
  const neonkleur = (p) => {
    const [r, g, b] = rgbVan(p.soort === "zon" ? (p.maan ? "#A8C4FF" : "#FFB02E") : (p.tint || ["", "#6FB8FF"])[1]), m = Math.max(r, g, b) / 255, w = Math.min(r, g, b);
    return `rgb(${[r, g, b].map((q) => Math.round(klem(((q - w * 0.55) / m) * 1.25, 30, 255))).join()})`;
  };
  function draadlijf(q, trek, p, t) {
    const kl = neonkleur(p), { x, y, r } = p, pad = new Path2D();
    if (p.soort === "planeet") {
      pad.arc(x, y, r, 0, TAU);
      for (const f of [-0.5, 0, 0.5]) {
        const b = r * Math.sqrt(1 - f * f);
        pad.moveTo(x + b, y + f * r);
        pad.ellipse(x, y + f * r, b, b * 0.2, 0, 0, Math.PI);
      }
      for (let i = 0; i < 4; i++) {
        const a = Math.cos(((i / 4) * Math.PI + t * 0.5) % Math.PI);
        pad.moveTo(x, y - r);
        pad.ellipse(x, y, Math.abs(a) * r, r, 0, -Math.PI / 2, Math.PI / 2, a < 0);
      }
      if (p.vorm === "ring") pad.moveTo(x + r * 1.75, y - r * 0.6), pad.ellipse(x, y, r * 1.85, r * 0.42, -0.34, 0, TAU);
    } else if (p.soort === "zon") {
      pad.arc(x, y, r * 0.8, 0, TAU);
      for (let i = 0; i < 14; i++) {
        const h = (i / 14) * TAU + t * 0.12, l = r * (1.25 + 0.16 * Math.sin(t * 3 + i * 2));
        pad.moveTo(x + Math.cos(h) * r, y + Math.sin(h) * r);
        pad.lineTo(x + Math.cos(h) * l, y + Math.sin(h) * l);
      }
    } else if (p.soort === "nevel") {
      for (let i = 0; i <= 90; i++) {
        const h = (i / 90) * TAU, X = x + Math.sin(h * 3 + t * 0.3) * r * 1.35 * (0.7 + 0.3 * Math.sin(h * 5)), Y = y + Math.sin(h * 4 + 0.7) * r * 0.75;
        if (i) pad.lineTo(X, Y);
        else pad.moveTo(X, Y);
      }
    } else if (p.soort === "ster") {
      const l = r * (0.75 + 0.2 * Math.sin(t * 3 + p.x));
      for (const [a, b] of [[l, 0], [0, l], [l * 0.45, l * 0.45], [l * 0.45, -l * 0.45]]) pad.moveTo(x - a, y - b), pad.lineTo(x + a, y + b);
    } else if (p.vorm === "supernova") {
      for (let i = 0; i < 16; i++) {
        const h = (i / 16) * TAU + t * 0.2, l = r * (i % 2 ? 1.15 : 0.7);
        if (i) pad.lineTo(x + Math.cos(h) * l, y + Math.sin(h) * l);
        else pad.moveTo(x + Math.cos(h) * l, y + Math.sin(h) * l);
      }
      pad.closePath();
    } else {
      pad.arc(x, y, r * 0.5, 0, TAU);
      for (const f of [0.95, 1.25, 1.6]) pad.moveTo(x + r * f, y), pad.ellipse(x, y, r * f, r * f * 0.27, -0.2, 0, TAU);
    }
    trek(q, kl, pad, 0.95, 0.9);
  }
  function draadstelsel(q, trek, x, y, t, S = 1) {
    for (const k of [0, 1]) {
      const pad = new Path2D();
      for (let i = 0; i <= 46; i++) {
        const r = 4 + i * 1.5 * S, h = k * Math.PI + i * 0.13 - t * 0.5, X = Math.cos(h) * r, Y = Math.sin(h) * r * 0.48;
        const px = x + X * 0.95 + Y * 0.31, py = y - X * 0.31 + Y * 0.95;
        if (i) pad.lineTo(px, py);
        else pad.moveTo(px, py);
      }
      trek(q, "#FFC24A", pad, 0.95, 0.9);
    }
  }
  // Splinters: korte lijntjes die wegtuimelen.
  const splinters = (N) => {
    let L = [];
    return {
      erbij(x, y, n, kleur, v = 70, l = 9) {
        for (let i = 0; i < n; i++) {
          const h = Math.random() * TAU, s = v * (0.3 + Math.random());
          L.push({ x, y, vx: Math.cos(h) * s, vy: Math.sin(h) * s, h: Math.random() * TAU, w: (Math.random() - 0.5) * 12, l: l * (0.4 + Math.random()), t: 0, d: 0.5 + Math.random() * 0.9, kleur });
        }
      },
      teken(dt) {
        for (const q of L) {
          q.t += dt;
          q.x += q.vx * dt;
          q.y += q.vy * dt;
          q.h += q.w * dt;
          const a = Math.cos(q.h) * q.l, b = Math.sin(q.h) * q.l;
          N.lijn([[q.x - a, q.y - b], [q.x + a, q.y + b]], q.kleur, klem(1 - q.t / q.d), 0.8);
        }
        L = L.filter((q) => q.t < q.d);
      },
    };
  };

  // ---- Rotsenveld: steeds kleinere stukken, tot de laatste rots bewoond blijkt
  scene("arcade_rotsen", "neon", (A) => {
    const N = Neon(A), { W, H: h, tel } = A, S = tel ? 0.8 : 1, spat = splinters(N), EIND = 17.5, DUUR = 29;
    const steen = (x, y, niv, r = [0, 13, 25, 46][niv] * S) => {
      const a = Math.random() * TAU, v = (26 + (3 - niv) * 24) * S;
      return { x, y, niv, r, vx: Math.cos(a) * v, vy: Math.sin(a) * v, h: 0, w: (Math.random() - 0.5) * 1.6, P: Array.from({ length: 12 }, (_, i) => [Math.cos((i / 12) * TAU) * (0.74 + Math.random() * 0.34), Math.sin((i / 12) * TAU) * (0.74 + Math.random() * 0.34)]) };
    };
    let rotsen2 = Array.from({ length: tel ? 3 : 5 }, (_, i) => steen(i % 2 ? W * 0.9 : W * 0.1, h * (0.15 + i * 0.22), 3)), schoten = [], punten = 0;
    const schip = { x: W / 2, y: h * 0.52, vx: 0, vy: 0, h: -Math.PI / 2, koel: 0, gas: 0, weg: 0, levens: 3 }, SCHIP = [[15, 0], [-9, -9], [-5, 0], [-9, 9]], roepen = [];
    let huis = null, bad = null;
    const om = (q) => {
      q.x = ((q.x + 40) % (W + 80) + W + 80) % (W + 80) - 40;
      q.y = ((q.y + 40) % (h + 80) + h + 80) % (h + 80) - 40;
    };
    const roep = (t, q, x, y, kl = "#FFF04A", s2 = 2.4) => roepen.push({ t, q, x, y, kl, s2 });
    const richt = (hoek, dt, snel = 5) => {
      const d = Math.atan2(Math.sin(hoek - schip.h), Math.cos(hoek - schip.h));
      schip.h += klem(d, -snel * dt, snel * dt);
      return Math.abs(d);
    };
    const vuur = (t, n = 1) => {
      if (schip.koel > t) return;
      schip.koel = t + 0.17;
      for (let i = 0; i < n; i++) {
        const a = schip.h + (i - (n - 1) / 2) * 0.13;
        schoten.push({ x: schip.x + Math.cos(a) * 16, y: schip.y + Math.sin(a) * 16, vx: Math.cos(a) * 430 * S, vy: Math.sin(a) * 430 * S, t: 0 });
      }
    };
    const HUIS = (r) => ({ x: W + 90, y: h * 0.45, r, h: 0, P: Array.from({ length: 18 }, (_, i) => [Math.cos((i / 18) * TAU) * (0.82 + husselen(i, 5) * 0.24), Math.sin((i / 18) * TAU) * (0.82 + husselen(i, 6) * 0.24)]), raak: 0 });
    return {
      duur: DUUR,
      teken(t, dt) {
        if (dt) {
          for (const q of rotsen2) {
            q.x += q.vx * dt;
            q.y += q.vy * dt;
            q.h += q.w * dt;
            om(q);
          }
          for (const q of schoten) {
            q.x += q.vx * dt;
            q.y += q.vy * dt;
            q.t += dt;
          }
          schoten = schoten.filter((q) => q.t < 0.95 && q.x > -20 && q.y > -20 && q.x < W + 20 && q.y < h + 20);
          // De stuurautomaat: mikken waar de rots straks is, en opzij als er een te dichtbij komt.
          schip.gas = 0;
          const dichtst = rotsen2.map((q) => [Math.hypot(q.x - schip.x, q.y - schip.y) - q.r, q]).sort((a, b) => a[0] - b[0])[0];
          if (dichtst && t < EIND) {
            const [d, q] = dichtst, tt = d / (430 * S), a = Math.atan2(q.y + q.vy * tt - schip.y, q.x + q.vx * tt - schip.x);
            if (richt(a, dt, 6.5) < 0.09) vuur(t, t > 12 ? 3 : 1);
            if (d < 62 * S) {
              const u = Math.atan2(schip.y - q.y, schip.x - q.x);
              schip.vx += Math.cos(u) * 260 * dt;
              schip.vy += Math.sin(u) * 260 * dt;
              schip.gas = 1;
            } else {
              schip.vx += (W / 2 - schip.x) * 0.5 * dt;
              schip.vy += (h * 0.52 - schip.y) * 0.5 * dt;
            }
          }
          schip.vx *= 1 - dt * 0.7;
          schip.vy *= 1 - dt * 0.7;
          schip.x += schip.vx * dt;
          schip.y += schip.vy * dt;
          if (t < EIND) om(schip);
          const breek = (q) => {
            punten += [0, 100, 50, 20][q.niv];
            spat.erbij(q.x, q.y, 6 + q.niv * 4, "#FF9A3C", 60 + q.niv * 25, 4 + q.niv * 4);
            rotsen2 = rotsen2.filter((k) => k !== q);
            if (q.niv > 1) rotsen2.push(steen(q.x, q.y, q.niv - 1), steen(q.x, q.y, q.niv - 1));
          };
          for (const s of schoten) {
            const q = rotsen2.find((k) => Math.hypot(k.x - s.x, k.y - s.y) < k.r + 4);
            if (q) (s.t = 9), breek(q);
          }
          const klap = schip.weg < t && rotsen2.find((k) => Math.hypot(k.x - schip.x, k.y - schip.y) < k.r * 0.8 + 8);
          if (klap && t < EIND) {
            spat.erbij(schip.x, schip.y, 16, "#38FFE1", 120, 9);
            schip.weg = t + 1.6;
            schip.levens = Math.max(1, schip.levens - 1);
            roep(t, "OEPS", schip.x, schip.y - 24, "#38FFE1");
            Object.assign(schip, { x: W / 2, y: h * 0.52, vx: 0, vy: 0 });
          }
          // Wat er tegen het einde nog zweeft, gaat er in één ronde aan.
          if (t > EIND - 1.6 && rotsen2.length && Math.random() < dt * 9) breek(rotsen2[0]);
          if (t > EIND) {
            rotsen2 = [];
            huis ??= HUIS(tel ? 62 : 86);
            if (!bad) {
              huis.x = tussen(W + 100, W * 0.66, zacht(t, EIND, EIND + 2.6));
              huis.h += dt * 0.05;
              schip.vx += (W * 0.26 - schip.x) * 2.4 * dt - schip.vx * 1.6 * dt;
              schip.vy += (h * 0.5 - schip.y) * 2.4 * dt - schip.vy * 1.6 * dt;
              const raak = richt(Math.atan2(huis.y - schip.y, huis.x - schip.x), dt, 4) < 0.1;
              if (raak && t > EIND + 3) vuur(t, 1);
              for (const s of schoten) if (Math.hypot(huis.x - s.x, huis.y - s.y) < huis.r) {
                s.t = 9;
                huis.raak++;
                spat.erbij(s.x, s.y, 7, "#FF9A3C", 90, 7);
              }
              if (huis.raak >= 7) {
                spat.erbij(huis.x, huis.y, 60, "#FF9A3C", 190, 20);
                spat.erbij(huis.x, huis.y, 26, "#FFF04A", 140, 9);
                bad = { t, x: huis.x, y: huis.y };
                punten += 5000;
                schoten = [];
                roep(t + 0.9, "HÉ!", huis.x, huis.y - 66, "#6BFF9A", 4);
                roep(t + 2.4, "IK WOONDE DAAR!", huis.x, huis.y - 66, "#6BFF9A", 2.5);
                roep(t + 4, "EH… SORRY?", schip.x + 20, schip.y - 34, "#38FFE1", 2.4);
              }
            } else if (t > bad.t + 5.4) {
              richt(Math.PI, dt, 6);
              schip.vx -= 420 * dt;
              schip.gas = 1;
            }
          }
        }
        N.begin(dt);
        N.hemel(t, 0.32);
        for (const q of rotsen2) N.vorm(N.op(q.P, q.x, q.y, q.h, q.r), "#FF9A3C");
        for (const q of schoten) N.lijn([[q.x - q.vx * 0.02, q.y - q.vy * 0.02], [q.x, q.y]], "#FFF04A", 1, 1.2), N.gloed(q.x, q.y, 14, "#FFF04A", 0.5);
        if (huis && !bad) {
          // Een rots met een deur, twee ramen, een schoorsteen en een brievenbus.
          const f = (P) => N.op(P, huis.x, huis.y, huis.h, huis.r);
          N.vorm(f(huis.P), "#FF9A3C", 1, 1.2);
          for (const x of [-0.42, 0.18]) N.vorm(f([[x, -0.28], [x + 0.26, -0.28], [x + 0.26, -0.02], [x, -0.02]]), "#FFF04A", 0.9), N.lijn(f([[x + 0.13, -0.28], [x + 0.13, -0.02]]), "#FFF04A", 0.6), N.gloed(...f([[x + 0.13, -0.15]])[0], huis.r * 0.4, "#FFF04A", 0.35);
          N.lijn(f([[-0.12, 0.72], [-0.12, 0.22], [0.12, 0.22], [0.12, 0.72]]), "#FF4FA3", 0.9);
          N.lijn(f([[0.44, -0.78], [0.44, -1.12], [0.62, -1.12], [0.62, -0.68]]), "#FF9A3C");
          for (let i = 0; i < 3; i++) {
            const u = (t * 0.5 + i / 3) % 1;
            N.kring(...f([[0.53 + u * 0.2, -1.2 - u * 0.5]])[0], huis.r * (0.05 + u * 0.09), "#9AA8FF", 0.6 * (1 - u), 0.7);
          }
          for (let i = 0; i < huis.raak; i++) N.lijn(f([0, 1, 2, 3].map((j) => [-0.86 + j * 0.24 + husselen(i, j) * 0.12, (husselen(i, 8) - 0.5) * 1.1 + (husselen(i, j + 9) - 0.5) * 0.3])), "#FFFFFF", 0.7, 0.7);
        }
        if (bad) {
          // De bewoner, in bad.
          const u = t - bad.t, x = bad.x + Math.sin(u * 0.9) * 5, y = bad.y + Math.sin(u * 1.4) * 5, Q = tel ? 1.25 : 1.7, f = (P) => N.op(P, x, y, Math.sin(u * 0.9) * 0.07, Q), a = zacht(u, 0, 0.5);
          N.lijn(f([[-24, 0], [-21, 14], [-12, 18], [14, 18], [22, 13], [25, 0]]), "#4FC3FF", a, 1.1);
          N.lijn(f([[-27, 0], [28, 0]]), "#4FC3FF", a, 1.1);
          for (const X of [-14, 15]) N.lijn(f([[X, 18], [X, 22]]), "#4FC3FF", a);
          for (let i = 0; i < 7; i++) N.kring(...f([[-18 + i * 6, -2 - (i % 2) * 3]])[0], (3 + (i % 3)) * Q, "#C8E8FF", 0.7 * a, 0.7, undefined, 0, Math.PI, TAU);
          const K = f([[0, -13]])[0], boos = u < 7 ? Math.sin(u * 22) * 2 : 0;
          N.kring(...K, 8.5 * Q, "#6BFF9A", a, 1, 6.6 * Q);
          for (const X of [-6, 0, 6]) N.lijn(f([[X * 0.7, -18], [X, -24]]), "#6BFF9A", a, 0.8), N.kring(...f([[X, -26.5]])[0], 2.7 * Q, "#FFFFFF", a, 0.8);
          N.lijn(f([[-5, -16], [-1, -14]]), "#6BFF9A", a), N.lijn(f([[5, -16], [1, -14]]), "#6BFF9A", a), N.lijn(f([[-3, -10], [0, -11.4], [3, -10]]), "#6BFF9A", a);
          N.lijn(f([[8, -4], [14, -12], [15 + boos, -20]]), "#6BFF9A", a);
          N.vorm(f([[12 + boos, -20], [18 + boos, -20], [18 + boos, -26], [12 + boos, -26]]), "#FF4FA3", a, 0.8);
        }
        if (schip.weg < t || Math.floor(t * 8) % 2) {
          N.vorm(N.op(SCHIP, schip.x, schip.y, schip.h, S), "#38FFE1", 1, 1.1);
          if (schip.gas && Math.floor(t * 20) % 2) N.lijn(N.op([[-7, -4], [-18, 0], [-7, 4]], schip.x, schip.y, schip.h, S), "#FF4FA3");
        }
        spat.teken(dt);
        N.tekst(String(punten).padStart(5, "0"), 18, 18, tel ? 2.6 : 3.4, "#C8E8FF", 0.9, "links");
        for (let i = 0; i < schip.levens; i++) N.vorm(N.op(SCHIP, 28 + i * 22, tel ? 52 : 60, -Math.PI / 2, 0.62), "#38FFE1", 0.8, 0.8);
        if (t < 2.4) N.tekst(V("ROTSENVELD"), W / 2, h * 0.24, tel ? 3.4 : 5.4, "#FF9A3C", 1 - fase(t, 1.8, 2.4));
        for (const q of roepen) N.roep(q.q, q.x, q.y, q.s2 * (tel ? 0.85 : 1), q.kl, t - q.t, 2);
        N.toon();
      },
    };
  });

  // ---- Lichtslang: eet je sterren op, bijt in zijn eigen staart en geeft ze weer terug
  scene("arcade_slang", "neon", (A) => {
    const N = Neon(A), { lijnpad } = N, { W, H: h, tel } = A, C = tel ? 15 : 18, B = Math.floor((W - 24) / C), R = Math.floor((h - (tel ? 70 : 90)) / C), x0 = (W - B * C) / 2, y0 = tel ? 58 : 74, spat = splinters(N);
    const plek = ([x, y]) => [x0 + (x + 0.5) * C, y0 + (y + 0.5) * C], vak = (p) => [klem(Math.round((p.x - x0) / C - 0.5), 1, B - 2), klem(Math.round((p.y - y0) / C - 0.5), 1, R - 2)], s = ([x, y]) => y * B + x;
    // Eerst je eigen sterren, aangevuld tot er genoeg te eten is.
    const eten = [], bezet = new Set();
    for (const p of A.sterren.slice(0, 14)) {
      const v = vak(p);
      if (!bezet.has(s(v))) bezet.add(s(v)), eten.push({ v, p, kl: neonkleur(p) });
    }
    const los0 = Math.max(tel ? 8 : 11, eten.length + 5);
    for (let i = 0; eten.length < los0; i++) {
      const v = [2 + Math.floor(husselen(i, 31) * (B - 4)), Math.floor(R * (0.45 + husselen(i, 32) * 0.5))];
      if (!bezet.has(s(v))) bezet.add(s(v)), eten.push({ v, p: null, kl: ["#FFF04A", "#FF4FA3", "#6BFF9A", "#4FC3FF"][i % 4] });
    }
    let lijf = Array.from({ length: 6 }, (_, i) => [Math.floor(B / 2) - i, R - 3]), groei = 0, klok = 0, richting = [1, 0], hap = [], ring = 0, los = null;
    const vrij = (v, dicht) => v[0] >= 0 && v[1] >= 0 && v[0] < B && v[1] < R && !dicht.has(s(v));
    // De kortste weg om zijn eigen lijf heen.
    const weg = (doel, dicht) => {
      const van = new Map([[s(lijf[0]), null]]), rij = [lijf[0]];
      for (let i = 0; i < rij.length; i++) {
        const v = rij[i];
        if (v[0] === doel[0] && v[1] === doel[1]) {
          let q = v;
          while (van.get(s(q)) && van.get(s(q)) !== lijf[0]) q = van.get(s(q));
          return q;
        }
        for (const [a, b] of [richting, [richting[1], richting[0]], [-richting[1], -richting[0]], [-richting[0], -richting[1]]]) {
          const q = [v[0] + a, v[1] + b];
          if (vrij(q, dicht) && !van.has(s(q))) van.set(s(q), v), rij.push(q);
        }
      }
      return null;
    };
    const stap = (t) => {
      const dicht = new Set(lijf.slice(1, -1).map(s)), over = eten.filter((e) => !e.op);
      let doel = over.sort((a, b) => Math.abs(a.v[0] - lijf[0][0]) + Math.abs(a.v[1] - lijf[0][1]) - Math.abs(b.v[0] - lijf[0][0]) - Math.abs(b.v[1] - lijf[0][1]))[0]?.v;
      const klaar = !doel || t > 18.5;
      if (klaar) doel = lijf.at(-1);
      let q = weg(doel, dicht);
      if (!q) q = [richting, [richting[1], richting[0]], [-richting[1], -richting[0]]].map(([a, b]) => [lijf[0][0] + a, lijf[0][1] + b]).find((v) => vrij(v, dicht));
      if (!q || (klaar && s(q) === s(lijf.at(-1)))) return void (ring = t);
      richting = [q[0] - lijf[0][0], q[1] - lijf[0][1]];
      lijf.unshift(q);
      const e = eten.find((k) => !k.op && s(k.v) === s(q));
      if (e) {
        e.op = t;
        groei += 5;
        hap.push({ t, x: plek(q)[0], y: plek(q)[1], kl: e.kl });
        spat.erbij(...plek(q), 9, e.kl, 80, 5);
      }
      // Op het eind blijft zijn staart liggen, anders kruipt die altijd net zo hard weg.
      if (groei) groei--;
      else if (!klaar) lijf.pop();
    };
    const DUUR = 27, kleur = (f, t) => {
      const h2 = (f * 0.9 + t * 0.12) % 1, q = h2 * 3, i = Math.floor(q), K = [[56, 255, 225], [255, 79, 216], [255, 240, 74]];
      return `rgb(${mengrgb(K[i % 3], K[(i + 1) % 3], q - i).join()})`;
    };
    return {
      duur: DUUR,
      teken(t, dt) {
        if (dt && !ring) {
          klok += dt;
          const tempo = tussen(0.08, 0.04, fase(t, 0, 13));
          while (klok > tempo && !ring) (klok -= tempo), t > 1.2 && stap(t);
        }
        N.begin(dt);
        // Het raster, met een golf licht die eroverheen trekt.
        N.laag("raster", t, 1, (a) => {
          const streep = (P, i) => N.trek(a, "#3A48C8", lijnpad(P), 0.16 + 0.12 * Math.max(0, Math.sin(i * 0.2 - t * 1.6)), 0.7);
          for (let i = 0; i <= B; i += 3) streep([[x0 + i * C, y0], [x0 + i * C, y0 + R * C]], i);
          for (let i = 0; i <= R; i += 3) streep([[x0, y0 + i * C], [x0 + B * C, y0 + i * C]], i);
          N.trek(a, "#5A6CFF", lijnpad([[x0, y0], [x0 + B * C, y0], [x0 + B * C, y0 + R * C], [x0, y0 + R * C]], true), 0.8, 1);
        });
        N.hemel(t, 0.3, A.sterren.map((p) => p.id));
        const na = ring ? t - ring : 0;
        for (const [i, e] of eten.entries()) {
          if (e.op && !(na > 2.6)) continue;
          // Aan het eind vliegt al het licht terug naar waar het hoort.
          const [ex, ey] = plek(e.v), doel = e.p ? [e.p.x, e.p.y] : null, f = e.op ? zacht(na, 2.6 + i * 0.07, 4 + i * 0.07) : 1;
          if (e.op && !doel && f >= 1) continue;
          const van = e.op ? los?.[i % los.length] || [W / 2, h / 2] : [ex, ey], [tx, ty] = e.op ? doel || [van[0] + (husselen(i, 41) - 0.5) * W, -30] : [ex, ey], x = tussen(van[0], tx, f), y = tussen(van[1], ty, f), l = 6 + 2 * Math.sin(t * 5 + i);
          for (const [a, b] of [[l, 0], [0, l], [l * 0.5, l * 0.5], [l * 0.5, -l * 0.5]]) N.lijn([[x - a, y - b], [x + a, y + b]], e.kl, 1, 0.9);
          N.gloed(x, y, 22, e.kl, 0.4);
        }
        if (na < 2.7) {
          const P = lijf.map(plek), f = na ? 1 - zacht(na, 2.2, 2.7) : 1, stuk = 3;
          for (let i = 0; i < P.length - 1; i += stuk) N.lijn(P.slice(i, i + stuk + 1), kleur(i / P.length, na ? t * 6 : t), f, 1.9);
          if (na) N.lijn([P.at(-1), P[0]], kleur(0, t * 6), f, 1.9);
          else {
            // De kop: twee oogjes en een tong van licht.
            const [x, y] = P[0], [a, b] = richting, o = C * 0.3;
            N.gloed(x, y, 34, "#FFFFFF", 0.45);
            for (const k of [-1, 1]) N.kring(x + a * o * 0.5 - b * o * k, y + b * o * 0.5 + a * o * k, 2.4, "#FFFFFF", 1, 0.9);
            if (t % 0.9 < 0.3) N.lijn([[x + a * C * 0.6, y + b * C * 0.6], [x + a * C, y + b * C]], "#FF4FA3", 0.9, 0.8);
          }
          los = P;
        }
        if (na && na < 0.12) spat.erbij(...plek(lijf[0]), 8, "#FFFFFF", 130, 8);
        if (na > 2.45 && na < 2.7) for (const [x, y] of los.filter((_, i) => i % 4 === 0)) spat.erbij(x, y, 1, "#FFF04A", 60, 5);
        spat.teken(dt);
        for (const q of hap) if (t - q.t < 0.8) N.kring(q.x, q.y, (t - q.t) * 46, q.kl, 1 - (t - q.t) / 0.8);
        N.tekst(`${V("LENGTE")} ${lijf.length}`, 18, 18, tel ? 2.2 : 3, "#38FFE1", 0.95, "links");
        N.tekst(`${eten.filter((e) => e.op).length}/${eten.length}`, W - 18, 18, tel ? 2.2 : 3, "#FFF04A", 0.95, "rechts");
        if (t < 2.2) N.tekst(V("LICHTSLANG"), W / 2, h * 0.3, tel ? 3.4 : 5.4, "#38FFE1", 1 - fase(t, 1.7, 2.2));
        if (na) {
          const [x, y] = plek(lijf[0]);
          N.roep("AU!", x, y - 22, 4, "#FF4FA3", na - 0.1, 1.6);
          N.roep("DAT WAS IK ZELF.", x, y - 22, 2.4, "#38FFE1", na - 1.2, 1.9);
          if (na > 4.4) N.tekst(V("ALLES WEER TERUG"), W / 2, h * 0.86, tel ? 2.4 : 3.4, "#FFF04A", fase(na, 4.4, 4.9));
          if (na > 6.6) this.duur = Math.min(this.duur, t);
        }
        N.toon();
      },
    };
  });

  const kopje = (N, x, y, S, kleur, boos = 0, f = 1) => {
    // Een alienhoofd met drie ogen op steeltjes.
    N.kring(x, y, 8.5 * S, kleur, f, 1, 6.6 * S);
    for (const X of [-6, 0, 6]) N.lijn([[x + X * 0.7 * S, y - 5 * S], [x + X * S, y - 11 * S]], kleur, f, 0.8), N.kring(x + X * S, y - 13.5 * S, 2.6 * S, "#FFFFFF", f, 0.8);
    if (boos) N.lijn([[x - 5 * S, y - 3 * S], [x - S, y - S]], kleur, f, 0.9), N.lijn([[x + 5 * S, y - 3 * S], [x + S, y - S]], kleur, f, 0.9);
    N.lijn(boos ? [[x - 3 * S, y + 3.4 * S], [x, y + 2 * S], [x + 3 * S, y + 3.4 * S]] : [[x - 3 * S, y + 1.6 * S], [x, y + 3.4 * S], [x + 3 * S, y + 1.6 * S]], kleur, f, 0.9);
  };

  // ---- Planetenpingpong: twee planeten, één komeet, en iemand die altijd wint
  scene("arcade_pong", "neon", (A) => {
    const N = Neon(A), { W, H: h, tel, T } = A, spat = splinters(N), op = [...A.planeten].sort((a, b) => a.x - b.x), r = tel ? 21 : 32;
    const speler = (p, i) => ({ thuis: p, kl: p ? neonkleur(p) : ["#4FC3FF", "#FF8A5C"][i], vorm: p?.vorm, X: i ? W - r * 1.5 : r * 1.5, hap: -9, mis: -9 });
    const L = [speler(op[0], 0), speler(op.length > 1 ? op.at(-1) : null, 1)], yb = h * 0.13, yo = h * 0.87, baan = (i) => L[i].X + (i ? -1 : 1) * (r + 13);
    // Het hele verloop vooraf: wie slaat wanneer, waar, en wie er mist.
    const slagen = [], fouten = [];
    let t = 3.4, kant = 0, y = h * 0.5, z = 7;
    const nu = () => (z = (z * 16807) % 2147483647) / 2147483647;
    for (const [n, v0, v1] of [[5, 1.15, 0.8], [7, 0.9, 0.55], [17, 0.62, 0.27]]) {
      for (let i = 0; i <= n; i++) {
        slagen.push({ t, kant, y, mis: i === n && n < 17 });
        if (i === n) break;
        t += tussen(v0, v1, i / n);
        kant = 1 - kant;
        y = yb + 20 + nu() * (yo - yb - 40);
      }
      if (n < 17) (fouten.push({ t, kant: 1 - kant }), (t += 1.5), (y = h * 0.5));
    }
    const smash = t, EIND = smash + 7.2;
    // Kaatst tegen de boven- en onderkant door de baan uit te vouwen.
    const vouw = (q) => {
      const b = yo - yb;
      let u = (((q - yb) % (2 * b)) + 2 * b) % (2 * b);
      return yb + (u > b ? 2 * b - u : u);
    };
    const bal = (t2) => {
      const i = slagen.findLastIndex((s) => s.t <= t2);
      if (i < 0) return [W / 2, h / 2, 0];
      const a = slagen[i], b = slagen[i + 1];
      if (a.mis) {
        const u = t2 - a.t;
        return u < 0.5 ? [baan(a.kant) + (a.kant ? 1 : -1) * u * W * 0.5, a.y, 1] : [W / 2, h / 2, u > 0.8 ? 1 : 0];
      }
      if (!b) return [baan(a.kant), a.y, 1];
      const f = (t2 - a.t) / (b.t - a.t), kaats = husselen(i, 5) > 0.5 ? (husselen(i, 6) > 0.5 ? 1 : -1) : 0, doel = kaats ? (kaats > 0 ? 2 * yo - b.y : 2 * yb - b.y) : b.y;
      return [tussen(baan(a.kant), baan(b.kant), f), vouw(tussen(a.y, doel, f)), 1];
    };
    const plek = (i, t2) => {
      // Steeds onderweg naar de volgende slag; bij een misser net te laat.
      const v = slagen.filter((s) => s.kant === i), k = v.findIndex((s) => s.t > t2), b = v[k < 0 ? v.length - 1 : k], a = v[Math.max(0, (k < 0 ? v.length : k) - 1)];
      if (!b || a === b) return a?.y ?? h / 2;
      const doel = b.mis ? b.y + (b.y > h / 2 ? -1 : 1) * (r + 40) : b.y;
      return tussen(a.mis ? h / 2 : a.y, doel, zacht(t2, tussen(a.t, b.t, 0.25), tussen(a.t, b.t, 0.86)));
    };
    const spoor = [];
    return {
      duur: EIND,
      teken(t2, dt) {
        N.begin(dt);
        N.hemel(t2, 0.22, L.map((q) => q.thuis?.id));
        const weg = zacht(t2, EIND - 1.8, EIND - 0.3), op2 = zacht(t2, 0.4, 2.4) * (1 - weg), na = Math.max(0, t2 - smash);
        N.lijn([[0, yb], [W, yb]], "#5A6CFF", 0.8 * op2);
        N.lijn([[0, yo], [W, yo]], "#5A6CFF", 0.8 * op2);
        for (let q = yb + 8; q < yo - 8; q += 26) N.lijn([[W / 2, q], [W / 2, q + 12]], "#5A6CFF", 0.45 * op2);
        const stand = [fouten.filter((q) => q.kant === 0 && q.t < t2).length, fouten.filter((q) => q.kant === 1 && q.t < t2).length], cs = tel ? 6 : 10;
        if (na < 2.1) stand.forEach((q, i) => N.tekst(q, W / 2 + (i ? 1 : -1) * cs * 6, yb + 18, cs, "#C8E8FF", 0.75 * op2));
        else N.tekst("99", W / 2, yb + 18, cs, "#FFC24A", op2);
        // De spelers: planeten met een schildje van licht.
        L.forEach((q, i) => {
          const thuis = q.thuis || { x: i ? W + 60 : -60, y: h / 2, r }, wild = na > 0.9 ? Math.exp(-(na - 0.9) * 0.8) : 0, y2 = na > 0 ? tussen(slagen.at(-1).y, h / 2, zacht(na, 0.6, 1.6)) : plek(i, t2);
          const x = tussen(thuis.x, q.X, op2), Y = tussen(thuis.y, y2, op2) + Math.sin(t2 * 30) * wild * 5, R = tussen(thuis.r, r, op2);
          draadlijf(N.n, (c, kl, p, f, dik) => N.pad(p, kl, f, dik), { soort: "planeet", x, y: Y, r: R, vorm: q.vorm, tint: ["", q.kl] }, t2 * (1 + wild * 16));
          if (op2 > 0.6) {
            const s = i ? Math.PI : 0, f = fase(op2, 0.6, 1), tik = klem(1 - (t2 - q.hap) * 4);
            N.kring(x, Y, R + 13 - tik * 5, q.kl, f, 1.5 + tik, undefined, 0, s - 0.85, s + 0.85);
            if (tik > 0) N.gloed(x + (i ? -1 : 1) * (R + 13), Y, 60, q.kl, tik * 0.8);
            kopje(N, x, Y - R - 9, tel ? 0.75 : 1, "#6BFF9A", t2 - q.mis < 1.6, f);
          }
        });
        for (const s of slagen) if (dt && s.t <= t2 && s.t > t2 - dt) {
          const q = L[s.kant];
          if (s.mis) (q.mis = t2), spat.erbij(baan(s.kant), s.y, 18, "#FF4FA3", 120, 8);
          else (q.hap = t2), spat.erbij(baan(s.kant), s.y, 6, q.kl, 110, 6);
        }
        for (const [i, q] of fouten.entries()) N.roep(i ? "ZON IN MIJN OGEN!" : "UIT!", L[1 - q.kant].X, h * 0.32, tel ? 2.2 : 3, "#FF4FA3", t2 - q.t, 1.5);
        let [x, y3, zien] = bal(t2);
        if (na > 0) {
          // De bal schiet naar Trinity, en die slaat terug.
          const a = [baan(slagen.at(-1).kant), slagen.at(-1).y], f = zacht(na, 0, 0.75), g = (na - 1) / 0.5;
          [x, y3] = na < 1 ? [tussen(a[0], T.x, f), tussen(a[1], T.y, f)] : [tussen(T.x, -80, g), tussen(T.y, h * 0.2, g)];
          zien = g < 1.2 ? 1 : 0;
          if (dt && na >= 1 && na - dt < 1) spat.erbij(T.x, T.y, 40, "#FFC24A", 260, 12), L.forEach((q) => spat.erbij(q.X, h / 2, 20, q.kl, 160, 9));
          if (na > 0.7 && na < 2.4) N.gloed(T.x, T.y, 190, "#FFC24A", 0.8 * (1 - fase(na, 1.1, 2.4)));
          if (na > 1 && na < 2.4) for (const [k, b] of [["#FFC24A", 4], ["#FFFFFF", 1.4]]) N.lijn([[T.x, T.y], [tussen(T.x, -80, klem(g)), tussen(T.y, h * 0.2, klem(g))]], k, 1 - fase(na, 1.4, 2.4), b);
        }
        if (t2 > 2.6 && zien) {
          if (dt) spoor.unshift([x, y3]), (spoor.length = Math.min(spoor.length, 14));
          spoor.forEach(([a, b], i) => i && N.lijn([[a, b], spoor[i - 1]], na ? "#FFC24A" : "#FFFFFF", (1 - i / 14) * 0.7, 1.6 * (1 - i / 16)));
          N.kring(x, y3, tel ? 5 : 7, na > 1 ? "#FFC24A" : "#FFFFFF", 1, 1.6);
          N.gloed(x, y3, 40, na > 1 ? "#FFC24A" : "#A8D8FF", 0.9);
        } else spoor.length = 0;
        spat.teken(dt);
        if (t2 < 2.8) N.tekst(V("PLANETENPINGPONG"), W / 2, h * 0.4, tel ? 2.3 : 4.6, "#38FFE1", 1 - fase(t2, 2.2, 2.8));
        if (na > 2.2) N.tekst(V("TRINITY WINT."), W / 2, h * 0.44, tel ? 3 : 5, "#FFC24A", fase(na, 2.2, 2.6) * (1 - weg));
        if (na > 3.5) N.tekst(V("ZOALS ALTIJD."), W / 2, h * 0.44 + (tel ? 34 : 56), tel ? 2.2 : 3.4, "#C8E8FF", fase(na, 3.5, 3.9) * (1 - weg));
        N.toon();
      },
    };
  });

  // ---- Maanlanding: met de laatste druppel brandstof, en dan staat hij verkeerd geparkeerd
  scene("arcade_lander", "neon", (A) => {
    const N = Neon(A), { W, H: h, tel } = A, spat = splinters(N), PX = W * (tel ? 0.6 : 0.62), PB = tel ? 34 : 44, PY = h * 0.8, LEEG = 11.6, RAAK = 12.35, S = tel ? 0.85 : 1.1;
    const berg = [];
    for (let i = 0; i <= 26; i++) {
      const x = (i / 26) * (W + 40) - 20;
      if (Math.abs(x - PX) < PB + 14) continue;
      // Links van het platform is het vlak: daar komt straks iemand aanlopen.
      berg.push([x, x < PX && x > PX - 175 ? PY + 3 + husselen(i, 4) * 4 : h * (0.7 + husselen(i, 3) * 0.22 - (i % 5 === 2 ? 0.1 : 0))]);
    }
    berg.push([PX - PB, PY], [PX + PB, PY]);
    berg.sort((a, b) => a[0] - b[0]);
    const K = [[0, W * 0.06, h * 0.1], [2, W * 0.2, h * 0.17], [4.4, W * 0.44, h * 0.34], [6.6, W * 0.7, h * 0.4], [8.6, PX + 26, h * 0.56], [10.4, PX - 4, PY - 74 * S], [LEEG, PX, PY - 46 * S]];
    // Vloeiend door de punten, met snelheid en versnelling.
    const baan = (t) => {
      if (t >= LEEG) {
        const val = Math.min(1, ((t - LEEG) / (RAAK - LEEG)) ** 2);
        return [PX, tussen(PY - 46 * S, PY - 17 * S, val)];
      }
      const i = Math.min(K.length - 2, K.findIndex((q, j) => j === K.length - 2 || K[j + 1][0] > t)), [a, b] = [K[i], K[i + 1]], d = b[0] - a[0], f = klem((t - a[0]) / d), as = (k) => {
        const m = (j) => (K[Math.min(K.length - 1, j + 1)][k] - K[Math.max(0, j - 1)][k]) / (K[Math.min(K.length - 1, j + 1)][0] - K[Math.max(0, j - 1)][0]);
        const m0 = m(i) * d, m1 = (i + 1 === K.length - 1 ? 0 : m(i + 1)) * d;
        return (2 * f ** 3 - 3 * f * f + 1) * a[k] + (f ** 3 - 2 * f * f + f) * m0 + (-2 * f ** 3 + 3 * f * f) * b[k] + (f ** 3 - f * f) * m1;
      };
      return [as(1), as(2)];
    };
    const mannetje = (x, y, t, { loop = 0, arm = 0, kl = "#FFFFFF", kant = 1 } = {}) => {
      const s = S * 0.62, l = loop ? Math.sin(t * 9) * 4 : 0, f = (P) => P.map(([a, b]) => [x + a * s * kant, y + b * s]);
      N.kring(x, y - 25 * s, 6.4 * s, kl, 1, 0.8);
      N.lijn(f([[1, -27], [6, -25], [2, -22]]), "#FFC24A", 0.9, 0.7);
      N.vorm(f([[-5, -18], [5, -18], [5, -8], [-5, -8]]), kl, 1, 0.8);
      N.lijn(f([[-3, -8], [-3 + l, 0]]), kl, 1, 0.8), N.lijn(f([[3, -8], [3 - l, 0]]), kl, 1, 0.8);
      N.lijn(f([[5, -16], [10, tussen(-9, -20, arm)]]), kl, 1, 0.8), N.lijn(f([[-5, -16], [-9, -9]]), kl, 1, 0.8);
    };
    return {
      duur: 25.5,
      teken(t, dt) {
        const [x, y] = baan(t), [x1, y1] = baan(t - 0.06), [x2, y2] = baan(t + 0.06), vx = (x2 - x1) / 0.12, vy = (y2 - y1) / 0.12, neer = t > RAAK, na = Math.max(0, t - RAAK);
        const zoom = tussen(1, tel ? 1.7 : 2.1, zacht(t, 7.6, 10.2)) , cx = tussen(W / 2, PX, zacht(t, 7.6, 10.2)), cy = tussen(h / 2, PY - 40, zacht(t, 7.6, 10.2)), schud = neer ? Math.sin(na * 60) * 5 * Math.exp(-na * 6) : 0;
        N.begin(dt);
        N.hemel(t, 0.3 * (1 - zacht(t, 7.6, 9.4) * 0.75));
        const n = N.n, d = 1 / zoom ** 0.55;
        n.save();
        n.translate(W / 2, h * tussen(0.5, 0.6, zacht(t, 7.6, 10.2)) + schud);
        n.scale(zoom, zoom);
        n.translate(-cx, -cy);
        N.lijn(berg, "#8FA0FF", 1, 1.1 * d);
        N.lijn(berg.map(([a, b]) => [a, b + 9]), "#5A6CFF", 0.35, 0.8 * d);
        N.lijn([[PX - PB, PY], [PX + PB, PY]], "#6BFF9A", 1, 1.9 * d);
        if (t < RAAK) N.tekst("X5", PX, PY + 9, 2, "#6BFF9A", 0.6 + 0.4 * Math.sin(t * 6));
        // De lander, met zijn poten en een schotel. Na de klap staat hij scheef.
        const hoek = neer ? -0.15 * zacht(na, 0, 0.35) + Math.sin(na * 14) * 0.05 * Math.exp(-na * 3) : klem(vx / 170, -0.42, 0.42) * (t < LEEG ? 1 : 0), op = (P) => N.op(P, x, y, hoek, S), gas = t < LEEG && t > 0.5 ? 0.55 + 0.45 * Math.sin(t * 2.6 + 1) + (t > 9 ? 0.4 : 0) : 0;
        N.vorm(op([[-7, -13], [7, -13], [10, -7], [10, 0], [6, 4], [-6, 4], [-10, 0], [-10, -7]]), "#FFFFFF", 1, d);
        N.kring(...op([[2, -6]])[0], 3 * S, "#FFC24A", 0.9, 0.8 * d);
        N.vorm(op([[-11, 4], [11, 4], [9, 9], [-9, 9]]), "#C8D8FF", 1, d);
        N.lijn(op([[-10, 6], [-17, 17], [-21, 17]]), "#C8D8FF", 1, d), N.lijn(op([[-17, 17], [-13, 17]]), "#C8D8FF", 1, d);
        N.lijn(neer ? op([[10, 6], [19, 9], [16, 13]]) : op([[10, 6], [17, 17], [21, 17]]), "#C8D8FF", 1, d);
        N.lijn(op([[-3, -13], [-6, -19]]), "#C8D8FF", 1, d), N.kring(...op([[-7, -21]])[0], 4 * S, "#C8D8FF", 1, d, 2 * S, hoek - 0.5);
        if (gas > 0.1) {
          const l = (10 + gas * 18) * (0.85 + 0.15 * Math.sin(t * 70));
          N.lijn(op([[-4, 9], [0, 9 + l], [4, 9]]), "#FFB03A", 1, d), N.gloed(...op([[0, 12]])[0], 26 * S, "#FF8A2A", 0.7);
        }
        if (dt && t >= RAAK && t - dt < RAAK) spat.erbij(PX, PY, 34, "#8FA0FF", 60, 5);
        if (na > 0.05 && na < 1.4) for (const k of [-1, 1]) N.kring(PX + k * na * 46, PY - 2, 5 + na * 9, "#8FA0FF", 0.6 * (1 - na / 1.4), d, 3 + na * 5);
        // De astronaut plant zijn vlag, en dan komt er iemand kijken.
        if (na > 1.6) {
          const l = zacht(na, 1.6, 2.4), wx = tussen(PX + 4, PX + 30 * S, zacht(na, 2.5, 3.6)), vlag = zacht(na, 3.8, 4.3), schrik = na > 7.2;
          mannetje(wx, tussen(PY - 14 * S, PY, l) - (na > 4.4 && na < 5.8 ? Math.abs(Math.sin(na * 7)) * 6 : 0), t, { loop: na > 2.5 && na < 3.6, arm: na > 3.6 && na < 5.8 ? 1 : schrik ? 0.5 + 0.5 * Math.sin(t * 9) : 0, kant: na > 6.4 ? -1 : 1 });
          if (vlag) {
            const vx2 = wx + 9 * S, g = Math.sin(t * 5) * 1.6;
            N.lijn([[vx2, PY], [vx2, PY - 25 * S * vlag]], "#FFFFFF", 1, 0.8 * d);
            N.lijn([[vx2, PY - 25 * S * vlag], [vx2 + 13 * S, PY - 23 * S * vlag + g], [vx2 + 13 * S, PY - 16 * S * vlag + g], [vx2, PY - 17 * S * vlag]], "#FFC24A", vlag, 0.8 * d);
          }
        }
        if (na > 5.6) {
          const u = zacht(na, 5.6, 7.2), ax = tussen(PX - 150, PX - 36 * S, u), ay = PY - 13 * S - (u < 1 ? Math.abs(Math.sin(t * 8)) * 3 : 0);
          kopje(N, ax, ay - 9 * S, 0.62 * S, "#6BFF9A", 0);
          // Een pet met een ster erop.
          N.lijn([[ax - 6 * S, ay - 13 * S], [ax + 8 * S, ay - 13 * S]], "#4FC3FF", 1, d), N.lijn([[ax - 5 * S, ay - 13 * S], [ax - 3 * S, ay - 17 * S], [ax + 3 * S, ay - 17 * S], [ax + 5 * S, ay - 13 * S]], "#4FC3FF", 1, d);
          N.lijn([[ax, ay - 5 * S], [ax, ay + 6 * S]], "#6BFF9A", 1, d);
          const l = u < 1 ? Math.sin(t * 10) * 3 : 2;
          N.lijn([[ax, ay + 6 * S], [ax - l * S, PY]], "#6BFF9A", 1, d), N.lijn([[ax, ay + 6 * S], [ax + l * S, PY]], "#6BFF9A", 1, d);
          const s = na > 7.4 && na < 9.4 ? Math.sin(t * 24) * 1.4 : 0;
          N.lijn([[ax, ay - 1 * S], [ax + 8 * S + s, ay - 1 * S]], "#6BFF9A", 1, d);
          const bon = zacht(na, 9.4, 10.2);
          N.vorm([[ax + 8 * S + bon * 14 * S, ay - 6 * S], [ax + 14 * S + bon * 14 * S, ay - 6 * S], [ax + 14 * S + bon * 14 * S, ay + 3 * S], [ax + 8 * S + bon * 14 * S, ay + 3 * S]], "#FFF04A", 1, 0.8 * d);
        }
        if (na > 6.6) {
          // Het bord dat er al die tijd stond.
          const sx = PX - PB - 6, a = zacht(na, 6.6, 7.1), sy = PY - 38 * S;
          N.lijn([[sx, PY + 4], [sx, sy + 9 * S]], "#C8D8FF", a, d), N.kring(sx, sy, 9 * S, "#FF4FA3", a, 1.2 * d), N.tekst("P", sx, sy - 5 * S, 1.6 * S, "#4FC3FF", a), N.lijn([[sx - 6 * S, sy - 6 * S], [sx + 6 * S, sy + 6 * S]], "#FF4FA3", a, 1.2 * d);
        }
        spat.teken(dt);
        n.restore();
        n.globalCompositeOperation = "lighten";
        const hs = tel ? 1.9 : 2.6, hoog = Math.max(0, Math.round((PY - 17 * S - y) * 2.4)), fuel = Math.max(0, Math.round(812 * (1 - fase(t, 0, LEEG)))), rood = fuel < 120 && Math.floor(t * 4) % 2;
        for (const [i, [a, b, k]] of [[V("HOOGTE"), `${hoog}`, "#C8E8FF"], [V("DALING"), `${neer ? 0 : Math.max(0, Math.round(vy))}`, "#C8E8FF"], [V("BRANDSTOF"), `${fuel}`, rood ? "#FF4FA3" : "#6BFF9A"]].entries()) N.tekst(a, 18, 18 + i * hs * 9, hs, k, 0.9, "links"), N.tekst(b, tel ? 172 : 232, 18 + i * hs * 9, hs, k, 0.9, "rechts");
        const ty = h * 0.26, ts = tel ? 2.3 : 3.6;
        if (t < 2.4) N.tekst(V("MAANLANDING"), W / 2, ty, tel ? 3 : 5.2, "#C8E8FF", 1 - fase(t, 1.8, 2.4));
        for (const [q, u, d2, k] of [["BRANDSTOF OP", LEEG, 0.9, "#FF4FA3"], ["GELAND… ZO ONGEVEER", RAAK + 0.5, 2.4, "#6BFF9A"], ["ÉÉN KLEINE STAP…", RAAK + 3.6, 2.2, "#C8E8FF"], ["U STAAT HIER FOUT.", RAAK + 7.4, 2, "#6BFF9A"], ["DAT WORDT EEN BON.", RAAK + 9.5, 2.6, "#FFF04A"]]) N.roep(q, W / 2, ty, ts, k, t - u, d2);
        N.toon();
      },
    };
  });

  // ------------------------------------------------------------------ pixels: tekst die past, titels en brokstukken
  const zinnen = (t, ruim, s = 1) => {
    const L = [""];
    for (const q of String(t).split(" ")) {
      const n = L.at(-1) ? `${L.at(-1)} ${q}` : q;
      if (L.at(-1) && breed(n, s) > ruim) L.push(q);
      else L[L.length - 1] = n;
    }
    return L;
  };
  // Iemand zegt iets: letter voor letter, vlak boven (x, y).
  const praat = (S, t, x, y, kl, u, duur = 2.4, vak = false) => {
    if (u < 0 || u > duur) return;
    const L = zinnen(V(t), S.B - 12);
    let n = Math.floor(u * 36);
    L.forEach((q, i) => {
      const b = breed(q);
      if (vak && n > 0) S.zet(klem(Math.round(x - b / 2), 4, S.B - b - 4) - 3, y - (L.length - i) * 10 - 2, b + 6, 11, "#0A0618");
      S.tekst(q.slice(0, Math.max(0, n)), klem(Math.round(x - b / 2), 4, S.B - b - 4), y - (L.length - i) * 10, 1, kl);
      n -= q.length;
    });
  };
  // Een titel in vlammende letters, die er knipperend weer afgaat.
  const kop = (S, t, u, tot = 2.1, kl = (j) => VUURKL[j], hoog = 0.3) => {
    if (u < 0 || u > tot || (u > tot - 0.45 && Math.floor(u * 15) % 2)) return;
    let s = S.tel ? 2 : 3, L = zinnen(V(t), S.B - 12, s);
    while (s > 1 && (L.length > 2 || L.some((q) => breed(q, s) > S.B - 8))) L = zinnen(V(t), S.B - 12, --s);
    let n = 0;
    L.forEach((q, i) => [...q].forEach((l, j) => {
      const v = klem((u - n++ * 0.03) / 0.28);
      if (v > 0 && l !== " ") S.tekst(l, S.B / 2 - breed(q, s) / 2 + j * 6 * s, S.H * hoog + (i - L.length / 2) * 10 * s - (1 - v) ** 2 * 30, s, kl);
    }));
  };
  const brokken = (S, zwaar = 0) => {
    let L = [];
    return {
      erbij(x, y, n, KL, v = 60, leven = 0.8) {
        for (let i = 0; i < n; i++) {
          const h = Math.random() * TAU, s = v * (0.25 + Math.random());
          L.push({ x, y, vx: Math.cos(h) * s, vy: Math.sin(h) * s, t: 0, d: leven * (0.5 + Math.random()), kl: een(KL), m: Math.random() < 0.35 ? 2 : 1 });
        }
      },
      teken(dt) {
        for (const q of L) {
          q.t += dt;
          q.vy += zwaar * dt;
          q.x += q.vx * dt;
          q.y += q.vy * dt;
          if (q.t < q.d * 0.7 || Math.floor(q.t * 20) % 2) S.zet(q.x, q.y, q.m, q.m, q.kl);
        }
        L = L.filter((q) => q.t < q.d && q.y < S.H + 6);
      },
    };
  };
  const stand = (S, n) => S.tekst(String(Math.floor(n)).padStart(5, "0"), 5, 5, 1, "#F4F7FF");

  // ---- De vloot zakt: ze marcheren steeds sneller, en blijken ergens voor te komen
  const VOLK = [
    [["....hhh....", "...hhhhh...", "...hgggh...", "..hhkgkhh..", ".lllllllll.", "ldldldldldl", ".sssssssss.", "..y..y..y.."], ["....hhh....", "...hhhhh...", "...hgggh...", "..hhkgkhh..", ".lllllllll.", "dldldldldld", ".sssssssss.", "....y.y...."]],
    [["y....y....y", ".g...g...g.", "..g..g..g..", "..ggggggg..", ".ggkgggkgg.", ".ggggggggg.", "..gGGGGGg..", ".gg.....gg."], [".y...y...y.", ".g...g...g.", "..g..g..g..", "..ggggggg..", ".ggkgggkgg.", ".ggggggggg.", "..ggGGGgg..", "..gg...gg.."]],
    [["....ppp....", "..ppppppp..", ".pwppppppp.", ".ppppppppp.", "pppkpppkppp", "ppppppppppp", ".P.P.P.P.P.", "P..P.P.P..P"], ["....ppp....", "..ppppppp..", ".pwppppppp.", ".ppppppppp.", "pppkpppkppp", "ppppppppppp", ".P.P.P.P.P.", ".P..P.P..P."]],
    [["...vvvvv...", "..vvvvvvv..", ".vvwwwwwvv.", ".vwwwkkwwv.", ".vwwwkkwwv.", ".vvwwwwwvv.", "vvvvvvvvvvv", "VV.VV.VV.VV"], ["...vvvvv...", "..vvvvvvv..", ".vvwwwwwvv.", ".vwwkkwwwv.", ".vwwkkwwwv.", ".vvwwwwwvv.", "vvvvvvvvvvv", ".VV.VV.VV.."]],
  ].map((f) => f.map((r) => plaat(r, P8)));
  const WACHT = plaat(["......y......", ".....yyy.....", ".....yhy.....", "..l..yhy..l..", "..l.yyyyy.l..", ".yyyyoyoyyyy.", "yyyyyyyyyyyyy", "OOyyOOOOOyyOO", ".dd..ddd..dd."], P8);
  const KOPJE = plaat(["OOOOO..", "wwwwwww", "wwwww.w", "wwwwww.", ".lll..."], P8), KETEL = plaat(["...rr...", "..llll..", ".llllll.", ".lhhddl.", ".lhhddl.", ".lhhddl.", ".llllll.", "..krk...", "..kkk...", ".dddddd."], P8);
  scene("arcade_vloot", "pixel", (A) => {
    const S = Blokken(A), P = pixelhemel(A, S), { B, H: Hb, zet, stip, tel } = S, spat = brokken(S);
    const KOL = tel ? 6 : 9, RIJ = 4, SX = tel ? 16 : 18, SY = 13, KOGEL = 190, grond = Hb - 9, wy = grond - 28, kx = Math.round(B * (tel ? 0.17 : 0.27));
    const vloot = Array.from({ length: KOL * RIJ }, (_, i) => ({ k: i % KOL, r: Math.floor(i / KOL), op: true, doel: false })), held = vloot[KOL + Math.floor(KOL / 2)], wacht = { x: B / 2, y: wy };
    let fx = 8, fy = tel ? 28 : 24, kant = 1, klok = 0, poot = 0, kogels = [], bommen = [], koel = 0, bomOp = 2.6, punten = 0, levens = 3, knipper = -9, solo = 0, land = 0;
    const dalers = [], over = () => vloot.filter((q) => q.op), plek = (q) => [fx + q.k * SX, fy + q.r * SY], tempo = () => tussen(0.06, 0.4, over().length / vloot.length);
    // Schilden van nevel. Wat erop valt, hapt er een stuk uit.
    const wolken = Array.from({ length: tel ? 3 : 4 }, (_, i, L) => {
      const b = 26, h = 14, n = wolkenruis(60 + i), [k, c] = doekje(b, h), vol = new Uint8Array(b * h), KL = ["#E2B8FF", "#B07CFF", "#8450CC", "#573092"], N = tel ? 3 : 4;
      for (let y = 0; y < h; y++) for (let x = 0; x < b; x++) {
        const dx = (x - 12.5) / 13, dy = (y - 8) / 8.5;
        if (dx * dx + dy * dy + (n(x * 0.3, y * 0.3, 1e6, 3) - 0.5) * 0.9 > 0.86 || (y > 9 && Math.abs(x - 12.5) < 5)) continue;
        vol[y * b + x] = 1;
        c.fillStyle = KL[klem(Math.round((y / h) * 3.4 + raster(x, y)), 0, 3)];
        c.fillRect(x, y, 1, 1);
      }
      return { k, c, vol, b, h, x: Math.round(((i + 0.5) / N) * B - b / 2), y: wy - 21 };
    });
    const hap = (x, y) => wolken.some((q) => {
      const i = Math.round(x - q.x), j = Math.round(y - q.y);
      if (i < 0 || j < 0 || i >= q.b || j >= q.h || !q.vol[j * q.b + i]) return false;
      for (let b = -3; b <= 3; b++) for (let a = -2; a <= 2; a++) {
        const X = i + a, Y = j + b;
        if (X < 0 || Y < 0 || X >= q.b || Y >= q.h || Math.random() > 0.8) continue;
        q.vol[Y * q.b + X] = 0;
        q.c.clearRect(X, Y, 1, 1);
      }
      return true;
    });
    const stap = () => {
      const L = over().map((q) => plek(q)[0]);
      if ((kant > 0 && Math.max(...L) + 14 > B - 3) || (kant < 0 && Math.min(...L) - 3 < 3)) (kant = -kant), (fy += tel ? 4 : 5);
      else fx += kant * 3;
      poot ^= 1;
    };
    // De onderste van elke rij die nog niet onder vuur ligt; de dichtstbijzijnde eerst, en een stukje vooruit gemikt.
    const mik = () => {
      let beste = null;
      for (const q of over()) {
        if (q.doel || q === held || vloot.some((a) => a.op && !a.doel && a !== held && a.k === q.k && a.r > q.r)) continue;
        const [x, y] = plek(q), X = klem(x + 5 + ((kant * 3) / tempo()) * ((wy - y - 6) / KOGEL), 7, B - 7), d = Math.abs(X - wacht.x);
        if (!beste || d < beste.d) beste = { q, X, d };
      }
      return beste;
    };
    const raak = (q) => {
      const [x, y] = plek(q);
      q.op = false;
      punten += (4 - q.r) * 10;
      spat.erbij(x + 5, y + 4, 12, ["#FFFFFF", "#FFF3B0", "#FFB03A", "#F0603C"], 70, 0.5);
      dalers.push({ x, y, soort: q.r, v: 19 + Math.random() * 12, n: dalers.length + 1 });
    };
    const rij = (n) => kx + 23 + n * 13 + (n ? 7 : 0);
    return {
      duur: 60, scherm: S,
      teken(t, dt) {
        if (dt) {
          if (!solo && t > 1.4) {
            klok += dt;
            while (klok > tempo()) (klok -= tempo()), stap();
            if (over().length <= 1) (solo = t), ([held.x, held.y] = plek(held));
          }
          // De wacht: eerst wegduiken, dan mikken.
          const gevaar = bommen.find((q) => q.y > wy - 34 && q.y < wy + 6 && Math.abs(q.x - wacht.x) < 10), m = !solo && t > 1.8 ? mik() : null;
          let wil = land ? kx : solo ? held.x + 5 : (m?.X ?? wacht.x);
          if (gevaar) wil = wacht.x + (wacht.x > gevaar.x ? 1 : -1) * 30;
          wacht.x = klem(wacht.x + klem(wil - wacht.x, -dt * 125, dt * 125), 8, B - 8);
          if (t > koel && ((m && m.d < 2.5) || (solo && t - solo < 2.3))) {
            koel = t + tussen(0.3, 0.13, fase(t, 2, 12));
            kogels.push({ x: wacht.x, y: wy - 4, q: m?.q });
            if (m) m.q.doel = true;
          }
          for (const q of kogels) {
            q.y -= KOGEL * dt;
            const w = over().find((a) => a !== held && Math.abs(plek(a)[0] + 5 - q.x) < 7 && q.y > plek(a)[1] - 1 && q.y < plek(a)[1] + 9);
            if (w) (q.weg = true), raak(w);
            if ((w || q.y < 0) && q.q?.op) q.q.doel = false;
          }
          kogels = kogels.filter((q) => !q.weg && q.y > 0);
          if (t > 17 && !solo && Math.random() < dt * 9) raak(een(over().filter((q) => q !== held)) || held);
          if (!solo && t > bomOp && over().length > 2) {
            bomOp = t + 0.35 + Math.random() * 0.5;
            const q = een(over().filter((a) => !vloot.some((k) => k.op && k.k === a.k && k.r > a.r))), [x, y] = plek(q);
            bommen.push({ x: x + 5, y: y + 9 });
          }
          for (const q of bommen) {
            q.y += 66 * dt;
            if (hap(q.x, q.y + 3)) (q.weg = true), spat.erbij(q.x, q.y + 3, 6, ["#E2B8FF", "#B07CFF"], 40, 0.4);
            else if (Math.abs(q.x - wacht.x) < 7 && q.y > wacht.y - 4 && q.y < wacht.y + 5) {
              q.weg = true;
              knipper = t;
              levens = Math.max(1, levens - 1);
              spat.erbij(wacht.x, wacht.y, 16, ["#FFFFFF", "#FFD24A", "#F0603C"], 80, 0.6);
            } else if (q.y > grond - 3) (q.weg = true), spat.erbij(q.x, grond, 4, ["#6C789E", "#BFC9E6"], 30, 0.3);
          }
          bommen = bommen.filter((q) => !q.weg);
          // Wie geraakt is, hangt aan een parachute en sluit daarna netjes achteraan.
          for (const q of dalers) {
            if (q.y < grond - 8) (q.y = Math.min(grond - 8, q.y + q.v * dt)), (q.x = klem(q.x + Math.sin(t * 2 + q.n) * 8 * dt, 1, B - 12));
            else q.x += klem(rij(q.n) - (land && t - land > 6.1 ? 20 : 0) - q.x, -dt * 40, dt * 40);
          }
          if (solo && !land) {
            // De laatste: sneller en sneller, tot hij het opgeeft.
            const u = t - solo;
            if (u < 2.3) {
              held.x += kant * tussen(110, 260, u / 2.3) * dt;
              if (held.x > B - 14 || held.x < 3) (held.x = klem(held.x, 3, B - 14)), (kant = -kant), (held.y = Math.min(held.y + 4, wy - 50));
            } else if (u > 3.1) {
              held.van ??= [held.x, held.y];
              const f = zacht(u, 3.1, 5);
              held.x = tussen(held.van[0], rij(0), f);
              held.y = tussen(held.van[1], grond - 8, f);
              if (f >= 1) land = t;
            }
          }
        }
        const L = land ? t - land : -1;
        P.ruimte(t, 0.5);
        P.lijnen("#222A58");
        S.b.globalAlpha = tussen(0.3, 0.8, zacht(L, 0, 1));
        for (const q of P.L) P.lijf(q);
        S.b.globalAlpha = 1;
        for (let x = 0; x < B; x++) {
          const y = grond + Math.round(Math.sin(x * 0.09) + Math.sin(x * 0.23));
          zet(x, y, 1, Hb - y, "#1E3A34");
          stip(x, y, "#5FD88A");
          if (husselen(x, 5) > 0.7) stip(x, y + 3, "#2E8F5C");
        }
        if (L < 0.7 && (L < 0 || Math.floor(t * 14) % 2)) for (const q of wolken) S.b.drawImage(q.k, q.x, q.y);
        const f = Math.floor(t * 5) % 2;
        for (const q of dalers) {
          const valt = q.y < grond - 8, stil = !valt && Math.abs(q.x - rij(q.n)) < 1;
          if (valt) {
            for (let i = -6; i <= 6; i++) zet(q.x + 5 + i, q.y - 9 + Math.round((i * i) / 9), 1, 3, Math.abs(i % 4) < 2 ? "#FFFFFF" : "#FF8AC8");
            S.lijn(q.x - 1, q.y - 4, q.x + 3, q.y, "#8B9AE0"), S.lijn(q.x + 11, q.y - 4, q.x + 7, q.y, "#8B9AE0");
          }
          S.plaat(VOLK[q.soort][stil ? 0 : f], q.x, q.y - (stil && Math.sin(t * 3 + q.n * 1.7) > 0.93 ? 1 : 0));
        }
        if (!solo) for (const q of over()) S.plaat(VOLK[q.r][poot], ...plek(q));
        else {
          const u = t - solo, weg = L > 5.7 ? (L - 5.7) * 26 : 0;
          S.plaat(VOLK[held.r][u < 2.3 || (u > 3.1 && !land) || weg ? f : 0], held.x - weg, held.y);
          if (u > 2.5 && L < 5.2) {
            // Een witte vlag.
            const w2 = Math.sin(t * 9) > 0 ? 1 : 0;
            zet(held.x + 12, held.y - 7, 1, 13, "#BFC9E6");
            zet(held.x + 13, held.y - 7, 4, 5, "#FFFFFF"), zet(held.x + 17, held.y - 7 + w2, 4, 5, "#E4EAF8");
          }
          if (L > 5.2) S.plaat(KOPJE, held.x - weg + 11, held.y + 1);
        }
        for (const q of kogels) zet(q.x, q.y, 1, 5, "#FFF3B0"), stip(q.x, q.y - 1, "#FFFFFF");
        for (const q of bommen) for (let j = 0; j < 7; j++) stip(q.x + [0, 1, 0, -1][(j + Math.floor(t * 14)) & 3], q.y + j - 3, j < 5 ? "#FF8AC8" : "#FFFFFF");
        const dal = tussen(wy, grond - 9, zacht(L, 2.4, 3.3));
        wacht.y = dal;
        if (t - knipper > 1 || Math.floor(t * 14) % 2) S.plaat(WACHT, wacht.x - 6, dal);
        if (L > 4) {
          const o = L < 4.2 ? 3 : 0;
          S.plaat(KETEL, kx + 9, grond - 10 + o);
          for (let i = 0; i < 4; i++) {
            const u = (t * 0.8 + i / 4) % 1;
            if (u < 0.85) stip(kx + 12 + Math.sin(u * 6 + i) * 2, grond - 12 - u * 11, u < 0.5 ? "#FFFFFF" : "#6C789E");
          }
          if (L > 6.7) S.plaat(KOPJE, rij(1) - 20 + 11, grond - 7);
        }
        spat.teken(dt);
        stand(S, punten);
        for (let i = 0; i < levens; i++) S.plaat(WACHT, B - 18 - i * 16, 4);
        kop(S, "DE VLOOT ZAKT", t, 2.2);
        if (solo) praat(S, "!", held.x + 5, held.y - 9, "#FFFFFF", t - solo - 2.3, 0.7);
        praat(S, "WIJ KOMEN VOOR DE KOFFIE", rij(0) + 5, wy - 8, "#5FD88A", L - 0.7, 2.7);
        praat(S, "O. MET MELK?", kx, dal - 3, "#FFD24A", L - 3.5, 1.7);
        praat(S, "VOLGENDE!", kx, dal - 3, "#FFD24A", L - 5.6, 1.5);
        if (L > 8.6) this.duur = Math.min(this.duur, t);
        S.toon();
      },
    };
  });

  // ---- Happer in het doolhof: een klein zwart gat met grote trek
  const SPOOK = (() => {
    const F = [["...a.....", "...aa....", "..aaaa...", ".aaaaaa..", ".aaaaaaa.", "aawwwwaaa", "aawwwwaaa", "aawwwwaaa", ".aawwaaa.", ".aaaaaab.", "..aaabb..", "...abb...", "....b...."], [".....a...", "....aa...", "...aaaa..", "..aaaaaa.", ".aaaaaaa.", "aawwwwaaa", "aawwwwaaa", "aawwwwaaa", ".aawwaaa.", ".aaaaaab.", "..aaabb..", "...bba...", "...b....."]];
    return [["#FF6FB4", "#B03A7E"], ["#4FE0D0", "#1E8A90"], ["#FFB03A", "#C8621E"], ["#7FA0FF", "#3F56C0"], ["#C8DCFF", "#8094C8"]].map(([a, b]) => F.map((r) => plaat(r, { a, b, w: "#FFFFFF" })));
  })();
  function gatje(S, x, y, r, t, fel = 0) {
    const R = Math.ceil(r + 2);
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const d = Math.hypot(i, j);
      if (d < r - 0.4) S.stip(x + i, y + j, "#000005");
      else if (d < r + 1.5) {
        const v = 0.5 + 0.5 * Math.cos(Math.atan2(j, i) * 2 - t * 9);
        S.stip(x + i, y + j, d < r + 0.6 ? (v > 0.6 || fel ? "#FFF3B0" : v > 0.25 ? "#FFB03A" : "#F0603C") : v > 0.55 ? "#F0603C" : "#7A2A3C");
      }
    }
    // De schijf van licht eromheen, een beetje schuin.
    const b = r * 1.9;
    for (let i = -Math.round(b); i <= b; i++) {
      const q = Math.sqrt(Math.max(0, 1 - (i / b) ** 2)) * r * 0.42;
      S.stip(x + i, y - i * 0.22 + q, Math.abs(i) < b * 0.5 ? "#FFE27A" : "#FF9A2E");
      if (Math.abs(i) > r) S.stip(x + i, y - i * 0.22 - q, "#C8621E");
    }
  }
  scene("arcade_happer", "pixel", (A) => {
    const S = Blokken(A), P = pixelhemel(A, S), { B, H: Hb, zet, stip, tel, b } = S, spat = brokken(S);
    const C = tel ? 13 : 21, T = Math.floor((B - 4) / C), half = (C - 1) / 2, vak = Math.min(tel ? 21 : 17, Math.floor((Hb - 22) / T)), R = vak % 2 ? vak : vak - 1, ox = Math.round((B - C * T) / 2), oy = 18 + Math.max(0, Math.round((Hb - 20 - R * T) / 2));
    const I = (x, y) => y * C + x, open = new Uint8Array(C * R), KRUIS = [[1, 0], [-1, 0], [0, 1], [0, -1]], door = (L) => L.sort(() => Math.random() - 0.5);
    // Een doolhof in twee gelijke helften, zonder doodlopende gangen.
    const maak = (x, y) => (open[I(x, y)] = open[I(C - 1 - x, y)] = 1);
    const graaf = (x, y) => {
      maak(x, y);
      for (const [a, c] of door([...KRUIS])) {
        const X = x + a * 2, Y = y + c * 2;
        if (X < 1 || X >= half || Y < 1 || Y > R - 2 || open[I(X, Y)]) continue;
        maak(x + a, y + c);
        graaf(X, Y);
      }
    };
    graaf(1, 1);
    const buren = (x, y) => KRUIS.map(([a, c]) => [x + a, y + c]).filter(([X, Y]) => X >= 0 && Y >= 0 && X < C && Y < R && open[I(X, Y)]);
    for (const f of [0, 0.33, 0.66, 1]) maak(half, 1 + 2 * Math.round((f * (R - 3)) / 2));
    for (let y = 1; y < R; y += 2) for (let x = 1; x < half; x += 2) {
      const dicht = door(KRUIS.filter(([a, c]) => x + a > 0 && y + c > 0 && y + c < R - 1 && !open[I(x + a, y + c)]));
      while (dicht.length && (buren(x, y).length < 2 || Math.random() < 0.16)) {
        const [a, c] = dicht.pop();
        maak(x + a, y + c);
      }
    }
    const [muur, mc] = doekje(C * T, R * T), nv = wolkenruis(31), MK = ["#9A6CF0", "#7446CE", "#5431A4", "#3A2380", "#28185C"];
    for (let y = 0; y < R * T; y++) for (let x = 0; x < C * T; x++) {
      const X = Math.floor(x / T), Y = Math.floor(y / T), i = x % T, j = y % T;
      if (open[I(X, Y)]) continue;
      const vrij = (a, c) => X + a >= 0 && Y + c >= 0 && X + a < C && Y + c < R && open[I(X + a, Y + c)], l = i === 0 && vrij(-1, 0), r = i === T - 1 && vrij(1, 0), o = j === 0 && vrij(0, -1), u = j === T - 1 && vrij(0, 1);
      if ((l || r) && (o || u)) continue;
      mc.fillStyle = o || l ? "#D9B8FF" : r || u ? "#8A5CE0" : MK[klem(Math.floor(nv(x * 0.09, y * 0.09, 1e6, 3) * 6.4 + raster(x, y) - 0.4), 0, 4)];
      mc.fillRect(x, y, 1, 1);
    }
    const veld = (bron, dicht) => {
      const d = new Int16Array(C * R).fill(-1), rij = [...bron];
      for (const q of bron) d[I(...q)] = 0;
      for (let i = 0; i < rij.length; i++) for (const q of buren(...rij[i])) {
        const n = d[I(...rij[i])] + 1;
        if (d[I(...q)] < 0 && !dicht?.(q, n)) (d[I(...q)] = n), rij.push(q);
      }
      return { d, rij };
    };
    const loper = (x, y, v) => ({ x, y, nx: x, ny: y, f: 1, v, kx: 0, ky: 0 }), op = (q) => [ox + (tussen(q.x, q.nx, klem(q.f)) + 0.5) * T, oy + (tussen(q.y, q.ny, klem(q.f)) + 0.5) * T];
    const loop = (q, dt, kies, aan) => {
      q.f += dt * q.v;
      while (q.f >= 1) {
        q.x = q.nx;
        q.y = q.ny;
        aan?.(q);
        const n = kies(q);
        if (!n) return void (q.f = 0.999);
        q.f -= 1;
        q.kx = n[0] - q.x;
        q.ky = n[1] - q.y;
        [q.nx, q.ny] = n;
      }
    };
    const happer = loper(half - 1, R - 2, 8.2), mid = 1 + 2 * Math.round((R - 3) / 4), spoken = [[half - 1, mid], [half + 1, mid], [half - 3, mid], [half + 3, mid]].map(([x, y], i) => ({ ...loper(x, y, 5.4 + i * 0.5), i, slim: 0.86 - i * 0.14 }));
    // Overal sterrenstof, in de hoeken een sterke ster, en hier en daar een van je eigen planeten.
    const stof = new Uint8Array(C * R).map((_, i) => open[i]), bollen = [];
    for (const [x, y] of [[1, 1], [C - 2, 1], [1, R - 2], [C - 2, R - 2]]) stof[I(x, y)] = 2;
    stof[I(happer.x, happer.y)] = 0;
    for (const q of P.L.filter((k) => k.p.soort === "planeet").slice(0, tel ? 3 : 6)) {
      let beste = null;
      for (let y = 1; y < R - 1; y++) for (let x = 1; x < C - 1; x++) if (stof[I(x, y)] === 1) {
        const d = Math.hypot(ox + (x + 0.5) * T - q.x, oy + (y + 0.5) * T - q.y);
        if (!beste || d < beste.d) beste = { d, x, y };
      }
      if (beste) (stof[I(beste.x, beste.y)] = 3), bollen.push({ ...beste, q, k: lijfplaat(A, { ...q.p, r: 4 * S.p }, S.p, vijf(q.p)) });
    }
    let kracht = 0, punten = 0, op2 = [], vol = 0, buik = 0, jacht = null, sprong = -9, los = false;
    const vrijSpook = (s) => !s.slok && !s.weg;
    const kiesHapper = (t) => {
      const bang = kracht > t, gevaar = bang ? null : veld(spoken.filter(vrijSpook).map((q) => [q.nx, q.ny])).d, vroeg = !bang && t < 8.4, ren = veld([[happer.x, happer.y]], (q, n) => (vroeg && stof[I(...q)] === 2) || (gevaar && gevaar[I(...q)] >= 0 && gevaar[I(...q)] <= n * 0.75 + 1));
      const prooi = new Set(spoken.filter(vrijSpook).map((q) => I(q.nx, q.ny))), wil = (k) => (bang ? prooi.has(k) : vroeg ? stof[k] > 0 : stof[k] === 2);
      let q = ren.rij.find((k, i) => i && wil(I(...k))) || ren.rij.find((k, i) => i && stof[I(...k)]);
      if (!q) return buren(happer.x, happer.y).sort((a, c) => (gevaar?.[I(...c)] ?? 0) - (gevaar?.[I(...a)] ?? 0))[0];
      while (ren.d[I(...q)] > 1) q = buren(...q).find((k) => ren.d[I(...k)] === ren.d[I(...q)] - 1);
      return q;
    };
    const eet = (t) => {
      const k = I(happer.x, happer.y), s = stof[k];
      jacht = veld([[happer.x, happer.y]]).d;
      if (!s) return;
      stof[k] = 0;
      punten += [0, 10, 50, 500][s];
      op2.push({ t, x: happer.x, y: happer.y });
      if (s === 2) (kracht = t + 8), spat.erbij(...op(happer), 26, ["#FFFFFF", "#FFF3B0", "#FFC83A"], 90, 0.6);
      if (s === 3) spat.erbij(...op(happer), 10, ["#FFFFFF", "#A8E4FF"], 60, 0.4);
    };
    const kiesSpook = (s, t) => {
      const L = buren(s.x, s.y), M = L.filter((q) => q[0] !== s.x - s.kx || q[1] !== s.y - s.ky), K = M.length ? M : L;
      if (jacht) K.sort((a, c) => (jacht[I(...a)] - jacht[I(...c)]) * (kracht > t ? -1 : 1));
      return Math.random() < s.slim ? K[0] : een(K);
    };
    return {
      duur: 60, scherm: S,
      teken(t, dt) {
        const bang = kracht > t;
        if (dt && t > 1.5 && !vol) {
          loop(happer, dt * (bang ? 1.15 : 1), () => kiesHapper(t), () => eet(t));
          const [hx, hy] = op(happer);
          for (const s of spoken) {
            if (s.weg) continue;
            if (s.slok) {
              if (t - s.slok > 0.45) (s.weg = t), (buik += 1), (punten += 200), spat.erbij(hx, hy, 14, ["#FFFFFF", "#FFB03A", "#F0603C"], 70, 0.5);
              continue;
            }
            loop(s, dt * (bang ? 0.55 : 1), () => kiesSpook(s, t));
            const [x, y] = op(s), d = Math.hypot(x - hx, y - hy) / T;
            if (bang && d < 1.9) (s.slok = t), (s.van = [x, y]);
            else if (!bang && d < 0.75 && t - sprong > 1) {
              // Betrapt: een zwart gat glipt gewoon ergens anders weer naar buiten.
              sprong = t;
              spat.erbij(hx, hy, 18, ["#FFB03A", "#FFFFFF"], 80, 0.4);
              const v = veld(spoken.map((q) => [q.nx, q.ny])), q = v.rij.filter(([a, c]) => a % 2 && c % 2).at(-1);
              Object.assign(happer, { x: q[0], y: q[1], nx: q[0], ny: q[1], f: 1 });
            }
          }
          if (t > 12.5 && !kracht) (kracht = t + 8), spat.erbij(hx, hy, 26, ["#FFFFFF", "#FFC83A"], 90, 0.6);
          if (kracht && kracht < t + 0.3 && spoken.some(vrijSpook)) kracht = t + 4;
          if (spoken.every((s) => s.weg) || t > 20) vol = t + 0.3;
        }
        const u = vol ? t - vol : -1, [hx, hy] = op(happer), ring = u > 1.7 ? (u - 1.7) * (tel ? 130 : 170) : 0, tril = u > 0 && u < 1.7 ? Math.round(Math.sin(t * 50) * u) : 0;
        P.ruimte(t, 0.35);
        if (ring) {
          if (ring > 40) P.lijnen("#4A5BA8");
          for (const q of P.L) if (Math.hypot(q.x - hx, q.y - hy) < ring) P.lijf(q);
          for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) {
            if (open[I(x, y)] === 1) continue;
            const X = ox + x * T, Y = oy + y * T, d = Math.hypot(X + T / 2 - hx, Y + T / 2 - hy);
            if (d > ring) b.drawImage(muur, x * T, y * T, T, T, X, Y, T, T);
            else if (!open[I(x, y)]) (open[I(x, y)] = 2), spat.erbij(X + T / 2, Y + T / 2, 3, ["#D9B8FF", "#9A6CF0", "#5431A4"], 80, 0.7);
          }
        } else b.drawImage(muur, ox + tril, oy);
        for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) {
          const s = stof[I(x, y)], X = ox + (x + 0.5) * T, Y = oy + (y + 0.5) * T;
          if (!s || s === 3 || (ring && Math.hypot(X - hx, Y - hy) < ring)) continue;
          if (s === 1) stip(X - 1, Y - 1, husselen(x * 31 + y, Math.floor(t * 2)) > 0.9 ? "#FFFFFF" : "#E8C88A");
          else {
            const l = Math.floor(t * 6) % 2 ? 3 : 2;
            zet(X - l, Y, l * 2 + 1, 1, "#FFE27A"), zet(X, Y - l, 1, l * 2 + 1, "#FFE27A"), zet(X - 1, Y - 1, 3, 3, "#FFFFFF");
          }
        }
        for (const q of bollen) if (stof[I(q.x, q.y)] === 3 && !ring) b.drawImage(q.k.k, Math.round(ox + (q.x + 0.5) * T) - q.k.m, Math.round(oy + (q.y + 0.5) * T) - q.k.m);
        // Wat hij eet, draait nog een halve slag voor het verdwijnt.
        for (const q of op2) {
          const v = (t - q.t) / 0.3, a = v * 5 + q.x, r = 7 * (1 - v);
          for (let i = 0; i < 3; i++) stip(hx + Math.cos(a + i * 2.1) * r, hy + Math.sin(a + i * 2.1) * r, "#FFF3B0");
        }
        op2 = op2.filter((q) => t - q.t < 0.3);
        for (const s of spoken) {
          let [x, y] = op(s), f = Math.floor(t * 7 + s.i) % 2;
          if (s.weg && u < 1.7) continue;
          if (s.weg) {
            // Terug naar buiten, tollend van de draaierigheid.
            const v = u - 1.7, a = -0.5 - s.i * 0.72 - (s.i > 1 ? 0.35 : 0), r = (1 - Math.exp(-v * 2)) * (tel ? 58 : 82);
            x = klem(hx + Math.cos(a) * r * 1.15, 10, B - 10);
            y = klem(hy + Math.sin(a) * r + Math.sin(t * 3 + s.i) * 2, 26, Hb - 12);
            f = Math.floor(t * 12) % 2;
          } else if (s.slok) {
            // Uitgerekt als een sliert, met een draai naar binnen.
            const v = klem((t - s.slok) / 0.45), dx = s.van[0] - hx, dy = s.van[1] - hy, a = Math.atan2(dy, dx), r = Math.hypot(dx, dy);
            for (let i = 0; i < 26; i++) {
              const q = klem(1 - v * 1.5 + (i / 26) * 0.5) * r, h = a + (1 - q / r) * 3.4;
              zet(hx + Math.cos(h) * q, hy + Math.sin(h) * q, i > 18 ? 2 : 1, i > 18 ? 2 : 1, i > 21 ? "#FFFFFF" : "#C8DCFF");
            }
            continue;
          }
          const schrik = bang && !s.weg, knip = schrik && kracht - t < 1.4 && Math.floor(t * 8) % 2;
          S.plaat(SPOOK[schrik && !knip ? 4 : s.i][f], x - 4, y - 7);
          const px = s.weg ? Math.round(Math.cos(t * 14 + s.i)) : schrik ? 0 : s.kx, py = s.weg ? Math.round(Math.sin(t * 14 + s.i)) : schrik ? 0 : s.ky;
          zet(x - 1 + px * 0.6 - 0.5, y - 1.4 + py * 0.7, schrik ? 1 : 2, schrik ? 1 : 2, "#0B0C22");
        }
        const r0 = Math.min(4, T / 2 - 1) + buik * 0.9, dik = u < 0 ? r0 : u < 1.7 ? r0 + u * 3.4 + Math.sin(t * 40) * u * 0.5 : tussen(r0 + 5, 4, zacht(u, 1.7, 2.1));
        if (t - sprong > 0.15) gatje(S, hx + tril, hy, dik + (bang && !vol ? 0.7 : 0), t, bang);
        if (ring && !los) (los = true), spat.erbij(hx, hy, 70, ["#FFFFFF", "#FFF3B0", "#FFC83A", "#F0603C"], 150, 1);
        for (let i = 0; ring && i < 60; i++) stip(hx + Math.cos(i * 0.105) * ring, hy + Math.sin(i * 0.105) * ring, i % 2 ? "#FFF3B0" : "#FFB03A");
        spat.teken(dt);
        stand(S, punten);
        spoken.forEach((s, i) => !s.weg && u < 0 && zet(B - 8 - i * 6, 7, 3, 3, ["#FF6FB4", "#4FE0D0", "#FFB03A", "#7FA0FF"][i]));
        kop(S, "HAPPER", t, 1.9);
        praat(S, "HIK", hx, hy - 16, "#FFFFFF", u - 0.5, 0.7);
        if (u > 1.7) kop(S, "BOERP!", u - 1.7, 1.9, (j) => GOUDKL[j], klem((hy - 34) / Hb, 0.2, 0.7));
        praat(S, "PARDON.", hx, hy - 9, "#FFE27A", u - 3.8, 1.9);
        if (u > 6) this.duur = Math.min(this.duur, t);
        S.toon();
      },
    };
  });

  // ---- Muur van sterren: steen voor steen komt tevoorschijn wie zich erachter verstopt
  const UFO = plaat([".........hhhhh.........", "........hygygyh........", "........hgggggh........", "........hgkgkgh........", "...lllllllllllllllll...", ".lllwlllwlllwlllwlllll.", "ldddydddddydddddydddddl", "..sssssssssssssssssss..", ".....o.....o.....o....."], P8), MAAN = plaat([".www.", "wwlww", "wlwwd", "wwwdd", ".ddd."], P8);
  scene("arcade_muur", "pixel", (A) => {
    const S = Blokken(A), P = pixelhemel(A, S), { B, H: Hb, zet, stip, tel, b } = S, spat = brokken(S, 60);
    const N = tel ? 9 : 15, RIJ = tel ? 10 : 9, bw = Math.floor((B - 8) / N), bh = 7, mw = bw * N, mh = bh * RIJ, ox = Math.round((B - mw) / 2), oy = tel ? 34 : 26, py = Hb - 18, SNEL = 160, DOOR = 9.6;
    // Het schilderij erachter: Trinity, in blokjes.
    const [doek, dc] = doekje(mw, mh), beeld = dc.createImageData(mw, mh), punt = new Float32Array(mw * mh * 3), KL = ["#080820", "#16143E", "#33257A", "#6A3FC0", "#C05FC8", "#FF9A5C", "#FFD27A", "#FFF6C0", "#FFFFFF"].map(rgbVan), M = Math.min(mw * 0.42, mh * 0.95);
    for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) {
      const dx = (x - mw / 2) / M, dy = (y - mh / 2) / M, X = dx * 0.96 - dy * 0.28, Y = (dx * 0.28 + dy * 0.96) * 2.1, r = Math.hypot(X, Y), i = (y * mw + x) * 3;
      punt[i] = r;
      punt[i + 1] = Math.atan2(Y, X) - Math.log(r + 0.06) * 2.1;
      punt[i + 2] = raster(x, y) + (husselen(x + y * mw, 3) > 0.985 ? 3 + husselen(x, y) * 3 : 0);
    }
    const schilder = (hoek) => {
      for (let i = 0; i < mw * mh; i++) {
        const r = punt[i * 3], a = 0.5 + 0.5 * Math.cos(2 * (punt[i * 3 + 1] + hoek)), k = KL[klem(Math.round(6.4 * Math.exp(-r * 1.7) * (0.3 + 0.9 * a * a) + 7 * Math.exp(-r * r * 26) + punt[i * 3 + 2] * 0.95), 0, 8)];
        beeld.data.set(k, i * 4);
        beeld.data[i * 4 + 3] = 255;
      }
      dc.putImageData(beeld, 0, 0);
    };
    schilder(0);
    const RK = [["#FFC8E4", "#FF6FB4", "#A83A78"], ["#FFC0B0", "#F0603C", "#9A2E2C"], ["#FFDDA8", "#FF9A2E", "#A8561A"], ["#FFF6C0", "#FFD24A", "#B0801E"], ["#D0FFD8", "#5FD88A", "#2A7F50"], ["#C8FFF6", "#4FD0C8", "#1E7A84"], ["#C8E8FF", "#4F9FE8", "#2456A0"], ["#D0CCFF", "#7A6CF0", "#3F34A0"], ["#EAD0FF", "#B07CFF", "#6638A8"], ["#FFC8E4", "#D868D0", "#7E2E88"]];
    const steen = RK.map(([l, k, d]) => {
      const [q, x] = doekje(bw - 1, bh - 1), vul = (a, c, e, f, kl) => ((x.fillStyle = kl), x.fillRect(a, c, e, f)), m = Math.floor((bw - 1) / 2);
      vul(0, 0, bw - 1, bh - 1, k), vul(0, 0, bw - 1, 1, l), vul(0, 0, 1, bh - 1, l), vul(0, bh - 2, bw - 1, 1, d), vul(bw - 2, 0, 1, bh - 1, d);
      vul(m - 1, 2, 3, 1, "#FFFFFF"), vul(m, 1, 1, 3, "#FFFFFF");
      return q;
    });
    const vol = new Uint8Array(N * RIJ).fill(1), ufo = { x: B / 2, tik: -9 };
    let ballen = [], pillen = [], punten = 0, pilOp = [2.6, 4.8, 7.4], af = 0, golf = 0;
    const raakt = (x, y) => {
      const i = Math.floor((x - ox) / bw), j = Math.floor((y - oy) / bh);
      return i >= 0 && j >= 0 && i < N && j < RIJ && vol[j * N + i] ? j * N + i : -1;
    };
    const breek = (k, t) => {
      const i = k % N, j = Math.floor(k / N), x = ox + (i + 0.5) * bw, y = oy + (j + 0.5) * bh;
      vol[k] = 0;
      punten += (RIJ - j) * 10;
      spat.erbij(x, y, 6, RK[j % RK.length], 45, 0.6);
      if (pilOp.length && t > pilOp[0]) pilOp.shift(), pillen.push({ x, y });
    };
    const bal = (x, y, h, v = SNEL) => ballen.push({ x, y, vx: Math.sin(h) * v, vy: -Math.cos(h) * v, uit: (Math.random() - 0.5) * 14, sp: [] });
    // Waar een bal straks neerkomt, met de kaatsen tegen de zijkant erbij.
    const komt = (q) => {
      const b2 = B - 8;
      let x = (((q.x - 4 + (q.vx * (py - q.y)) / q.vy) % (2 * b2)) + 2 * b2) % (2 * b2);
      if (x > b2) x = 2 * b2 - x;
      return x + 4;
    };
    const zetBal = (q, dt, t) => {
      const n = Math.ceil((SNEL * 1.3 * dt) / 2);
      for (let s = 0; s < n; s++) {
        const X = q.x + (q.vx * dt) / n, k = raakt(X, q.y);
        if (k >= 0 && t < DOOR) breek(k, t), (q.vx = -q.vx);
        else if (X < 3 || X > B - 3) q.vx = -q.vx;
        else q.x = X;
        const Y = q.y + (q.vy * dt) / n, l = raakt(q.x, Y);
        if (l >= 0 && t < DOOR) breek(l, t), (q.vy = -q.vy);
        else if (Y < 15) q.vy = Math.abs(q.vy);
        else q.y = Y;
        // Op het laatst gaan de maantjes gloeiend dwars door de muur.
        if (l >= 0 && t >= DOOR) breek(l, t);
        if (q.vy > 0 && q.y > py - 2 && q.y < py + 4 && Math.abs(q.x - ufo.x) < 14) {
          const h = klem((q.x - ufo.x) / 14, -1, 1) * 0.95 + (Math.random() - 0.5) * 0.3, v = Math.min(SNEL * 1.4, Math.hypot(q.vx, q.vy) * 1.02);
          (q.vx = Math.sin(h) * v), (q.vy = -Math.cos(h) * v), (q.uit = (Math.random() - 0.5) * 16), (ufo.tik = t);
        }
      }
    };
    return {
      duur: 60, scherm: S,
      teken(t, dt) {
        const over = vol.reduce((a, q) => a + q, 0), na = af ? t - af : -1;
        if (dt && !af) {
          if (t > 1.6 && !ballen.length) bal(ufo.x, py - 4, (Math.random() - 0.5) * 0.9);
          const eerst = ballen.filter((q) => q.vy > 0 && q.y < py).sort((a, c) => (py - a.y) / a.vy - (py - c.y) / c.vy)[0], wil = eerst ? klem(komt(eerst) + eerst.uit, 13, B - 13) : B / 2;
          ufo.x += klem(wil - ufo.x, -dt * 270, dt * 270);
          for (const q of ballen) {
            q.sp.unshift([q.x, q.y]);
            q.sp.length = Math.min(q.sp.length, 7);
            zetBal(q, dt, t);
          }
          ballen = ballen.filter((q) => q.y < Hb + 6);
          for (const q of pillen) {
            q.y += 52 * dt;
            q.x += klem(ufo.x - q.x, -dt * 60, dt * 60) * fase(q.y, py - 60, py);
            if (q.y > py - 3) {
              // Drie keer zoveel maantjes.
              q.weg = true;
              ufo.tik = t;
              spat.erbij(q.x, q.y, 16, ["#FFFFFF", "#FFE27A"], 80, 0.5);
              for (const a of ballen.slice(0, 8)) for (const h of [-0.5, 0.5]) bal(a.x, a.y, Math.atan2(a.vx, -a.vy) + h);
              if (!ballen.length) for (const h of [-0.5, 0, 0.5]) bal(ufo.x, py - 4, h);
            }
          }
          pillen = pillen.filter((q) => !q.weg);
          if (t > 14.5 || over < N * RIJ * 0.1) golf ||= t;
          if (golf) for (let k = 0; k < N * RIJ; k++) if (vol[k] && Math.hypot(((k % N) + 0.5) * bw - mw / 2, (Math.floor(k / N) + 0.5) * bh - mh / 2) < (t - golf) * 170) breek(k, 0);
          if (!over) (af = t), ballen.forEach((q, i) => (q.van = [q.x, q.y, i]));
        }
        P.ruimte(t, 0.45);
        if (na > 0) schilder(-na * 0.9 * klem(na));
        b.globalAlpha = 0.45;
        for (const q of P.L) if (q.y > oy + mh + 8) P.lijf(q);
        b.globalAlpha = 1;
        // De lijst: eerst een kader, dan groeit het beeld eruit.
        zet(ox - 2, oy - 2, mw + 3, mh + 3, na > 0 && Math.floor(t * 6) % 2 && na < 1.4 ? "#FFF6C0" : "#FFC83A");
        zet(ox - 1, oy - 1, mw + 1, mh + 1, "#7A3E08");
        b.drawImage(doek, ox, oy);
        for (let k = 0; k < N * RIJ; k++) if (vol[k]) {
          const j = Math.floor(k / N), glim = (((k % N) + j - t * 9) % 40 + 40) % 40 < 1;
          b.drawImage(steen[j % RK.length], ox + (k % N) * bw, oy + j * bh);
          if (glim) zet(ox + (k % N) * bw, oy + j * bh, bw - 1, 1, "#FFFFFF");
        }
        for (const q of pillen) {
          const w = Math.floor(t * 8) % 2;
          zet(q.x - 6, q.y - 4, 13, 8, "#0A0618"), zet(q.x - 5, q.y - 3, 11, 6, w ? "#FFE27A" : "#FFC83A"), zet(q.x - 5, q.y - 3, 11, 1, "#FFFFFF");
          for (const i of [-3, 0, 3]) zet(q.x + i, q.y - 1, 2, 2, "#7A3E08");
        }
        for (const q of ballen) {
          if (na > 0) {
            // De maantjes blijven om haar heen draaien.
            const [vx, vy, i] = q.van, a = i * 2.399 + na * (1.3 + (i % 3) * 0.3), f = zacht(na, 0.1 + i * 0.03, 1.5 + i * 0.03);
            q.x = tussen(vx, ox + mw / 2 + Math.cos(a) * mw * (0.42 + (i % 4) * 0.03), f);
            q.y = tussen(vy, oy + mh / 2 + Math.sin(a) * mh * (0.5 + (i % 4) * 0.05), f);
          } else q.sp.forEach(([x, y], i) => i > 1 && stip(x, y, t > DOOR ? (i < 4 ? "#FFD24A" : "#F0603C") : i < 4 ? "#BFC9E6" : "#3C467E"));
          S.plaat(MAAN, q.x - 2, q.y - 2);
        }
        const hup = na > 0.6 ? Math.round(Math.abs(Math.sin(na * 7)) * 6) : t - ufo.tik < 0.12 ? -2 : 0;
        S.plaat(UFO, ufo.x - 11, py - hup);
        if (na < 0) for (let i = 0; i < 3; i++) stip(ufo.x - 6 + i * 6, py + 10 + (Math.floor(t * 12 + i) % 3), "#FF9A2E");
        spat.teken(dt);
        stand(S, punten);
        kop(S, "MUUR VAN STERREN", t, 2, undefined, 0.66);
        if (na > 1) kop(S, "KIEKEBOE!", na - 1, 3.6, (j) => GOUDKL[j], (oy + mh + 26) / Hb);
        praat(S, "GEVONDEN!", ufo.x, py - 8, "#5FD88A", na - 2.4, 2.2);
        if (na > 5.6) this.duur = Math.min(this.duur, t);
        S.toon();
      },
    };
  });

  // ---- Vallende blokken: van losse delen naar een raket. Er blijft er één over.
  // De delen in volgorde van plaatsen, elk vakje als rij en kolom (hexadecimaal). Ze passen precies en vallen vrij naar beneden.
  const DELEN = "c5d4d5|c1c2d0d1|c8c9d8d9|a4a5b4b5c4|b0b1b2c0|b6b7b8c7|a7a8a9b9|9394a3b3|95969798a6|9192a0a1a2|75838485|67778687|6272737482|46566676|53636465|324252|36374757|445455|25343545|1323243343|151626|040514".split("|").map((q) => q.match(/../g).map((k) => [...k].map((l) => parseInt(l, 16))));
  scene("arcade_blokken", "pixel", (A) => {
    const S = Blokken(A), P = pixelhemel(A, S), { B, H: Hb, zet, stip, tel, b } = S, spat = brokken(S, 50);
    const Z = klem(Math.floor(Math.min((B - 46) / 10, (Hb - 62) / 14)), 5, 9), rb = Z * 10, rh = Z * 14, grond = Hb - 13, rx = Math.round(B / 2 - rb / 2), ry = grond - 3 - rh, vol = new Set(DELEN.flat().map(([r, k]) => r * 10 + k)), heeft = (r, k) => k >= 0 && k < 10 && vol.has(r * 10 + k);
    const STOF = [["#BCD8FF", "#4F88E0", "#2F5CB0", "#1A3670"], ["#FFF6C0", "#FFC83A", "#D98A1E", "#8A4E0E"], ["#FFFFFF", "#C8D0E4", "#8A94B4", "#4E5678"], ["#FFC8B0", "#F0603C", "#B03A2C", "#6E1E22"], ["#C8FFE0", "#5FD88A", "#2E8F5C", "#165038"], ["#EAD0FF", "#B07CFF", "#7A48C8", "#46247E"]];
    // Elk deel is van ander materiaal: zonnepaneel, goudfolie, romp, tank, printplaat of een stuk met een raampje.
    const delen = DELEN.map((L, n) => {
      const r0 = Math.min(...L.map((q) => q[0])), k0 = Math.min(...L.map((q) => q[1])), h = Math.max(...L.map((q) => q[0])) - r0 + 1, w = Math.max(...L.map((q) => q[1])) - k0 + 1, [k, c] = doekje(w * Z, h * Z), m = (n * 5 + (n >> 2)) % 6, K = STOF[m], in2 = (r, q) => L.some(([a, e]) => a === r && e === q), vul = (x, y, br, hg, kl) => ((c.fillStyle = kl), c.fillRect(x, y, br, hg));
      for (const [r, q] of L) {
        const x = (q - k0) * Z, y = (r - r0) * Z, M = Math.floor(Z / 2);
        vul(x, y, Z, Z, K[1]);
        if (m === 0) for (let i = 1; i < Z; i += 3) vul(x + i, y, 1, Z, K[2]), vul(x, y + i, Z, 1, K[2]);
        if (m === 1) for (let i = 0; i < Z * 2; i++) vul(x + Math.floor(husselen(i, n) * Z), y + Math.floor(husselen(i, n + 40) * Z), 1, 1, i % 3 ? K[2] : K[0]);
        if (m === 2) vul(x + M, y + M, 1, 1, K[3]), vul(x + 1, y + Z - 2, Z - 2, 1, K[2]);
        if (m === 3) vul(x, y + M - 1, Z, 2, "#F4F7FF");
        if (m === 4) vul(x + 2, y + 2, Z - 4, 1, K[0]), vul(x + 2, y + 2, 1, Z - 3, K[0]), vul(x + Z - 3, y + Z - 3, 1, 1, "#FFF6C0");
        if (m === 5) vul(x + 2, y + 2, Z - 4, Z - 4, "#2C6FD0"), vul(x + 2, y + 2, 2, 1, "#A8E4FF");
        if (!in2(r - 1, q)) vul(x, y, Z, 1, K[0]);
        if (!in2(r, q - 1)) vul(x, y, 1, Z, K[0]);
        if (!in2(r + 1, q)) vul(x, y + Z - 1, Z, 1, K[3]);
        if (!in2(r, q + 1)) vul(x + Z - 1, y, 1, Z, K[3]);
      }
      return { L, k, x: rx + k0 * Z, y: ry + r0 * Z, w: w * Z, h: h * Z, rij: Math.max(...L.map((q) => q[0])), draai: 1 + (n * 7) % 3 };
    });
    // De raket zoals hij wordt: rond belicht, met een punt, vinnen en een patrijspoort.
    const [romp, rc] = doekje(rb, rh), WIT = ["#FFFFFF", "#E8EEFA", "#BFC9E6", "#8A94B8", "#56608A"], ROOD = ["#FFD0B8", "#FF8A5C", "#F0603C", "#B83A30", "#7A2028"], STAAL = ["#C8D0E4", "#9AA4C4", "#6C789E", "#48527A", "#2E3658"], pr = Z * 1.05;
    for (let y = 0; y < rh; y++) {
      const r = Math.floor(y / Z), KR = [...Array(10).keys()].filter((k) => heeft(r, k));
      for (let x = 0; x < rb; x++) {
        const k = Math.floor(x / Z), i = x % Z, j = y % Z;
        if (!heeft(r, k)) continue;
        // Schuine hoeken in plaats van trapjes.
        if (!heeft(r - 1, k) && ((!heeft(r, k - 1) && i + j < Z - 1) || (!heeft(r, k + 1) && Z - 1 - i + j < Z - 1))) continue;
        const vin = r > 8 && (k < 2 || k > 7), van = r > 8 ? (k < 2 ? 0 : k > 7 ? 8 : 2) : KR[0], tot = r > 8 ? (k < 2 ? 2 : k > 7 ? 10 : 8) : KR.at(-1) + 1, f = ((x / Z - van) / (tot - van)) * 2 - 1;
        const K = r > 11 ? STAAL : vin || r < 3 || r === 8 ? ROOD : WIT, d = Math.hypot(x - rb / 2 + 0.5, y - Z * 5);
        let kl = K[klem(Math.round(1.2 + (f + 0.35) ** 2 * 2.1 + (f > 0 ? f * 0.8 : 0) + raster(x, y) * 0.7), 0, 4)];
        if (r === 3 && j === 0) kl = "#56608A";
        if (d < pr + 1.6) kl = d > pr ? "#6C789E" : d > pr - 1 ? "#0E2A66" : "#2C6FD0";
        rc.fillStyle = kl;
        rc.fillRect(x, y, 1, 1);
      }
    }
    for (const [i, j] of [[-3, -3], [-2, -3], [-3, -2]]) (rc.fillStyle = "#A8E4FF"), rc.fillRect(Math.round(rb / 2) + i, Z * 5 + j, 1, 1);
    // Wanneer elk deel begint, en hoe lang het erover doet: steeds vlotter.
    let t0 = 1.5;
    for (const [i, q] of delen.entries()) (q.t = t0), (q.d = tussen(1.02, 0.46, klem(i / 13))), (t0 += q.d);
    const KLAAR = t0 + 0.3, STIJG = KLAAR + 2.5, WEG = STIJG + 2.6, rijOp = Array.from({ length: 14 }, (_, r) => Math.max(...delen.filter((q) => q.L.some((k) => k[0] === r)).map((q) => q.t + q.d * 0.86))), hang = 27, rook = [], REST = plaat(["yyyyyy", "yOyyOy", "yyyyyy", "yy....", "yOy...", "yyy..."], P8), KRAAN = plaat(["......hhhhh......", ".....hhgggh h....", "....hhkgkghh.....", "..lllllllllllll..", ".ldyldldyldldyld.", "..sssssssssssss.."].map((r) => r.replace(" ", "h")), P8), BOEK = plaat(["wwwkwww", "wddkddw", "wwwkwww", "wddkdww", "wwwkwww"], P8);
    const plek = (q, t) => {
      // Zwaaiend onder de kraan, in kwartslagen gedraaid, en dan los.
      const u = klem((t - q.t) / q.d), i = delen.indexOf(q), vx = i ? delen[i - 1].x + delen[i - 1].w / 2 : -20, x = tussen(vx, q.x + q.w / 2, glad(klem(u / 0.42))), val = klem((u - 0.46) / 0.4) ** 1.7;
      return { u, x: Math.round(x), y: Math.round(tussen(hang + q.h / 2, q.y + q.h / 2, val)), draai: Math.max(0, q.draai - Math.floor(u / 0.11)), los: u > 0.46, vast: u >= 0.86 };
    };
    return {
      duur: WEG + 6.2, scherm: S,
      teken(t, dt) {
        const lift = t > STIJG ? 26 * (t - STIJG) ** 2 + 4 * (t - STIJG) : 0, beef = t > STIJG - 0.9 && t < WEG ? Math.round((Math.random() - 0.5) * 2) : 0, bezig = delen.findIndex((q) => t < q.t + q.d), staat = 14 - rijOp.filter((q) => q <= t).length;
        P.ruimte(t, 0.4);
        b.globalAlpha = 0.55;
        P.lijnen("#2C3568");
        for (const q of P.L) P.lijf(q);
        b.globalAlpha = 1;
        // De bouwtekening: stippellijnen om wat er moet komen.
        if (t < KLAAR) for (const k of vol) {
          const r = Math.floor(k / 10), c = k % 10, X = rx + c * Z, Y = ry + r * Z, kl = "#3F5CB8";
          for (let i = 0; i < Z; i += 2) {
            if (!heeft(r - 1, c)) stip(X + i, Y, kl);
            if (!heeft(r + 1, c)) stip(X + i, Y + Z - 1, kl);
            if (!heeft(r, c - 1)) stip(X, Y + i, kl);
            if (!heeft(r, c + 1)) stip(X + Z - 1, Y + i, kl);
          }
          if ((r + c) % 2) stip(X + (Z >> 1), Y + (Z >> 1), "#24346E");
        }
        // De toren ernaast. De armen gaan open als hij vertrekt.
        const tx = rx + rb + 4, arm = Math.round(zacht(t, STIJG - 1.4, STIJG - 0.5) * 6);
        for (let y = ry + 4; y < grond; y++) zet(tx, y, 1, 1, "#F0603C"), zet(tx + 7, y, 1, 1, "#A82A3C"), stip(tx + 1 + Math.abs(((y - ry) % 12) - 6), y, "#D9801E");
        for (let y = ry + 4; y < grond; y += 12) zet(tx, y, 8, 1, "#FF8A5C");
        for (const r of [4, 8]) if (staat <= r) zet(tx - 4 + arm, ry + r * Z + 2, 4, 2, "#BFC9E6");
        if (Math.floor(t * 2) % 2) zet(tx + 3, ry + 1, 2, 2, "#FF4A4A");
        // De grond.
        for (let x = 0; x < B; x++) {
          const y = grond + Math.round(Math.sin(x * 0.08) * 0.8);
          zet(x, y, 1, Hb - y, "#22264A"), stip(x, y, "#56608A");
          if (husselen(x, 5) > 0.65) stip(x, y + 3 + Math.floor(husselen(x, 6) * 6), "#343A66");
        }
        zet(rx - 3, grond - 3, rb + 6, 3, "#6C789E"), zet(rx - 3, grond - 3, rb + 6, 1, "#BFC9E6");
        for (let x = rx; x < rx + rb; x += 8) zet(x, grond - 1, 4, 1, "#FFD24A");
        if (t < KLAAR) {
          for (const q of delen) {
            const s = plek(q, t);
            if (s.u <= 0) continue;
            if (dt && s.vast && !q.op) (q.op = true), spat.erbij(s.x, q.y + q.h, 7, ["#BFC9E6", "#6C789E", "#FFFFFF"], 34, 0.4);
            if (s.vast) for (const [r, k] of q.L) {
              if (rijOp[r] <= t) continue;
              const k0 = (q.x - rx) / Z, r0 = (q.y - ry) / Z;
              b.drawImage(q.k, (k - k0) * Z, (r - r0) * Z, Z, Z, rx + k * Z, ry + r * Z, Z, Z);
            } else {
              b.save();
              b.imageSmoothingEnabled = false;
              b.translate(s.x, s.y);
              b.rotate((s.draai * Math.PI) / 2);
              b.drawImage(q.k, -Math.round(q.w / 2), -Math.round(q.h / 2));
              b.restore();
              if (!s.los) for (let j = 0; j < s.y - hang + 6; j += 2) for (const k of [-1, 1]) stip(s.x + k * (2 + j * 0.42), hang - 7 + j, j % 4 ? "#6BFFB0" : "#2E8F5C");
            }
          }
          for (let r = 0; r < 14; r++) if (rijOp[r] <= t) {
            // Een volle rij wordt met een lichtflits een stuk romp.
            const u = t - rijOp[r];
            b.drawImage(romp, 0, r * Z, rb, Z, rx, ry + r * Z, rb, Z);
            if (u < 0.3) for (let k = 0; k < 10; k++) if (heeft(r, k) && Math.abs(k - 4.5) < u * 34) zet(rx + k * Z, ry + r * Z, Z, Z, u < 0.16 ? "#FFFFFF" : "#A8E4FF");
          }
        } else if (ry - lift + rh > -30) {
          // Klaar: glimmen, aftellen, en weg.
          const Y = ry - lift, u = t - STIJG;
          b.drawImage(romp, rx + beef, Math.round(Y));
          const g = (t - KLAAR) * 130;
          if (t < KLAAR + 1.4) for (let j = 0; j < rh; j += 1) for (let i = 0; i < 4; i++) {
            const X = Math.round(g - j * 0.5 + i), r = Math.floor(j / Z), k = Math.floor(X / Z);
            if (X >= 0 && heeft(r, k)) stip(rx + X, Y + j, "#FFFFFF");
          }
          // Wie er in zit, zwaait.
          const mx = rx + rb / 2 + beef, my = Math.round(Y + Z * 5);
          zet(mx - 3, my - 3, 6, 6, "#F4F7FF"), zet(mx - 2, my - 2, 4, 3, "#2C6FD0"), stip(mx - 1, my - 2, "#A8E4FF"), stip(mx + 3, my - (Math.floor(t * 6) % 2 ? 3 : 1), "#F4F7FF");
          if (u > -0.9) for (const [i, k] of [[0, 0.5], [1, 3], [2, 5], [3, 7], [4, 9.5]]) {
            const l = (u < 0 ? 5 : 14 + Math.min(18, u * 14)) * (0.7 + Math.random() * 0.5) * (i % 2 ? 1 : 0.75);
            for (let j = 0; j < l; j++) {
              const q = j / l, w2 = Math.max(1, Math.round(Z * 0.85 * (1 - q)));
              zet(rx + k * Z - w2 / 2 + (Math.random() - 0.5) * 2, Y + rh + j, w2, 1, VUURKL[klem(Math.floor(q * 6 + Math.random()), 0, 6)]);
            }
          }
          if (dt && u > -0.9 && Y + rh > grond - 90) for (let i = 0; i < 4; i++) {
            const k = i % 2 ? 1 : -1;
            rook.push({ x: rx + rb / 2 + k * rb * 0.3 * Math.random(), y: grond - 2 - Math.random() * 3, vx: k * (20 + Math.random() * 70), vy: -Math.random() * 14, t: 0, r: 2 + Math.random() * 3 });
          }
          if (dt && u > 0.4) rook.push({ x: rx + rb / 2 + (Math.random() - 0.5) * rb * 0.6, y: Y + rh + 26, vx: (Math.random() - 0.5) * 16, vy: 8, t: 0, r: 2 + Math.random() * 3 });
        }
        for (const q of rook) {
          q.t += dt;
          q.x += q.vx * dt;
          q.y += q.vy * dt;
          q.vx *= 1 - dt * 1.4;
          const r = Math.round(q.r + q.t * 3.4), f = q.t / 2.4;
          q.y = Math.min(q.y, grond - r + 2);
          for (let j = -r; j <= r; j++) {
            const w2 = Math.round(Math.sqrt(r * r - j * j));
            for (let i = -w2; i <= w2; i++) if (raster(Math.round(q.x) + i, Math.round(q.y) + j) + 0.5 > f * 1.1) stip(q.x + i, q.y + j, q.t < 0.18 ? "#FFE27A" : j < -r * 0.2 && i < r * 0.4 ? "#F4F7FF" : j < r * 0.45 ? "#BFC9E6" : "#8A94B8");
          }
        }
        for (let i = rook.length; i--; ) if (rook[i].t > 2.3) rook.splice(i, 1);
        while (rook.length > 90) rook.shift();
        if (bezig >= 0 && t > 0.6) {
          const s = plek(delen[bezig], Math.max(t, delen[bezig].t)), kx = t < delen[0].t ? -20 : s.x;
          S.plaat(KRAAN, kx - 8, 13 + Math.round(Math.sin(t * 5)));
          // Wat er straks komt, in de hoek.
          const v = delen[bezig + 1];
          if (!tel && v) {
            zet(6, 18, 52, 40, "#0E1230"), zet(6, 18, 52, 1, "#56608A"), zet(6, 57, 52, 1, "#56608A"), zet(6, 18, 1, 40, "#56608A"), zet(57, 18, 1, 40, "#56608A");
            const f = Math.min(1, 46 / v.w, 34 / v.h);
            b.drawImage(v.k, Math.round(32 - (v.w * f) / 2), Math.round(38 - (v.h * f) / 2), Math.round(v.w * f), Math.round(v.h * f));
          }
        } else if (t > KLAAR && t < KLAAR + 1.6) S.plaat(KRAAN, tussen(delen.at(-1).x, B + 30, (t - KLAAR) / 1.5), 13 - (t - KLAAR) * 6);
        // De monteur leest de handleiding, juicht, en houdt dan iets over.
        const na = t - WEG, ax = Math.max(5, rx - (tel ? 21 : 34)), hup = t > KLAAR && t < KLAAR + 1.2 ? Math.round(Math.abs(Math.sin(t * 9)) * 6) : 0;
        S.plaat(hup ? POP.juich : POP.kijk, ax, grond - 11 - hup);
        if (t < KLAAR) S.plaat(BOEK, ax + 2, grond - 6 + (Math.sin(t * 2.4) > 0.9 ? -1 : 0));
        if (na > 0) S.plaat(REST, ax + 3, na < 0.9 ? grond - 6 : grond - 6 - Math.round(zacht(na, 0.9, 1.3) * 14));
        if (na > 1.9) {
          // Ver weg vliegt de raket nu wat onzeker.
          const pad = (q) => [tussen(B * 0.1, B * 1.05, q / 3.4), Hb * 0.36 - Math.sin(q * 5.2) * 13 - q * 5], u = na - 1.9, [x, y] = pad(u);
          for (let i = 1; i < 26; i++) if (u - i * 0.05 > 0) {
            const [a, c] = pad(u - i * 0.05);
            stip(a + (husselen(i, 3) - 0.5) * 2, c, i < 4 ? "#FFC83A" : i < 12 ? "#8A94B8" : "#48527A");
          }
          zet(x - 1, y - 1, 4, 3, "#F4F7FF"), zet(x + 3, y, 2, 1, "#F0603C"), zet(x - 2, y - 2, 1, 5, "#F0603C");
        }
        spat.teken(dt);
        kop(S, "VALLENDE BLOKKEN", t, 1.7, undefined, 0.42);
        if (t < KLAAR) S.tekst(`${Math.max(0, bezig < 0 ? 22 : bezig)}/22`, B - 5 - breed("22/22"), 5, 1, "#F4F7FF");
        const telaf = Math.ceil((STIJG - t) / 0.7);
        if (telaf > 0 && telaf < 4) S.midden(telaf, Math.max(10, ry - 44), 4, (j) => VUURKL[j]);
        if (t > STIJG && t < STIJG + 1.1) kop(S, "START!", t - STIJG + 0.4, 1.5, (j) => GOUDKL[j], 0.16);
        praat(S, "EH… DEZE HADDEN WE NOG OVER.", ax + 5, grond - 24, "#5FD88A", na - 1.4, 3.8);
        S.toon();
      },
    };
  });

  // ---- Eindbaas: hij heeft altijd nog een balk. Tot iemand hem even aantikt.
  scene("arcade_baas", "pixel", (A) => {
    const S = Blokken(A), P = pixelhemel(A, S), { B, H: Hb, zet, stip, tel, b } = S, spat = brokken(S);
    const f = tel ? 0.74 : 1, bw = Math.round(122 * f), bh = Math.round(112 * f), HELD = plaat(["ww..........", "www..hh.....", "RwwwwhbbwW..", "RwwwwwwwwwwR", "RrrrrrrrrrW.", "www.dd......", "ww.........."], { ...P8, W: "#DCE6FF" });
    // Het gevaarte: een gepantserde krab van een schip, met één groot oog.
    const PL = { paars: ["#F0D8FF", "#C08CFF", "#8450CC", "#4E2C8A", "#28164C"], staal: ["#E8EEFA", "#A8B4D4", "#6C789E", "#434C74", "#23294A"], rood: ["#FFD8C0", "#FF8A5C", "#D8443C", "#8E2436", "#4A1428"], goud: ["#FFFBE0", "#FFD24A", "#D98A1E", "#8A4E0E", "#4A2606"] };
    const [romp, rc] = doekje(bw, bh);
    {
      const bol = (x, y, cx, cy, rx, ry) => {
        const dx = (x - cx) / rx, dy = (y - cy) / ry, e = dx * dx + dy * dy;
        return e > 1 ? null : [dx, dy, Math.sqrt(1 - e)];
      };
      const licht = ([x, y, z]) => klem(1 - (-x * 0.5 - y * 0.62 + z * 0.62) * 0.95, 0, 1) * 4.2;
      for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) {
        const x = i / f, y = j / f, ys = Math.abs(y - 56), b0 = y < 56 ? -1 : 1;
        let kl = null, v = 0, n;
        // Van achter naar voren: motoren, vinnen, scharen, romp, kop.
        if (x > 98 && x < 116 && ys < 26 && ys % 13 > 1.5) (kl = "staal"), (v = Math.abs((ys % 13) - 7) * 0.42 + (x > 111 ? 1.6 : 0.4));
        if (ys > 22 && ys < 50 && x > 74 + (50 - ys) * 0.1 && x < 88 + (ys - 22) * 0.75 && x > 60 + ys * 0.55) (kl = "rood"), (v = 1.6 + (b0 > 0 ? 1.2 : 0) + ((x - ys) % 9 < 1.2 ? 1.4 : 0));
        const ax = x - 42, ay = ys - 30, ad = Math.hypot(ax, ay * 1.05), dikte = tussen(3, 9, klem((x - 6) / 40));
        if (Math.abs(ad - 25) < dikte && ay > -4) (kl = "staal"), (v = 1.5 + ((ad - 25) / dikte) * -1.2 * b0 * -1 + (Math.atan2(ay, ax) * 6 % 1.6 < 0.24 ? 1.8 : 0) + (b0 > 0 ? 0.7 : 0));
        if ((n = bol(x, y, 72, 56, 38, 31))) (kl = "paars"), (v = licht(n) + (Math.abs((x - 72 + ys * ys * 0.012) % 15) < 1 ? 1 : 0));
        if (ys < 3.5 && x > 58 && x < 108) (kl = "goud"), (v = 1.2 + ys * 0.5);
        if ((n = bol(x, y, 40, 56, 25, 24))) (kl = "staal"), (v = licht(n) * 0.95 + (Math.abs(Math.hypot(n[0], n[1]) - 0.86) < 0.03 ? 1 : 0));
        for (const c of [[66, 26], [66, 86]]) if ((n = bol(x, y, ...c, 10, 9))) (kl = "goud"), (v = licht(n));
        if (!kl) continue;
        rc.fillStyle = PL[kl][klem(Math.round(v + raster(i, j) * 0.8), 0, 4)];
        rc.fillRect(i, j, 1, 1);
      }
      for (const Y of [43, 69]) for (let x = 64; x < 98; x += 7) (rc.fillStyle = "#4A2606"), rc.fillRect(Math.round(x * f) - 1, Math.round(Y * f) - 1, 4, 4), (rc.fillStyle = "#FFE27A"), rc.fillRect(Math.round(x * f), Math.round(Y * f), 2, 2);
    }
    const bx1 = B - bw + Math.round(10 * f), by = Math.round(Hb * 0.55 - bh / 2), hx = tel ? 14 : 30, balkB = tel ? 88 : 128, KLEUR = ["#5FD88A", "#FFD24A", "#FF9A2E", "#F0603C", "#FF6FB4", "#B07CFF", "#7F9CFF", "#4FE0D0"];
    // Het verloop: balk een, balk twee, balk drie... en dan komt er iemand langs.
    const LEEG = [[2.6, 5.2], [6.9, 9.1], [10.1, 11.3]], TIK = 16.4, VAL = TIK + 1.5, MAX = tel ? 21 : 19, BOEM = VAL + MAX * 0.075 + 0.2, UIT = BOEM + 1.9, DUUR = UIT + 6, STRAAL = [7.7, 11.9];
    const balken = (t) => 1 + (t > 5.9 ? 1 : 0) + (t > 9.6 ? 1 : 0) + Math.floor(klem((t - 11.9) / 1.5) * (MAX - 3));
    const over = (i, t) => (t > VAL ? klem(1 - (t - VAL - (MAX - 1 - i) * 0.075) / 0.12) : 1) * (i < 3 ? 1 - fase(t, ...LEEG[i]) : 1);
    let kogels = [], bollen = [], held = { y: by + bh / 2 }, koel = 0, vuur = 2.4, stukken = null;
    const levens = (t) => 3 - (t > STRAAL[0] + 0.35 ? 1 : 0) - (t > STRAAL[1] + 0.35 ? 1 : 0) + (t > UIT + 1 ? 2 : 0);
    const ster = (t) => {
      // Trinity's sterretje komt uit haar hoek aanzweven.
      const doel = [bx1 + 13 * f, by + 50 * f], van = [A.T.x / S.p, A.T.y / S.p], q = zacht(t, TIK - 2.7, TIK - 0.1), r = zacht(t, TIK + 1.1, TIK + 3.6), k = t < TIK + 1 ? q : 1 - r;
      return [tussen(van[0], doel[0], k), tussen(van[1], doel[1], k) - Math.sin(k * Math.PI) * Hb * 0.42 - (t > TIK - 0.1 && t < TIK + 0.12 ? -2 : 0)];
    };
    return {
      duur: DUUR, scherm: S,
      teken(t, dt) {
        const bx = tussen(B + 8, bx1, zacht(t, 0.6, 2.4)) + (t > VAL ? Math.round((Math.random() - 0.5) * 3) : 0), wieg = t < TIK - 1 ? Math.sin(t * 1.3) * 5 : 0, Y = by + wieg * (1 - fase(t, TIK - 2, TIK - 1)), oog = [bx + 30 * f, Y + 56 * f], stil = t > TIK - 2.2, mis = [5.2, 9.1].some((q) => t > q && t < q + 0.7), straal = STRAAL.find((q) => t > q - 0.8 && t < q + 0.7);
        if (dt) {
          if (!stil && !mis && t > 2.3) {
            if (t > koel) (koel = t + 0.11), kogels.push({ x: hx + 12, y: held.y + 3 });
            if (t > vuur && t < TIK - 2.6) {
              // Een waaier uit de beide koepels, steeds dichter.
              const n = t < 6 ? 3 : t < 10 ? 5 : 7;
              vuur = t + (t < 6 ? 1 : 0.75);
              for (const k of [26, 86]) for (let i = 0; i < n; i++) {
                const h = Math.PI + ((i - (n - 1) / 2) / n) * 1.3;
                bollen.push({ x: bx + 56 * f, y: Y + k * f, vx: Math.cos(h) * 58, vy: Math.sin(h) * 58 });
              }
            }
          }
          for (const q of kogels) q.x += 230 * dt;
          kogels = kogels.filter((q) => {
            if (q.x < bx + 14 * f || Math.abs(q.y - Y - 56 * f) > 40 * f) return q.x < B;
            spat.erbij(q.x, q.y, 3, ["#FFFFFF", "#FFD24A"], 45, 0.25);
            return false;
          });
          for (const q of bollen) if (!stil) (q.x += q.vx * dt), (q.y += q.vy * dt);
          else if (t > TIK + 0.3 && Math.random() < dt * 5) (q.weg = true), spat.erbij(q.x, q.y, 5, ["#FFF6C0", "#FF8AC8"], 30, 0.5);
          bollen = bollen.filter((q) => !q.weg && q.x > -5 && q.y > -5 && q.y < Hb + 5);
          // De held zoekt steeds het rustigste plekje op.
          let beste = [1e9, held.y];
          for (let y = 24; y < Hb - 18; y += 4) {
            let k = Math.abs(y - held.y) * 0.012 + Math.abs(y - oog[1]) * 0.006;
            for (const q of bollen) {
              const u = (hx + 6 - q.x) / q.vx;
              if (u > -0.05 && u < 1.6) k += Math.exp(-(((q.y + q.vy * u - y - 3) / 8) ** 2)) * (1.7 - u);
            }
            if (k < beste[0]) beste = [k, y];
          }
          const wil = straal ? oog[1] - 3 : stil ? oog[1] + 14 : beste[1];
          held.y += klem(wil - held.y, -dt * 74, dt * 74);
        }
        P.ruimte(t, 0.3, "#0C0820", stil ? 1 : 5);
        b.globalAlpha = 0.28;
        for (const q of P.L) P.lijf(q);
        b.globalAlpha = 1;
        // De balken, achter alles langs: er komt geen eind aan.
        const n = balken(t);
        if (t < BOEM) S.tekst(V("EINDBAAS"), B - 5 - breed(V("EINDBAAS")), 5, 1, "#FF6A4A");
        if (t > 1.6) for (let i = 0; i < n; i++) {
          const y = 15 + i * (tel ? 8 : 9) + Math.max(0, t - BOEM - (n - i) * 0.03) ** 2 * 260, nieuw = t > 11.9 && t < 13.5 && i === n - 1, v = over(i, t);
          if (y > Hb) continue;
          zet(B - 6 - balkB, y, balkB + 2, 6, nieuw ? "#FFFFFF" : "#0A0618"), zet(B - 5 - balkB, y + 1, balkB, 4, "#343A5E");
          const w2 = Math.round(balkB * v * (i ? 1 : zacht(t, 1.6, 2.4)));
          if (w2) zet(B - 5 - w2, y + 1, w2, 4, KLEUR[i % 8]), zet(B - 5 - w2, y + 1, w2, 1, "#FFFFFF");
        }
        if (t < BOEM) {
          // De motoren, het oog en de lach.
          for (const k of [36, 49, 63, 76]) for (let i = 0; i < 9; i++) if (Math.random() < 0.8) zet(bx + 115 * f + i, Y + k * f - 2 + Math.random() * 3, 1, 2, VUURKL[klem(Math.floor(i * 0.7 + Math.random()), 0, 6)]);
          for (const k of [26, 86]) zet(bx + 50 * f, Y + k * f - 2, 12 * f, 4, "#8A4E0E"), zet(bx + 50 * f, Y + k * f - 2, 12 * f, 1, "#FFD24A"), zet(bx + 49 * f, Y + k * f - 3, 2, 6, "#FFE27A");
          b.drawImage(romp, Math.round(bx), Math.round(Y));
          const R = Math.round(11 * f), lacht = [5.9, 9.6, 11.9].some((q) => t > q && t < q + 1.7), laad = straal && t < straal ? 1 - (straal - t) / 0.8 : 0, schrik = t > TIK, hoek = schrik ? 0 : Math.atan2(held.y - oog[1], hx - oog[0]), kx = schrik ? (t < TIK + 0.9 ? -4 * f : Math.round(Math.sin(t * 13) * 4)) : Math.cos(hoek) * 4 * f, ky = schrik ? (t < TIK + 0.9 ? -4 * f : 0) : Math.sin(hoek) * 4 * f, dicht = t % 3.1 < 0.12 || (schrik && t < TIK + 0.55 && Math.floor(t * 7) % 2);
          for (let j = -R - 1; j <= R + 1; j++) for (let i = -R - 1; i <= R + 1; i++) {
            const d = Math.hypot(i, j), e = Math.hypot(i - kx, j - ky);
            if (d > R + 1) continue;
            const lid = dicht || (lacht && j < -R * 0.15) || (!schrik && j < -R * 0.62);
            stip(oog[0] + i, oog[1] + j, d > R ? "#23294A" : lid ? (j % 2 ? "#8450CC" : "#6A3FB8") : e < R * 0.24 ? "#0A0618" : e < R * 0.52 ? (laad ? VUURKL[Math.floor((1 - laad) * 5)] : e < R * 0.36 ? "#FF8A5C" : "#D8443C") : i + j < 0 ? "#FFFFFF" : "#DCE6FF");
          }
          // Een bek met tanden, die opengaat als hij lacht.
          const mw = Math.round(22 * f), open = lacht ? 3 + Math.round(Math.abs(Math.sin(t * 16)) * 4) : schrik ? 5 : 2, my = Math.round(oog[1] + 16 * f);
          zet(oog[0] - mw / 2 + 2, my, mw, open, "#1A0A1E");
          for (let i = 0; i < mw - 2; i += 4) zet(oog[0] - mw / 2 + 3 + i, my, 2, Math.min(2, open), "#FFFFFF"), open > 4 && zet(oog[0] - mw / 2 + 5 + i, my + open - 2, 2, 2, "#FFFFFF");
          if (laad) for (let i = 0; i < 14; i++) {
            const h = husselen(i, 3) * TAU, r = (1 - ((t * 2.4 + husselen(i, 4)) % 1)) * 26;
            stip(oog[0] + Math.cos(h) * r, oog[1] + Math.sin(h) * r, i % 2 ? "#FFB03A" : "#FFF3B0");
          }
          if (straal && t >= straal) {
            // De oogstraal.
            const w2 = Math.round(6 * Math.sin(klem((t - straal) / 0.7) * Math.PI)) + 1;
            for (const [h, k] of [[w2 + 3, "#D8443C"], [w2, "#FF9A2E"], [Math.max(1, w2 - 3), "#FFFFFF"]]) zet(0, oog[1] - h / 2, oog[0] - R, h, k);
          }
          // Vol treffers, zonder dat het veel uithaalt.
          if (mis) for (let i = 0; i < 4; i++) S.poef(bx + (30 + husselen(i, 5) * 70) * f, Y + (24 + husselen(i, 6) * 62) * f, 13, ((t * 1.7 + i * 0.25) % 1), i * 30);
          // Barsten, als het eindelijk misgaat.
          if (t > VAL) for (let i = 0; i < Math.min(9, (t - VAL) * 7); i++) {
            let X = bx + 13 * f, Q = Y + 50 * f, h = -0.9 + (i / 8) * 1.9;
            for (let j = 0; j < 9; j++) {
              const x2 = X + Math.cos(h) * 7 * f, y2 = Q + Math.sin(h) * 7 * f;
              if (x2 > bx + bw - 8 || y2 < Y + 14 || y2 > Y + bh - 14) break;
              S.lijn(X, Q, x2, y2, j % 2 ? "#0A0618" : "#FFF3B0"), (X = x2), (Q = y2), (h += (husselen(i, j) - 0.5) * 1.5);
            }
          }
        } else {
          // Uit elkaar: elk stuk valt zijn eigen kant op.
          stukken ??= Array.from({ length: 30 }, (_, i) => ({ i: i % 6, j: Math.floor(i / 6), vx: (husselen(i, 7) - 0.5) * 70, vy: -20 - husselen(i, 8) * 50, w: (husselen(i, 9) - 0.5) * 5 }));
          const u = t - BOEM, sw = bw / 6, sh = bh / 5;
          for (const q of stukken) {
            const y = Y + (q.j + 0.5) * sh + q.vy * u + 60 * u * u;
            if (y > Hb + 30) continue;
            b.save();
            b.translate(Math.round(bx1 + (q.i + 0.5) * sw + q.vx * u), Math.round(y));
            b.rotate(Math.round((q.w * u) / 0.4) * 0.4);
            b.imageSmoothingEnabled = false;
            b.drawImage(romp, q.i * sw, q.j * sh, sw, sh, -sw / 2, -sh / 2, sw, sh);
            b.restore();
          }
          for (let i = 0; i < 11; i++) S.poef(bx1 + (10 + husselen(i, 12) * 95) * f, by + (10 + husselen(i, 13) * 90) * f, 20 + husselen(i, 14) * 16, (u - i * 0.11) / 0.8, i * 50);
          if (u < 0.14) zet(0, 0, B, Hb, u < 0.07 ? "#FFFFFF" : "#FFE27A");
          if (u > 0.9) {
            // Wie er al die tijd aan de knoppen zat.
            const x = bx1 + 40 * f, y = by + 50 * f + Math.sin(t * 2) * 3, boos = t > UIT && t < UIT + 2.4 ? Math.round(Math.sin(t * 30)) : 0;
            zet(x - 7, y - 4, 5, 16, "#8E2436"), zet(x - 7, y - 4, 5, 1, "#FF8A5C"), zet(x - 7, y + 8, 18, 5, "#D8443C"), zet(x - 7, y + 8, 18, 1, "#FF8A5C"), zet(x - 5, y + 13, 2, 3, "#6C789E"), zet(x + 7, y + 13, 2, 3, "#6C789E");
            S.plaat(POP.kijk, x - 2 + boos, y - 3);
            zet(x + 8 + boos, y + 5, 7, 3, "#434C74"), zet(x + 11 + boos, y + 1 - Math.abs(boos), 1, 4, "#BFC9E6"), zet(x + 10 + boos, y - 1 - Math.abs(boos), 3, 3, "#F0603C");
          }
        }
        for (const q of kogels) zet(q.x, q.y, 6, 1, "#FFF3B0"), zet(q.x + 5, q.y, 2, 1, "#FFFFFF");
        for (const q of bollen) {
          const w2 = Math.floor(t * 10) % 2 && !stil;
          zet(q.x - 2, q.y - 1, 5, 3, w2 ? "#FF8AC8" : "#D8449A"), zet(q.x - 1, q.y - 2, 3, 5, w2 ? "#FF8AC8" : "#D8449A"), zet(q.x - 1, q.y - 1, 3, 3, "#FFFFFF");
        }
        // De held, met zijn hartjes.
        const geraakt = STRAAL.some((q) => t > q + 0.1 && t < q + 1.3), blij = t > BOEM + 0.6 ? Math.sin(t * 5) * 6 : 0, hy = held.y + blij;
        if (!geraakt || Math.floor(t * 14) % 2) {
          S.plaat(HELD, hx, hy);
          for (let i = 0; i < 6; i++) stip(hx - 1 - i, hy + 3 + (Math.random() - 0.5) * 2, VUURKL[Math.min(6, i)]);
        }
        for (let i = 0; i < 3; i++) S.tekst("♥", 5 + i * 8, 5, 1, i < levens(t) ? (levens(t) === 1 && Math.floor(t * 5) % 2 ? "#FFFFFF" : "#FF4A6A") : "#343A5E");
        // Trinity's sterretje.
        if (t > TIK - 2.7 && t < TIK + 3.7) {
          const [x, y] = ster(t), l = 3 + Math.round(Math.abs(Math.sin(t * 6)) * 2);
          for (let i = 1; i < 14; i++) {
            const [a, c] = ster(t - i * 0.045);
            stip(a + (husselen(i, Math.floor(t * 9)) - 0.5) * 6, c + (husselen(i, Math.floor(t * 9) + 7) - 0.5) * 6, i < 5 ? "#FFF6C0" : "#FFC83A");
          }
          zet(x - l, y, l * 2 + 1, 1, "#FFE27A"), zet(x, y - l, 1, l * 2 + 1, "#FFE27A"), zet(x - 1, y - 1, 3, 3, "#FFFFFF");
          if (t > TIK && t < TIK + 0.35) for (let i = 0; i < 8; i++) stip(x + Math.cos(i * 0.785) * (t - TIK) * 40, y + Math.sin(i * 0.785) * (t - TIK) * 40, "#FFFFFF");
        }
        spat.teken(dt);
        if (t > 0.2 && t < 2.2 && Math.floor(t * 4) % 2 === 0) kop(S, "EINDBAAS", 1, 9, undefined, 0.3);
        const zegt = [oog[0], Y - 1];
        praat(S, "HA! TWEEDE BALK!", ...zegt, "#FF8A5C", t - 6, 1.8);
        praat(S, "EN EEN DERDE.", ...zegt, "#FF8A5C", t - 9.7, 1.6);
        praat(S, "EN NOG EEN PAAR.", ...zegt, "#FF8A5C", t - 12, 2, true);
        praat(S, "SERIEUS?", hx + 6, hy - 5, "#A8E4FF", t - 13.4, 1.5);
        praat(S, "TIK.", bx1 + 13 * f, by + 40 * f, "#FFF6C0", t - TIK, 1.1);
        praat(S, "EH…", ...zegt, "#FF8A5C", t - TIK - 0.95, 0.9, true);
        praat(S, "DAT TELT NIET!", bx1 + 42 * f, by + 40 * f, "#5FD88A", t - UIT, 2.6);
        praat(S, "BEDANKT, TRINITY!", hx + 12, hy - 5, "#A8E4FF", t - UIT - 2.9, 2.6);
        S.toon();
      },
    };
  });

  // ------------------------------------------------------------------ 16-bit: meer kleuren, diepte in lagen en een vloer die kantelt
  const kl16 = (r, g, b) => ((255 << 24) | ((klem(b, 0, 255) & 248) << 16) | ((klem(g, 0, 255) & 248) << 8) | (klem(r, 0, 255) & 248)) >>> 0;
  const naar1 = (x) => glad(klem(x));
  const hex16 = (s) => kl16(...rgbVan(s)), trap = (...h) => h.map(hex16);
  const K16 = {
    wit: trap("#1C2138", "#454F74", "#7F8BB2", "#B8C4E0", "#F4F8FF"), oranje: trap("#4E1A14", "#94341C", "#D85C28", "#FF8E3E", "#FFCF92"), grijs: trap("#0C0F1A", "#222840", "#3E4768", "#657298", "#98A6CC"),
    groen: trap("#0C2A20", "#17573A", "#2C9458", "#5FD07E", "#C4FFC8"), roze: trap("#3A0F34", "#7E2260", "#C8428C", "#FF82B8", "#FFD0E4"), goud: trap("#6A2E08", "#B86414", "#F4A624", "#FFDC66", "#FFFAD6"), rood: trap("#3A0A1A", "#7E1626", "#CC2C30", "#FF6448", "#FFB890"),
    blauw: trap("#0C1444", "#1C3488", "#2E68D0", "#62AEFF", "#D0F0FF"), teal: trap("#06121E", "#0E2C42", "#185068", "#2A8090", "#58B8AE", "#A6E8CE", "#F2FFEE"), roest: trap("#1C0810", "#481420", "#7E2A2C", "#B8503A", "#E88C54", "#FFCC90", "#FFF4D4"),
    vuur: trap("#FFFFFF", "#FFF4A8", "#FFC83C", "#FF8420", "#E03C1C", "#8E1C28", "#4A1830", "#2A1428"),
  };
  const [ZW, WI] = trap("#04040C", "#FFFFFF"), GOUDJ = (j) => K16.goud[klem(4 - (j >> 1), 0, 4)], ROODJ = (j) => K16.rood[klem(4 - (j >> 1), 1, 4)];
  let _ruis64 = null;
  const ruis64 = () => {
    if (_ruis64) return _ruis64;
    const n = wolkenruis(91), T = new Float32Array(4096);
    for (let i = 0; i < 4096; i++) T[i] = n((i & 63) / 8, (i >> 6) / 8, 8, 4);
    return (_ruis64 = T);
  };
  // Het beeld als rij getallen, één per blokje. Dat kan elk beeld opnieuw, ook met een draaiende vloer.
  function Scherm(A) {
    const p = A.tel ? 2 : klem(Math.round(Math.min(A.W / 330, A.H / 220)), 2, 4), B = Math.ceil(A.W / p), H = Math.ceil(A.H / p), [k, x] = doekje(B, H), I = x.createImageData(B, H), px = new Uint32Array(I.data.buffer), R64 = ruis64();
    const plus = (i, r, g, b) => {
      const q = px[i];
      px[i] = ((255 << 24) | (Math.min(255, ((q >> 16) & 255) + b) << 16) | (Math.min(255, ((q >> 8) & 255) + g) << 8) | Math.min(255, (q & 255) + r)) >>> 0;
    };
    const S = {
      k, p, B, H, px, plus, tel: A.tel,
      stip(X, Y, q) {
        X = Math.round(X);
        Y = Math.round(Y);
        if (X >= 0 && Y >= 0 && X < B && Y < H) px[Y * B + X] = q;
      },
      vak(X, Y, b, hh, q) {
        X = Math.round(X);
        Y = Math.round(Y);
        for (let j = Math.max(0, Y); j < Math.min(H, Y + hh); j++) for (let i = Math.max(0, X); i < Math.min(B, X + b); i++) px[j * B + i] = q;
      },
      lijn(x1, y1, x2, y2, q, dik = 1) {
        const n = Math.max(1, Math.ceil(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1))));
        for (let i = 0; i <= n; i++) S.vak(tussen(x1, x2, i / n), tussen(y1, y2, i / n), dik, dik, q);
      },
      tekst(t, X, Y, s, q, rand = ZW) {
        letters((a, b, e, f, o) => S.vak(a, b, e, f, o), t, X, Y, s, q, rand);
      },
      midden: (t, Y, s, q) => S.tekst(t, B / 2 - breed(t, s) / 2, Y, s, q),
      veelhoek(P, q) {
        let a = 1e9, b = -1e9;
        for (const e of P) (a = Math.min(a, e[1])), (b = Math.max(b, e[1]));
        for (let y = Math.max(0, Math.ceil(a - 0.5)); y <= Math.min(H - 1, Math.floor(b - 0.5)); y++) {
          const yy = y + 0.5, xs = [];
          P.forEach((e, i) => {
            const f = P[(i + 1) % P.length];
            if (e[1] <= yy !== f[1] <= yy) xs.push(e[0] + ((yy - e[1]) / (f[1] - e[1])) * (f[0] - e[0]));
          });
          xs.sort((m, n) => m - n);
          for (let i = 0; i + 1 < xs.length; i += 2) for (let X = Math.max(0, Math.round(xs[i])); X < Math.min(B, Math.round(xs[i + 1])); X++) px[y * B + X] = q;
        }
      },
      bal(X, Y, r, T, lx = -0.5, ly = -0.62, ry = r, plat = 0) {
        const n = T.length;
        for (let y = Math.floor(Y - ry); y <= Y + ry; y++) for (let i = Math.floor(X - r); i <= X + r; i++) {
          if (y < 0 || i < 0 || y >= H || i >= B) continue;
          const dx = (i + 0.5 - X) / r, dy = (y + 0.5 - Y) / ry, e = dx * dx + dy * dy;
          if (e > 1) continue;
          const nl = dx * lx + dy * ly + Math.sqrt(1 - e) * 0.6 - plat;
          px[y * B + i] = T[klem(Math.round((nl * 0.62 + 0.42) * n - 0.5 + raster(i, y) * 0.7), 0, n - 1)];
        }
      },
      // Licht optellen in stappen, zoals de oude spelcomputers doorzichtigheid deden.
      gloei(X, Y, r, q, a = 1, ry = r) {
        for (let y = Math.max(0, Math.floor(Y - ry)); y <= Math.min(H - 1, Y + ry); y++) for (let i = Math.max(0, Math.floor(X - r)); i <= Math.min(B - 1, X + r); i++) {
          const dx = (i + 0.5 - X) / r, dy = (y + 0.5 - Y) / ry, e = 1 - dx * dx - dy * dy;
          if (e <= 0) continue;
          const f = klem(Math.round(e * e * a * 7 + raster(i, y) * 0.8) / 7);
          if (f > 0) plus(y * B + i, q[0] * f, q[1] * f, q[2] * f);
        }
      },
      schaduw(X, Y, r, ry) {
        for (let y = Math.max(0, Math.floor(Y - ry)); y <= Math.min(H - 1, Y + ry); y++) for (let i = Math.max(0, Math.floor(X - r)); i <= Math.min(B - 1, X + r); i++) {
          if (((i + 0.5 - X) / r) ** 2 + ((y + 0.5 - Y) / ry) ** 2 >= 1) continue;
          px[y * B + i] = ((255 << 24) | ((px[y * B + i] >> 1) & 0x7f7f7f)) >>> 0;
        }
      },
      // Alles een paar slagen donkerder.
      donker(n) {
        const m = [0xffffff, 0x7f7f7f, 0x3f3f3f, 0x1f1f1f][n];
        for (let i = 0; i < px.length; i++) px[i] = ((255 << 24) | ((px[i] >> n) & m)) >>> 0;
      },
      // a = leeftijd van 0 tot 1: een vuurbal die van binnenuit leegbrandt.
      vuur(X, Y, r, a, zaad = 0) {
        if (a <= 0 || a >= 1) return;
        const R = r * (0.45 + 0.65 * (1 - (1 - a) ** 3)), gat = klem((a - 0.35) * 1.75);
        for (let y = Math.floor(Y - R); y <= Y + R; y++) for (let i = Math.floor(X - R); i <= X + R; i++) {
          if (y < 0 || i < 0 || y >= H || i >= B) continue;
          const dx = (i + 0.5 - X) / R, dy = (y + 0.5 - Y) / R, n = R64[((Math.floor(dy * 13 + 40 + zaad * 7) & 63) << 6) | (Math.floor(dx * 13 + 40 + zaad * 13) & 63)], v = Math.hypot(dx, dy) + (n - 0.5) * 0.75;
          if (v > 0.92 || v < gat * 0.95 - 0.12) continue;
          px[y * B + i] = K16.vuur[klem(Math.round(a * 5.4 + v * 2.6 - 0.9 + raster(i, y) * 0.8), 0, 7)];
        }
      },
      // Trinity als ster met vier punten.
      ster(X, Y, r) {
        S.gloei(X, Y, r * 2.3, [255, 170, 60], 0.75);
        for (let y = -Math.ceil(r); y <= r; y++) for (let i = -Math.ceil(r); i <= r; i++) {
          const e = Math.sqrt(Math.abs(i) / r) + Math.sqrt(Math.abs(y) / r);
          if (e < 1.02) S.stip(X + i, Y + y, K16.goud[klem(4 - Math.floor(e * 3.4 + raster(i & 3, y & 3) * 0.8), 1, 4)]);
        }
        S.bal(X, Y, r * 0.3, [K16.goud[3], K16.goud[4], WI]);
      },
      beeldje(rijen, P, X, Y, spiegel) {
        X = Math.round(X);
        Y = Math.round(Y);
        rijen.forEach((r, j) => {
          for (let i = 0; i < r.length; i++) {
            const q = P[r[spiegel ? r.length - 1 - i : i]];
            if (q !== undefined) S.stip(X + i, Y + j, q);
          }
        });
      },
      toon() {
        x.putImageData(I, 0, 0);
        recht(A);
        A.c.imageSmoothingEnabled = false;
        A.c.drawImage(k, 0, 0, B * p, H * p);
        A.c.imageSmoothingEnabled = true;
      },
    };
    return S;
  }
  const PAL16 = Object.fromEntries(Object.entries({ x: "#0A0C1C", w: "#F4F8FF", l: "#BCC7E0", m: "#8490B4", d: "#4A5478", k: "#232842", o: "#FF8E3E", O: "#B8431E", h: "#E8FBFF", C: "#4AB4F0", b: "#1E5CA8", y: "#FFDC66", Y: "#F4A624", G: "#B86414" }).map(([k, q]) => [k, hex16(q)]));
  // Iemand zegt iets, letter voor letter, met regels die passen.
  const praat16 = (S, t, x, y, q, u, duur = 2.4, vak = false) => {
    if (u < 0 || u > duur) return;
    const L = zinnen(V(t), S.B - 14);
    let n = Math.floor(u * 36);
    L.forEach((r, i) => {
      const b = breed(r);
      if (vak && n > 0) S.vak(klem(Math.round(x - b / 2), 5, S.B - b - 5) - 4, y - (L.length - i) * 10 - 3, b + 8, 13, ZW);
      S.tekst(r.slice(0, Math.max(0, n)), klem(Math.round(x - b / 2), 5, S.B - b - 5), y - (L.length - i) * 10, 1, q);
      n -= r.length;
    });
  };
  const kop16 = (S, t, u, tot = 2, y = 0.3, kl = GOUDJ) => {
    if (u < 0 || u > tot || (u > tot - 0.4 && Math.floor(u * 15) % 2)) return;
    let s = S.tel ? 2 : 3, L = zinnen(V(t), S.B - 12, s);
    while (s > 1 && (L.length > 2 || L.some((q) => breed(q, s) > S.B - 8))) L = zinnen(V(t), S.B - 12, --s);
    L.forEach((q, i) => S.tekst(q, S.B / 2 - breed(q, s) / 2 + (i % 2 ? 1 : -1) * Math.max(0, 0.3 - u) * 1100, S.H * y + (i - L.length / 2) * 10 * s, s, kl));
  };

  // ---- Straal opladen: een levende grot en een reuzennautilus
  const SCHIP16 = [
    "...xxxxx..........................",
    "...xOoox..........................",
    "....xlmox.........................",
    "....xwlmmx......xxxxxxx...........",
    "..xxxwwllmxxxxxxhCCCbbxx..........",
    ".xkdlwwwwwwwwwwwhhCCCbbllxxx......",
    "xkddlwwwwwwwwwwwwwwwwwwwwwlllxxx..",
    "xkdmoooooooooooooooooowwwwwwwwllxx",
    "xkdmOOOOOOOOOOOOOOOOOlllllllllmmx.",
    "xkddmmmmmmmmmmmmmmmmmmmmmmdddxxx..",
    ".xkdddxwllllmmdddkkkkkkxxxxx......",
    "..xxxxwllllmmdxxxxxxxxx...........",
    "....xwlllmmdx.....................",
    "....xllmmmdx......................",
    "....xoOOxxx.......................",
  ];
  scene("arcade_straal", "zestien", (A) => {
    const S = Scherm(A), { B, H, px, tel } = S, DUUR = 13.2, n = wolkenruis(33), LB = 768, VB = 640;
    // Cellen als bollen met een lichtkant: dat geeft de wand zijn levende huid.
    const cel = (x, y, c, per) => {
      const X = Math.floor(x / c), Y = Math.floor(y / c);
      let a = 9, b = 9, dx = 0, dy = 0, id = 0;
      for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
        const q = (((X + i) % per) + per) % per, ex = (X + i + 0.12 + 0.76 * husselen(q, Y + j + 500)) * c - x, ey = (Y + j + 0.12 + 0.76 * husselen(q + 900, Y + j)) * c - y, d = Math.hypot(ex, ey) / c;
        if (d < a) (b = a), (a = d), (dx = -ex / c), (dy = -ey / c), (id = husselen(q + 77, Y + j));
        else if (d < b) b = d;
      }
      return { a, b, dx, dy, id };
    };
    const WAND = trap("#0C0512", "#220B26", "#431638", "#6E2546", "#9C3E50", "#CC6A5C", "#F4A878", "#FFE2B4"), DIEP = trap("#0C0820", "#140E30", "#1E1642", "#2C2058", "#3E2C70"), LAMP = trap("#0E3A3A", "#1C8A78", "#58F0C0", "#D8FFF0"), dicht = new Uint8Array(LB * H), ver = new Uint8Array(VB * H);
    const LUCHT = [[6, 4, 26], [18, 10, 58], [48, 18, 92], [96, 30, 104], [60, 16, 84], [22, 8, 48], [8, 4, 24]], lucht = new Uint32Array(B * H);
    // De nautilus: een spiraal met een ronde buis, kamers en strepen.
    const R = Math.round(tel ? B * 0.2 : H * 0.265), G = 2.7, OA = 2.25, D2 = Math.ceil(R * 1.12), sb = D2 * 2 + 1, schelp = new Uint8Array(sb * sb);
    function* voor() {
      for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) {
        const q = klem((y / H) * 6 + raster(x, y) * 0.4, 0, 5.99), i = Math.floor(q), f = Math.round((q - i) * 4) / 4;
        lucht[y * B + x] = kl16(...[0, 1, 2].map((j) => tussen(LUCHT[i][j], LUCHT[i + 1][j], f)));
      }
      yield;
      for (let x = 0; x < LB; x++) {
        if (x % 10 === 0) yield;
        const u = x / LB, boven = H * (tel ? 0.1 : 0.12) + H * 0.17 * n(u * 9, 1, 9, 3) ** 1.6 + H * 0.05 * n(u * 48, 4, 48, 2), onder = H * (tel ? 0.13 : 0.15) + H * 0.2 * n(u * 9, 7, 9, 3) ** 1.6 + H * 0.05 * n(u * 48, 9, 48, 2);
        for (let y = 0; y < H; y++) {
          const top = y < boven, dep = top ? boven - y : y - (H - onder);
          if (dep < 0) continue;
          const c = cel(x, y, 16, 48), rand = klem(1 - dep / (H * 0.26)), q = c.a / 0.62, nl = q < 1 ? (c.dx * -0.55 + c.dy * (top ? 0.2 : -0.75)) * 1.5 + Math.sqrt(1 - q * q) * 0.62 : -0.2;
          let v = (nl * 0.62 + 0.3) * (0.35 + rand * 0.95) + (dep < 1.6 ? 0.42 : dep < 3 ? 0.16 : 0);
          if (c.b - c.a < 0.1) v *= 0.35;
          let i = 1 + klem(Math.round(v * 7 + raster(x, y) * 0.8), 0, 7);
          if (c.id > 0.86 && dep < H * 0.13 && q < 0.62) i = 10 + klem(Math.round((nl * 0.7 + 0.25) * 3 + raster(x, y) * 0.6), 0, 3) + (c.id > 0.93 ? 4 : 0);
          // Een geribde leiding langs de wand.
          const lp = H * 0.075 + H * 0.02 * Math.sin(u * TAU * 5), e = (dep - lp) / 5;
          if (Math.abs(e) < 1 && n(u * 12, top ? 21 : 27, 12, 2) > 0.44) i = 18 + klem(Math.round((Math.sqrt(1 - e * e) * 0.7 + (top ? e : -e) * -0.45 + 0.1) * 5 + raster(x, y) * 0.7 - (x % 9 < 2 ? 1.6 : 0)), 0, 4);
          dicht[y * LB + x] = i;
        }
      }
      for (let x = 0; x < VB; x++) {
        if (x % 12 === 0) yield;
        for (let y = 0; y < H; y++) {
          const u = x / VB, mid = Math.abs(y / H - 0.5) * 2, rib = Math.abs(((x + Math.sin(y * 0.045) * 14 + VB) % 128) - 64) / 64, g = n(u * 10, (y / H) * 5, 10, 4) + mid * 0.28 + (rib > 0.8 ? 0.34 : 0);
          if (g < 0.66) continue;
          const c = cel(x, y, 32, 20), q = c.a / 0.66, nl = q < 1 ? (c.dx * -0.6 + c.dy * -0.6) * 1.3 + Math.sqrt(1 - q * q) * 0.55 : -0.1;
          ver[y * VB + x] = 1 + klem(Math.round((nl * 0.7 + 0.35 + (g < 0.69 ? 0.3 : 0)) * 4 + raster(x, y) * 0.8), 0, 4);
        }
      }
      for (let y = -D2; y <= D2; y++) {
        if (y % 10 === 0) yield;
        for (let x = -D2; x <= D2; x++) {
          const r = Math.hypot(x, y), an = Math.atan2(y, x), f = (((OA - an) % TAU) + TAU) % TAU, k = Math.log((R * G ** (-f / TAU)) / Math.max(0.6, r)) / Math.log(G);
          if (k < 0) continue;
          const wh = Math.floor(k), q = k - wh, A2 = f + TAU * wh, nr = 1 - 2 * q, z = Math.sqrt(Math.max(0, 1 - nr * nr)), nl = (Math.cos(an) * -0.5 + Math.sin(an) * -0.66) * nr + z * 0.58;
          const kamer = ((((A2 + q * 0.55) / 0.4) % 1) + 1) % 1, streep = Math.sin((A2 + q * 0.9) * 4.6 + n(x * 0.12 + 9, y * 0.12 + 9, 1e6, 2) * 2.2) > 0.25 && q < 0.6 + 0.25 * n(x * 0.2 + 40, y * 0.2 + 40, 1e6, 2);
          let i = klem(Math.round((nl * 0.62 + 0.4) * 7 - 0.4 + raster(x & 3, y & 3) * 0.9), 0, 6);
          if (q < 0.045 || q > 0.965) i = 0;
          i = streep ? 8 + i : 1 + i;
          if (A2 > 1.5 && q > 0.08 && q < 0.92) {
            if (kamer < 0.13) i = 15 + klem(Math.round(z * 3), 0, 3);
            else if (kamer < 0.22) i = 1;
          }
          schelp[(y + D2) * sb + x + D2] = i;
        }
      }
    }
    const kwallen = [...Array.from({ length: 6 }, (_, i) => ({ t: 0.1 + i * 0.27, y: tel ? 0.42 : 0.43, a: 0.11, f: i * 0.55, K: K16.roze, dood: 1.75 + i * 0.27 })), ...Array.from({ length: 5 }, (_, i) => ({ t: 2.5 + i * 0.27, y: 0.58, a: 0.11, f: 2 + i * 0.6, K: K16.blauw, dood: 4.1 + i * 0.27 }))];
    const kx = (k, t) => B + 14 - (t - k.t) * B * 0.42 * (tel ? 0.92 : 0.78), ky = (k, t) => H * (k.y + k.a * Math.sin((t - k.t) * 3 + k.f));
    const LAAD = 5.5, VUUR = 8.75, RAAK = 9.05, NA = 11.7, sy = (t) => H * (0.5 + 0.11 * Math.sin(t * 1.35 + 0.4) * (1 - zacht(t, 7.4, 8.4) + zacht(t, 10, 11))), sx = (t) => tussen(-40, B * (tel ? 0.1 : 0.15), naar1(t / 1.1)) + Math.sin(t * 0.8) * 5 + Math.max(0, t - NA) ** 2 * B * 0.9 - 7 * Math.exp(-(((t - VUUR - 0.1) / 0.16) ** 2));
    function kwal(X, Y, K, t) {
      const g = tel ? 0.85 : 1;
      for (let i = -2; i <= 2; i++) for (let j = 0; j < 9 * g; j++) S.stip(X + i * 2.6 * g + Math.sin(t * 7 + j * 0.7 + i) * (1 + j * 0.16), Y + 3 + j, K[klem(3 - (j >> 2) - (i & 1), 0, 4)]);
      S.bal(X, Y + 0.5, 8.6 * g, [ZW], 0, 0, 7.6 * g);
      S.bal(X, Y, 7.4 * g, K, -0.5, -0.65, 6.6 * g);
      S.vak(X - 8 * g, Y + 3.4 * g, 16 * g, 1, K[1]);
      for (const k of [-1, 1]) S.vak(X + k * 2.6 * g - 1, Y - 1, 2, 3, ZW), S.stip(X + k * 2.6 * g - 1, Y - 1, WI);
    }
    function baas(X, Y, t, raak, dood) {
      const wit = raak > 0 && (raak * 2.4) % 1 < 0.5, los = klem(dood);
      const PALET = [0, ...(wit ? K16.teal.map(() => K16.vuur[2]) : K16.teal), ...(wit ? K16.roest.map(() => K16.vuur[3]) : K16.roest), ...trap("#0C4A5A", "#22B8C8", "#8CFFF0", "#FFFFFF")];
      const puls = Math.floor(t * 5), hx = X + Math.cos(OA + 0.2) * R * 0.7, hy = Y + Math.sin(OA + 0.2) * R * 0.7, weg = (i, y) => los > 0 && husselen(i, y >> 1) < los * 1.15;
      for (let y = -D2; y <= D2; y++) {
        const Y1 = Math.round(Y + y);
        if (Y1 < 0 || Y1 >= H) continue;
        for (let x = -D2; x <= D2; x++) {
          let i = schelp[(y + D2) * sb + x + D2];
          const X1 = Math.round(X + x);
          if (!i || X1 < 0 || X1 >= B || weg(x, y)) continue;
          if (i > 14) i = 15 + ((3 + i - 15 + puls + Math.floor(Math.atan2(y, x) * 2.4 + 9)) % 4);
          px[Y1 * B + X1] = PALET[i];
        }
      }
      if (los > 0.6) return [hx, hy];
      const VL = wit ? K16.vuur.slice(0, 5).reverse() : K16.roze;
      for (let i = 7; i >= 0; i--) {
        const a0 = Math.PI * (0.7 + i * 0.085), N = 13;
        for (const laag of [0, 1]) {
          let a = a0, x = hx + Math.cos(a) * R * 0.16, y = hy + Math.sin(a) * R * 0.12;
          for (let j = 0; j < N; j++) {
            a += Math.sin(t * 2.1 + i * 1.1 - j * 0.42) * 0.13 + (3.05 - a0) * 0.035;
            const r = tussen(R * 0.085, R * 0.022, j / N);
            x += Math.cos(a) * r * 1.35;
            y += Math.sin(a) * r * 1.35;
            if (laag) S.bal(x, y, Math.max(1, r), j % 3 === 2 ? K16.roest.slice(2) : VL);
            else S.bal(x, y, r + 0.9, [ZW]);
          }
        }
      }
      S.bal(hx + R * 0.02, hy - R * 0.03, R * 0.37, [ZW], 0, 0, R * 0.33);
      S.bal(hx + R * 0.02, hy - R * 0.03, R * 0.345, VL, -0.5, -0.65, R * 0.305);
      // Het oog volgt het schip en knijpt dicht als de straal komt.
      const ex = hx - R * 0.05, ey = hy - R * 0.05, er = R * 0.19, kijk = Math.atan2(sy(t) - ey, sx(t) - ex), dichtO = klem(zacht(t, VUUR - 0.1, RAAK) + (t % 2.7 < 0.14 ? 1 : 0));
      S.bal(ex, ey, er + 1.4, [K16.roest[1]]);
      S.bal(ex, ey, er, trap("#B8906A", "#F0D8A8", "#FFFBE6", "#FFFFFF"));
      S.bal(ex + Math.cos(kijk) * er * 0.34, ey + Math.sin(kijk) * er * 0.34, er * 0.58, K16.oranje.slice(1));
      S.bal(ex + Math.cos(kijk) * er * 0.42, ey + Math.sin(kijk) * er * 0.42, er * 0.17, [ZW], 0, 0, er * 0.46);
      S.vak(ex - er * 0.5, ey - er * 0.6, 2, 2, WI);
      if (dichtO > 0) for (let y = -Math.ceil(er); y <= er; y++) if (y < -er + dichtO * er * 1.15 || y > er - dichtO * er * 0.9) {
        const b = Math.sqrt(Math.max(0, er * er - y * y));
        S.vak(ex - b, ey + y, b * 2, 1, VL[y < 0 ? 3 : 2]);
      }
      return [hx, hy];
    }
    function hulp(X, Y, t) {
      const ring = (voor) => {
        for (let i = 0; i < 34; i++) {
          const a = (i / 34) * TAU, z = Math.sin(a);
          if (z > 0 === voor) S.stip(X + Math.cos(a) * 4.5 + z * 1.5, Y + z * 11, K16.blauw[(i + Math.floor(t * 20)) % 6 ? (voor ? 3 : 2) : 4]);
        }
      };
      ring(false);
      S.ster(X, Y, 9 + Math.sin(t * 5) * 0.8);
      ring(true);
    }
    return {
      duur: DUUR, scherm: S, voor,
      teken(t) {
        const schud = t > VUUR && t < 11 ? Math.round(Math.sin(t * 61) * 2.4 * (t < 9.8 ? 1 : 1 - zacht(t, 9.8, 11))) : 0, rol = Math.floor(t * 74), rv = Math.floor(t * 26);
        const lampen = [0, 1].map((k) => {
          const q = 0.5 + 0.5 * Math.sin(t * 3 + k * 3);
          return LAMP.map((c, i) => LAMP[klem(Math.round(i - 1.4 + q * 1.8), 0, 3)]);
        });
        const PAL = [0, ...WAND, 0, ...lampen[0], ...lampen[1], ...K16.grijs], VP = [0, ...DIEP];
        for (let y = 0; y < H; y++) {
          const yb = y * B, yv = y * VB, yd = klem(y + schud, 0, H - 1) * LB;
          for (let x = 0; x < B; x++) {
            const d = dicht[yd + ((x + rol) % LB)], v = d ? 0 : ver[yv + ((x + rv) % VB)];
            px[yb + x] = d ? PAL[d] : v ? VP[v] : lucht[yb + x];
          }
        }
        for (let i = 0; i < 70; i++) {
          const z = 0.3 + husselen(i, 1) * 0.7, X = B - ((husselen(i, 2) * B + t * 30 * z) % B), Y = Math.floor(husselen(i, 3) * H), q = Y * B + Math.floor(X);
          if (px[q] === lucht[q]) px[q] = z > 0.8 ? WI : kl16(120, 110, 200);
        }
        const X = sx(t), Y = sy(t), neus = X + 34;
        // Kwallen en de gewone schoten.
        for (const [i, k] of kwallen.entries()) {
          const u = (t - k.dood + 0.34) / 0.34, dx = kx(k, k.dood), dy = ky(k, k.dood);
          if (t > k.t && t < k.dood && kx(k, t) > -20) kwal(kx(k, t), ky(k, t), k.K, t + i);
          if (u > 0 && u < 1) {
            const x = tussen(sx(k.dood - 0.34) + 40, dx, u), y = tussen(sy(k.dood - 0.34) + 7, dy, u);
            S.gloei(x, y, 9, [255, 140, 40], 0.7, 5);
            S.vak(x - 6, y - 1, 11, 3, K16.goud[2]);
            S.vak(x - 4, y, 9, 1, WI);
          }
          S.vuur(dx - (t - k.dood) * 22, dy, 15, (t - k.dood) / 0.62, i);
          if (t > k.dood && t < k.dood + 0.7) S.tekst("100", dx - 9, dy - 16 - (t - k.dood) * 14, 1, K16.goud[3]);
        }
        const vol = klem((t - LAAD) / (VUUR - 0.25 - LAAD)) * (t < VUUR ? 1 : 0);
        if (t > 4.7 && t < NA) {
          const in2 = naar1((t - 4.9) / 1.6), bx = tussen(B + R * 1.5, B * (tel ? 0.74 : 0.76), in2) + Math.sin(t * 0.9) * 4, val = Math.max(0, t - 10), by = H * 0.5 - Math.sin(OA + 0.2) * R * 0.7 + Math.sin(t * 1.4) * 5 * (1 - zacht(t, 7.6, 8.4)) + val ** 2 * 14 + (t > RAAK ? Math.sin(t * 47) * 1.6 : 0);
          const [hx, hy] = baas(bx, by, t, t > RAAK && t < 10.4 ? t - RAAK : 0, (t - 10.2) / 1.35);
          for (let i = 0; i < 4; i++) {
            const u = t - 6.5 - i * 0.55;
            if (u <= 0 || t >= RAAK) continue;
            const x = hx - R * 0.3 - u * B * 0.26, y = hy + (i % 2 ? -1 : 1) * u * H * 0.115;
            S.gloei(x, y, 9, [255, 60, 160], 0.7);
            S.bal(x, y, 4, K16.roze);
            S.vak(x - 1, y - 1, 2, 2, WI);
          }
          if (t > RAAK) for (let i = 0; i < 19; i++) S.vuur(bx + (husselen(i, 51) - 0.5) * R * 2, by + (husselen(i, 52) - 0.45) * R * 1.8, (tel ? 13 : 17) + husselen(i, 53) * R * 0.4, (t - RAAK - 0.25 - i * 0.1) / 0.75, i);
        }
        if (t > VUUR && t < VUUR + 1.25) {
          const u = t - VUUR, kopx = neus + 14 + u * B * 2.6, staart = neus + 14 + Math.max(0, u - 0.8) * B * 2.6;
          for (let x = Math.max(0, Math.floor(staart)); x < Math.min(B, kopx); x++) {
            const e = klem((kopx - x) / 14) ** 0.5 * klem((x - staart) / 8 + 0.35), D = (H * 0.085 + 2.4 * Math.sin(x * 0.19 - t * 44) + 1.4 * Math.sin(x * 0.43 + t * 31)) * e;
            for (let y = -Math.ceil(D * 1.75); y <= D * 1.75; y++) {
              const q = Math.abs(y) / D, i = Math.round(Y + 7 + y) * B + x;
              if (i < 0 || i >= px.length) continue;
              const v = q + raster(x, y & 3) * 0.16;
              if (v < 0.42) px[i] = WI;
              else if (v < 0.66) px[i] = K16.blauw[4];
              else if (v < 0.86) px[i] = K16.blauw[3];
              else if (v < 1.02) px[i] = K16.blauw[2];
              else if (q < 1.7 && 1 - (q - 1) / 0.72 + raster(x, y & 3) * 0.6 > 0.35) S.plus(i, 20, 70, 170 * (1 - (q - 1) / 0.72));
            }
          }
          for (let j = 0; j < 5; j++) {
            const x0 = neus + 14 + ((u * 2.6 + j * 0.2) % 1) * B * 0.86;
            if (x0 < kopx && x0 > staart) for (let a = 0; a < 40; a++) S.stip(x0 + Math.cos((a / 40) * TAU) * 5, Y + 7 + Math.sin((a / 40) * TAU) * H * 0.15, K16.blauw[a % 3 ? 3 : 4]);
          }
          S.gloei(neus + 14, Y + 7, 30, [120, 190, 255], 1);
        }
        // Het schip met zijn gouden hulpster.
        if (X < B + 40) {
          const f = 9 + 4 * Math.sin(t * 60) + (t > NA ? 14 : 0);
          S.gloei(X - 3, Y + 7, 12 + f * 0.5, [40, 120, 255], 0.9, 8);
          for (let i = 0; i < f; i++) {
            const b = Math.max(0, Math.round((1 - i / f) * 3));
            S.vak(X - 1 - i, Y + 7 - b, 1, b * 2 + 1, i < f * 0.35 ? WI : i < f * 0.7 ? K16.blauw[4] : K16.blauw[3]);
          }
          S.beeldje(SCHIP16, PAL16, X, Y);
          hulp(neus + 9 + Math.sin(t * 2) * 1.2, Y + 7.5, t);
          if (vol > 0) {
            for (let i = 0; i < 26; i++) {
              const u = (t * 1.9 + husselen(i, 61)) % 1, a = husselen(i, 62) * TAU, r = (1 - u) * (24 + vol * 18);
              if (husselen(i, 63) < 0.35 + vol) S.stip(neus + 18 + Math.cos(a) * r, Y + 7 + Math.sin(a) * r, K16.blauw[u > 0.6 ? 4 : 3]);
            }
            const r = 2 + vol * 9 + Math.sin(t * 34) * 1.2 * vol;
            S.gloei(neus + 18, Y + 7, r * 2.6, [40, 120, 255], 0.85);
            S.bal(neus + 18, Y + 7, r, [K16.blauw[2], K16.blauw[3], K16.blauw[4], WI, WI], 0, 0);
          }
        }
        // Balk onderin, stand en het gevaar.
        S.vak(0, H - 15, B, 15, ZW);
        S.vak(0, H - 15, B, 1, K16.grijs[2]);
        const st = V("STRAAL"), x0 = 9 + breed(st), lb = tel ? 56 : 112;
        S.tekst(st, 5, H - 11, 1, vol >= 1 ? K16.goud[3] : K16.wit[4]);
        S.vak(x0, H - 12, lb + 4, 9, K16.grijs[3]);
        S.vak(x0 + 1, H - 11, lb + 2, 7, ZW);
        for (let i = 0; i < lb * vol; i++) for (let j = 0; j < 5; j++) S.stip(x0 + 2 + i, H - 10 + j, vol >= 1 && Math.floor(t * 6) % 2 ? K16.goud[4 - (j >> 1)] : K16.blauw[[4, 4, 3, 2, 2][j]]);
        const pt = String(4200 + kwallen.filter((k) => t > k.dood).length * 100 + (t > 10.4 ? 50000 : 0)).padStart(6, "0");
        S.tekst(pt, B - 5 - breed(pt), H - 11, 1, K16.wit[4]);
        if (t > 6.3 && t < 11.4) {
          const b = tel ? B - 60 : 150, x = B / 2 - b / 2, v = 1 - zacht(t, RAAK, 9.9);
          S.tekst(V("NAUTILUS"), x, 5, 1, K16.roze[4]);
          S.vak(x, 14, b, 6, ZW);
          for (let i = 0; i < (b - 2) * v * klem((t - 6.3) / 0.9); i++) S.vak(x + 1 + i, 15, 1, 4, i % 4 === 3 ? K16.rood[1] : K16.rood[3]);
        }
        if (t > 4.5 && t < 6.2 && (t * 2) % 1 < 0.68) S.midden(V("GEVAAR"), H * 0.4, tel ? 2 : 4, ROODJ);
        const q = V("GEHAALD!"), f = tel ? 2 : 3;
        [...q].forEach((l, i) => t > 11.5 + i * 0.06 && S.tekst(l, B / 2 - breed(q, f) / 2 + i * 6 * f, H * 0.38 - Math.max(0, 0.2 - (t - 11.5 - i * 0.06)) * 60, f, GOUDJ));
        S.toon();
      },
    };
  });

  // ---- Zweefrace: een kantelende baan, en iemand haalt vlak voor de streep iedereen in
  const buis = (cx, cy, z0, rx0, ry0, z1, rx1, ry1, T, kap, n = 6) => {
    const ring = (z, rx, ry) => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * TAU + Math.PI / n) * rx, cy + Math.sin((i / n) * TAU + Math.PI / n) * ry, z]), a = ring(z0, rx0, ry0), e = ring(z1, rx1, ry1);
    return [...a.map((q, i) => ({ p: [q, a[(i + 1) % n], e[(i + 1) % n], e[i]], T })), { p: a, T: kap || T, fel: !!kap }];
  };
  const SLEE = (T, streep) => [
    ...buis(0, 2, -14, 8, 3.8, 4, 6.6, 3.6, T, K16.blauw, 8), ...buis(0, 2, 4, 6.6, 3.6, 24, 0.9, 0.7, streep, null, 8),
    ...[-1, 1].flatMap((k) => [
      ...buis(k * 13, 0.4, -16, 3.6, 3.4, 4, 3.4, 3.2, streep, K16.blauw), ...buis(k * 13, 0.4, 4, 3.4, 3.2, 14, 0.7, 0.7, T),
      { p: [[k * 6, 4.4, -12], [k * 12, 2.6, -13], [k * 12, 2.6, 1], [k * 5, 4.4, 6]], T },
      { p: [[k * 6, 4.4, -12], [k * 12, 2.6, -13], [k * 12, -0.6, -13], [k * 6, 0, -12]], T: T === K16.wit ? K16.grijs : T },
      { p: [[k * 13, 3.4, -15], [k * 15.4, 9.4, -19], [k * 15.4, 9.4, -14], [k * 13, 3.4, -5]], T: streep },
    ]),
  ];
  scene("arcade_race", "zestien", (A) => {
    const S = Scherm(A), { B, H, px, tel } = S, y0 = Math.round(H * (tel ? 0.36 : 0.4)), foc = tel ? B * 1.18 : B * 0.8, OOG = 27, VER = tel ? 66 : 88, TEMPO = 300, DUUR = 13.4;
    const PT = [[180, 340], [240, 170], [450, 110], [640, 190], [650, 370], [760, 470], [900, 440], [940, 610], [840, 810], [630, 890], [480, 780], [330, 850], [150, 770], [100, 550]], ruw = [];
    PT.forEach((q, i) => {
      const a = PT[(i + 13) % 14], b = PT[(i + 1) % 14], d = PT[(i + 2) % 14];
      for (let j = 0; j < 80; j++) {
        const t = j / 80;
        ruw.push([0, 1].map((e) => 0.5 * (2 * q[e] + (b[e] - a[e]) * t + (2 * a[e] - 5 * q[e] + 4 * b[e] - d[e]) * t * t + (3 * q[e] - a[e] - 3 * b[e] + d[e]) * t ** 3)));
      }
    });
    let L = 0;
    const lang = ruw.map((q, i) => {
      const v = L, b = ruw[(i + 1) % ruw.length];
      L += Math.hypot(b[0] - q[0], b[1] - q[1]);
      return v;
    });
    const op = (s) => {
      s = ((s % L) + L) % L;
      let a = 0, b = ruw.length - 1;
      while (a < b) {
        const m = (a + b + 1) >> 1;
        if (lang[m] <= s) a = m;
        else b = m - 1;
      }
      const e = ruw[(a + 1) % ruw.length], f = (s - lang[a]) / ((lang[a + 1] ?? L) - lang[a]);
      return [tussen(ruw[a][0], e[0], f), tussen(ruw[a][1], e[1], f)];
    };
    const richting = (s, v = 24) => {
      const a = op(s), b = op(s + v);
      return Math.atan2(b[1] - a[1], b[0] - a[0]);
    };
    const START = L - TEMPO * 9.7 - VER + L * 3, BOOST = [START + VER + TEMPO * 3, START + VER + TEMPO * 6.7], RW = Math.round(TAU * foc), MIST = [150, 50, 120], strook = new Uint32Array(RW * y0);
    let kaartje = null;
    function* voor() {
      // De baan van bovenaf. De vloer hieronder kijkt per blokje op deze kaart.
      const k = document.createElement("canvas");
      k.width = k.height = 1024;
      const g = k.getContext("2d", { willReadFrequently: true });
      g.fillStyle = "#0E0B2C";
      g.fillRect(0, 0, 1024, 1024);
      g.save();
      g.translate(420, 520);
      g.globalCompositeOperation = "lighter";
      lichtvlek(g, 0, 0, 250, "255,170,70", 0.5);
      for (let i = 0; i < 900; i++) {
        const t = husselen(i, 1), r = 14 + t * 190, a = (i % 2) * Math.PI + Math.log(r / 14) * 1.9 + (husselen(i, 2) - 0.5) * 0.7;
        g.fillStyle = t < 0.35 ? "rgba(255,226,150,.8)" : "rgba(190,130,255,.7)";
        g.fillRect(Math.cos(a) * r, Math.sin(a) * r, 3, 3);
      }
      g.restore();
      yield;
      g.fillStyle = "rgba(120,104,230,.5)";
      for (let y = 0; y < 1024; y += 32) for (let x = 0; x < 1024; x += 32) g.fillRect(x, y, 3, 3);
      const pad = new Path2D();
      ruw.forEach((q, i) => (i ? pad.lineTo(...q) : pad.moveTo(...q)));
      pad.closePath();
      g.lineJoin = "round";
      for (const [b, kl, d] of [[126, "rgba(110,60,220,.35)"], [108, "#2A1656"], [100, "#E8502C"], [100, "#FFE9B8", [10, 10]], [86, "#1E2240"], [82, "#5A6388"], [82, "#667097", [22, 22]], [82, "#474F72", [1.6, 20.4]], [3, "#B9C6EC", [16, 22]]]) {
        yield;
        g.strokeStyle = kl;
        g.lineWidth = b;
        g.setLineDash(d || []);
        g.stroke(pad);
      }
      const dwars = (s, f) => {
        g.save();
        g.translate(...op(s));
        g.rotate(richting(s));
        f();
        g.restore();
      };
      for (const s of BOOST) for (let i = 0; i < 3; i++) dwars(s + i * 17, () => {
        g.fillStyle = "#3A1A06";
        g.fillRect(-8, 3, 15, 34);
        g.fillStyle = i % 2 ? "#FFB21E" : "#FFE24A";
        g.beginPath();
        for (const q of [[-6, 5], [6, 20], [-6, 35], [0, 20]]) g.lineTo(...q);
        g.fill();
      });
      dwars(0, () => {
        for (let i = 0; i < 3; i++) for (let j = 0; j < 10; j++) (g.fillStyle = (i + j) % 2 ? "#F4F8FF" : "#10122A"), g.fillRect(-12 + i * 8, -41 + j * 8.2, 8, 8.2);
      });
      for (let i = 0; i < 26; i++) dwars(L * 0.52 + i * 8, () => {
        g.fillStyle = i % 2 ? "#FF6EB4" : "#FFB8DC";
        g.fillRect(-4, -40, 8, 15);
      });
      yield;
      kaartje = new Uint32Array(g.getImageData(0, 0, 1024, 1024).data.buffer);
      yield;
      // De horizon rondom: lucht in banden, planeten en een stad vol lichtjes.
      const LUCHT = [[8, 6, 34], [16, 10, 58], [34, 16, 92], [72, 26, 120], [132, 40, 128], [206, 70, 112], [255, 138, 92]], VH = y0 / 72;
      for (let y = 0; y < y0; y++) {
        if (y % 12 === 0) yield;
        for (let x = 0; x < RW; x++) {
          const q = klem((y / y0) ** 1.5 * 6 + raster(x, y) * 0.42, 0, 5.99), i = Math.floor(q), f = Math.round((q - i) * 3) / 3, a = LUCHT[i], b = LUCHT[i + 1];
          strook[y * RW + x] = kl16(tussen(a[0], b[0], f), tussen(a[1], b[1], f), tussen(a[2], b[2], f));
        }
      }
      for (let i = 0; i < RW / 5; i++) strook[Math.floor(husselen(i, 21) ** 1.6 * y0 * 0.75) * RW + Math.floor(husselen(i, 22) * RW)] = husselen(i, 23) > 0.7 ? WI : kl16(150, 150, 230);
      const bol = (cx, cy, r, T, ring) => {
        for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r * 2.3); x <= cx + r * 2.3; x++) {
          if (y < 0 || y >= y0) continue;
          const dx = (x + 0.5 - cx) / r, dy = (y + 0.5 - cy) / r, e = dx * dx + dy * dy, i = y * RW + (((x % RW) + RW) % RW);
          if (e < 1) {
            const nl = -dx * 0.6 - dy * 0.5 + Math.sqrt(1 - e) * 0.5 + Math.sin(dy * 11 + Math.sin(dx * 3)) * 0.09;
            strook[i] = T[klem(Math.round((nl * 0.7 + 0.32) * 5 - 0.5 + raster(x, y) * 0.8), 0, 4)];
          }
          if (ring) {
            const ry = dy + dx * 0.22, q = Math.hypot(dx, ry * 5.2);
            if (q > 1.35 && q < 2.15 && Math.abs(q - 1.82) > 0.06 && (e >= 1 || ry > 0)) strook[i] = q < 1.8 ? T[3] : T[2];
          }
        }
      };
      for (const [f, y, r, T, ring] of [[0.12, 26, 19, K16.oranje, true], [0.33, 20, 9, K16.blauw], [0.5, 34, 25, K16.roze], [0.7, 22, 13, K16.groen], [0.86, 28, 18, K16.blauw, true]]) bol(RW * f, y * VH, r * VH, T, ring);
      yield;
      for (const [z, kleur, max, br] of [[1, [104, 34, 118], 20, 9], [2, [44, 18, 78], 14, 12]]) for (let i = 0; i * br < RW; i++) {
        const hg = Math.round((3 + husselen(i, 30 + z) ** 2.2 * max * (0.4 + 0.6 * Math.abs(Math.sin(i * 0.13 + z)))) * VH), x1 = i * br, b = Math.min(br - Math.floor(husselen(i, 34) * 4), RW - x1);
        for (let y = y0 - hg; y < y0; y++) for (let x = x1; x < x1 + b; x++) {
          strook[y * RW + x] = kl16(...kleur.map((q) => q * (x === x1 ? 1.5 : 1)));
          if ((x - x1) % 2 === 1 && (y0 - y) % 3 === 1 && husselen(x, y) > 0.55) strook[y * RW + x] = husselen(x, y + 9) > 0.5 ? kl16(255, 220, 130) : kl16(120, 230, 255);
        }
        if (husselen(i, 35) > 0.8 && hg > 6) for (let j = 1; j < 5 * VH; j++) if (y0 - hg - j >= 0) strook[(y0 - hg - j) * RW + x1 + (b >> 1)] = kl16(...kleur);
      }
    }
    const rijders = [{ s: 268, t: 2.1, z: -20, T: K16.roze, naam: "ROZE BUUR", ufo: true }, { s: 520, t: 4.3, z: 18, T: K16.groen, naam: "GROENE BUUR", ufo: true }, { s: 780, t: 6.4, z: -16, T: K16.rood, naam: "RODE SLEE" }], ast = SLEE(K16.wit, K16.oranje), rood = SLEE(K16.grijs, K16.rood);
    function model(M, X, Y, s, gier, rol, helm) {
      const [cg, sg, cr, sr, cp, sp] = [Math.cos(gier), Math.sin(gier), Math.cos(rol), Math.sin(rol), 0.94, 0.34], T = ([x, y, z]) => {
        const a = x * cg + z * sg, b = -x * sg + z * cg, e = a * cr - y * sr, f = a * sr + y * cr;
        return [e, f * cp + b * sp, b * cp - f * sp];
      };
      const vlak = M.map((v) => {
        const q = v.p.map(T), [a, b, e] = q, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w2 = [e[0] - a[0], e[1] - a[1], e[2] - a[2]];
        let n = [u[1] * w2[2] - u[2] * w2[1], u[2] * w2[0] - u[0] * w2[2], u[0] * w2[1] - u[1] * w2[0]];
        const l = Math.hypot(...n) || 1;
        n = n.map((k) => (k / l) * (n[2] > 0 ? -1 : 1));
        return { q, d: q.reduce((k, e2) => k + e2[2], 0) / q.length, v: v.fel ? 0.95 : klem(0.36 + (n[0] * -0.42 + n[1] * 0.74 + n[2] * -0.3) * 0.62), T: v.T };
      }).sort((a, b) => b.d - a.d);
      for (const f of vlak) S.veelhoek(f.q.map((q) => [X + q[0] * s, Y - q[1] * s]), f.T[klem(Math.floor(f.v * 5), 0, 4)]);
      const uit = [-1, 1].map((k) => T([k * 13, 0.5, -15])).map((q) => [X + q[0] * s, Y - q[1] * s]), r = T([0, 7, -9]), k = T([0, 11.5, -5]);
      S.vak(X + (r[0] - 3.2) * s, Y - (r[1] + 3) * s, Math.round(6.4 * s), Math.round(6 * s), helm[1]);
      S.vak(X + (r[0] - 2.2) * s, Y - (r[1] + 2) * s, Math.round(4.4 * s), Math.max(1, Math.round(s)), helm[3]);
      S.bal(X + k[0] * s, Y - k[1] * s, 4.5 * s, helm);
      return uit;
    }
    function ufo16(X, Y, s, T, t) {
      S.bal(X, Y - 5.4 * s, 6.6 * s, [kl16(20, 60, 90), kl16(40, 110, 150), kl16(90, 180, 210), kl16(180, 240, 255)]);
      S.bal(X, Y - 6 * s, 3.4 * s, K16.groen, -0.4, -0.6, 4.2 * s);
      S.bal(X, Y, 15 * s, T, -0.3, -0.9, 4.6 * s, -0.06);
      for (let i = -2; i <= 2; i++) S.vak(X + i * 5.4 * s - s * 0.6, Y + (1.6 - Math.abs(i) * 0.4) * s, Math.max(1, Math.round(1.6 * s)), Math.max(1, Math.round(1.2 * s)), (Math.floor(t * 6) + i + 9) % 3 ? kl16(150, 80, 40) : WI);
      S.gloei(X, Y + 5 * s, 13 * s, [60, 200, 160], 0.6, 5 * s);
    }
    const snel = (mij) => BOOST.some((b) => (((mij - b) % L) + L) % L < 330);
    return {
      duur: DUUR, scherm: S, voor,
      teken(t) {
        const s = START + t * TEMPO, [cx0, cy0] = op(s), doel = op(s + VER + 14), vooruit = Math.atan2(doel[1] - cy0, doel[0] - cx0), verschil = richting(s + 20, 110) - vooruit, a = vooruit + Math.atan2(Math.sin(verschil), Math.cos(verschil)) * (tel ? 0.12 : 0.3), dx = Math.cos(a), dy = Math.sin(a), cx = cx0 - dx * 6, cy = cy0 - dy * 6, bw = richting(s + 210, 60) - a, bocht = Math.atan2(Math.sin(bw), Math.cos(bw)), o = ((Math.round(a * foc) % RW) + RW) % RW;
        for (let y = 0; y < y0; y++) for (let x = 0, i = y * B, r = y * RW; x < B; x++) px[i++] = strook[r + ((x + o) % RW)];
        for (let y = y0; y < H; y++) {
          const d = (OOG * foc) / (y - y0 + 0.6), q = d / foc, mist = klem((d - 260) / 700), mr = MIST[0] * mist, mg = MIST[1] * mist, mb = MIST[2] * mist, f = 1 - mist, stx = -dy * q, sty = dx * q;
          let X = cx + dx * d + dy * (B / 2) * q, Y = cy + dy * d - dx * (B / 2) * q, i = y * B;
          for (let x = 0; x < B; x++, X += stx, Y += sty) {
            const ix = Math.floor(X), iy = Math.floor(Y), k = (ix | iy) & ~1023 ? ((ix & 31) < 3 && (iy & 31) < 3 ? 0x735046 : 0x2c0b0e) : kaartje[(iy << 10) | ix];
            px[i++] = ((255 << 24) | ((((k >> 16) & 255) * f + mb) & 248) << 16 | ((((k >> 8) & 255) * f + mg) & 248) << 8 | (((k & 255) * f + mr) & 248)) >>> 0;
          }
        }
        for (let x = 0; x < B; x++) px[y0 * B + x] = kl16(255, 190, 150);
        const zie = (s2, z, hg = 0) => {
          const q = op(s2), b = richting(s2), X = q[0] - Math.sin(b) * z - cx, Y = q[1] + Math.cos(b) * z - cy, d = X * dx + Y * dy, l = -X * dy + Y * dx;
          return d < 14 ? null : { X: B / 2 + (l * foc) / d, Y: y0 + ((OOG - hg) * foc) / d, S: foc / d, d, g: Math.atan2(Math.sin(b - a), Math.cos(b - a)) };
        };
        const mij = s + VER, zij = (Math.sin(t * 0.9) * 9 - klem(bocht, -1.2, 1.2) * 10) * (tel ? 0.4 : 1), dingen = [];
        for (const [i, r] of rijders.entries()) {
          const q = zie(mij + (r.t - t) * (54 + i * 6), r.z + Math.sin(t * 1.3 + i * 2) * 5, 5);
          if (q && q.d < 900) dingen.push({ ...q, r, i });
        }
        dingen.push({ ...zie(mij, zij, 5), ik: true });
        // Trinity haalt iedereen in, vlak voor de streep.
        const tr = (t - 7.7) / 1.75, baan = (u) => mij - 66 + Math.max(0, u) ** 1.8 * 560;
        if (tr > 0 && tr < 1.7) {
          const q = zie(baan(tr), 21 - tr * 9, 9);
          if (q) dingen.push({ ...q, trinity: true });
        }
        dingen.sort((p, q) => q.d - p.d);
        if (tr > 0 && tr < 2.4) for (let i = 0; i < 34; i++) {
          const u = tr - i * 0.022, q = u > 0 && zie(baan(u), 21 - tr * 9 + (husselen(i, Math.floor(t * 14)) - 0.5) * 9, 1 + husselen(i, 8) * 11), m = q && Math.max(1, Math.round(q.S * 0.8));
          if (q && q.d < 700) S.vak(q.X, q.Y, m, m, K16.goud[Math.max(1, 4 - (i >> 3))]);
        }
        const maat = tel ? 0.5 : 0.62, hard = snel(mij);
        for (const q of dingen) {
          const s2 = q.S * maat;
          if (s2 < 0.12) continue;
          S.schaduw(q.X, q.Y + 6.4 * q.S, 15 * s2, Math.max(1, 4.4 * s2));
          if (q.trinity) S.ster(q.X, q.Y - 5 * s2, Math.min(H * 0.3, 15 * s2));
          else if (q.r?.ufo) ufo16(q.X, q.Y, s2, q.r.T, t + q.i);
          else {
            const rol = q.ik ? -klem(bocht, -1, 1) * 0.36 - Math.cos(t * 0.9) * 0.05 : -klem(q.g, -1, 1) * 0.3, boost = q.ik && hard, uit = model(q.ik ? ast : rood, q.X, q.Y, s2, klem(q.g, -0.7, 0.7) + (q.ik ? bocht * 0.24 : 0), rol, q.ik ? K16.wit : K16.groen);
            for (const [X, Y] of uit) {
              const f = (boost ? 1.6 : 1) * (0.9 + 0.2 * Math.sin(t * 70 + X));
              S.gloei(X, Y, 8.5 * s2 * f, boost ? [255, 130, 40] : [40, 130, 255], boost ? 0.6 : 0.95);
              S.bal(X, Y, 2.5 * s2, [K16.blauw[4], WI]);
              if (s2 > 0.8) S.gloei(X, Y + 5 * s2 * f, 3.4 * s2, boost ? [255, 190, 90] : [90, 200, 255], 0.95, 8 * s2 * f);
            }
            if (boost) for (let i = 0; i < 16; i++) {
              const an = husselen(i, Math.floor(t * 20)) * TAU, r0 = B * (0.26 + husselen(i, 5) * 0.2);
              for (let j = 0; j < 16; j++) S.stip(B / 2 + Math.cos(an) * (r0 + j * 1.6), y0 + H * 0.12 + Math.sin(an) * (r0 + j * 1.6) * 0.62, WI);
            }
          }
        }
        const plaats = 4 - rijders.filter((r) => t > r.t).length + (tr > 0.45 ? 1 : 0), G = tel ? 2 : 3, pl = V("PLAATS"), km = `${Math.round(712 + Math.sin(t * 2.3) * 9 + (hard ? 246 : 0))} ${V("KM/U")}`;
        S.tekst(pl, B - 6 - breed(pl), 6, 1, K16.wit[4]);
        S.tekst(plaats, B - 6 - 5 * G, 17, G, GOUDJ);
        S.tekst(V("RONDE 3/3"), 6, 6, 1, K16.wit[4]);
        S.tekst(km, B - 6 - breed(km), H - 14, 1, K16.blauw[4]);
        S.tekst(V("ENERGIE"), 6, H - 22, 1, K16.wit[3]);
        S.vak(5, H - 12, 62, 7, ZW);
        for (let i = 0; i < 58; i++) S.vak(7 + i, H - 10, 1, 3, i < 46 ? K16.groen[i % 6 === 5 ? 1 : 3] : K16.grijs[1]);
        kop16(S, "LAATSTE RONDE", t, 2, (y0 / H) * 0.52);
        if (t > 9.9) {
          const L2 = ["TRINITY", "ASTRONAUT", "RODE SLEE", "GROENE BUUR", "ROZE BUUR"].map((q, i) => `${i + 1} ${V(q)}`), x = B / 2 - Math.max(...L2.slice(1).map((q) => breed(q))) / 2;
          L2.forEach((q, i) => {
            const u = t - 9.9 - i * 0.16;
            if (u > 0) S.tekst(q, (i ? x : B / 2 - breed(q, 2) / 2) + Math.max(0, 0.25 - u) * 1100, y0 * 0.16 + (i ? 9 + i * 11 : 0), i ? 1 : 2, i ? K16.wit[4] : GOUDJ);
          });
        }
        S.toon();
      },
    };
  });

  // ---- Volle vuurkracht: steeds meer kogels, tot het scherm vol is. Het station blijkt al verhuisd.
  const heel = (L) => L.map((r) => r + [...r].slice(0, -1).reverse().join(""));
  const LIBEL = heel([
    "...........x", "..........xw", "..........xw", ".........xwl", ".........xwl", "........xwhC", "........xwCC", "........xwCb", ".......xwwbb", ".......xwlll", "..x...xwwlll", ".xox..xwwllm",
    ".xox.xwwlllm", ".xoxxwwllllm", ".xowwwllloom", "xwoowwlloOOm", "xwoowllloOOm", "xlOowlllmoom", "xmOdmlllmmmm", ".xdxxmmmxddd", ".xkx.xddxkkd", "..x...xx.xkk", "..........xx",
  ]);
  scene("arcade_vuurkracht", "zestien", (A) => {
    const S = Scherm(A), { B, H, px, tel } = S, M = 320, tex = new Uint8Array(M * M), NW = 256, wolk = new Uint8Array(NW * NW), R64 = ruis64(), KRACHT = [2, 3.7, 5.1, 6.3, 7.3, 8.2, 9], KNAL = 12, WEG = 14.1, DUUR = 21.4, EENHEID = Math.min(B * 1.15, H) / 320;
    const P16 = [0, ...K16.grijs, ...K16.wit, ...K16.blauw, ...K16.oranje, ...K16.teal.slice(0, 5)];
    function* voor() {
      // Een nevel die onder je door schuift, in vijf tinten.
      const n = wolkenruis(51);
      for (let y = 0; y < NW; y++) {
        if (y % 16 === 0) yield;
        // Onder en boven lopen in elkaar over, want het plaatje herhaalt zich.
        const f = y / NW;
        for (let x = 0; x < NW; x++) wolk[y * NW + x] = klem(Math.round((tussen(n((x / NW) * 5, f * 5 + 5, 5, 4), n((x / NW) * 5, f * 5, 5, 4), glad(f)) - 0.38) * 10 + raster(x, y) * 0.9), 0, 5);
      }
      // Het station van bovenaf: kern, binnendek, spaken, ring en vier armen met een landingsplek.
      for (let y = 0; y < M; y++) {
        if (y % 8 === 0) yield;
        for (let x = 0; x < M; x++) {
          const dx = x - M / 2 + 0.5, dy = y - M / 2 + 0.5, r = Math.hypot(dx, dy), a = (Math.atan2(dy, dx) / TAU + 1) % 1, h8 = (a * 8) % 1, h4 = ((a * 4 + 0.5) % 1) - 0.5, lang = h4 * (TAU / 4) * r, d = raster(x, y) * 0.7;
          const plaat = (u, v, bu, bv, basis, T) => {
            // Plaatwerk: elk vlak zijn eigen tint, met een lichte en een donkere rand.
            const i = Math.floor(u / bu), j = Math.floor(v / bv), fu = u - i * bu, fv = v - j * bv, k = husselen((((i % 90) + 90) % 90) * 7 + 3, j + 11);
            let q = basis + (k - 0.5) * 1.5 + (fu < 1 || fv < 1 ? 0.9 : fu > bu - 1.2 || fv > bv - 1.2 ? -1.1 : 0);
            if (k > 0.86 && fu > 2 && fv > 2 && fu < bu - 2 && fv < bv - 2) q -= 1.2;
            return T * 5 + 1 + klem(Math.round(q + d), 0, 4);
          };
          let i = 0;
          if (r < 27) i = 40 + Math.floor((r + 60) % 8 < 1.2 ? 9 : klem(r / 3.4, 0, 8));
          else if (r < 35) i = plaat(h8 * 8, r - 27, 1, 8, r < 29 || r > 33 ? 1 : 2.6, 0);
          else if (r < 76) i = r > 72 ? plaat(h8 * 60, r - 72, 60, 4, 1.4, 3) : r > 50 && r < 53 ? 2 : plaat(h8 * 32, r - 35, r < 52 ? 8 : 5.4, r < 52 ? 7.5 : 9.6, 2.7, h8 > 0.5 ? 1 : 0);
          else if (r < 84) i = Math.abs(h8 - 0.5) * r * 0.78 < 4 ? plaat(r, h8 * 60, 4, 60, 2.2, 0) : 0;
          else if (r < 116) i = r < 86 || r > 113 ? 2 : r > 97 && r < 102 ? 3 * 5 + 1 + klem(Math.round(2.6 + d + ((h8 * 48) % 6 < 3 ? 0.8 : -1.2)), 0, 4) : plaat(h8 * 64, r - 86, 7, 6, 3, r < 97 ? 1 : 2);
          else if (Math.abs(lang) < 12 && r < 146) i = Math.abs(lang) > 10 ? 2 : Math.abs(lang) < 1.6 ? 19 : plaat(r, lang + 20, 6, 5, 2.4, 0);
          const px2 = Math.cos(Math.round(a * 4) * (TAU / 4)) * 146, py2 = Math.sin(Math.round(a * 4) * (TAU / 4)) * 146, q = Math.hypot(dx - px2, dy - py2);
          if (q < 13.5) i = q > 12 ? 2 : q > 10.4 ? 18 : q > 5 && q < 6.4 ? 9 : Math.abs(dx - px2) < 1.4 && q < 5 ? 19 : 1 + klem(Math.round(2.4 + d), 0, 4);
          // Lampjes: indices 50 en 51 knipperen om en om.
          if ((Math.abs(r - 107) < 1.3 && Math.abs(h8 - 0.5) * r * 0.78 < 1.4) || (Math.abs(r - 63) < 1.3 && Math.abs(((h8 * 2) % 1) - 0.5) * r * 0.39 < 1.3)) i = 50 + (Math.floor(a * 8) & 1);
          tex[y * M + x] = i;
        }
      }
    }
    const koepels = Array.from({ length: 8 }, (_, i) => ({ h: (i / 8) * TAU, r: 91, leven: 5 + i, weg: 0 }));
    let kogels = [], rook = [], ballen = [], koel = [0, 0, 0, 0, 0, 0], punten = 0, laatst = 0;
    const drones = [];
    for (const [g, t0, kant] of [[0, 1, 1], [1, 3, -1], [2, 4.7, 1], [3, 6.4, -1], [4, 8, 1], [5, 9.4, -1], [6, 10.2, 1]]) for (let i = 0; i < 6; i++) drones.push({ t: t0 + i * 0.2, kant, g, dood: 0 });
    const sx = (t) => B / 2 + Math.sin(t * 1.15 + 0.4) * B * (tel ? 0.3 : 0.27) * zacht(t, 0.6, 2) * (1 - zacht(t, KNAL, KNAL + 1.2)), sy = (t) => H * tussen(1.16, 0.8, zacht(t, 0.1, 1.3)) + Math.sin(t * 1.7) * 5, trap2 = (t) => KRACHT.filter((q) => q < t).length;
    const maat = (t) => EENHEID * (tussen(0.32, 1.42, zacht(t, 0.4, 10.5)) + Math.sin(t * 0.7) * 0.05), draai = (t) => t * 0.33 + Math.sin(t * 0.4) * 0.3, mid = [B / 2, H * 0.4];
    const dplek = (q, t) => {
      const u = (t - q.t) / 2.6;
      return [B / 2 + q.kant * (Math.cos(u * 4.4 + 0.5) * B * 0.42), tussen(-20, H * 0.72, u) + Math.sin(u * 6) * 14];
    };
    const erbij = (soort, x, y, vx, vy) => kogels.length < 900 && kogels.push({ soort, x, y, vx, vy, t: 0 });
    function schiet(t) {
      const n = trap2(t), x = sx(t), y = sy(t) - 13, V0 = -290;
      const om = (i, d, f) => t > koel[i] && ((koel[i] = t + d), f());
      if (t < 1.2 || t > KNAL + 0.5) return;
      om(0, 0.1, () => {
        if (n < 1) erbij(0, x, y, 0, V0);
        else for (const k of [-4, 4]) erbij(0, x + k, y, 0, V0);
        if (n > 1) for (const k of [-0.42, -0.2, 0.2, 0.42]) erbij(1, x, y + 2, Math.sin(k) * 260, -Math.cos(k) * 260);
      });
      if (n > 2) om(1, 0.09, () => [-1, 1].forEach((k) => erbij(2, x + k * 21, y + 8, 0, V0 * 1.1)));
      if (n > 3) om(2, 0.2, () => [-1, 1].forEach((k) => erbij(3, x, y, k * 40, -190)));
      if (n > 4) om(3, 0.16, () => erbij(4, x + (Math.random() - 0.5) * 26, y + 6, (Math.random() - 0.5) * 300, 60));
      if (n > 5) om(4, n > 6 ? 0.24 : 0.42, () => Array.from({ length: 30 }, (_, i) => erbij(5, x, y + 12, Math.cos((i / 30) * TAU + t) * 105, Math.sin((i / 30) * TAU + t) * 105)));
      if (n > 6) om(5, 0.035, () => [0, 1, 2, 3, 4].forEach((i) => erbij(6, x, y + 10, Math.cos(t * 5 + i * 1.257) * 125, Math.sin(t * 5 + i * 1.257) * 125)));
    }
    const boem = (x, y, r, d = 0.6) => rook.push({ x, y, r, d, t: 0, z: Math.floor(Math.random() * 60) });
    const BORD = ["DIT STATION IS VERHUISD", "NAAR HIERNAAST"];
    return {
      duur: DUUR, scherm: S, voor,
      teken(t, dt) {
        const m = maat(t), h = draai(t), ch = Math.cos(h), sh = Math.sin(h), los = klem((t - KNAL - 0.3) / 1.7), kx = koepels.map((q) => [mid[0] + Math.cos(q.h + 0.393 + h) * q.r * m, mid[1] + Math.sin(q.h + 0.393 + h) * q.r * m]);
        if (dt) {
          schiet(t);
          for (const q of kogels) {
            q.t += dt;
            if (q.soort === 4) {
              // Zoekt zelf zijn weg naar het midden.
              const a = Math.atan2(mid[1] - q.y, mid[0] - q.x);
              q.vx += (Math.cos(a) * 300 - q.vx) * dt * 3.4;
              q.vy += (Math.sin(a) * 300 - q.vy) * dt * 3.4;
            }
            if (q.soort === 3) q.x += Math.cos(q.t * 11) * 3.4 * Math.sign(q.vx);
            q.x += q.vx * dt;
            q.y += q.vy * dt;
            if (t < KNAL && Math.hypot(q.x - mid[0], q.y - mid[1]) < 25 * m) (q.t = 9), Math.random() < 0.12 && boem(q.x, q.y, 6 + Math.random() * 5, 0.3), (punten += 10);
            koepels.forEach((k, i) => {
              if (k.weg || q.t > 8 || t < 4 || Math.hypot(q.x - kx[i][0], q.y - kx[i][1]) > 9 * m + 2) return;
              q.t = 9;
              if (--k.leven <= 0) (k.weg = t), boem(...kx[i], 22 * m + 6, 0.8), (punten += 1000);
            });
          }
          for (const q of drones) {
            if (q.dood || t < q.t || t > q.t + 2.6) continue;
            const [x, y] = dplek(q, t), k = kogels.find((a) => a.t < 8 && Math.abs(a.x - x) < 9 && Math.abs(a.y - y) < 9);
            if (k) (k.t = 9), (q.dood = t), (q.x = x), (q.y = y), boem(x, y, 15), (punten += 100);
          }
          kogels = kogels.filter((q) => q.t < 3 && q.x > -10 && q.y > -10 && q.x < B + 10 && q.y < H + 10);
          // Het station schiet ook terug. Dat valt een beetje weg.
          if (t > 4.4 && t < KNAL - 0.4 && t > laatst) {
            laatst = t + 0.5;
            koepels.forEach((k, i) => {
              if (k.weg || Math.random() < 0.4) return;
              const a = Math.atan2(sy(t) - kx[i][1], sx(t) + (Math.random() - 0.5) * 120 - kx[i][0]);
              ballen.push({ x: kx[i][0], y: kx[i][1], vx: Math.cos(a) * 74, vy: Math.sin(a) * 74 });
            });
          }
          for (const q of ballen) (q.x += q.vx * dt), (q.y += q.vy * dt);
          ballen = ballen.filter((q) => {
            const d = Math.hypot(q.x - sx(t), q.y - sy(t));
            if (d < 24 || t > KNAL) return boem(q.x, q.y, 6, 0.3), false;
            return q.y < H + 8 && q.x > -8 && q.x < B + 8 && q.y > -8;
          });
          if (t > KNAL && t < WEG && rook.length < 26 && Math.random() < dt * 34) {
            const a = Math.random() * TAU, r = Math.random() ** 0.7 * 125 * m;
            boem(mid[0] + Math.cos(a) * r, mid[1] + Math.sin(a) * r, 16 + Math.random() * 26, 0.7 + Math.random() * 0.4);
          }
          for (const q of rook) q.t += dt / q.d;
          rook = rook.filter((q) => q.t < 1);
        }
        // De achtergrond, en daaroverheen het station: gedraaid en geschaald.
        const puls = Math.floor(t * 9), knip = Math.floor(t * 3) % 2, heet = klem((t - 9) / 3), KERN = Array.from({ length: 9 }, (_, i) => (heet > 0.25 && (puls + i) % 3 === 0 ? K16.vuur[klem(2 + Math.floor(i / 2.4), 0, 5)] : K16.teal[klem(6 - ((i + puls) % 5), 1, 6)]));
        const PAL = [...P16.slice(0, 31), ...Array(9).fill(0), ...KERN, K16.wit[4], knip ? K16.rood[3] : K16.rood[1], knip ? K16.blauw[1] : K16.blauw[4]], NKL = [[8, 6, 26], [14, 10, 42], [26, 14, 62], [44, 20, 82], [70, 28, 98], [104, 44, 110]].map((q) => kl16(...q)), oy = Math.floor(t * 46), RM = 162 * m, wit = t > KNAL && t < KNAL + 0.08;
        for (let y = 0; y < H; y++) {
          const yb = y * B, wy = (((y - oy) % NW) + NW) % NW, dy = y - mid[1], half = RM * RM - dy * dy, x1 = half > 0 && los < 1 ? mid[0] - Math.sqrt(half) : 1e9, x2 = half > 0 && los < 1 ? mid[0] + Math.sqrt(half) : -1;
          for (let x = 0; x < B; x++) {
            let k = NKL[wolk[wy * NW + (x & 255)]];
            if (x > x1 && x < x2) {
              const dx = x - mid[0], u = (dx * ch + dy * sh) / m + M / 2, w2 = (-dx * sh + dy * ch) / m + M / 2, iu = u | 0, iv = w2 | 0;
              if (u >= 0 && w2 >= 0 && iu < M && iv < M) {
                const i = tex[iv * M + iu];
                if (i) {
                  // Bij de klap brandt het gat voor gat weg.
                  const q = los > 0 ? R64[((iv >> 1) & 63) * 64 + ((iu >> 1) & 63)] * 0.75 + (Math.hypot(iu - 160, iv - 160) / 160) * 0.35 - los * 1.15 : 1;
                  if (q > 0.09) k = wit ? WI : PAL[i];
                  else if (q > 0) k = K16.vuur[klem(Math.round((0.09 - q) * 60), 1, 6)];
                }
              }
            }
            px[yb + x] = k;
          }
        }
        for (let i = 0; i < 74; i++) {
          const z = husselen(i, 3), Y = (husselen(i, 2) * H + t * (60 + z * 210)) % H, X = Math.floor(husselen(i, 1) * B), l = 1 + Math.floor(z * 4);
          const d = Math.hypot(X - mid[0], Y - mid[1]);
          if (d > 118 * m || los >= 1 || z > 0.86) S.vak(X, Y, 1, l, z > 0.6 ? K16.wit[3] : K16.blauw[1 + (i & 1)]);
        }
        if (los < 0.4) koepels.forEach((q, i) => {
          const [x, y] = kx[i], r = 8 * m;
          if (r < 2.5) return;
          if (q.weg) return void S.bal(x, y, r * 0.8, K16.grijs.slice(0, 2));
          S.bal(x + 1, y + 1.5, r + 1, [ZW]);
          S.bal(x, y, r, K16.oranje);
          const a = Math.atan2(sy(t) - y, sx(t) - x);
          for (const k of [-0.24, 0.24]) S.lijn(x + Math.cos(a + k) * r * 0.5, y + Math.sin(a + k) * r * 0.5, x + Math.cos(a + k * 0.7) * r * 1.6, y + Math.sin(a + k * 0.7) * r * 1.6, K16.grijs[4], Math.max(1, Math.round(m * 1.6)));
        });
        for (const q of drones) {
          if (q.dood || t < q.t || t > q.t + 2.6) continue;
          const [x, y] = dplek(q, t);
          for (let i = 0; i < 4; i++) S.bal(x + Math.cos(t * 9 + i * 1.571) * 6.5, y + Math.sin(t * 9 + i * 1.571) * 6.5, 2.7, K16.wit);
          S.bal(x, y, 6, q.g % 2 ? K16.groen : K16.roze);
          S.vak(x - 1, y - 1, 3, 3, ZW), S.stip(x, y, WI);
        }
        // Wat je oppikt: elke bol geeft er een wapen bij.
        KRACHT.forEach((q, i) => {
          if (t < q - 1.7 || t > q) return;
          const u = (t - q + 1.7) / 1.7, x = sx(q) + Math.sin(u * 5 + i) * 16 * (1 - u), y = tussen(-10, sy(q) - 6, u);
          S.gloei(x, y, 17, [255, 170, 60], 0.7);
          S.bal(x, y, 8, [K16.goud, K16.blauw, K16.groen, K16.roze, K16.goud, K16.blauw, K16.rood][i]);
          S.tekst(i + 1, x - 2, y - 3, 1, WI);
        });
        for (const q of kogels) {
          if (q.soort === 0) S.vak(q.x - 1, q.y - 3, 3, 7, K16.blauw[3]), S.vak(q.x, q.y - 4, 1, 7, WI);
          else if (q.soort === 1) S.vak(q.x - 1, q.y - 1, 3, 3, K16.oranje[3]), S.stip(q.x, q.y, K16.goud[4]);
          else if (q.soort === 2) S.vak(q.x, q.y - 6, 2, 12, K16.groen[3]), S.vak(q.x, q.y - 6, 1, 12, K16.groen[4]);
          else if (q.soort === 3) S.vak(q.x - 3, q.y, 7, 2, K16.roze[3]), S.vak(q.x - 2, q.y - 1, 5, 1, WI);
          else if (q.soort === 4) S.vak(q.x - 2, q.y, 5, 1, K16.goud[3]), S.vak(q.x, q.y - 2, 1, 5, K16.goud[3]), S.stip(q.x, q.y, WI), S.stip(q.x - q.vx * 0.03, q.y - q.vy * 0.03, K16.goud[1]);
          else S.vak(q.x - 1, q.y - 1, 3, 3, q.soort === 5 ? K16.roze[2] : K16.teal[4]), S.stip(q.x, q.y, WI);
        }
        for (const q of ballen) S.bal(q.x, q.y, 3.4, K16.rood), S.stip(q.x - 1, q.y - 1, WI);
        for (const q of rook) S.vuur(q.x, q.y, q.r, q.t, q.z);
        if (t > KNAL + 0.5 && t < KNAL + 1.7) {
          const r = (t - KNAL - 0.5) * B * 0.8;
          for (let i = 0; i < 300; i++) S.stip(mid[0] + Math.cos((i / 300) * TAU) * r, mid[1] + Math.sin((i / 300) * TAU) * r * 0.9, i % 3 ? K16.goud[3] : WI);
        }
        // Wat overblijft: een bordje. En rechts, in de verte, precies hetzelfde station.
        const na = t - WEG;
        if (na > 0) {
          for (let i = 0; i < 16; i++) {
            const a = i * 2.4, r = 20 + i * 5 + na * 12, x = mid[0] + Math.cos(a) * r, y = mid[1] + Math.sin(a) * r * 0.8, w2 = 3 + (i % 3) * 2;
            S.veelhoek([0, 1, 2, 3].map((j) => [x + Math.cos(t * (i % 2 ? 1 : -1.3) + i + j * 1.571) * w2, y + Math.sin(t * (i % 2 ? 1 : -1.3) + i + j * 1.571) * w2 * 0.7]), K16.grijs[2 + (i % 3)]);
          }
          const L = [...zinnen(V(BORD[0]), tel ? 100 : 160), `${V(BORD[1])}  `], bw = Math.max(...L.map((q) => breed(q))) + 18, bh = L.length * 11 + 13, bx = B / 2 - bw / 2, by = tussen(-bh - 4, mid[1] - bh / 2, zacht(na, 0.2, 1.6)) + Math.sin(t * 1.8) * 3, van = L.length - 1;
          for (const k of [0.2, 0.8]) S.vak(bx + bw * k - 1, 0, 3, by, K16.grijs[1]);
          for (const k of [0.2, 0.8]) for (let y = by - 4; y > -5; y -= 5) S.vak(bx + bw * k - 1, y, 3, 3, K16.wit[3]), S.stip(bx + bw * k, y + 1, K16.grijs[1]);
          S.vak(bx - 2, by - 2, bw + 4, bh + 4, ZW), S.vak(bx, by, bw, bh, K16.goud[2]), S.vak(bx, by, bw, 2, K16.goud[4]), S.vak(bx, by + bh - 2, bw, 2, K16.goud[0]), S.vak(bx + 3, by + 4, bw - 6, bh - 8, K16.blauw[0]);
          L.forEach((q, i) => S.tekst(q, B / 2 - breed(q) / 2, by + 8 + i * 11, 1, i === van ? K16.goud[3] : WI));
          const ax = B / 2 + breed(L[van]) / 2 - 7 + (Math.floor(t * 3) % 2) * 2, ay = by + 11 + van * 11;
          S.vak(ax, ay, 6, 1, K16.goud[3]), S.vak(ax + 4, ay - 1, 1, 3, K16.goud[3]), S.vak(ax + 3, ay - 2, 1, 5, K16.goud[3]);
          const u = zacht(na, 2.6, 4.4);
          if (u > 0) {
            const m2 = EENHEID * 0.62, cx = B + 165 * m2 - u * 118 * m2, cy = H * (tel ? 0.68 : 0.62), r = 162 * m2, c2 = Math.cos(t * 0.4), s2 = Math.sin(t * 0.4);
            for (let y = Math.max(0, Math.floor(cy - r)); y < Math.min(H, cy + r); y++) for (let x = Math.max(0, Math.floor(cx - r)); x < B; x++) {
              const dx = x - cx, dy = y - cy, iu = Math.floor((dx * c2 + dy * s2) / m2 + 160), iv = Math.floor((-dx * s2 + dy * c2) / m2 + 160), i = iu >= 0 && iv >= 0 && iu < M && iv < M ? tex[iv * M + iu] : 0;
              if (i) px[y * B + x] = PAL[i];
            }
            if (na > 4.4) {
              // Een vlaggetje erbij, want het is feest.
              const q = V("NU OPEN!"), x = B - breed(q) - 12, y = cy - r * 0.5 - 14;
              S.vak(x - 4, y - 3, breed(q) + 8, 13, K16.rood[2]), S.vak(x - 4, y - 3, breed(q) + 8, 1, K16.rood[4]), S.tekst(q, x, y, 1, WI, null);
            }
          }
        }
        // Het schip.
        const X = sx(t), Y = sy(t), vl = 5 + Math.sin(t * 50) * 2;
        for (const k of [-5, 5]) S.gloei(X + k, Y + 13, 7, [40, 120, 255], 0.9, 10), S.vak(X + k - 1, Y + 10, 3, Math.round(vl), K16.blauw[4]), S.vak(X + k, Y + 10, 1, Math.round(vl) + 3, WI);
        S.beeldje(LIBEL, PAL16, X - 11, Y - 12);
        if (trap2(t) > 2) for (const k of [-1, 1]) S.ster(X + k * 21, Y - 2 + Math.sin(t * 4 + k) * 2, 5);
        if (KRACHT.some((q) => t > q && t < q + 0.35)) for (let i = 0; i < 40; i++) S.stip(X + Math.cos(i * 0.157) * (t * 60 % 21 + 12), Y + Math.sin(i * 0.157) * (t * 60 % 21 + 12), K16.goud[i % 2 ? 3 : 4]);
        // De meter loopt zijn eigen balk uit.
        const n = trap2(t), vk = V("VUURKRACHT"), getal = ["1", "2", "5", "12", "40", "150", "999", "????"][n], lb = (tel ? 40 : 70) * Math.min(1, (n + 1) / 6);
        S.tekst(String(punten).padStart(7, "0"), 6, 6, 1, K16.wit[4]);
        S.tekst(vk, 6, H - 13, 1, n > 5 && Math.floor(t * 6) % 2 ? K16.rood[3] : K16.wit[4]);
        const x0 = 11 + breed(vk);
        S.vak(x0, H - 14, tel ? 44 : 74, 9, ZW);
        for (let i = 0; i < (n > 5 ? (tel ? 50 : 110) * klem((t - KRACHT[5]) / 1.4, lb / 110, 1) : lb); i++) S.vak(x0 + 2 + i, H - 12, 1, 5, n > 5 ? K16.vuur[1 + ((i + puls) & 3)] : K16.goud[i % 6 === 5 ? 1 : 3]);
        S.tekst(getal, B - 6 - breed(getal), H - 13, 1, K16.goud[3]);
        kop16(S, "VOLLE VUURKRACHT", t, 2, 0.3);
        if (t > KRACHT[6] + 0.7) praat16(S, "IS DIT NIET WAT VEEL?", X, Y - 20, K16.wit[4], t - KRACHT[6] - 0.7, 1.9, true);
        praat16(S, "O.", X, Y - 17, K16.wit[4], na - 4.9, 1.6);
        S.toon();
      },
    };
  });

  // ---- Robot op de lijnen: een gereedschapskist op pootjes, en een storing met tentakels
  scene("arcade_robot", "zestien", (A) => {
    const S = Scherm(A), { B, H, px, tel } = S, V0 = H * (tel ? 0.66 : 0.72), y0 = Math.round(V0), ZAAL = 716, DUUR = 25.6;
    // Het pad: tijd, plek en hoe hij daar komt. 'l' lopen, 's' springen, '.' stilstaan, 'v' vallen.
    const PAD = [[0, 52, 0, "."], [1.9, 52, 0, "."], [4, 214, 0, "l"], [4.65, 276, -16, "s"], [6, 382, -16, "l"], [6.55, 432, -44, "s"], [6.95, 432, -44, "."], [7.5, 478, -72, "s"], [8.35, 478, -72, "."], [8.75, 478, -30, "v"], [9.15, 478, -30, "."], [9.75, 540, -16, "s"], [11, 640, -16, "l"], [11.7, 640, -16, "."], [12.9, ZAAL + (tel ? 46 : 84), -16, "l"]];
    const UIT = 19.4, LICHT = 20.6, xz = ZAAL + (tel ? 46 : 84), stek = ZAAL + 20;
    const plek = (t) => {
      let i = PAD.findIndex((q) => q[0] > t);
      if (i === 0) i = 1;
      if (i < 0) {
        // In de zaal: springen, schieten, en dan opeens een beter idee.
        const u = t - 12.9, spring = [1.9, 3.4].map((q) => klem((u - q) / 0.75)).find((q) => q > 0 && q < 1);
        if (t < 17.6) return { x: xz, y: -16 - (spring ? Math.sin(spring * Math.PI) * 34 : 0), hoe: spring ? "s" : ".", kant: 1 };
        const f = klem((t - 17.6) / 0.9);
        return { x: tussen(xz, stek + 11, f), y: -16, hoe: f < 1 ? "l" : ".", kant: t > LICHT + 0.6 ? 1 : -1 };
      }
      const a = PAD[i - 1], b = PAD[i], f = klem((t - a[0]) / (b[0] - a[0])), hoe = b[3];
      return { x: tussen(a[1], b[1], f), y: tussen(a[2], b[2], hoe === "v" ? f * f : f) - (hoe === "s" ? Math.sin(f * Math.PI) * 26 : 0), hoe, kant: 1 };
    };
    const VLOER = [[-40, 236, 0], [262, 402, -16], [524, 1200, -16]], BLOK = [[432, -44, 5.7, 7.35], [478, -72, 6.6, 8.1], [478, -30, 8.15, 10.2]];
    const schroeven = [{ x: 150, y: 0, dood: 2.75 }, { x: 212, y: 0, dood: 3.6 }, { x: 330, y: -16, dood: 5.2 }, { x: 600, y: -16, dood: 10.4 }], SCHOT = 230;
    // Per laag een strook die langzamer meeschuift.
    const LUCHT = [[10, 8, 38], [18, 16, 66], [34, 26, 98], [66, 40, 128], [122, 62, 142], [196, 96, 134], [246, 158, 122]], lucht = new Uint32Array(B * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) {
      const q = klem((y / (y0 + 30)) * 6 + raster(x, y) * 0.42, 0, 5.99), i = Math.floor(q), f = Math.round((q - i) * 3) / 3;
      lucht[y * B + x] = kl16(...[0, 1, 2].map((j) => tussen(LUCHT[i][j], LUCHT[i + 1][j], f)));
    }
    const ligger = (X, Y, b) => {
      // Een stalen ligger: plaat, vakwerk, plaat.
      for (const [j, k] of [[0, 4], [1, 3], [2, 3], [3, 2], [4, 1], [18, 3], [19, 2], [20, 1]]) S.vak(X, Y + j, b, 1, K16.wit[k]);
      for (let i = 0; i < b; i += 18) {
        const x = X + i;
        if (x > B || x < -20) continue;
        const e = Math.min(17, b - i);
        S.lijn(x, Y + 5, x + e / 2, Y + 17, K16.oranje[2], 2), S.lijn(x + e / 2, Y + 17, x + e, Y + 5, K16.oranje[1], 2), S.vak(x, Y + 5, 2, 13, K16.oranje[3]), S.vak(x + 3, Y + 2, 1, 1, K16.grijs[1]), S.vak(x + 12, Y + 2, 1, 1, K16.grijs[1]);
      }
      S.vak(X, Y - 1, b, 1, ZW), S.vak(X - 1, Y, 1, 21, ZW), S.vak(X + b, Y, 1, 21, ZW), S.vak(X, Y + 21, b, 1, ZW);
    };
    function robot(X, Y, t, { hoe, kant, schiet = 0, open = 1, trek = 0 }) {
      // Van achteren naar voren getekend; kant -1 spiegelt alles.
      const G = K16.goud, O = K16.oranje, W = K16.wit, r = (x, y, b, h, T, v = 2) => {
        // Een doosje met een lichte bovenkant en een donkere onderkant.
        const x1 = kant > 0 ? X + x : X - x - b;
        S.vak(x1 - 1, Y + y - 1, b + 2, h + 2, ZW);
        S.vak(x1, Y + y, b, h, T[v]), S.vak(x1, Y + y, b, 1, T[Math.min(4, v + 2)]), S.vak(kant > 0 ? x1 : x1 + b - 1, Y + y, 1, h, T[Math.min(4, v + 1)]), S.vak(x1, Y + y + h - 1, b, 1, T[v - 1]);
      }, s = Math.sin(t * 15), hup = hoe === "l" ? Math.abs(Math.cos(t * 15)) * 1.6 : hoe === "." ? Math.sin(t * 3) * 0.5 : 0, been = Math.round(6 * open);
      if (open > 0.1) {
        const a = hoe === "l" ? s * 5 : hoe === "s" ? 4 : 2.5, b = hoe === "l" ? -s * 5 : hoe === "s" ? -5 : -3.5, la = hoe === "l" ? Math.max(0, -Math.cos(t * 15)) * 3 : hoe === "s" ? 2 : 0, lb = hoe === "l" ? Math.max(0, Math.cos(t * 15)) * 3 : hoe === "s" ? 4 : 0;
        r(b - 2.5, -been - lb, 5, been, W, 1), r(b - 3, -3 - lb, 7, 3, O, 1);
        r(a - 2.5, -been - la, 5, been, W, 2), r(a - 3, -3 - la, 8, 3, O, 2);
      }
      const y = -been - hup;
      if (open > 0.6) r(-9.5, y - 9, 4, 6, G, 1);
      // De kist: geel, met een rode band en twee sluitingen.
      r(-7, y - 12, 14, 12, G, 2), S.vak(kant > 0 ? X - 7 : X - 7, Y + y - 6, 14, 2, K16.rood[2]);
      for (const k of [-4, 3]) S.vak(X + k * kant - (kant < 0 ? 2 : 0), Y + y - 7, 2, 4, W[4]);
      const hoofd = Math.round(klem((open - 0.4) / 0.6) * 10);
      if (hoofd > 1) {
        r(-5, y - 12 - hoofd, 12, hoofd, G, 3);
        if (hoofd > 7) {
          const lx = X + 3 * kant, ly = Y + y - 17, dicht = t % 2.7 < 0.1;
          S.bal(lx, ly, 4.4, [ZW]), S.bal(lx, ly, 3.4, dicht ? K16.goud.slice(0, 2) : K16.blauw.slice(1)), dicht || S.vak(lx - 1, ly - 2, 2, 2, WI);
          S.vak(X - 4 * kant, Y + y - 27, 1, 5, W[2]), S.bal(X - 4 * kant + 0.5, Y + y - 28, 1.8, Math.floor(t * 4) % 2 ? K16.rood.slice(2) : K16.rood.slice(0, 2));
        }
      } else S.vak(X - 3, Y + y - 15, 7, 1, W[3]), S.vak(X - 3, Y + y - 15, 1, 3, W[2]), S.vak(X + 3, Y + y - 15, 1, 3, W[2]);
      if (open < 0.6) return;
      // De arm met de steeksleutel, die meteen zijn wapen is.
      const zw = schiet || trek ? 0 : hoe === "l" ? s * 3 : 0, ay = schiet || trek ? y - 9 : y - 7, ax = 5 - zw * 0.6 + trek * 2;
      r(ax - 2, ay, schiet || trek ? 7 : 4, 4, G, 3);
      const wx = X + (ax + (schiet || trek ? 6 : 2)) * kant, wy = Y + ay + (schiet || trek ? 2 : 6);
      if (schiet || trek) S.vak(kant > 0 ? wx : wx - 7, wy - 2, 7, 4, ZW), S.vak(kant > 0 ? wx : wx - 6, wy - 1, 6, 2, W[4]), S.vak(kant > 0 ? wx + 5 : wx - 8, wy - 3, 3, 2, W[3]), S.vak(kant > 0 ? wx + 5 : wx - 8, wy + 1, 3, 2, W[3]);
      else S.vak(wx - 1, wy - 1, 3, 7, ZW), S.vak(wx, wy - 1, 1, 6, W[4]), S.vak(wx - 2, wy + 5, 2, 3, W[3]), S.vak(wx + 1, wy + 5, 2, 3, W[3]);
    }
    const moer = (x, y, t) => (S.bal(x, y, 3.4, [ZW]), S.bal(x, y, 2.6, K16.wit.slice(2)), S.stip(x, y, ZW), Math.floor(t * 20) % 2 && S.vak(x - 8, y, 4, 1, K16.wit[2]));
    // Het kabelmonster: een kluwen snoeren met twee lampen als ogen.
    function monster(X, Y, t, uit) {
      const KL = [K16.rood, K16.blauw, K16.groen, K16.goud, K16.roze, K16.wit], leeft = 1 - uit, R = tel ? 27 : 34, Rx = R * (1 + uit * 0.45), Ry = R * (1 - uit * 0.62);
      for (let i = 0; i < 5; i++) {
        // Waar hij aan hangt.
        const x1 = X + (i - 2) * 13;
        for (let j = 0; j <= 20; j++) {
          const f = j / 20, y = tussen(0, Y - Ry * 0.6, f);
          if (uit < 0.5 || f < 0.5) S.bal(x1 + Math.sin(f * 4 + t * 2 * leeft + i) * 6, y * (uit > 0.5 ? 0.6 : 1), 2.6, KL[i]);
        }
      }
      const arm = (k, zw) => {
        const N = 17, L = tel ? 4.6 : 6.6;
        let x = X + k * Rx * 0.8, y = Y, a = k > 0 ? 0.3 : Math.PI - 0.3;
        for (let j = 0; j < N; j++) {
          a += k * (uit > 0.3 ? 0.12 * uit : Math.sin(t * 2.6 + j * 0.36 + k) * 0.17 + zw * 0.05);
          x += Math.cos(a) * L;
          y = Math.min(y0 - 20, y + Math.sin(a) * L);
          S.bal(x, y, 4.2, [ZW]), S.bal(x, y, 3.2, j % 4 === 3 ? K16.goud : K16.grijs.slice(1));
        }
        // Een stekker als vuist.
        const c = Math.cos(a), s = Math.sin(a), p = (u, v) => [x + c * u - s * v, y + s * u + c * v];
        S.veelhoek([p(-2, -7), p(10, -8), p(10, 8), p(-2, 7)], ZW), S.veelhoek([p(-1, -6), p(9, -7), p(9, 7), p(-1, 6)], K16.wit[3]), S.veelhoek([p(-1, -6), p(9, -7), p(9, -3), p(-1, -2)], K16.wit[4]);
        for (const v of [-3.5, 3.5]) S.lijn(...p(10, v), ...p(16, v), K16.goud[3], 2);
      };
      arm(1, -0.4);
      S.bal(X, Y, Rx + 1, [ZW], 0, 0, Ry + 1), S.bal(X, Y, Rx * 0.94, K16.grijs.slice(0, 3), -0.5, -0.6, Ry * 0.94);
      for (let i = 0; i < 11; i++) {
        const T = KL[i % 6], a0 = i * 0.571, sm = 0.35 + husselen(i, 3) * 0.55;
        for (let j = 0; j < 42; j++) {
          const q = (j / 42) * TAU + t * 0.7 * leeft * (i % 2 ? 1 : -1), ex = Math.cos(q) * 0.88, ey = Math.sin(q) * 0.88 * sm, x = ex * Math.cos(a0) - ey * Math.sin(a0), y = ex * Math.sin(a0) + ey * Math.cos(a0);
          if (Math.sin(q + i) > -0.25) S.bal(X + x * Rx, Y + y * Ry, 2.7, T);
        }
      }
      for (const k of [-1, 1]) {
        const x = X + k * R * 0.4 - R * 0.12, y = Y - Ry * 0.12, r = R * 0.27;
        S.bal(x, y, r + 1.6, [ZW], 0, 0, Math.min(r + 1.6, Ry)), S.bal(x, y, r, uit > 0.35 ? K16.grijs.slice(0, 3) : K16.rood.slice(1), -0.5, -0.6, Math.min(r, Ry * 0.8));
        if (uit < 0.35) S.gloei(x, y, r * 2.6, [255, 50, 40], 0.55), S.vak(x - 3, y - 2, 4, 5, ZW), S.vak(x - 2, y - 2, 1, 1, WI), S.lijn(x + r * k, y - r - 2, x - r * k * 0.8, y - r * 0.35 - 1, ZW, 3);
        else S.lijn(x - 3, y - 3, x + 3, y + 3, K16.wit[2]), S.lijn(x + 3, y - 3, x - 3, y + 3, K16.wit[2]);
      }
      arm(-1, 0.8);
    }
    const schoten = [2.2, 3.05, 4.75, 9.95, 13.6, 14, 14.4, 15.05, 15.45, 16, 16.6, 17].map((t0) => {
      const p = plek(t0);
      return { t: t0, x: p.x + 16, y: p.y - 14 };
    });
    const mx = ZAAL + B * (tel ? 0.72 : 0.7), wand = new Uint32Array(64 * 64);
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      const i = x >> 5, j = y >> 5, u = x & 31, v = y & 31, k = husselen(i + 4, j + 9);
      let q = 1.7 + (k - 0.5) * 0.9 + (u < 1 || v < 1 ? 1.2 : u > 29 || v > 29 ? -1.5 : 0) + (31 - v) * 0.012;
      if ((u === 4 || u === 27) && (v === 4 || v === 27)) q += 1.5;
      if (k > 0.5 && u > 8 && u < 24 && v > 10 && v < 22) q += v % 4 < 2 ? -1.1 : 0.4;
      wand[y * 64 + x] = [kl16(12, 20, 34), kl16(22, 38, 56), kl16(34, 60, 78), kl16(54, 88, 102), kl16(92, 134, 140)][klem(Math.round(q + raster(x, y) * 0.6), 0, 4)];
    }
    return {
      duur: DUUR, scherm: S,
      teken(t) {
        const p = plek(t), deur = zacht(t, 11.05, 11.65) * (1 - zacht(t, 13, 13.4)), cam = Math.round(t < 11.7 ? klem(p.x - B * 0.4, 0, ZAAL - B - 22) : tussen(klem(640 - B * 0.4, 0, ZAAL - B - 22), ZAAL, zacht(t, 11.7, 12.9))), uit = zacht(t, UIT + 0.3, UIT + 1.5), donker = t > LICHT;
        px.set(lucht);
        // Heel ver: sterren, een planeet en het sterrenbeeld zelf. Daarvoor kranen en een stad op palen.
        for (let i = 0; i < 90; i++) {
          const Y = Math.floor(husselen(i, 2) ** 1.5 * H * 0.6), X = Math.floor((((husselen(i, 1) * B - cam * 0.03) % B) + B) % B);
          if (husselen(i, 3) < 0.9 || Math.sin(t * 3 + i) > 0) px[Y * B + X] = husselen(i, 4) > 0.7 ? WI : kl16(140, 140, 220);
        }
        const sc = Math.min(B / A.W, 1) * 0.9, ster2 = (q) => [q.x * sc + B * 0.05 - cam * 0.05, q.y * sc * 0.55 + 6];
        for (const [a, b] of A.lijnen) {
          const [x1, y1] = ster2(a), [x2, y2] = ster2(b), n = Math.hypot(x2 - x1, y2 - y1) / 4;
          for (let i = 0; i < n; i++) S.stip(tussen(x1, x2, i / n), tussen(y1, y2, i / n), kl16(110, 100, 190));
        }
        for (const q of A.lijven) {
          const [x, y] = ster2(q);
          if (q.soort === "planeet" || q.soort === "zon") S.bal(x, y, q.soort === "zon" ? 5 : 4, vijf(q).map(hex16).reverse());
          else S.vak(x - 1, y, 3, 1, WI), S.vak(x, y - 1, 1, 3, WI);
        }
        S.bal(B * 0.78 - cam * 0.07, y0 * 0.72, H * 0.2, K16.oranje.slice(0, 4), -0.6, -0.5);
        for (const [z, kl, hg, st] of [[0.16, kl16(96, 48, 122), 46, 34], [0.34, kl16(54, 30, 92), 30, 46]]) for (let i = Math.floor((cam * z) / st) - 1; i * st - cam * z < B; i++) {
          const x = Math.round(i * st - cam * z), h = Math.round(10 + husselen(i + 50, z * 100) * hg), Y = y0 + 22 - h;
          S.vak(x + 4, Y, 7, H, kl);
          if (husselen(i + 50, 7) > 0.5) S.vak(x - 8, Y, 40, 3, kl), S.vak(x - 6, Y, 1, 12, kl), S.lijn(x + 7, Y - 9, x + 30, Y, kl), S.lijn(x + 7, Y - 9, x - 7, Y, kl), S.vak(x + 6, Y - 9, 3, 9, kl);
          else S.vak(x - 2, Y + 4, 19, 11, kl), S.vak(x + 1, Y + 7, 2, 2, kl16(255, 200, 110)), S.vak(x + 11, Y + 10, 2, 2, kl16(255, 200, 110));
        }
        // De zaal: wandplaten, leidingen en waarschuwingsstrepen.
        const zx = ZAAL - 22 - cam;
        if (zx < B) {
          for (let y = 0; y < H; y++) for (let x = Math.max(0, zx + 22); x < B; x++) px[y * B + x] = wand[(y & 63) * 64 + ((x - zx) & 63)];
          for (const [Y, r] of [[y0 * 0.2, 5], [y0 * 0.2 + 13, 3]]) for (let x = Math.max(0, zx + 22); x < B; x++) for (let j = -r; j <= r; j++) S.stip(x, Y + j, K16.grijs[klem(Math.round(3.4 - Math.abs(j + r * 0.4) * (3 / r)) - ((x - zx) % 40 < 3 ? 1 : 0), 0, 4)]);
          for (let i = 0; i < 4; i++) {
            const x = zx + 60 + i * 74, aan = !donker && Math.sin(t * 5 + i * 2) > 0;
            S.vak(x - 5, y0 * 0.36, 10, 6, ZW), S.vak(x - 4, y0 * 0.36 + 1, 8, 4, aan ? K16.rood[3] : K16.rood[0]);
            if (aan) S.gloei(x, y0 * 0.36 + 3, 20, [255, 60, 40], 0.4);
          }
        }
        for (const [a, b, y] of VLOER) if (b - cam > -4 && a - cam < B + 4) ligger(a - cam, y0 + y, b - a);
        if (zx < B) for (let x = Math.max(0, zx + 22); x < B; x++) for (let j = 0; j < 4; j++) S.stip(x, y0 - 16 + j, (x - zx + j) % 16 < 8 ? K16.goud[j ? 2 : 3] : K16.grijs[j ? 0 : 1]);
        // Blokken die komen en gaan.
        for (const [x, y, van, tot] of BLOK) {
          if (t < van || t > tot + 0.12) continue;
          const nieuw = t - van < 0.12 || t > tot, X = x - 13 - cam, Y = y0 + y;
          S.vak(X - 1, Y - 1, 28, 16, ZW), S.vak(X, Y, 26, 14, nieuw ? WI : K16.teal[3]);
          if (!nieuw) S.vak(X, Y, 26, 2, K16.teal[5]), S.vak(X, Y, 2, 14, K16.teal[4]), S.vak(X, Y + 12, 26, 2, K16.teal[1]), S.vak(X + 24, Y, 2, 14, K16.teal[2]), S.vak(X + 6, Y + 5, 14, 5, K16.teal[4]), S.vak(X + 6, Y + 5, 14, 1, K16.teal[6]);
          if (tot - t < 0.45 && Math.floor(t * 16) % 2) S.gloei(X + 13, Y + 7, 20, [200, 255, 230], 0.5);
        }
        // De roldeur naar de zaal.
        if (zx < B && zx > -30) {
          const Y = y0 - 16, hd = 58, open = Math.round(deur * hd);
          S.vak(zx, 0, 22, Y - hd, K16.grijs[2]);
          for (let y = 0; y < Y - hd; y += 15) S.vak(zx, y, 22, 1, K16.grijs[3]), S.vak(zx, y + 14, 22, 1, K16.grijs[0]), S.vak(zx + 3, y + 4, 2, 2, K16.grijs[4]), S.vak(zx + 17, y + 4, 2, 2, K16.grijs[4]);
          for (let j = 0; j < hd - open; j++) S.vak(zx + 3, Y - hd + j, 16, 1, (j + open) % 10 === 0 ? ZW : (j + open) % 10 < 3 ? K16.oranje[4] : (j + open) % 10 < 7 ? K16.oranje[3] : K16.oranje[2]);
          S.vak(zx, Y - hd - 3, 22, 4, K16.goud[2]), S.vak(zx, Y - hd - 3, 22, 1, K16.goud[4]);
        }
        const vloery = y0 - 16;
        if (t > 11.7) {
          // Het stopcontact, met een snoer dat ergens naartoe loopt.
          const X = stek - cam, Y = vloery - 24, los = t > UIT, tr = klem((t - 18.6) / (UIT - 18.6)) * (los ? 0 : 1), mX = mx - cam, val = zacht(t, 13, 13.8), mY = tussen(-60, y0 * (tel ? 0.56 : 0.5), val) + Math.sin(t * 2.2) * 5 * (1 - uit) + (t > 13.8 && t < 14 ? -3 : 0), hx = los ? X + 26 : X + 13 + tr * 3, hy = los ? Math.min(vloery - 4, Y + 6 + (t - UIT) ** 2 * 120) : Y + 6;
          const zak = tussen(mY + 14, vloery - 14, uit);
          for (let i = 0; i <= 60; i++) {
            const f = i / 60, x = tussen(hx, mX - 12, f), y = Math.min(vloery - 3, tussen(hy, zak, f ** 3) + Math.sin(f * Math.PI) * 44);
            S.bal(x, y, 2.6, [ZW]), S.bal(x, y, 1.8, K16.grijs.slice(2));
          }
          S.vak(X - 9, Y - 6, 19, 24, ZW), S.vak(X - 8, Y - 5, 17, 22, K16.wit[3]), S.vak(X - 8, Y - 5, 17, 1, K16.wit[4]), S.vak(X - 8, Y + 16, 17, 1, K16.wit[1]), S.bal(X + 0.5, Y + 6, 6.4, K16.wit.slice(1, 4), 0.5, 0.6), S.vak(X - 3, Y + 5, 2, 2, ZW), S.vak(X + 2, Y + 5, 2, 2, ZW);
          S.vak(hx - 9, hy - 5, 13, 11, ZW), S.vak(hx - 8, hy - 4, 11, 9, K16.grijs[2]), S.vak(hx - 8, hy - 4, 11, 2, K16.grijs[4]), S.vak(hx - 8, hy + 4, 11, 1, K16.grijs[1]);
          if (los) S.vak(hx - 13, hy - 2, 4, 2, K16.goud[3]), S.vak(hx - 13, hy + 2, 4, 2, K16.goud[3]);
          if (!los && t % 1.3 < 0.2) for (let i = 0; i < 6; i++) S.lijn(X + 6, Y + 3, X + 6 + Math.cos(i * 1.05) * 8, Y + 3 + Math.sin(i * 1.05) * 8, i % 2 ? WI : K16.goud[3]);
          if (los && t < UIT + 0.4) S.gloei(X + 4, Y + 5, 34, [150, 210, 255], 1), S.vuur(X + 6, Y + 5, 12, (t - UIT) / 0.4, 4);
          monster(mX, tussen(mY, vloery - 14, uit), t, uit);
        }
        // Boze schroeven.
        for (const [i, q] of schroeven.entries()) {
          const X = q.x - cam, Y = y0 + q.y - Math.abs(Math.sin(t * 5 + i)) * 7;
          S.vuur(X, y0 + q.y - 8, 16, (t - q.dood) / 0.55, i);
          if (t > q.dood || X < -14 || X > B + 14) continue;
          S.vak(X - 3, Y - 9, 6, 9, ZW);
          for (let j = 0; j < 8; j++) S.vak(X - 2 + (j & 1), Y - 9 + j, 4 - (j > 5 ? 2 : 0), 1, K16.wit[j % 2 ? 1 : 3]);
          S.bal(X, Y - 12, 7, [ZW], 0, 0, 5), S.bal(X, Y - 12, 6, K16.wit, -0.5, -0.6, 4.2), S.vak(X - 5, Y - 17, 3, 1, ZW), S.vak(X - 3, Y - 13, 2, 3, K16.rood[2]), S.vak(X + 1, Y - 13, 2, 3, K16.rood[2]), S.lijn(X - 4, Y - 15, X - 1, Y - 14, ZW), S.lijn(X + 4, Y - 15, X + 1, Y - 14, ZW);
        }
        // De robot zelf: eerst een kist die landt, dan klapt hij uit.
        const val = klem((t - 0.35) / 0.45), stuit = t > 0.8 && t < 1.1 ? Math.sin(((t - 0.8) / 0.3) * Math.PI) * 5 : 0, open = zacht(t, 1.2, 1.7), geraakt = t > 15.7 && t < 16.5, schiet = schoten.some((q) => t > q.t - 0.05 && t < q.t + 0.24);
        if (!geraakt || Math.floor(t * 16) % 2) robot(p.x - cam, y0 + p.y - (1 - val * val) * (y0 + 20) - stuit, t, { hoe: t < 1.9 ? "" : p.hoe, kant: p.kant, schiet, open, trek: t > 18.5 && t < UIT ? 1 + Math.sin(t * 38) * 0.4 : 0 });
        if (t > 0.8 && t < 1.2) for (const k of [-1, 1]) S.vuur(p.x - cam + k * (6 + (t - 0.8) * 40), y0 - 2, 7, (t - 0.8) / 0.4 + 0.3, 8);
        for (const [i, q] of schoten.entries()) {
          const u = t - q.t, doel = schroeven.find((k) => k.dood > q.t && k.dood < q.t + 0.9 && Math.abs(k.y - (q.y + 14)) < 20), eind = doel && q.t < 12 ? doel.dood : q.t + (mx - 30 - q.x) / SCHOT;
          const x = doel && q.t < 12 ? tussen(q.x, doel.x, u / (doel.dood - q.t)) : q.x + u * SCHOT;
          if (u > 0 && t < eind) moer(x - cam, y0 + q.y, t + i);
          else if (q.t > 12 && t > eind && t < eind + 0.25) S.gloei(mx - 30 - cam, y0 + q.y, 14, [255, 220, 120], 1);
        }
        if (t > 15.5 && t < 15.8) S.vuur(p.x - cam + 8, y0 + p.y - 12, 16, (t - 15.5) / 0.35, 3);
        if (donker) {
          // Alles hing blijkbaar aan diezelfde stekker.
          S.donker(t < LICHT + 0.12 ? 1 : 3);
          const lx = p.x - cam + 3 * p.kant, ly = y0 - 16 - 6 - 17, br = t % 2.4 < 0.12 ? 0 : 1;
          S.gloei(lx, ly, 40, [30, 80, 160], 0.8);
          if (br) S.bal(lx, ly, 3.4, K16.blauw.slice(2)), S.vak(lx - 1, ly - 2, 2, 2, WI);
          S.bal(p.x - cam - 4 * p.kant + 0.5, y0 - 16 - 34, 1.8, Math.floor(t * 4) % 2 ? K16.rood.slice(2) : K16.rood.slice(0, 2));
        }
        // Boven in beeld: hoe het ervoor staat.
        const balk = (x, y, b, v, T, naam, rechts) => {
          S.tekst(naam, rechts ? x + b - breed(naam) : x, y, 1, K16.wit[4]);
          S.vak(x - 1, y + 9, b + 2, 7, ZW);
          for (let i = 0; i < b * v; i++) S.vak(rechts ? x + b - 1 - i : x + i, y + 10, 1, 5, i % 4 === 3 ? T[1] : T[3]);
        }, bb = tel ? 78 : 104;
        balk(7, 6, bb, t < 15.6 ? 1 : t < 20.4 ? 0.34 : 1, K16.goud, V("ROBOT"));
        if (t > 13.2) balk(B - 7 - bb, 6, bb, t > UIT ? 1 - zacht(t, UIT + 0.2, UIT + 0.9) : klem((t - 13.2) / 0.7) - fase(t, 14.2, 18) * 0.09, K16.rood, V("KABELMONSTER"), true);
        kop16(S, "ROBOT OP DE LIJNEN", t, 1.9, 0.26);
        const mond = [p.x - cam + 4, y0 + p.y - 38];
        praat16(S, "OEI.", ...mond, K16.wit[4], t - 8.12, 0.7);
        praat16(S, "DIT SCHIET NIET OP.", ...mond, K16.wit[4], t - 16.5, 1.5);
        praat16(S, "!", ...mond, K16.goud[3], t - 18.05, 0.6);
        if (t > UIT && t < LICHT) kop16(S, "STEKKER ERUIT", t - UIT + 0.3, 1.5, tel ? 0.24 : 0.28);
        praat16(S, "STORING OPGELOST.", ...mond, K16.groen[3], t - LICHT - 0.9, 2);
        praat16(S, "WIE DEED HET LICHT UIT?", ...mond, K16.wit[3], t - LICHT - 3, 1.9);
        S.toon();
      },
    };
  });

  return SCENES;
}

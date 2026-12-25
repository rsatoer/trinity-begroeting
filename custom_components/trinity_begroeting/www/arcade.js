// Trinity Begroeting – de arcadescènes: een oud spel, midden in je eigen sterrenbeeld.
// Dit bestand laadt pas als er zo'n scène komt. Het blijven animaties: je speelt ze niet, en je sterrenbeeld verandert er
// nooit van. Alleen Game over heeft een echte knop. Schepen, figuren en vormen zijn zelf bedacht.
//
// Er komt geen vloer of ander decor bij: wie meespeelt loopt over je lijnen en springt van planeet naar planeet. De zon is
// heet, het zwarte gat trekt. Een scène geeft { duur, teken(t, dt) }, of null als het met dit sterrenbeeld niet kan. Alles
// wordt elk beeld opnieuw uitgerekend vanuit waar de planeten nu staan, want je mag er intussen een verplaatsen.

export function maakArcade(H) {
  const { TAU, klem, fase, glad, tussen, husselen, doekje, wolkenruis, rgbVan, mengrgb, lichtvlek, optellen, V } = H;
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
  // ------------------------------------------------------------------ 8-bit: grote blokjes, voor de Eindbaas
  function Blok8(w) {
    const z = w.zicht, cam = w.camera().z || 1, W = w.W * cam, h = w.H * cam, tel = W < 560, p = tel ? 3 : klem(Math.round(Math.min(W / 236, h / 168)), 3, 6), P = p / cam, B = Math.ceil(W / p), Hb = Math.ceil(h / p), [k, b] = doekje(B, Hb);
    const zet = (x, y, br, hg, kl) => {
      b.fillStyle = kl;
      b.fillRect(Math.round(x), Math.round(y), br, hg);
    };
    return {
      k, b, B, H: Hb, zet, tel, P, stip: (x, y, kl) => zet(x, y, 1, 1, kl),
      // Van de maten van het sterrenbeeld naar blokjes, en terug.
      X: (q) => (q - z.x0) / P, Y: (q) => (q - z.y0) / P, x: (q) => z.x0 + q * P, y: (q) => z.y0 + q * P,
      tekst: (t, x, y, s, kl, rand = "#0A0618") => letters(zet, t, x, y, s, kl, rand),
      lijn(x1, y1, x2, y2, kl, om = 1) {
        const n = Math.max(1, Math.round(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1))));
        for (let i = 0; i <= n; i += om) zet(tussen(x1, x2, i / n), tussen(y1, y2, i / n), 1, 1, kl);
      },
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
      // Een pixelexplosie: blokjes die uitwaaieren en verkleuren. a van 0 tot 1.
      poef(x, y, r, a, zaad = 0, KL = ["#FFFFFF", "#FFF3B0", "#FFB03A", "#F0603C", "#8A3A5C"]) {
        if (a <= 0 || a >= 1) return;
        const n = Math.round(8 + r * 1.6);
        for (let i = 0; i < n; i++) {
          const h2 = husselen(zaad + i, 1) * TAU, v = r * (0.25 + husselen(zaad + i, 2) * 0.9) * (1 - (1 - a) ** 2.4), m = a < 0.35 ? 3 : a < 0.65 ? 2 : 1;
          zet(x + Math.cos(h2) * v - m / 2, y + Math.sin(h2) * v - m / 2, m, m, KL[Math.min(KL.length - 1, Math.floor(a * KL.length + husselen(zaad + i, 3) * 0.8))]);
        }
      },
      schoon: () => b.clearRect(0, 0, B, Hb),
      toon() {
        w.c.imageSmoothingEnabled = false;
        w.c.drawImage(k, z.x0, z.y0, B * P, Hb * P);
        w.c.imageSmoothingEnabled = true;
      },
    };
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
    kijk: [".y...y...y.", ".g...g...g.", "..g..g..g..", "..ggggggg..", ".ggggggggg.", ".gwkgggwkg.", ".ggggggggg.", ".gggGGGggg.", ".ggGgggGgg.", "..ggggggg..", "..GG...GG.."],
    juich: ["gy...y...yg", "gg...g...gg", ".g.g.g.g.g.", ".ggggggggg.", "..ggggggg..", "..kwgggkw..", "..ggggggg..", "..gGggGgg..", "...gGGgg...", "..gg...gg..", ".GG.....GG."],
  }).map(([k, r]) => [k, plaat(r, P8)]));
  const VUURKL = ["#FFF6C0", "#FFE27A", "#FFC83A", "#FF9A2E", "#F0603C", "#D13A3A", "#9A2440"];

  // ---- tekst die past, titels en brokstukken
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

  // ------------------------------------------------------------------ 16-bit: meer kleuren
  const kl16 = (r, g, b) => ((255 << 24) | ((klem(b, 0, 255) & 248) << 16) | ((klem(g, 0, 255) & 248) << 8) | (klem(r, 0, 255) & 248)) >>> 0;
  const hex16 = (s) => kl16(...rgbVan(s)), trap = (...h) => h.map(hex16);
  const K16 = {
    wit: trap("#1C2138", "#454F74", "#7F8BB2", "#B8C4E0", "#F4F8FF"), oranje: trap("#4E1A14", "#94341C", "#D85C28", "#FF8E3E", "#FFCF92"), grijs: trap("#0C0F1A", "#222840", "#3E4768", "#657298", "#98A6CC"),
    groen: trap("#0C2A20", "#17573A", "#2C9458", "#5FD07E", "#C4FFC8"), roze: trap("#3A0F34", "#7E2260", "#C8428C", "#FF82B8", "#FFD0E4"), goud: trap("#6A2E08", "#B86414", "#F4A624", "#FFDC66", "#FFFAD6"), rood: trap("#3A0A1A", "#7E1626", "#CC2C30", "#FF6448", "#FFB890"),
    blauw: trap("#0C1444", "#1C3488", "#2E68D0", "#62AEFF", "#D0F0FF"), teal: trap("#06121E", "#0E2C42", "#185068", "#2A8090", "#58B8AE", "#A6E8CE", "#F2FFEE"), roest: trap("#1C0810", "#481420", "#7E2A2C", "#B8503A", "#E88C54", "#FFCC90", "#FFF4D4"),
    vuur: trap("#FFFFFF", "#FFF4A8", "#FFC83C", "#FF8420", "#E03C1C", "#8E1C28", "#4A1830", "#2A1428"),
  };
  const [ZW, WI] = trap("#04040C", "#FFFFFF"), ROODJ = (j) => K16.rood[klem(4 - (j >> 1), 1, 4)];
  let _ruis64 = null;
  const ruis64 = () => {
    if (_ruis64) return _ruis64;
    const n = wolkenruis(91), T = new Float32Array(4096);
    for (let i = 0; i < 4096; i++) T[i] = n((i & 63) / 8, (i >> 6) / 8, 8, 4);
    return (_ruis64 = T);
  };

  const heel = (L) => L.map((r) => r + [...r].slice(0, -1).reverse().join(""));
  const LIBEL = heel([
    "...........x", "..........xw", "..........xw", ".........xwl", ".........xwl", "........xwhC", "........xwCC", "........xwCb", ".......xwwbb", ".......xwlll", "..x...xwwlll", ".xox..xwwllm",
    ".xox.xwwlllm", ".xoxxwwllllm", ".xowwwllloom", "xwoowwlloOOm", "xwoowllloOOm", "xlOowlllmoom", "xmOdmlllmmmm", ".xdxxmmmxddd", ".xkx.xddxkkd", "..x...xx.xkk", "..........xx",
  ]);

  // ------------------------------------------------------------------ het speelveld: je eigen planeten, sterren en lijnen
  // Er komt geen vloer, muur of ander decor bij. Wie meespeelt, loopt over de lijnen en springt van planeet naar planeet.
  // De zon is heet, en het zwarte gat trekt aan alles wat in de buurt komt.
  const speelveld = (w) => {
    const zon = w.zon || null, heet = zon && !zon.maan, gat = w.gaten[0] || null, buur = new Map(w.lichamen.map((p) => [p, []]));
    for (const [a, b, i] of w.lijnen) buur.get(a).push([b, i]), buur.get(b).push([a, i]);
    return {
      zon, heet, gat, buur,
      // 0 = koel, 1 = op de zon zelf. Een maan is niet heet.
      hitte: (x, y) => (heet ? klem(1 - (Math.hypot(x - zon.x, y - zon.y) - zon.r * 0.9) / (zon.r * 2.4)) : 0),
      // Welke kant het zwarte gat op trekt, en hoe hard (0 tot 1).
      trek(x, y, ver = 210) {
        if (!gat) return [0, 0, 0];
        const dx = gat.x - x, dy = gat.y - y, d = Math.hypot(dx, dy) || 1, k = klem(1 - d / ver) ** 1.6;
        return [(dx / d) * k, (dy / d) * k, k];
      },
      // De kortste weg over je eigen lijnen: een rij [lichaam, de lijn waarover je er komt].
      weg(a, b, mijd) {
        const D = new Map([[a, 0]]), via = new Map(), open = new Set([a]);
        while (open.size) {
          const p = [...open].sort((m, n) => D.get(m) - D.get(n))[0];
          open.delete(p);
          if (p === b) break;
          for (const [q, i] of buur.get(p)) {
            const d = D.get(p) + Math.hypot(q.x - p.x, q.y - p.y);
            if (q !== b && mijd?.(q)) continue;
            if (d < (D.get(q) ?? Infinity)) D.set(q, d), via.set(q, [p, i]), open.add(q);
          }
        }
        if (a !== b && !via.has(b)) return null;
        const R = [];
        for (let p = b; p !== a; p = via.get(p)[0]) R.unshift([p, via.get(p)[1]]);
        return [[a, -1], ...R];
      },
    };
  };
  // Hoe ver een planeet inzakt als er iemand op landt (u seconden geleden) en weer afspringt (v seconden geleden).
  const inzak = (u, v) => (u < 0 ? 0 : v < 0 ? 3 + 9 * Math.exp(-u * 4) * Math.cos(u * 12) : v < 1.4 ? 3 * Math.exp(-v * 4) * Math.cos(v * 14) - (v < 0.5 ? 5 * Math.sin((v / 0.5) * Math.PI) : 0) : 0);
  // De kant van een lijn die omhoog wijst: daar loop je bovenlangs. Geeft [nx, ny, draaiing, lengte].
  const bovenlangs = (a, b) => {
    const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
    let nx = dy / L, ny = -dx / L;
    if (ny > 0.02 || (Math.abs(ny) <= 0.02 && nx > 0)) (nx = -nx), (ny = -ny);
    return [nx, ny, Math.atan2(nx, -ny), L];
  };
  // Iemand die over de lijnen loopt en van planeet naar planeet springt. R komt uit weg(). Alles in de maten van het
  // sterrenbeeld, en steeds opnieuw uitgerekend: je mag er intussen een planeet onder verplaatsen.
  const loper = (w, R, { t0 = 0, v = 150, rust = 0.3, hoog = 40, zwaar = 1 } = {}) => {
    const S = [], vast = (p) => ["planeet", "zon", "satelliet"].includes(p.soort), ruim = (p) => (vast(p) ? p.r + 7 : p.soort === "nevel" ? 0 : 9), gedaan = new Set();
    const top = (p) => () => [p.x, p.y - (vast(p) ? p.r : 8), 0], langs = (a, b, eind) => () => {
      const [, , rot, L] = bovenlangs(a, b), f = eind ? 1 - ruim(b) / L : ruim(a) / L;
      return [tussen(a.x, b.x, f), tussen(a.y, b.y, f), rot];
    };
    let t = t0, hier = top(R[0][0]);
    const spring = (naar, p) => {
      const [x0, y0] = hier(), [x1, y1] = naar(), d = Math.hypot(x1 - x0, y1 - y0), tot = t + klem(d / 190, 0.24, 0.62);
      S.push({ soort: "lucht", t0: t, t1: tot, van: hier, naar, hoog: klem(d * 0.42, 10, hoog), p });
      (t = tot), (hier = naar);
    };
    for (let k = 1; k < R.length; k++) {
      const a = R[k - 1][0], [b, i] = R[k], L = bovenlangs(a, b)[3], laatst = k === R.length - 1, ver = L - ruim(a) - ruim(b);
      if (i >= 0 && ver > 14) {
        spring(langs(a, b, false), vast(a) ? null : a);
        S.push({ soort: "loop", t0: t, t1: t + ver / v, i, a, b });
        (t += ver / v), (hier = langs(a, b, true));
      }
      if (vast(b) || laatst) {
        spring(top(b));
        S.push({ soort: "sta", t0: t, t1: laatst ? Infinity : t + rust, p: b });
        if (!laatst) t += rust;
      }
    }
    return {
      S, eind: t,
      // Waar hij nu is, en wat je hemel daarvan merkt. Met alleen kijken: puur de plek, ook voor straks.
      tik(t, kijken = false) {
        const q = S.find((e) => t < e.t1);
        if (!q || t < S[0].t0) return null;
        const f = klem((t - q.t0) / (q.t1 - q.t0)), uit = { hoe: q.soort, f: t * 15, x: 0, y: 0, rot: 0, kant: 1, seg: q };
        if (kijken && q.soort === "sta") (uit.x = q.p.x), (uit.y = top(q.p)()[1]);
        if (!kijken) for (const e of S) {
          if (e.soort === "sta") {
            const z = inzak(t - e.t0, t - e.t1) * zwaar;
            if (z) w.duw(e.p, { dy: z });
            if (e === q) (uit.x = e.p.x), (uit.y = top(e.p)()[1] + z);
          } else if (e.soort === "lucht" && e.p && t > (e.t0 + e.t1) / 2) {
            // Een ster waar hij overheen springt, licht even op.
            const u = t - (e.t0 + e.t1) / 2;
            if (u < 1.6) w.duw(e.p, { licht: 1 + 1.6 * Math.exp(-u * 3), schaal: 1 + 0.7 * Math.exp(-u * 4) });
            if (!gedaan.has(e)) gedaan.add(e), w.vonk(e.p.x, e.p.y, { n: 9, kleur: ["#FFF6C0", "#FFFFFF", "#BDE9FF"], kracht: 60, leven: 0.8, maat: 1.8 });
          } else if (e.soort === "loop" && t > e.t1 && !gedaan.has(e)) gedaan.add(e), w.tril(e.i, 5 * zwaar);
        }
        if (q.soort === "loop") {
          // De lijn zakt door onder zijn voeten, als een slap koord.
          const { a, b } = q, [nx, ny, rot, L] = bovenlangs(a, b), g = tussen(ruim(a) / L, 1 - ruim(b) / L, f), zak = (Math.min(15, L * 0.07) * 4 * g * (1 - g) + Math.abs(Math.sin(t * 15)) * 1.2) * zwaar;
          if (!kijken) w.buig(q.i, g, -nx * zak, -ny * zak);
          Object.assign(uit, { x: tussen(a.x, b.x, g) - nx * zak, y: tussen(a.y, b.y, g) - ny * zak, rot, kant: (b.x - a.x) * Math.cos(rot) + (b.y - a.y) * Math.sin(rot) < 0 ? -1 : 1 });
        } else if (q.soort === "lucht") {
          const [x0, y0, r0] = q.van(), [x1, y1, r1] = q.naar(), dr = Math.atan2(Math.sin(r1 - r0), Math.cos(r1 - r0));
          Object.assign(uit, { x: tussen(x0, x1, f), y: tussen(y0, y1, f) - Math.sin(f * Math.PI) * q.hoog, rot: r0 + dr * glad(f), kant: x1 < x0 - 3 ? -1 : 1 });
        }
        return uit;
      },
    };
  };
  // Een vloeiende lijn door punten met een tijd erbij: K is een rij [t, x, y].
  const bocht = (K) => (t) => {
    const i = K.findIndex((q) => q[0] > t);
    if (i <= 0) return (i ? K.at(-1) : K[0]).slice(1);
    const a = K[i - 1], b = K[i], p = K[i - 2] || a, q = K[i + 1] || b, d = b[0] - a[0], u = (t - a[0]) / d, u2 = u * u, u3 = u2 * u;
    return [1, 2].map((j) => (2 * u3 - 3 * u2 + 1) * a[j] + (u3 - 2 * u2 + u) * ((b[j] - p[j]) / (b[0] - p[0] || 1)) * d + (3 * u2 - 2 * u3) * b[j] + (u3 - u2) * ((q[j] - a[j]) / (q[0] - a[0] || 1)) * d);
  };

  // Een laag van blokjes die in je sterrenbeeld ligt. Doorzichtig: je hemel blijft staan, en de laag schuift en zoomt mee.
  function Laag(w, fijn = 385, vast = 0) {
    const z = w.zicht, cam = w.camera().z || 1, pt = Math.max(1, Math.round((Math.sqrt(w.W * w.H) * cam * w.dpr) / fijn)), P = pt / (w.dpr * cam), B = vast || Math.ceil(w.W / P), H = vast || Math.ceil(w.H / P), [k, x] = doekje(B, H), I = x.createImageData(B, H), px = new Uint32Array(I.data.buffer), R = ruis64();
    let ra = H, rb = 0;
    const rij = (a, b) => {
      if (a < ra) ra = Math.max(0, Math.floor(a));
      if (b > rb) rb = Math.min(H, Math.ceil(b));
    };
    const S = {
      k, P, B, H, px, w, rij, tel: w.W * cam < 560, licht: [-0.6, -0.62], u: fijn / 385, ls: Math.max(1, Math.round(fijn / 385)),
      // Van de maten van het sterrenbeeld naar blokjes, en terug.
      X: (q) => (q - z.x0) / P, Y: (q) => (q - z.y0) / P, x: (q) => z.x0 + q * P, y: (q) => z.y0 + q * P,
      schoon() {
        if (rb > ra) px.fill(0, ra * B, rb * B);
        S._was = [ra, rb];
        (ra = H), (rb = 0);
      },
      // Welke rijen er dit beeld iets hebben.
      rijen: () => [Math.min(ra, rb), rb],
      stip(X, Y, q) {
        X = Math.round(X);
        Y = Math.round(Y);
        if (X >= 0 && Y >= 0 && X < B && Y < H) (px[Y * B + X] = q), rij(Y, Y + 1);
      },
      vak(X, Y, b, h, q) {
        X = Math.round(X);
        Y = Math.round(Y);
        rij(Y, Y + h);
        for (let j = Math.max(0, Y); j < Math.min(H, Y + h); j++) for (let i = Math.max(0, X); i < Math.min(B, X + b); i++) px[j * B + i] = q;
      },
      lijn(x1, y1, x2, y2, q, dik = 1) {
        const n = Math.max(1, Math.ceil(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1))));
        for (let i = 0; i <= n; i++) S.vak(tussen(x1, x2, i / n), tussen(y1, y2, i / n), dik, dik, q);
      },
      tekst: (t, X, Y, s, q, rand = ZW) => letters((a, b, e, f, o) => S.vak(a, b, e, f, o), t, X, Y, s, q, rand),
      // Tint op een bolling: n is de normaal, T loopt van donker naar licht.
      _tint(nx, ny, nz, T, i, y, extra) {
        const v = (nx * S.licht[0] + ny * S.licht[1]) * 0.62 + nz * 0.42;
        return T[klem(Math.round((v * 0.66 + 0.4) * T.length - 0.5 + raster(i, y) * 0.7 + extra), 0, T.length - 1)];
      },
      // ruw: een harige rand en strepen in de vacht. streep(u, v): waar de tweede kleur komt.
      bal(X, Y, r, T, { ry = r, hoek = 0, ruw = 0, zaad = 0, T2, streep, extra = 0 } = {}) {
        if (r < 0.4 || ry < 0.4) return;
        const ch = Math.cos(hoek), sh = Math.sin(hoek), m = Math.max(r, ry) * (1 + ruw * 0.5) + 1;
        rij(Y - m, Y + m + 1);
        for (let y = Math.max(0, Math.floor(Y - m)); y <= Math.min(H - 1, Y + m); y++) for (let i = Math.max(0, Math.floor(X - m)); i <= Math.min(B - 1, X + m); i++) {
          const a = i + 0.5 - X, b = y + 0.5 - Y, lx = a * ch + b * sh, ly = -a * sh + b * ch, u = lx / r, v = ly / ry, e = u * u + v * v, h = ruw ? R[((Math.floor(ly * 0.42 + zaad * 5 + 900) & 63) << 6) | (Math.floor(lx * 1.5 + zaad * 11 + 900) & 63)] - 0.5 : 0;
          if (e > (1 + h * ruw * 1.5) ** 2) continue;
          const nz = Math.sqrt(Math.max(0, 1 - e));
          px[y * B + i] = S._tint(u * ch - v * sh, u * sh + v * ch, nz, streep?.(u, v) ? T2 : T, i, y, extra + h * (ruw ? 3.4 : 0));
        }
      },
      // Een ledemaat: een staaf met ronde uiteinden, van r1 naar r2.
      lid(x1, y1, x2, y2, r1, r2, T, { ruw = 0, zaad = 0, T2, streep, extra = 0 } = {}) {
        const dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy || 1, m = Math.max(r1, r2) * (1 + ruw * 0.5) + 1;
        rij(Math.min(y1, y2) - m, Math.max(y1, y2) + m + 1);
        for (let y = Math.max(0, Math.floor(Math.min(y1, y2) - m)); y <= Math.min(H - 1, Math.max(y1, y2) + m); y++) for (let i = Math.max(0, Math.floor(Math.min(x1, x2) - m)); i <= Math.min(B - 1, Math.max(x1, x2) + m); i++) {
          const X = i + 0.5, Y = y + 0.5, f = klem(((X - x1) * dx + (Y - y1) * dy) / L), r = tussen(r1, r2, f), a = (X - x1 - dx * f) / r, b = (Y - y1 - dy * f) / r, e = a * a + b * b, h = ruw ? R[((Math.floor((Y - y1) * 0.42 + zaad * 5 + 900) & 63) << 6) | (Math.floor((X - x1) * 1.5 + zaad * 11 + 900) & 63)] - 0.5 : 0;
          if (e > (1 + h * ruw * 1.5) ** 2) continue;
          px[y * B + i] = S._tint(a, b, Math.sqrt(Math.max(0, 1 - e)), streep?.(f, a) ? T2 : T, i, y, extra + h * (ruw ? 3.4 : 0));
        }
      },
      veelhoek(Q, q) {
        let a = 1e9, b = -1e9;
        for (const e of Q) (a = Math.min(a, e[1])), (b = Math.max(b, e[1]));
        rij(a - 1, b + 1);
        for (let y = Math.max(0, Math.ceil(a - 0.5)); y <= Math.min(H - 1, Math.floor(b - 0.5)); y++) {
          const yy = y + 0.5, xs = [];
          Q.forEach((e, i) => {
            const f = Q[(i + 1) % Q.length];
            if (e[1] <= yy !== f[1] <= yy) xs.push(e[0] + ((yy - e[1]) / (f[1] - e[1])) * (f[0] - e[0]));
          });
          xs.sort((m, n) => m - n);
          for (let i = 0; i + 1 < xs.length; i += 2) for (let X = Math.max(0, Math.round(xs[i])); X < Math.min(B, Math.round(xs[i + 1])); X++) px[y * B + X] = q;
        }
      },
      beeldje(rijen, K, X, Y, kant = 1) {
        X = Math.round(X);
        Y = Math.round(Y);
        rijen.forEach((r, j) => {
          for (let i = 0; i < r.length; i++) {
            const q = K[r[kant < 0 ? r.length - 1 - i : i]];
            if (q !== undefined) S.stip(X + i, Y + j, q);
          }
        });
      },
      // Iets wat vaak bijna hetzelfde terugkomt, één keer tekenen en daarna stempelen. teken(D, m): op doekje D, met (m, m) als midden.
      stempel(sleutel, maat, X, Y, teken) {
        S._st ||= new Map();
        let q = S._st.get(sleutel);
        if (!q) {
          const n = maat <= 64 ? 64 : maat <= 128 ? 128 : 256, D = ((S._mini ||= {})[n] ||= Laag(w, fijn, n)), m = n >> 1, O = [], K = [];
          D.schoon();
          D.licht = S.licht;
          teken(D, m);
          const [a, b] = D.rijen();
          for (let y = a; y < b; y++) for (let i = 0; i < n; i++) if (D.px[y * n + i]) O.push(i - m, y - m), K.push(D.px[y * n + i]);
          if (S._st.size > 5000) S._st.clear();
          S._st.set(sleutel, (q = { O: Int16Array.from(O), K: Uint32Array.from(K), a: Math.min(0, a - m), b: Math.max(0, b - m) }));
        }
        X = Math.round(X);
        Y = Math.round(Y);
        rij(Y + q.a, Y + q.b + 1);
        for (let i = 0; i < q.K.length; i++) {
          const a = X + q.O[i * 2], b = Y + q.O[i * 2 + 1];
          if (a >= 0 && b >= 0 && a < B && b < H) px[b * B + a] = q.K[i];
        }
      },
      // Een donkere rand om wat er net getekend is, zodat het loskomt van de hemel.
      omlijn(x0, y0, x1, y1, q = ZW) {
        const N = [];
        // Alleen waar iets staat: daarbuiten valt er niets te omlijnen.
        for (let y = Math.max(1, Math.floor(y0), ra - 1); y < Math.min(H - 1, y1, rb + 1); y++) for (let i = Math.max(1, Math.floor(x0)); i < Math.min(B - 1, x1); i++) {
          const n = y * B + i;
          if (!px[n] && (px[n - 1] || px[n + 1] || px[n - B] || px[n + B])) N.push(n);
        }
        for (const n of N) px[n] = q;
        if (N.length) rij(y0 - 1, y1 + 1);
      },
      // Een plaat pantser: een bol veelhoekig vlak met een schuine rand die het licht vangt. glans: een streep licht eroverheen.
      staal(Q, T, { rand = 1.5, glans = 0, extra = 0, bol = 0.24 } = {}) {
        let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, opp = 0, cx = 0, cy = 0;
        const n = Q.length, [lx, ly] = S.licht, E = [];
        for (let i = 0; i < n; i++) {
          const [a, b] = Q[i], [c2, d] = Q[(i + 1) % n];
          (x0 = Math.min(x0, a)), (x1 = Math.max(x1, a)), (y0 = Math.min(y0, b)), (y1 = Math.max(y1, b)), (opp += a * d - c2 * b), (cx += a / n), (cy += b / n);
        }
        const k = opp > 0 ? 1 : -1, R2 = Math.max(x1 - x0, y1 - y0) / 2 + 0.5;
        for (let i = 0; i < n; i++) {
          const [a, b] = Q[i], [c2, d] = Q[(i + 1) % n], l = Math.hypot(c2 - a, d - b) || 1, nx = (-(d - b) / l) * k, ny = ((c2 - a) / l) * k;
          E.push([nx, ny, nx * a + ny * b, -(nx * lx + ny * ly)]);
        }
        rij(y0, y1 + 1);
        for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(H - 1, y1); y++) for (let x2 = Math.max(0, Math.floor(x0)); x2 <= Math.min(B - 1, x1); x2++) {
          const X = x2 + 0.5, Y = y + 0.5;
          let m = 1e9, e = 0;
          for (const q of E) {
            const d = q[0] * X + q[1] * Y - q[2];
            if (d < m) (m = d), (e = q[3]);
          }
          if (m < -0.25) continue;
          const g = ((X - cx) * lx + (Y - cy) * ly) / R2;
          let q = 0.46 + g * bol + extra * 0.18 + (m < rand ? e * 0.36 : 0);
          if (glans && Math.abs(g * 1.1 + ((X - cx) * -ly + (Y - cy) * lx) / R2 / 9 - 0.24) < 0.1 * glans) q += 0.3;
          px[y * B + x2] = T[klem(Math.round(q * (T.length - 1) + raster(x2, y) * 0.55), 0, T.length - 1)];
        }
      },
      toon() {
        const c = w.c;
        const a = Math.min(ra, S._was?.[0] ?? 0), b = Math.max(rb, S._was?.[1] ?? H);
        if (b > a) x.putImageData(I, 0, 0, 0, a, B, b - a);
        c.imageSmoothingEnabled = false;
        c.drawImage(k, z.x0, z.y0, B * P, H * P);
        c.imageSmoothingEnabled = true;
      },
    };
    return S;
  }
  // Iemand zegt iets: een ballon van blokjes, letter voor letter.
  const zeg = (S, t, X, Y, q, u, duur = 2.4) => {
    if (u < 0 || u > duur) return;
    const s = S.ls, L = zinnen(V(t), Math.min(S.B - 20 * s, 150 * s), s), b = Math.max(...L.map((r) => breed(r, s))) + 9 * s, h = (L.length * 10 + 5) * s, x0 = klem(Math.round(X - b / 2), 3 * s, S.B - b - 3 * s), y0 = Math.max(3 * s, Math.round(Y - h - 5 * s)), op = klem(u / 0.12), vul = hex16("#18204A");
    if (op < 1) return S.vak(X - b * op * 0.5, y0 + (h * (1 - op)) / 2, b * op, h * op, WI);
    S.vak(x0 + s, y0 - s, b - 2 * s, h + 2 * s, ZW), S.vak(x0 - s, y0 + s, b + 2 * s, h - 2 * s, ZW), S.vak(x0, y0, b, h, ZW);
    S.vak(x0 + s, y0 + s, b - 2 * s, h - 2 * s, vul), S.vak(x0 + s, y0 + s, b - 2 * s, s, K16.blauw[3]);
    for (let i = 0; i < 4 * s; i++) S.vak(X - 3 * s + i, y0 + h + i - s, 7 * s - i * 2, 1, vul);
    let n = Math.floor((u - 0.12) * 34);
    L.forEach((r, i) => (S.tekst(r.slice(0, Math.max(0, n)), x0 + 5 * s, y0 + (4 + i * 10) * s, s, q, null), (n -= r.length)));
  };
  // Een logo van metaal, met een glans die eroverheen trekt.
  const logo = (S, t, u, tot, y = 0.05, KL = [K16.goud[4], K16.goud[4], K16.goud[3], K16.goud[2], K16.oranje[2], K16.goud[3], K16.goud[2]]) => {
    if (u < 0 || u > tot) return 0;
    let s = (S.tel ? 3 : 4) * S.ls, L = [V(t)];
    while (s > 1 && (breed(L[0], s) > S.B * (S.tel ? 0.94 : 0.52) || (!S.tel && 7 * s > S.H * 0.085))) s--;
    const f = glad(klem(u / 0.5)) * (1 - glad(klem((u - tot + 0.4) / 0.4))), b = breed(L[0], s), X = Math.round(S.B / 2 - b / 2), Y = Math.round(tussen(-10 * s, S.H * y, f));
    S.tekst(L[0], X + s, Y + s, s, K16.rood[0], null);
    S.tekst(L[0], X, Y, s, (j) => KL[j]);
    const g = X + ((u * 1.1) % 2.4) * b;
    for (let j = 0; j < 7 * s; j++) for (let i = 0; i < 3 * s; i++) {
      const n = (Y + j) * S.B + Math.round(g + i - j * 0.6);
      if (Y + j > 0 && KL.includes(S.px[n])) S.px[n] = WI;
    }
    return Y + 9 * s;
  };
  // Hemellichamen die een tik krijgen, veren terug, met een blauw schild eromheen.
  const veren = (w) => {
    const M = new Map(), F = [];
    return {
      tik(p, dx, dy, kracht = 1, schild = true) {
        const d = Math.hypot(dx, dy) || 1;
        M.set(p.id, { p, x: dx / d, y: dy / d, k: kracht, t: w.t });
        if (schild) F.push({ p, t: w.t });
      },
      teken() {
        for (const [id, q] of M) {
          const u = w.t - q.t, a = q.k * 9 * Math.exp(-u * 3.6) * Math.cos(u * 13);
          if (u > 1.8) M.delete(id);
          else w.duw(q.p, { dx: q.x * a, dy: q.y * a });
        }
        for (const q of F) {
          const u = (w.t - q.t) / 0.7;
          if (u < 1) w.schild(q.p.x, q.p.y, q.p.r * 1.55 + u * 3, (1 - u) ** 1.4);
        }
        while (F[0] && w.t - F[0].t > 0.7) F.shift();
      },
    };
  };

  // ------------------------------------------------------------------ De vloot zakt, tussen je eigen planeten
  const GLAS = trap("#0E3A5A", "#1E7A9A", "#4FC8D8", "#A8F4FF", "#FFFFFF");
  function schotel(S, X, Y, T, t, { m = 1, hap = 0 } = {}) {
    // Een schotel met een koepel en een nieuwsgierige piloot.
    S.bal(X, Y - 4.4 * m, 5.6 * m, GLAS);
    S.bal(X, Y - 3.6 * m, 3.1 * m, K16.groen, { ry: 3.5 * m });
    for (const k of [-1, 1]) S.vak(X + k * 1.5 * m - 0.5, Y - 5 * m, Math.max(1, Math.round(m)), Math.max(1, Math.round(1.6 * m)), ZW);
    S.bal(X, Y + 2.6 * m, 5 * m, K16.grijs, { ry: 2.4 * m });
    S.bal(X, Y, 10.5 * m, T, { ry: 3.7 * m, extra: 0.4 });
    for (let i = -2; i <= 2; i++) S.vak(X + i * 3.7 * m - 0.8 * m, Y + (0.9 - Math.abs(i) * 0.35) * m, Math.max(1, Math.round(1.8 * m)), Math.max(1, Math.round(1.6 * m)), (Math.floor(t * 5) + i + 9) % 3 ? K16.goud[2] : WI);
    S.omlijn(X - 13 * m, Y - 12 * m, X + 13 * m, Y + 8 * m);
  }
  const ROODSCHIP = Object.fromEntries(Object.entries({ x: "#16060E", w: "#FFE0B0", l: "#FF8A3C", m: "#E0402A", d: "#8E1E22", k: "#3A0C16", o: "#FFDC66", O: "#D98A1E", h: "#FFFFFF", C: "#8AF0FF", b: "#1E7A9A" }).map(([k, q]) => [k, hex16(q)]));
  const MINISCHIP = ["....m....", "...lml...", "...lCl...", "m..lCl..m", "m.lmmml.m", "mlmooommm", "mm.o.o.mm"];
  const HOOFDJE = Object.fromEntries(Object.entries({ y: "#FFD24A", g: "#5FD88A", G: "#2E8F5C", w: "#F4F7FF", k: "#0B0C22" }).map(([k, q]) => [k, hex16(q)]));
  const PILOOT = [".y...y...y.", ".g...g...g.", "..g..g..g..", "..ggggggg..", ".ggggggggg.", ".gwkgggwkg.", ".ggggggggg.", ".gggGGGggg.", "..ggggggg..", "..GG...GG.."];
  SCENES.arcade_vloot = (w) => {
    const S = Laag(w), { B, H } = S, veer = veren(w), veld = speelveld(w), KOL = klem(Math.round(B / 74), 5, 8), RIJ = S.tel ? 4 : 3, SX = Math.min(29, (B * 0.62) / KOL), SY = 23, RK = [K16.roze, K16.goud, K16.blauw, K16.oranje];
    const vast = w.planeten, stoelen = [0, -7, 7].flatMap((h) => vast.map((p) => [h, p])).sort((a, b) => !a[0] - !b[0] || Math.random() - 0.5);
    const vloot = Array.from({ length: KOL * RIJ }, (_, i) => ({ k: i % KOL, r: Math.floor(i / KOL), i, op: true, doel: false, in: 0.7 + (i % KOL) * 0.13 + Math.floor(i / KOL) * 0.35 })), held = vloot[Math.floor(KOL / 2)], N = vloot.length;
    // Waar de laatste schotel straks langsgaat om iedereen op te halen.
    const stops = [...vast].sort((p, q) => p.x - q.x), boven = (p) => p && [S.X(p.x), Math.max(16, S.Y(p.y) - p.r / S.P - 32), p];
    let fx = B * 0.16, fy = H * 0.19, kant = 1, stap = 0, klok = 0, kogels = [], bommen = [], punten = 0, levens = 3, dood = 0, terug = 0, koel = 0, bomOp = 5, solo = 0, land = 0, eind = 0;
    const opgeslokt = [], roepen = [], vallers = [], schip = { x: B / 2, y: H + 40, vx: 0 }, sy = H - 30, over = () => vloot.filter((q) => q.op), tempo = () => tussen(0.13, 0.5, over().length / N);
    const plek = (q, t) => {
      const u = glad(klem((t - q.in) / 1.1)), X = fx + (q.k + 0.5) * SX, Y = fy + q.r * SY + Math.sin(t * 2.6 + q.k * 0.7) * 1.4, s = q.r % 2 ? 1 : -1;
      // Ze komen in een lus binnenvliegen en zoeken dan hun plek in de rij.
      if (u >= 1) {
        // De zon is heet: daar gaan ze met een boog omheen. Het zwarte gat trekt juist.
        const x = S.x(X), y = S.y(Y), h = veld.hitte(x, y), [gx, gy, k] = veld.trek(x, y, 190), d = h ? Math.hypot(x - veld.zon.x, y - veld.zon.y) || 1 : 1;
        q.heet = h;
        q.zuig = k;
        return [X + (h ? ((x - veld.zon.x) / d) * h * 44 : 0) + gx * 46, Y + (h ? ((y - veld.zon.y) / d) * h * 44 : 0) + gy * 46];
      }
      return [tussen(s > 0 ? B + 40 : -40, X, u) + Math.sin(u * Math.PI) * B * 0.12 * s, tussen(-30 - q.r * 10, Y, u) + Math.sin(u * Math.PI) * H * 0.34];
    };
    const vrij = (x1, y1, x2, y2) => !vast.some((p) => {
      const dx = x2 - x1, dy = y2 - y1, f = klem(((p.x - x1) * dx + (p.y - y1) * dy) / (dx * dx + dy * dy));
      return Math.hypot(x1 + dx * f - p.x, y1 + dy * f - p.y) < p.r + 9;
    });
    const raak = (q, t) => {
      const [X, Y] = plek(q, t), x = S.x(X), y = S.y(Y), stoel = stoelen.pop();
      q.op = false;
      punten += [150, 100, 80, 50][q.r];
      w.knal(x, y, 0.6);
      // Een waaier van gouden vonken.
      w.vonk(x, y, { n: 34, kleur: ["#FFF3B0", "#FFC24A", "#FF7A2A"], kracht: 210, leven: 1, maat: 1.6 });
      vallers.push({ X, Y, stoel, t });
    };
    // Waar de laatste heen schiet: kriskras langs je planeten.
    const route = [...vast].sort(() => Math.random() - 0.5).slice(0, 5), langs = (p, i) => [S.X(p.x) + (i % 2 ? 1 : -1) * 26, S.Y(p.y) - 14];
    return {
      duur: 90, snel: true,
      teken(t, dt) {
        const c = w.c, r = over();
        if (!solo) {
          klok += dt;
          if (t > 3.2 && klok > tempo()) {
            klok = 0;
            stap++;
            const L = r.map((q) => plek(q, 99)[0]);
            if ((kant > 0 && Math.max(...L) + SX * 0.8 > B - 6) || (kant < 0 && Math.min(...L) - SX * 0.8 < 6)) (kant = -kant), (fy += 13);
            else fx += kant * 8;
          }
          if (r.length <= 1 && t > 4) (solo = t), ([held.X, held.Y] = plek(held, t));
        }
        // ---- het schip: zweeft heen en weer, wijkt uit en mikt schuin langs de planeten
        const erin = zacht(t, 1.4, 2.6), leeft = !dood || t > dood + 1.5;
        if (dood && !terug && t > dood + 1.5) (terug = t), (dood = 0);
        const gevaar = bommen.find((q) => S.Y(q.y) > sy - 70 && Math.abs(S.X(q.x) - schip.x) < 17), wil = land ? held.X + 34 * (held.X > B / 2 ? -1 : 1) : gevaar ? schip.x + (schip.x > S.X(gevaar.x) ? 60 : -60) : B / 2 + Math.sin(t * 0.8) * B * 0.3 + Math.sin(t * 1.9 + 1) * B * 0.08;
        schip.vx += (klem((wil - schip.x) * 3, -150, 150) - schip.vx) * Math.min(1, dt * 6);
        schip.x = klem(schip.x + schip.vx * dt, 16, B - 16);
        schip.y = tussen(H + 40, sy, terug ? zacht(t, terug, terug + 0.9) : erin) - (schip.weg || 0) ** 2 * 260;
        const X0 = S.x(schip.x), Y0 = S.y(schip.y - 13);
        if (leeft && t > 3 && t > koel && !land && (!solo || t - solo < 3.1)) {
          const F = r.filter((q) => (solo || q !== held) && !q.doel && t > q.in + 1.1).map((q) => [q, solo ? [held.X, held.Y] : plek(q, t)]).filter(([, [X, Y]]) => Math.abs(X - schip.x) < (schip.y - Y) * 0.62), open = F.filter(([, [X, Y]]) => vrij(X0, Y0, S.x(X), S.y(Y)));
          const k = open.length && Math.random() < 0.86 ? een(open) : F.length ? een(F) : null;
          if (k) {
            const [q, [X, Y]] = k, mis = solo > 0 || !vrij(X0, Y0, S.x(X), S.y(Y));
            koel = t + (solo ? 0.12 : tussen(0.16, 0.36, r.length / N));
            if (!mis) q.doel = true;
            kogels.push({ x: X0, y: Y0, x0: X0, y0: Y0, q: mis ? null : q, X: S.x(X), Y: S.y(Y), t, d: Math.hypot(S.x(X) - X0, S.y(Y) - Y0) / (250 * S.P) });
            w.vonk(X0, Y0, { n: 3, kleur: ["#FFF3B0", "#FF9A3C"], kracht: 50, leven: 0.3, maat: 2 });
          }
        }
        for (const q of kogels) {
          const f = (t - q.t) / q.d, [X, Y] = q.q ? plek(q.q, t) : [S.X(q.X), S.Y(q.Y)], hx = q.x, hy = q.y;
          q.x = tussen(q.x0, S.x(X), f);
          q.y = tussen(q.y0, S.y(Y), f);
          q.h = Math.atan2(q.y - hy, q.x - hx) || q.h || -Math.PI / 2;
          if (q.q && f >= 1) (q.weg = true), q.q.op && raak(q.q, t);
          // Een planeet in de weg: het schild vangt hem op.
          const p = !q.q && vast.find((k) => Math.hypot(k.x - q.x, k.y - q.y) < k.r + 4);
          if (p) (q.weg = true), veer.tik(p, q.x - q.x0, q.y - q.y0), w.vonk(q.x, q.y, { n: 10, kleur: ["#BDE9FF", "#FFFFFF", "#FFC27A"], kracht: 90, leven: 0.5, maat: 1.8 });
          if (veld.gat && !q.q && Math.hypot(veld.gat.x - q.x, veld.gat.y - q.y) < veld.gat.r + 6) (q.weg = true), w.vonk(q.x, q.y, { n: 6, kleur: ["#FFB27A", "#C9A6FF"], kracht: 40, leven: 0.5, maat: 1.6 });
          if (q.y < w.zicht.y0 - 20) q.weg = true;
        }
        kogels = kogels.filter((q) => !q.weg);
        // ---- wie te dicht langs de zon komt, of langs het zwarte gat
        if (!solo) for (const q of r) {
          if (q === held || t < q.in + 1.2) continue;
          const [X, Y] = plek(q, t), x = S.x(X), y = S.y(Y);
          if (q.heet > 0.12 && w.om(`heet${q.i}`, 0.12)) w.vonk(x, y - 6, { n: 1, kleur: ["#FFB45E", "#FF7A2A", "#E8E8F4"], kracht: 16, leven: 0.8, maat: 2.4 });
          if (q.heet > 0.2 && w.om("heet", 2.6)) roepen.push({ t, q, tekst: "HEET! HEET!" });
          if (veld.gat && Math.hypot(veld.gat.x - x, veld.gat.y - y) < veld.gat.r + 12) {
            // Slurp. Die komt later wel weer boven water.
            q.op = false;
            veer.tik(veld.gat, 0, 0, 0, false);
            opgeslokt.push({ q, t, x, y });
          }
        }
        // ---- wat zij laten vallen
        if (!solo && t > bomOp && r.length > 2 && leeft) {
          bomOp = t + 0.5 + Math.random() * 0.7;
          const q = een(r.filter((a) => !r.some((b) => b.k === a.k && b.r > a.r))), [X, Y] = plek(q, t);
          bommen.push({ x: S.x(X), y: S.y(Y + 8), z: Math.random() * 9 });
        }
        for (const q of bommen) {
          const [gx, gy, gk] = veld.trek(q.x, q.y, 170);
          q.y += (92 + gy * 200) * S.P * dt;
          q.x += gx * 200 * S.P * dt;
          if (gk > 0.72) q.weg = true;
          const p = vast.find((k) => Math.hypot(k.x - q.x, k.y - q.y) < k.r + 5);
          if (p) (q.weg = true), veer.tik(p, p.x - q.x, p.y - q.y, 1.2), w.vonk(q.x, q.y, { n: 12, kleur: ["#9FF3EA", "#FFFFFF", "#6BFF9A"], kracht: 90, leven: 0.6, maat: 1.8 });
          // Halverwege heeft hij één keer pech.
          else if (leeft && !dood && Math.hypot(S.X(q.x) - schip.x, S.Y(q.y) - schip.y) < (levens === 3 && r.length < N * 0.6 ? 15 : 4)) {
            q.weg = true;
            dood = t;
            terug = 0;
            levens--;
            w.knal(S.x(schip.x), S.y(schip.y), 0.8);
            w.vonk(S.x(schip.x), S.y(schip.y), { n: 26, kleur: ["#FF7A2A", "#FFC24A", "#E0402A"], kracht: 170, leven: 1, maat: 3, hoekig: true });
            schip.x = B / 2;
          } else if (q.y > w.zicht.y1 + 10) q.weg = true;
        }
        bommen = bommen.filter((q) => !q.weg);
        if (t > 22 && !solo && Math.random() < dt * 5) raak(een(r.filter((q) => q !== held)) || held, t);
        // ---- de laatste: flitst tussen je planeten door, en geeft het dan op
        if (solo && !land) {
          const u = t - solo, k = u / 0.62, i = Math.floor(k), L = [[...(held.van ??= [held.X, held.Y])], ...route.map(langs), [B * 0.42, H * 0.62]], n = L.length - 1;
          if (k < n) {
            const a = L[i], b = L[i + 1], f = glad(k - i);
            held.X = tussen(a[0], b[0], f) + Math.sin(f * Math.PI) * 10 * (i % 2 ? 1 : -1);
            held.Y = tussen(a[1], b[1], f) - Math.sin(f * Math.PI) * 16;
            if (w.om("sliert", 0.02)) w.vonk(S.x(held.X), S.y(held.Y), { n: 1, kleur: ["#FFB8DC", "#9FE8FF"], kracht: 8, leven: 0.5, maat: 2.4 });
          } else if (u > n * 0.62 + 0.9) (land = t), (held.Y0 = held.Y);
        }
        const na = land ? t - land : -1;
        // ================= tekenen
        S.schoon();
        S.licht = w.naarZon((w.zicht.x0 + w.zicht.x1) / 2, (w.zicht.y0 + w.zicht.y1) / 2).map((q) => q * 0.86);
        optellen(c, () => {
          for (const q of r) {
            const [X, Y] = solo ? [held.X, held.Y] : plek(q, t);
            lichtvlek(c, S.x(X), S.y(Y + 6), 17 * S.P, "110,220,255", 0.3, 7 * S.P);
          }
          for (const q of kogels) {
            // Vuur: een gloeiende druppel met een staart.
            const a = Math.cos(q.h), b = Math.sin(q.h);
            for (let i = 0; i < 9; i++) lichtvlek(c, q.x - a * i * 3.4 * S.P, q.y - b * i * 3.4 * S.P, (13 - i * 1.15) * S.P, i > 4 ? "255,60,24" : "255,120,40", 0.85 - i * 0.085);
            for (let i = 0; i < 4; i++) lichtvlek(c, q.x - a * i * 2.6 * S.P, q.y - b * i * 2.6 * S.P, (6.4 - i * 1.1) * S.P, "255,244,200", 1 - i * 0.16);
          }
          for (const q of bommen) {
            for (let i = 0; i < 6; i++) lichtvlek(c, q.x + Math.sin(t * 20 + q.z + i) * 1.6 * S.P, q.y - i * 4 * S.P, (11 - i * 1.5) * S.P, "80,255,150", 0.85 - i * 0.12);
            lichtvlek(c, q.x, q.y, 5 * S.P, "240,255,240", 1);
          }
        });
        if (!solo) for (const q of r) t > q.in && schotel(S, ...plek(q, t), q.heet > 0.2 && Math.sin(t * 18) > -0.3 ? K16.rood : RK[q.r], t + q.i, { m: 1 - (q.zuig || 0) * 0.35 });
        else {
          const X = held.X, Y = held.Y + (na > 0 ? Math.sin(t * 2) * 2 : 0);
          // Wie al is opgehaald, steekt overal uit.
          const vol = vallers.filter((q) => q.mee && t > q.mee + 0.42).length;
          for (let i = 0; i < Math.min(5, Math.ceil(vol / 3)); i++) S.beeldje(PILOOT, HOOFDJE, X - 5 + [0, -8, 8, -4, 4][i], Y - [15, 11, 11, 19, 19][i] - (Math.sin(t * 9 + i * 2) > 0.5 ? 1 : 0));
          schotel(S, X, Y, RK[held.r], t);
          if (land || t - solo > route.length * 0.62 + 1) {
            // De witte vlag.
            S.vak(X + 11, Y - 17, 1, 15, K16.wit[3]);
            for (let i = 0; i < 11; i++) S.vak(X + 12 + i, Y - 17 + Math.round(Math.sin(t * 8 - i * 0.6) * i * 0.14), 1, 7, i % 5 === 4 ? K16.wit[3] : WI);
            S.omlijn(X + 9, Y - 21, X + 26, Y + 1);
          }
        }
        for (const e of opgeslokt) {
          const u = (t - e.t) / 0.7;
          if (u < 1) {
            const g = u * 9, r = (1 - u) * 22 * S.P;
            schotel(S, S.X(veld.gat.x + Math.cos(g) * r), S.Y(veld.gat.y + Math.sin(g) * r * 0.6), RK[e.q.r], t, { m: 0.65 * (1 - u) + 0.05 });
            w.duw(veld.gat, { schaal: 1 + Math.sin(u * Math.PI) * 0.5, licht: 1 + Math.sin(u * Math.PI) * 0.6 });
          } else if (!e.klaar) (e.klaar = true), w.tekst("SLURP", veld.gat.x, veld.gat.y - 26, 18, "#FFB27A");
        }
        // Wie eruit viel, hangt aan een parachute en gaat op een van je planeten zitten.
        const koffie = na > 2.4;
        for (const [n, q] of vallers.entries()) {
          const u = t - q.t, [h, p] = q.stoel || [], rp = p ? p.r / S.P : 0, doel = p ? [S.X(p.x) + h, S.Y(p.y) - 9 - (h ? Math.sqrt(Math.max(0, rp * rp - h * h)) : rp + 8)] : [q.X + (n % 2 ? 30 : -30), H + 30], duur = klem(Math.hypot(doel[0] - q.X, doel[1] - q.Y) / 34, 1.6, 6), f = klem((u - 0.35) / duur), zit = p && f >= 1;
          if (u < 0.35) continue;
          let X = tussen(q.X, doel[0], glad(f)) + (zit ? 0 : Math.sin(t * 2.1 + n) * 4 * (1 - f)), Y = tussen(q.Y, doel[1], f);
          const omhoog = q.mee ? klem((t - q.mee) / 0.42) : 0;
          if (!zit) {
            for (let i = -9; i <= 9; i++) S.vak(X + i, Y - 17 + Math.round((i * i) / 13), 1, 4 - (Math.abs(i) > 7 ? 1 : 0), (i + 20) % 6 < 3 ? WI : K16.roze[2 + (n % 2)]);
            S.lijn(X - 8, Y - 10, X - 3, Y - 1, K16.wit[2]), S.lijn(X + 8, Y - 10, X + 3, Y - 1, K16.wit[2]);
          }
          if (zit && !q.plof) (q.plof = true), veer.tik(p, 0, 1, 0.7, false);
          if (omhoog >= 1) continue;
          (X = tussen(X, held.X, omhoog ** 2)), (Y = tussen(Y, held.Y - 2, omhoog ** 1.5) - (zit && !q.mee && Math.sin(t * 2.4 + n * 1.9) > 0.94 ? 2 : 0));
          S.beeldje(PILOOT, HOOFDJE, X - 5, Y - 1);
          S.omlijn(X - 11, Y - 20, X + 12, Y + 10);
          if (zit && koffie && !q.mee) {
            const kx = X + (h < 0 ? -11 : h ? 6 : n % 2 ? 6 : -11), slok = Math.sin(t * 1.7 + n) > 0.8 ? 3 : 0;
            S.vak(kx, Y + 4 - slok, 5, 5, ZW), S.vak(kx + 1, Y + 5 - slok, 3, 3, WI), S.vak(kx + 1, Y + 4 - slok, 3, 1, K16.oranje[0]);
            if (w.om(`damp${n}`, 0.5)) w.vonk(S.x(kx + 2), S.y(Y + 2), { n: 1, kleur: ["#FFFFFF"], kracht: 5, leven: 1.1, maat: 2.2, rook: true });
          }
        }
        // Het schip.
        if (leeft && (!terug || t > terug + 1.8 || Math.floor(t * 12) % 2)) {
          const vl = 6 + Math.sin(t * 50) * 2 + Math.abs(schip.vx) * 0.02;
          optellen(c, () => [-5, 5].forEach((k) => lichtvlek(c, S.x(schip.x + k), S.y(schip.y + 15), 8 * S.P, "255,140,50", 0.8, 13 * S.P)));
          for (const k of [-5, 5]) S.vak(schip.x + k - 1, schip.y + 10, 3, Math.round(vl), K16.goud[3]), S.vak(schip.x + k, schip.y + 10, 1, Math.round(vl) + 3, WI);
          S.beeldje(LIBEL, ROODSCHIP, schip.x - 11 + klem(schip.vx * 0.01, -1, 1), schip.y - 12);
        }
        // Stand, levens en titel.
        const hud = zacht(t, 0.2, 0.8) * (schip.weg ? 1 - klem(schip.weg / 0.6) : 1), hy = Math.round(tussen(-26, 7, hud)), sp = `${V("SPELER 1")}: `;
        S.tekst(sp, 7, hy, 1, WI), S.tekst(String(punten).padStart(5, "0"), 7 + sp.length * 6, hy, 1, K16.goud[3]);
        const lx = 18 + (sp.length + 5) * 6;
        for (let i = 0; i < levens; i++) S.beeldje(MINISCHIP, ROODSCHIP, lx + i * 13, hy);
        S.omlijn(lx - 2, hy - 2, lx + 40, hy + 9);
        logo(S, "DE VLOOT ZAKT", t - 0.2, 4.4, S.tel ? 0.1 : 0.062);
        for (const e of roepen) if (e.q.op) zeg(S, e.tekst, plek(e.q, t)[0], plek(e.q, t)[1] - 14, K16.goud[3], t - e.t, 1.1);
        zeg(S, "WIJ KOMEN VOOR DE KOFFIE.", held.X, held.Y - 20, K16.groen[3], na - 0.2, 2.6);
        zeg(S, "O. MET MELK?", schip.x, schip.y - 14, K16.goud[3], na - 2.9, 1.9);
        zeg(S, "GRAAG!", held.X, held.Y - 20, K16.groen[3], na - 4.7, 1.3);
        zeg(S, "TOT MORGEN!", held.X, held.Y - 26, K16.groen[3], eind ? t - eind - stops.length * 0.55 - 0.1 : -1, 1.5);
        S.toon();
        veer.teken();
        // Iedereen weer aan boord: de laatste schotel vliegt langs je planeten en straalt ze een voor een op.
        if (na > 6.3) {
          eind ||= (held.van2 = [held.X, held.Y], t);
          const u = t - eind, k = u / 0.55, i = Math.floor(k), a = i ? boven(stops[Math.min(i, stops.length) - 1]) : held.van2, d = boven(stops[i]), g = glad(klem((k - i) * 1.35));
          if (d) {
            held.X = tussen(a[0], d[0], g);
            held.Y = tussen(a[1], d[1], g) - Math.sin(g * Math.PI) * 7;
            if (k - i > 0.66) for (const q of vallers) if (q.stoel?.[1] === d[2] && !q.mee) (q.mee = t + Math.random() * 0.12), veer.tik(d[2], 0, -1, 0.5, false);
            if (k - i > 0.55) optellen(c, () => {
              // De straal.
              const x = S.x(held.X), y = S.y(held.Y + 3), y2 = S.y(d[1] + 32), G = c.createLinearGradient(0, y, 0, y2);
              G.addColorStop(0, "rgba(150,255,220,.6)"), G.addColorStop(1, "rgba(120,255,210,.05)");
              c.fillStyle = G;
              c.beginPath(), c.moveTo(x - 4 * S.P, y), c.lineTo(x + 4 * S.P, y), c.lineTo(x + 19 * S.P, y2), c.lineTo(x - 19 * S.P, y2), c.fill();
            });
          } else {
            // Overvol, een beetje scheef, en weg. Morgen weer.
            const e = u - stops.length * 0.55, [x, y] = boven(stops.at(-1)) || held.van2;
            held.X = x + Math.sin(e * 7) * 3 + Math.max(0, e - 1.5) ** 2 * 190 * (x > B / 2 ? -1 : 1);
            held.Y = y + Math.cos(e * 5) * 2 - Math.max(0, e - 1.5) ** 2 * 90;
            if (e > 1.3) schip.weg = (schip.weg || 0) + dt;
            if (e > 3.4) this.duur = Math.min(this.duur, t);
          }
        }
      },
    };
  };

  // ------------------------------------------------------------------ De held en het beest uit het zwarte gat
  const VACHT = trap("#0E0824", "#20124A", "#3C2478", "#6440A8", "#9672D8", "#CDB0FF"), BUIK = trap("#0A2030", "#124858", "#2A8088", "#66C4B4", "#B8F4D8"), VISOR = trap("#08123A", "#123C8C", "#2C7CE0", "#7CCBFF", "#FFFFFF"), OOGGEEL = trap("#B8860E", "#FFD24A", "#FFF6B0", "#FFFFFF");
  // De held: een astronaut met een rode sjaal en een lamp vol sterrenlicht. (X, Y) is waar zijn voeten staan.
  function held16(S, X, Y, t, { hoe = "sta", kant = 1, f = 0, mik = null, til = 0, wind = 0, rot = 0, m = 1, rood = 0 } = {}) {
    const ch = Math.cos(rot), sh = Math.sin(rot), Q = (x, y) => [X + (x * kant * ch - y * sh) * m, Y + (x * kant * sh + y * ch) * m], W = rood ? K16.wit.map((k, i) => (rood > i * 0.2 ? K16.rood[i] : k)) : K16.wit, ver = W.slice(0, 4), L = (x1, y1, x2, y2, r1, r2, T, o) => S.lid(...Q(x1, y1), ...Q(x2, y2), r1 * m, r2 * m, T, o), O = (x, y, r, T, o = {}) => S.bal(...Q(x, y), r * m, T, o.ry ? { ...o, ry: o.ry * m, hoek: rot } : o), VK = (x, y, k) => {
      const [a, b] = Q(x, y);
      S.vak(a - m, b, Math.round(2 * m), Math.round(m), k);
    };
    const poot = (h, k) => [Math.sin(h) * 7.4, Math.cos(h) * 7.4, Math.sin(h) * 7.4 + Math.sin(h - k) * 7.2, Math.cos(h) * 7.4 + Math.cos(h - k) * 7.2], s = Math.sin(f), co = Math.cos(f);
    const B2 = hoe === "loop" ? [poot(-s * 0.95, 0.25 + Math.max(0, -co) * 1.3), poot(s * 0.95, 0.25 + Math.max(0, co) * 1.3)] : hoe === "lucht" ? [poot(-0.35, 0.8), poot(1, 1.6)] : hoe === "zit" ? [poot(1.3, 0.2), poot(1.5, 0.1)] : [poot(-0.3, 0.16), poot(0.3, 0.2)];
    const hy = hoe === "zit" ? -4 : -(Math.max(B2[0][3], B2[1][3]) + 2.2), leun = hoe === "loop" ? 2.6 : hoe === "lucht" ? 1.6 : hoe === "zit" ? -2 : 0, ad = hoe === "sta" ? Math.sin(t * 2.6) * 0.5 : 0, sx = 0.4 + leun * 0.7, sy = hy - 10.4 + ad;
    const been = ([a, b, c, d], T, S2) => (L(0, hy, a, hy + b, 3.8, 3.2, T), L(a, hy + b, c, hy + d, 3.1, 2.7, T), O(c + 1.5, hy + d + 0.2, 4.2, S2, { ry: 2.7 }));
    // De sjaal wappert achter hem aan.
    for (let i = 9; i >= 0; i--) {
      const g = hoe === "sta" ? 0.62 - wind * 0.6 : 0.18;
      O(-3.6 + leun - i * (1.7 + wind + (hoe === "sta" ? 0 : 0.7)), hy - 13.4 + i * g * 1.5 + Math.sin(t * 12 - i * 0.85) * (0.3 + i * 0.24), 2.5 - i * 0.12, K16.rood);
    }
    const hand2 = til ? [sx + 4, sy - 12 * til] : [sx - Math.sin(hoe === "loop" ? -s : 0.2) * 7 + 1, sy + 6];
    L(sx, sy, ...hand2, 2.7, 2.3, ver), O(...hand2, 2.6, K16.oranje.slice(0, 4));
    been(B2[0], ver, K16.oranje.slice(0, 4));
    L(-6.8 + leun * 0.6, hy - 2.6, -6.8 + leun, hy - 12.6, 3.7, 3.7, K16.grijs), L(-6.8 + leun * 0.7, hy - 6, -6.8 + leun * 0.7, hy - 7.4, 3.9, 3.9, K16.oranje);
    L(0, hy - 0.6, leun * 0.8, hy - 11 + ad, 5.5, 6.3, W), L(-3.6, hy - 1.4, 3.8, hy - 1.4, 1.9, 1.9, K16.oranje);
    VK(3.4 + leun * 0.5, hy - 8.4, K16.rood[3]), VK(3.4 + leun * 0.5, hy - 6.2, Math.floor(t * 3) % 2 ? K16.groen[3] : K16.groen[1]);
    been(B2[1], W, K16.oranje);
    // Helm met een blauw vizier en een sprietje.
    const kx = 1.2 + leun * 1.2, ky = hy - 20.2 + ad;
    L(kx - 5, ky - 5, kx - 6.6, ky - 11, 0.8, 0.7, K16.wit.slice(1)), O(kx - 6.8, ky - 12, 1.7, Math.floor(t * 2.4) % 2 ? K16.rood.slice(2) : K16.rood.slice(1, 3));
    O(kx, ky, 8, W), L(kx - 4.5, ky + 6.4, kx + 5, ky + 6.4, 2, 2, K16.wit.slice(0, 4)), O(kx + 2.6, ky + 0.3, 5.9, K16.wit.slice(0, 3), { ry: 5.1 }), O(kx + 3, ky + 0.3, 5.2, VISOR, { ry: 4.4 });
    VK(kx + 1.6, ky - 2.6, WI);
    // De arm met de sterrenlamp.
    const a = mik ?? (hoe === "loop" ? -0.75 + s * 0.35 : -1), hand = til ? [sx + 6, sy - 12 * til] : [sx + Math.cos(a) * 8, sy - Math.sin(a) * 8];
    L(sx, sy, ...hand, 3, 2.5, W), O(...hand, 2.8, K16.oranje);
    let punt = hand;
    if (!til) {
      const d = mik ?? (hoe === "loop" ? 0.1 : -0.35), g = (r) => [hand[0] + Math.cos(d) * r, hand[1] - Math.sin(d) * r];
      L(...g(0), ...g(7), 2.3, 3.2, K16.goud), O(...g(8.6), 3, [K16.blauw[3], K16.blauw[4], WI, WI]), (punt = g(10));
    }
    S.omlijn(X - 48 * m, Y - 48 * m, X + 48 * m, Y + (rot ? 44 : 4) * m);
    return Q(...punt);
  }

  // Wolkjes stof en damp, in dezelfde blokjes als de rest.
  const pufjes = (S) => {
    let L = [];
    return {
      erbij: (X, Y, n = 1, r = 4, v = 14, T = K16.wit.slice(1)) => {
        for (let i = 0; i < n; i++) {
          const h = Math.random() * TAU, s = v * (0.3 + Math.random());
          L.push({ X, Y, vx: Math.cos(h) * s, vy: Math.sin(h) * s * 0.6 - v * 0.2, r: r * (0.6 + Math.random() * 0.7), t: 0, d: 0.45 + Math.random() * 0.5, T });
        }
      },
      teken(dt) {
        for (const q of L) {
          q.t += dt / q.d;
          q.X += q.vx * dt;
          q.Y += q.vy * dt;
          if (q.t < 1) S.bal(q.X, q.Y, q.r * Math.sin(Math.min(1, 0.25 + q.t * 0.9) * Math.PI), q.T);
        }
        L = L.filter((q) => q.t < 1);
      },
    };
  };

  // Een alien op een springveer. druk: hoe ver de veer is ingedrukt.
  function veerling(S, X, Y, t, druk, T, kant = -1, m = 1) {
    const h = 12 * (1 - druk * 0.6) * m, r = 7.6 * m, y = Y - 2 * m - h - r * 0.8;
    S.vak(X - 4.5 * m, Y - 2 * m, Math.round(9 * m), Math.round(2 * m), K16.wit[2]), S.vak(X - 4.5 * m, Y - 2 * m, Math.round(9 * m), 1, K16.wit[4]);
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * 4 * TAU, z = Math.sin(a);
      S.vak(X + Math.cos(a) * 4 * m, Y - 2 * m - (i / 64) * h, Math.max(1, Math.round(m)), Math.max(1, Math.round(m)), K16.wit[z > 0.3 ? 4 : z > -0.3 ? 2 : 1]);
    }
    for (const k of [-1, 1]) S.lid(X + k * 4 * m, y - 5 * m, X + k * 7.5 * m, y - (11 + Math.sin(t * 9 + k)) * m, 1.4 * m, 0.8 * m, T), S.bal(X + k * 7.8 * m, y - 12 * m, 1.8 * m, K16.goud);
    S.bal(X, y, r, T, { ry: r * (1 - druk * 0.22) });
    S.bal(X + kant * 2 * m, y - 1 * m, 3.9 * m, trap("#8A94B8", "#DCE6FF", "#FFFFFF", "#FFFFFF")), S.bal(X + kant * 3.4 * m, y - 0.8 * m, 1.9 * m, [ZW]), S.stip(X + kant * 2.6 * m, y - 2 * m, WI);
    S.lijn(X + kant * 0.5 * m, y + 4.6 * m, X + kant * 5 * m, y + 4 * m, ZW);
    S.omlijn(X - 13 * m, y - 16 * m, X + 13 * m, Y + 2);
  }

  // Het beest: harig, zes poten, drie ogen en een lamp aan een steeltje. (X, Y) is de vloer onder zijn buik.
  function beest(S, X, Y, t, { m = 1, kant = -1, f = 0, loopt = 0, bek = 0, zit = 0, kwispel = 0, lief = 0, buk = 0, hap = 0, lang = 0 } = {}) {
    const q = (x) => X + x * kant * m, V6 = VACHT, ver = VACHT.slice(0, 4), L = (x1, y1, x2, y2, r1, r2, T, o) => S.lid(q(x1), Y + y1 * m, q(x2), Y + y2 * m, r1 * m, r2 * m, T, o), O = (x, y, r, T, o = {}) => S.bal(q(x), Y + y * m, r * m, T, o.ry ? { ...o, ry: o.ry * m } : o), D = (P, k) => S.veelhoek(P.map(([x, y]) => [q(x), Y + y * m]), k);
    const ad = Math.sin(t * 2.2) * 0.8 + (loopt ? Math.abs(Math.sin(f)) * 2 : 0), LG = lang * 78, R = [-26 - LG, tussen(-33, -18, zit) - ad], C = [15, tussen(-35, -42, zit) - ad + buk * 9], K = [C[0] + 23 + hap * 7, C[1] - 15 - zit * 2 + buk * 26];
    const poot = (x0, yb, fz, T, verweg) => {
      const s = loopt * Math.sin(f + fz) * 12, op = loopt * Math.max(0, Math.cos(f + fz)) * 8, vx = x0 + s + (verweg ? 5 : 0), vy = -4.6 - op, kx = (x0 + vx) / 2 + 4 + op * 0.4, ky = (yb + vy) / 2;
      L(x0, yb, kx, ky, 9.6, 7.2, T, { ruw: 0.3, zaad: fz + 1 }), L(kx, ky, vx, vy, 7, 5.4, T, { ruw: 0.24, zaad: fz + 2 }), O(vx + 2, vy + 0.6, 6.8, T, { ry: 4.8 });
      for (const j of [0, 1, 2]) D([[vx + 4 + j * 1.9, vy + 2], [vx + 6 + j * 1.9, vy + 2], [vx + 6.4 + j * 1.9, vy + 5.4]], WI);
    };
    // Plukken haar die buiten de vorm uitsteken: vanaf (x, y), in de richting h.
    const pluk = (x, y, h, n, l, br, k0) => {
      for (let i = 0; i < n; i++) {
        const u = i - (n - 1) / 2, X1 = x + Math.sin(h) * u * br, Y1 = y - Math.cos(h) * u * br, l2 = l * (0.75 + 0.25 * ((i * 7) % 3)), w2 = Math.sin(t * 3.1 + i + x) * 0.5;
        D([[X1 - Math.sin(h) * br * 0.75, Y1 + Math.cos(h) * br * 0.75], [X1 + Math.sin(h) * br * 0.75, Y1 - Math.cos(h) * br * 0.75], [X1 + Math.cos(h) * l2, Y1 + Math.sin(h) * l2 + w2]], V6[k0 + (i % 2)]);
      }
    };
    // De staart, een pluim die meezwaait.
    let a = 2.35 + zit * 0.5, sxx = R[0] - 16, syy = R[1] - 6;
    for (let i = 0; i < 11; i++) {
      a += (0.02 - zit * 0.1) + Math.sin(t * 15 - i * 0.35) * kwispel * 0.17;
      sxx += Math.cos(a) * 4.8, syy -= Math.sin(a) * 4.8;
      O(sxx, syy, 4.4 + Math.sin(Math.min(1, i / 8) * Math.PI * 0.6) * 4.6 - (i > 8 ? (i - 8) * 1.6 : 0), i > 7 ? BUIK : ver.concat(V6[4]), { ruw: 0.42, zaad: i });
    }
    for (const [x, fz] of [[20, 0.5], [-4 - LG * 0.5, 2.6], [-26 - LG, 4.7]]) if (!zit || x > 10) poot(x, x > 10 ? C[1] + 12 : R[1] + 10, fz, ver, true);
    // Manen langs de rug.
    const nm = Math.round(12 + LG * 0.14);
    for (let i = 0; i < nm; i++) {
      const u = i / (nm - 1), x = tussen(R[0] - 15, C[0] + 9, u), y = tussen(R[1] - 17, C[1] - 18, u) - Math.sin(u * Math.PI) * 2;
      D([[x - 4.6, y + 5], [x + 4.6, y + 5], [x - 5.5 - Math.sin(t * 3 + i) * 0.8, y - 7 - (i % 2) * 3.5]], V6[i % 2 ? 3 : 2]);
    }
    const band = (u) => Math.abs((((u * (4.4 + LG * 0.09) + 0.15) % 1) + 1) % 1 - 0.5) < 0.12;
    L(...R, ...C, 20 - lang * 4, 21 - lang * 4, V6, { ruw: 0.3, zaad: 3, T2: BUIK, streep: band });
    // Buik en borst: lange plukken.
    if (!zit) pluk((R[0] + C[0]) / 2 - 2, (R[1] + C[1]) / 2 + 17 - lang * 4, 1.75, Math.round(9 + LG * 0.1), 9, 4.6, 1);
    pluk(C[0] + 15, C[1] + 12, 1.15, 6, 11, 4.2, 2);
    if (zit) O(-27, -14, 15, V6, { ry: 13.5, ruw: 0.3, zaad: 7 }), O(-12, -4.6, 7.4, V6, { ry: 4.8 });
    for (const [x, fz] of [[14, 3.6], [-6 - LG * 0.5, 5.7], [-30 - LG, 1.6]]) if (!zit || x > 10) poot(x, x > 10 ? C[1] + 14 : R[1] + 12, fz, V6, false);
    // De kop: oren, snuit, bek en tanden.
    const [kx, ky] = K, kaak = ky + 9 + bek * 13, flap = Math.sin(t * 5) * 1.2 - bek * 7;
    L(kx - 2, ky - 12, kx - 13, ky - 8 + flap, 5.4, 4, ver, { ruw: 0.3 });
    L(C[0] + 8, C[1] - 6, kx - 4, ky + 2, 16, 13, V6, { ruw: 0.32, zaad: 9 });
    pluk(kx - 13, ky + 7, 2.35, 6, 12, 4.4, 1), pluk(kx - 5, ky - 13, -2.1, 4, 9, 4, 2);
    O(kx, ky, 17, V6, { ry: 15.4, ruw: 0.26, zaad: 5 });
    pluk(kx - 7, ky + 10, 2.1, 5, 10, 4, 3);
    if (bek > 0.08) D([[kx + 3, ky + 6], [kx + 26, ky + 7], [kx + 24, kaak + 1], [kx + 4, kaak]], K16.rood[0]);
    if (bek > 0.25 || lief > 0.5) L(kx + 8, kaak - 3, kx + 20 + lief * 3, kaak - 3 + lief * (5 + Math.sin(t * 9) * 1.5), 3.4, 3.2, K16.roze.slice(1));
    L(kx + 2, ky + 9 + bek * 4, kx + 21, kaak + 1, 7, 5, BUIK, { ruw: 0.14, zaad: 2 });
    L(kx + 6, ky + 1, kx + 21, ky + 3.4, 10.4, 7.8, BUIK, { ruw: 0.14, zaad: 4 });
    if (bek > 0.2) for (const [x, l] of [[9, 3], [13, 5.4], [17.4, 3], [21.4, 6], [25, 3.4]]) D([[kx + x - 1.7, ky + 8.6], [kx + x + 1.7, ky + 8.6], [kx + x + 0.3, ky + 9 + l]], WI);
    // Twee slagtanden van onderaf.
    for (const [x, l] of [[11.5, 5], [20.5, 7.4]]) D([[kx + x - 2, kaak - 2], [kx + x + 2, kaak - 2], [kx + x + 1.4, kaak - 2 - l]], K16.wit[4]), D([[kx + x - 2, kaak - 2], [kx + x - 0.8, kaak - 2], [kx + x + 1.2, kaak - 1.4 - l]], K16.wit[3]);
    O(kx + 28, ky - 0.6, 3.7, K16.grijs.slice(0, 4), { ry: 3 });
    // Drie ogen: spleetjes als hij boos is, groot en rond als hij lief is.
    const ogen = [[5.4, -8.6, 5.8], [14.6, -8.8, 4.9], [8.6, -16.6, 3.9]], knip = t % 3.4 < 0.1;
    for (const [x, y, r] of ogen) {
      O(kx + x, ky + y, r + 0.9, [V6[0]]), O(kx + x, ky + y, r, knip ? V6.slice(1, 4) : OOGGEEL);
      if (knip) continue;
      if (lief > 0.5) O(kx + x + 0.9, ky + y, r * 0.66, [ZW]), S.vak(q(kx + x + (kant > 0 ? 0 : 1.6)), Y + (ky + y - r * 0.42) * m, Math.round(1.4 * m), Math.round(1.4 * m), WI);
      else O(kx + x + 1.2, ky + y + 0.6, r * 0.26, [ZW], { ry: r * 0.78 }), S.vak(q(kx + x + (kant > 0 ? -1.4 : 0.2)), Y + (ky + y - 0.6) * m, Math.max(1, Math.round(m)), Math.max(1, Math.round(m)), WI), L(kx + x - r - 0.6, ky + y - r * 1.05, kx + x + r + 0.8, ky + y - r * 0.45, 1.5, 1.3, V6.slice(0, 2));
    }
    L(kx - 3, ky - 12, kx - 13, ky - 2 + flap, 5.6, 4.2, V6.slice(1, 5), { ruw: 0.3, zaad: 6 });
    // Het lampje.
    const zw = Math.sin(t * 2.7) * 2.4, l1 = [kx + 1, ky - 28], l2 = [kx + 17 + zw, ky - 33 + Math.abs(zw) * 0.3];
    L(kx, ky - 14, ...l1, 1.6, 1.3, V6), L(...l1, ...l2, 1.3, 1, V6), O(l2[0] + 1, l2[1] + 4, 4.4, [K16.teal[4], K16.teal[5], K16.teal[6], WI]);
    S.omlijn(X - (98 + LG) * m, Y - 110 * m, X + (98 + LG) * m, Y + 4 * m);
    return { bek: [q(kx + 21), Y + (ky + 10) * m], lamp: [q(l2[0] + 1), Y + (l2[1] + 4) * m], ogen: ogen.slice(0, 2).map(([x, y]) => [q(kx + x), Y + (ky + y) * m]), neus: [q(kx + 26), Y + ky * m] };
  }
  // Hij springt van planeet naar planeet, loopt over je lijnen, en komt dan iets tegen uit het zwarte gat.
  SCENES.arcade_held = (w) => {
    const veld = speelveld(w), { gat, zon } = veld;
    if (!gat || !w.planeten.length) return null;
    const S = Laag(w, 610), { B, H, u: U, ls, P } = S, veer = veren(w), cam = w.camera().z || 1, mh = Math.max(64, 42 / cam) / (42 * P), mb = klem(Math.min(H / U / 300, B / U / 365), 0.74, 1.25) * U, G = [0, 0];
    const X = (p) => S.X(p.x), top = (p) => S.Y(p.y - p.r), ruim = B - 112 * mb - 50 * mh;
    // Waar het gebeurt: de laagste planeet waar rechts nog plaats is voor het beest.
    const mag = w.planeten.filter((p) => X(p) < ruim && X(p) > 24 * mh && top(p) > 52 * mh), thuis = (mag.length ? mag : [...w.planeten].sort((a, b) => a.x - b.x).slice(0, 1)).sort((a, b) => b.y + b.x * 0.12 - a.y - a.x * 0.12)[0];
    const begin = zon || [...w.lichamen].filter((p) => p !== gat).sort((a, b) => a.x - b.x)[0], los = () => [[begin, -1], ...w.planeten.filter((p) => p.x > begin.x && p.x < thuis.x && p !== begin).sort((a, b) => a.x - b.x).slice(0, 4).map((p) => [p, -1]), [thuis, -1]];
    const R = (begin !== thuis && veld.weg(begin, thuis, (p) => p === gat)) || los(), lang = R.slice(1).reduce((n, [p], i) => n + Math.hypot(p.x - R[i][0].x, p.y - R[i][0].y), 0);
    // De tijden.
    const VAL = 0.35, OP = 1, START = zon ? 3 : 1.4, route = loper(w, R, { t0: START, v: Math.max(170, lang / 6), hoog: 34 * mh * P });
    const AAN = route.eind, GROM = AAN + 0.5, UIT = GROM + 1.5, ER = UIT + 1.5, BRUL = ER + 0.15, SLAG = BRUL + 1.5, HAAL = SLAG + 3.6, BRENG = HAAL + 1.4, LEG = BRENG + 0.5, SPEEL = LEG + 2.9, GOOI = SPEEL + 0.8, WIEL = GOOI + 1.05, HAP = WIEL + 1.7, TRUG = HAP + 1.3, PLAK = TRUG + 1.2, TECKEL = PLAK + 0.35, SCHUD = TECKEL + 1.9, KLAAR = SCHUD + 0.9, WEG = KLAAR + 2.5, EIND = WEG + 3.4;
    let TX, TY, bx0, by0, BL;
    // Steeds opnieuw: je mag intussen een planeet verplaatsen.
    const meet = () => {
      (G[0] = S.X(gat.x)), (G[1] = S.Y(gat.y)), (TX = X(thuis)), (TY = top(thuis)), (bx0 = TX + 66 * mb + 50 * mh), (by0 = klem(TY - 18 * mh + 46 * mb, 70 * mb, H - 6));
      if (BL) BL = [X(bal), S.Y(bal.y)];
    };
    meet();
    const bal = w.planeten.filter((p) => p !== thuis).sort((a, b) => Math.hypot(X(a) - bx0, S.Y(a.y) - by0 + 50 * mb) - Math.hypot(X(b) - bx0, S.Y(b.y) - by0 + 50 * mb))[0] || thuis, br = bal.r / P;
    BL = [X(bal), S.Y(bal.y)];
    // Een alien die onderweg op een planeet staat te stuiteren.
    const stop = route.S.filter((q) => q.soort === "sta" && q.p !== thuis), buurt = stop.length ? [stop[0]] : [], veerlingen = buurt.map((q, i) => ({ p: q.p, van: 0.8 + i, dood: q.t0 - 0.55, T: [K16.groen, K16.roze][i] }));
    const puf = pufjes(S), schoten = [], gehad = new Set(), eens = (k, t0, t, doe) => t >= t0 && !gehad.has(k) && (gehad.add(k), doe());
    const wie = R.find(([p]) => p.soort === "nevel" && /^wie/i.test(p.naam || "")), bijWie = wie && route.S.find((q) => q.p === wie[0]);
    const kn = (x, y, s) => (w.knal(S.x(x), S.y(y), s), w.vonk(S.x(x), S.y(y), { n: 20, kleur: ["#FFF3B0", "#FFC24A", "#FF7A2A"], kracht: 150, leven: 0.9, maat: 1.8 }));
    // Waar de held is, in blokjes.
    const held = (t) => {
      if (t < VAL) return null;
      if (t < START) {
        if (t < OP) {
          const f = (t - VAL) / (OP - VAL);
          return { X: X(begin), Y: tussen(-10, top(begin), f * f), hoe: "lucht", kant: 1, rot: 0 };
        }
        // Dat is de zon. Die is heet.
        const u = (t - OP) / 0.4, s = Math.abs(Math.sin(u * Math.PI));
        return { X: X(begin) + (zon ? Math.sin(u * 2.1) * 5 * mh : 0), Y: top(begin) - (zon ? s * 26 * mh : 0), hoe: zon ? "lucht" : "sta", kant: zon && Math.floor(u) % 2 ? -1 : 1, rot: zon ? Math.sin(t * 22) * 0.1 : 0, zon: s < 0.2 };
      }
      const h = route.tik(t);
      if (t < AAN) return { ...h, X: S.X(h.x), Y: S.Y(h.y) };
      // Op zijn planeet: schuin tegen de zuiging in, schieten, en omhoog als er een poot aankomt.
      const u = t - SLAG, sp = [1.25, 2.55].map((q) => klem((u - q) / 0.75)).find((q) => q > 0 && q < 1), z = zacht(t, GROM, GROM + 0.6) * (1 - zacht(t, ER, ER + 0.6));
      return { X: TX + z * 5 * mh, Y: S.Y(h.y) - (sp ? Math.sin(sp * Math.PI) * 50 * mh : 0), hoe: sp ? "lucht" : "sta", kant: 1, rot: -z * 0.32 + (sp ? sp * TAU : 0), zuig: z };
    };
    return {
      duur: EIND, snel: true,
      teken(t, dt) {
        const c = w.c;
        meet();
        S.schoon();
        S.licht = w.naarZon((w.zicht.x0 + w.zicht.x1) / 2, (w.zicht.y0 + w.zicht.y1) / 2).map((q) => q * 0.86);
        const h = held(t);
        // ---- het zwarte gat wordt wakker: alles helt en schuift ernaartoe
        if (t > GROM && t < ER) {
          const a = zacht(t, GROM, GROM + 0.6) * (1 - zacht(t, UIT + 0.3, ER));
          for (const p of w.lichamen) if (p !== gat) {
            const [dx, dy, k] = veld.trek(p.x, p.y, 520);
            w.duw(p, { dx: dx * 26 * a + Math.sin(t * 43 + p.x) * 1.2 * a, dy: dy * 26 * a + Math.cos(t * 39 + p.y) * 1.2 * a, sx: 1 + k * 0.22 * a });
          }
          w.duw(gat, { schaal: 1 + a * (0.6 + Math.sin(t * 18) * 0.08), licht: 1 + a * 0.6 });
          optellen(c, () => [-1, 1].forEach((k) => (lichtvlek(c, gat.x + k * 7, gat.y - 1, 13, "255,170,40", a, 9), lichtvlek(c, gat.x + k * 7, gat.y - 1, 4, "255,250,200", a))));
          if (w.om("zuig", 0.03)) {
            // Stof dat naar binnen draait.
            const g = Math.random() * TAU, r = 90 + Math.random() * 90, x = gat.x + Math.cos(g) * r, y = gat.y + Math.sin(g) * r;
            w.vonken.push({ x, y, vx: (gat.x - x) * 1.25 - (gat.y - y) * 0.6, vy: (gat.y - y) * 1.25 + (gat.x - x) * 0.6, t: 0, leven: 0.75, maat: 2, kleur: een(["#FFB27A", "#C9A6FF", "#FFFFFF"]) });
          }
        }
        // ---- wie er onderweg staat te stuiteren
        for (const [i, q] of veerlingen.entries()) {
          if (t < q.van || t > q.dood) continue;
          const u = t - q.van, k = (u * 1.7 + i * 0.3) % 1, sp = Math.sin(klem((k - 0.25) / 0.75) * Math.PI), druk = k < 0.25 ? Math.sin((k / 0.25) * Math.PI) : 0;
          w.duw(q.p, { dy: druk * 6 });
          (q.X = X(q.p)), (q.Y = top(q.p) + (druk * 6) / P - sp * 26 * mh), veerling(S, q.X, q.Y, t + i, druk, q.T, -1, mh * 1.05 * klem(u / 0.25, 0.1, 1));
        }
        for (const [i, q] of veerlingen.entries()) eens(`v${i}`, q.dood, t, () => (kn(q.X, q.Y - 16 * mh, 0.5), veer.tik(q.p, 1, 0.4, 0.8, false), w.tekst("BOING", S.x(q.X), S.y(q.Y - 34 * mh), 22, "#FFE27A")));
        puf.teken(dt);
        // ---- het beest: hij zwemt, want er is geen vloer
        const lief = t > LEG + 0.8 ? 1 : 0, bek = (o, bx, by) => [bx + o.kant * 59 * o.m, by - 40 * o.m];
        let D = null, bx = bx0, by = by0 + Math.sin(t * 2.3) * 3 * mb, o = { m: mb, kant: -1, loopt: 0.55, f: t * 7, lief, lang: 0 };
        const naarBal = (k) => [BL[0] - k * 59 * mb, BL[1] + 40 * mb], kB = BL[0] > bx0 ? 1 : -1;
        if (t > UIT && t < EIND - 0.4) {
          if (t < ER) {
            const f = glad((t - UIT) / (ER - UIT));
            (bx = tussen(G[0], bx0, f)), (by = tussen(G[1] + 20 * mb * f, by0, f) - Math.sin(f * Math.PI) * H * 0.1), (o.m = tussen(0.06, mb, f ** 0.8)), (o.bek = 0.7), (o.loopt = 1), (o.f = t * 16);
          } else if (t < HAAL) {
            // Brullen, happen, slaan. Zijn balk loopt er niet van leeg.
            const u = t - SLAG, slaat = [1.3, 2.6].map((q) => klem((u - q) / 0.6)).find((q) => q > 0 && q < 1) || 0, br2 = t > BRUL && t < BRUL + 1.1 ? Math.sin(((t - BRUL) / 1.1) * Math.PI) : 0;
            o.bek = Math.max(br2, slaat ? Math.sin(slaat * Math.PI) : 0, 0.12 + Math.max(0, Math.sin(t * 2.3)) * 0.12);
            (bx -= Math.sin(slaat * Math.PI) * 44 * mh), (o.hap = br2 * 0.5 + slaat);
          } else if (t < BRENG) {
            // Hij heeft een van je planeten te pakken.
            const f = klem((t - HAAL) / (BRENG - HAAL)), a = naarBal(kB), g = f < 0.5 ? glad(f * 2) : 1 - glad(f * 2 - 1);
            (o.kant = f < 0.62 ? kB : -1), (bx = tussen(bx0, a[0], g)), (by = tussen(by0, a[1], g)), (o.bek = f < 0.44 ? 0.95 : 0.42), (o.loopt = 1), (o.f = t * 15);
          } else if (t < GOOI + 0.35) {
            (o.bek = t < LEG ? 0.42 : 0.3 + Math.sin(t * 8) * 0.06), (o.buk = zacht(t, LEG - 0.35, LEG) * (1 - zacht(t, LEG + 0.35, LEG + 0.8)) * 0.6), (o.zit = zacht(t, LEG + 0.8, LEG + 1.2) * (1 - zacht(t, GOOI, GOOI + 0.3))), (o.kwispel = o.zit), (o.loopt = 0.4 * (1 - o.zit));
          } else if (t < TRUG) {
            // Erachteraan, recht het gat in. Tja, en dan word je uitgerekt.
            const f = klem((t - GOOI - 0.35) / (WIEL + 0.5 - GOOI - 0.35)), trilt = t > WIEL + 0.4 ? Math.sin(t * 60) * 1.4 : 0;
            (o.kant = 1), (o.kwispel = 1), (o.loopt = 1), (o.f = t * 17), (o.bek = t < HAP ? 0.95 : 0.4), (o.lang = zacht(t, WIEL + 0.3, HAP + 0.4));
            (bx = tussen(bx0, G[0] - 50 * mb, glad(f)) + trilt), (by = tussen(by0, G[1] + 40 * mb, glad(f)));
          } else if (t < SCHUD) {
            // Lang, maar wel met de planeet. Die gaat terug op zijn plek.
            const f = glad(klem((t - TRUG) / (PLAK - TRUG))), a = naarBal(1);
            (o.kant = 1), (o.kwispel = 1), (o.loopt = 0.8), (o.f = t * 12), (o.lang = 1), (o.bek = t < PLAK ? 0.4 : 0.3), (bx = tussen(G[0] - 50 * mb, a[0], f) - zacht(t, PLAK, PLAK + 0.5) * 16 * mb), (by = tussen(G[1] + 40 * mb, a[1], f) + zacht(t, PLAK, PLAK + 0.5) * 12 * mb);
          } else if (t < WEG) {
            // Even schudden. Boing: weer de oude.
            const u = t - SCHUD, a = naarBal(1), f = glad(klem((t - KLAAR) / 0.8));
            (o.kwispel = 1), (o.lang = Math.max(-0.12, Math.exp(-u * 5) * Math.cos(u * 17))), (o.loopt = 0.6), (o.f = t * 10), (o.kant = t < KLAAR + 0.1 ? 1 : -1), (o.bek = 0.3), (o.zit = zacht(t, KLAAR + 0.8, KLAAR + 1.1) * (1 - zacht(t, WEG - 0.3, WEG)));
            (bx = tussen(a[0] - 16 * mb, bx0 - 12 * mb, f) + Math.sin(t * 50) * 3 * Math.exp(-u * 3) * mb), (by = tussen(a[1] + 12 * mb, by0, f));
          } else {
            // Naar zijn mand. Eerst drie rondjes, zoals dat hoort.
            const u = t - WEG, f = klem(u / 0.9), q = klem((u - 0.7) / 2.2), g = q * 3 * TAU, r = (1 - q) * 58 * mb;
            (o.kwispel = 0.4), (o.loopt = 1), (o.f = t * 15), (o.m = tussen(mb, 0.05, q ** 1.4)), (o.kant = q > 0 ? (Math.cos(g) > 0 ? 1 : -1) : 1);
            (bx = tussen(bx0 - 12 * mb, G[0] + Math.sin(g) * r, glad(f))), (by = tussen(by0, G[1] + 36 * o.m - Math.cos(g) * r * 0.4, glad(f)));
          }
          if (o.m > 0.07) {
            D = beest(S, bx, by, t, o);
            const lamp = D.lamp, kl = lief ? "255,220,120" : "110,255,220";
            optellen(c, () => {
              lichtvlek(c, S.x(lamp[0]), S.y(lamp[1]), 34 * P * o.m, kl, 0.75), lichtvlek(c, S.x(lamp[0]), S.y(lamp[1]), 9 * P * o.m, "255,255,240", 0.9);
              if (!lief) for (const [a, b] of D.ogen) lichtvlek(c, S.x(a), S.y(b), 15 * P * o.m, "255,180,40", 0.4);
            });
          }
        }
        // De brul: ringen van geluid duwen alles opzij.
        if (t > BRUL && t < BRUL + 1.6 && D) for (let i = 0; i < 4; i++) {
          const u = (t - BRUL - i * 0.2) / 0.9;
          if (u > 0 && u < 1) w.boog(S.x(D.neus[0]), S.y(D.neus[1] + 8), u * B * 0.62 * P, `rgba(206,170,255,${0.42 * (1 - u)})`, 2.2);
        }
        if (t > BRUL && t < BRUL + 1.3) for (const p of w.lichamen) w.duw(p, { dx: -9 * Math.sin(((t - BRUL) / 1.3) * Math.PI) * (0.7 + 0.3 * Math.sin(t * 40 + p.y)) });
        // ---- de bal: een echte planeet uit je sterrenbeeld, met zijn lijnen er nog aan
        const hoofd = h ? [TX, h.Y - 40 * mh - br] : [0, 0], voor = [TX + 27 * mh, TY - 15 * mh], g0 = -2.3;
        let BP = null, vorm = {};
        const mond = D && bek(o, bx, by);
        if (bal !== thuis) {
          if (t > HAAL + 0.6 && t < LEG && mond) BP = mond;
          else if (t >= LEG && t < SPEEL) {
            const f = glad(klem((t - LEG) / 0.6));
            BP = [tussen(bx0 - 59 * mb, voor[0], f), tussen(by0 - 40 * mb, voor[1], f) + Math.sin(t * 3) * 2];
          } else if (t >= SPEEL && t < GOOI) {
            const f = glad(klem((t - SPEEL) / 0.5));
            BP = [tussen(voor[0], hoofd[0], f), tussen(voor[1], hoofd[1], f)];
          } else if (t >= GOOI && t < WIEL) {
            const f = (t - GOOI) / (WIEL - GOOI), z = [G[0] + (Math.cos(g0) * 88) / P, G[1] + (Math.sin(g0) * 88) / P];
            BP = [tussen(hoofd[0], z[0], f), tussen(TY - 40 * mh - br, z[1], f) - Math.sin(f * Math.PI) * H * 0.13], (vorm = { hoek: f * 5 });
          } else if (t >= WIEL && t < HAP) {
            // Hij draait om het gat, steeds dichterbij, en rekt al uit.
            const f = (t - WIEL) / (HAP - WIEL), g = g0 + f ** 1.4 * TAU * 2.2, r = tussen(88, 20, f) / P;
            (BP = [G[0] + Math.cos(g) * r, G[1] + Math.sin(g) * r * 0.62]), (vorm = { hoek: g + Math.PI / 2, sx: 1 + f * 0.7, sy: 1 - f * 0.45 });
          } else if (t >= HAP && t < PLAK && mond) {
            const f = klem((t - HAP) / 0.3);
            (BP = [tussen(G[0], mond[0], f), tussen(G[1], mond[1], f)]), (vorm = { schaal: tussen(0.7, 1, f) });
          }
          if (BP) w.duw(bal, { dx: (BP[0] - BL[0]) * P, dy: (BP[1] - BL[1]) * P, ...vorm });
        }
        if (t > WIEL && t < TRUG) w.duw(gat, { schaal: 1.4 + Math.sin(t * 20) * 0.08, licht: 1.4 });
        eens("plak", PLAK, t, () => (veer.tik(bal, 1, -0.6, 1.1, false), w.vonk(bal.x, bal.y, { n: 24, kleur: ["#FFF6C0", "#BDE9FF", "#FFFFFF"], kracht: 120, leven: 0.9, maat: 2.2 })));
        eens("boing", SCHUD + 0.05, t, () => w.tekst("BOING", S.x(bx), S.y(by - 88 * mb), 30, "#FFE27A"));
        // ---- de held erbovenop, met zijn schoten
        let mondH = [0, 0];
        if (h) {
          const weg = klem((t - WEG - 2.1) / 1), heet = zon && t > OP && t < START + 1.4 ? 1 - zacht(t, START + 0.4, START + 1.4) : 0, hx = h.X - weg * B * 0.06, hy = h.Y - weg ** 1.7 * H * 1.2;
          const til = t > SPEEL + 0.1 && t < GOOI + 0.12 ? zacht(t, SPEEL + 0.1, SPEEL + 0.5) : 0, schot = schoten.filter((q) => t > q.t - 0.1 && t < q.t + 0.2).at(-1), mik = schot ? schot.a : t > SLAG && t < HAAL ? -0.1 : null;
          const punt = held16(S, hx, hy, t, { hoe: weg ? "lucht" : h.hoe, kant: h.kant, f: h.f || 0, mik, til, rot: h.rot, wind: h.zuig ? -0.8 : t > BRUL && t < BRUL + 1.4 ? 1 : 0, m: mh, rood: heet * 0.5 * (veld.heet ? 1 : 0) });
          mondH = [hx + 3 * mh, hy - 46 * mh];
          if (heet && veld.heet) {
            // Zijn zolen roken nog even na.
            optellen(c, () => lichtvlek(c, S.x(hx), S.y(hy - 2 * mh), 22 * P * mh * heet, "255,120,30", 0.7 * heet));
            if (w.om("zool", 0.05)) puf.erbij(hx + (Math.random() - 0.5) * 8 * mh, hy - 2 * mh, 1, 3 * mh, 16 * mh, heet > 0.7 ? K16.vuur.slice(2, 6).reverse() : K16.wit.slice(1));
          }
          if (weg) {
            const jx = hx - 7 * mh, jy = hy - 5 * mh;
            optellen(c, () => (lichtvlek(c, S.x(jx), S.y(jy), 9 * P * mh, "255,140,50", 0.95, 18 * P * mh), lichtvlek(c, S.x(jx), S.y(jy - 4 * mh), 4 * P * mh, "255,245,210", 1, 10 * P * mh)));
            if (w.om("jet", 0.03)) puf.erbij(jx, jy + 12 * mh, 1, 4 * mh, 14 * mh);
          }
          const vuur = (k, t0, x, y) => eens(k, t0, t, () => schoten.push({ t: t0, x: punt[0], y: punt[1], X: x, Y: y, d: Math.max(0.08, Math.hypot(x - punt[0], y - punt[1]) / (430 * U)), a: klem(Math.atan2(punt[1] - y, Math.abs(x - punt[0])), -1.1, 1.1) }));
          for (const [i, q] of veerlingen.entries()) if (q.X) vuur(`sv${i}`, q.dood - klem(Math.abs(q.X - punt[0]) / (430 * U), 0.06, 0.4), q.X, q.Y - 16 * mh);
          if (D && t > SLAG && t < HAAL - 0.4) for (let i = 0; i < 11; i++) vuur(`sb${i}`, SLAG + 0.1 + i * 0.27, D.neus[0] + (8 + (i % 3) * 7) * mb * 0.6, D.neus[1] + (4 + ((i * 7) % 20)) * mb * 0.6);
          if (schoten.some((q) => t > q.t - 0.06 && t < q.t + 0.16)) optellen(c, () => lichtvlek(c, S.x(punt[0]), S.y(punt[1]), 22 * P * mh, "150,215,255", 0.95));
        }
        for (const q of schoten) {
          const f = (t - q.t) / q.d;
          if (f >= 1 && !q.klaar) {
            q.klaar = true;
            // Op het beest ketst alles af.
            if (t > SLAG) w.vonk(S.x(q.X), S.y(q.Y), { n: 9, kleur: ["#BDE9FF", "#FFFFFF"], kracht: 110, leven: 0.5, maat: 1.7 }), w.tekst("0", S.x(q.X), S.y(q.Y - 10 * U), 24, "#BDE9FF");
          }
          if (f < 0 || f >= 1) continue;
          const sx = tussen(q.x, q.X, f), sy = tussen(q.y, q.Y, f), a = Math.atan2(q.Y - q.y, q.X - q.x);
          optellen(c, () => {
            const p = P * mh, ca = Math.cos(a) * mh, sa = Math.sin(a) * mh;
            for (let i = 0; i < 9; i++) lichtvlek(c, S.x(sx - ca * i * 3.6), S.y(sy - sa * i * 3.6), (14 - i * 1.2) * p, i > 4 ? "70,110,255" : "110,200,255", 0.85 - i * 0.085);
            for (let i = 0; i < 4; i++) lichtvlek(c, S.x(sx - ca * i * 2.6), S.y(sy - sa * i * 2.6), (6.6 - i * 1.1) * p, "245,252,255", 1 - i * 0.16);
            lichtvlek(c, S.x(sx), S.y(sy), 20 * p, "190,230,255", 0.9, 1.7 * p), lichtvlek(c, S.x(sx), S.y(sy), 1.7 * p, "190,230,255", 0.9, 16 * p);
          });
        }
        // ---- boven in beeld
        const hud = zacht(t, UIT + 0.4, UIT + 1) * (1 - zacht(t, LEG + 0.6, LEG + 1.2)), bb = Math.round((S.tel ? 84 : 120) * U), balk = (x, v, T, naam, r) => {
          const Y = Math.round(tussen(-24 * ls, 7 * ls, hud)), h5 = 6 * ls;
          S.tekst(naam, r ? x + bb - breed(naam, ls) : x, Y, ls, WI), S.vak(x - ls, Y + 10 * ls, bb + 2 * ls, 8 * ls, ZW), S.vak(x, Y + 11 * ls, bb, h5, K16.grijs[1]);
          for (let i = 0; i < bb * v; i++) S.vak(r ? x + bb - 1 - i : x + i, Y + 11 * ls, 1, h5, T[i % (4 * ls) >= 4 * ls - 1 ? 1 : 3]), S.vak(r ? x + bb - 1 - i : x + i, Y + 11 * ls, 1, ls, T[4]);
        };
        if (hud > 0) balk(8 * ls, t > BRUL + 0.5 ? 0.72 : 1, K16.goud, V("HELD")), balk(B - 8 * ls - bb, klem((t - UIT - 0.6) / 0.8), K16.rood, V("HET BEEST"), true);
        logo(S, "IETS IN HET ZWARTE GAT", t - 0.3, 3.6, S.tel ? 0.1 : 0.035);
        if (t > BRUL && t < BRUL + 1.1 && D) {
          const s = (S.tel ? 2 : 3) * ls, r = V("GROOOAR!");
          S.tekst(r, klem(D.neus[0] - breed(r, s) / 2, 4, B - breed(r, s) - 4) + Math.sin(t * 60) * 2 * U, Math.max(26 * U, D.neus[1] - 62 * mb) + Math.cos(t * 53) * 2 * U, s, ROODJ);
        }
        const bm = D ? [D.neus[0], D.neus[1] - 30 * mb] : [0, 0];
        if (zon) zeg(S, zon.maan ? "BRR! KOUD! KOUD!" : "AU! HEET! HEET!", ...mondH, K16.goud[3], t - OP - 0.1, START - OP - 0.1);
        if (bijWie && t > bijWie.t0) zeg(S, "IK!", ...mondH, K16.goud[3], t - bijWie.t0 + 0.1, 0.9);
        zeg(S, "HO. HO!", ...mondH, K16.goud[3], t - GROM - 0.5, 1.3);
        zeg(S, "?", ...mondH, WI, t - LEG - 0.5, 0.8);
        zeg(S, "WOEF.", ...bm, K16.teal[5], t - LEG - 1, 1.1);
        zeg(S, "O! JIJ WILT SPELEN.", ...mondH, K16.goud[3], t - LEG - 1.6, 1.6);
        zeg(S, "OEPS.", ...mondH, K16.goud[3], t - WIEL - 0.2, 1.3);
        zeg(S, "EH… TECKEL?", ...mondH, K16.goud[3], t - TECKEL, 1.7);
        zeg(S, "BRAAF!", ...mondH, K16.goud[3], t - KLAAR - 0.8, 1.4);
        zeg(S, "WELTERUSTEN.", ...mondH, K16.goud[3], t - WEG - 0.6, 1.5);
        if (t > KLAAR + 0.9 && t < WEG + 0.6) for (let i = 0; i < 4; i++) {
          const u = (t - KLAAR - 0.9 - i * 0.35) / 1.3;
          if (u > 0 && u < 1) S.tekst("♥", bm[0] + (i * 9 - 16 + Math.sin(u * 7 + i) * 4) * mb, bm[1] + 12 * mb - u * 34 * U, (u < 0.7 ? 2 : 1) * ls, K16.roze[3]);
        }
        S.toon();
        veer.teken();
      },
    };
  };

  // ------------------------------------------------------------------ Eindbaas, in 8-bit over je eigen hemel
  // Het pixeldoek, maar dan doorzichtig en op zijn plek in het sterrenbeeld. Alleen wie meespeelt is van blokjes.
  const BAASKL = { paars: ["#F0D8FF", "#C08CFF", "#8450CC", "#4E2C8A", "#28164C"], staal: ["#E8EEFA", "#A8B4D4", "#6C789E", "#434C74", "#23294A"], rood: ["#FFD8C0", "#FF8A5C", "#D8443C", "#8E2436", "#4A1428"], goud: ["#FFFBE0", "#FFD24A", "#D98A1E", "#8A4E0E", "#4A2606"] };
  function baasromp(f, bw, bh) {
    const [k, c] = doekje(bw, bh), bol = (x, y, cx, cy, rx, ry) => {
      const dx = (x - cx) / rx, dy = (y - cy) / ry, e = dx * dx + dy * dy;
      return e > 1 ? null : [dx, dy, Math.sqrt(1 - e)];
    }, licht = ([x, y, z]) => klem(1 - (-x * 0.5 - y * 0.62 + z * 0.62) * 0.95, 0, 1) * 4.2;
    for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) {
      const x = i / f, y = j / f, ys = Math.abs(y - 56), b0 = y < 56 ? -1 : 1;
      let kl = null, v = 0, n;
      if (x > 98 && x < 116 && ys < 26 && ys % 13 > 1.5) (kl = "staal"), (v = Math.abs((ys % 13) - 7) * 0.42 + (x > 111 ? 1.6 : 0.4));
      if (ys > 22 && ys < 50 && x > 74 + (50 - ys) * 0.1 && x < 88 + (ys - 22) * 0.75 && x > 60 + ys * 0.55) (kl = "rood"), (v = 1.6 + (b0 > 0 ? 1.2 : 0) + ((x - ys) % 9 < 1.2 ? 1.4 : 0));
      const ax = x - 42, ay = ys - 30, ad = Math.hypot(ax, ay * 1.05), dikte = tussen(3, 9, klem((x - 6) / 40));
      if (Math.abs(ad - 25) < dikte && ay > -4) (kl = "staal"), (v = 1.5 + ((ad - 25) / dikte) * 1.2 * b0 + ((Math.atan2(ay, ax) * 6) % 1.6 < 0.24 ? 1.8 : 0) + (b0 > 0 ? 0.7 : 0));
      if ((n = bol(x, y, 72, 56, 38, 31))) (kl = "paars"), (v = licht(n) + (Math.abs((x - 72 + ys * ys * 0.012) % 15) < 1 ? 1 : 0));
      if (ys < 3.5 && x > 58 && x < 108) (kl = "goud"), (v = 1.2 + ys * 0.5);
      if ((n = bol(x, y, 40, 56, 25, 24))) (kl = "staal"), (v = licht(n) * 0.95 + (Math.abs(Math.hypot(n[0], n[1]) - 0.86) < 0.03 ? 1 : 0));
      for (const q of [[66, 26], [66, 86]]) if ((n = bol(x, y, ...q, 10, 9))) (kl = "goud"), (v = licht(n));
      if (!kl) continue;
      c.fillStyle = BAASKL[kl][klem(Math.round(v + raster(i, j) * 0.8), 0, 4)];
      c.fillRect(i, j, 1, 1);
    }
    return k;
  }
  const VLIEGTUIG = plaat(["ww..........", "www..hh.....", "RwwwwhbbwW..", "RwwwwwwwwwwR", "RrrrrrrrrrW.", "www.dd......", "ww.........."], { ...P8, W: "#DCE6FF" });
  SCENES.arcade_baas = (w) => {
    const S = Blok8(w), M = Blok8(w), { B, H, zet, stip, tel, b } = S, spat = brokken(S), veer = veren(w), veld = speelveld(w), f = tel ? 0.74 : 1, bw = Math.round(122 * f), bh = Math.round(112 * f), romp = baasromp(f, bw, bh);
    const vast = w.planeten.map((p) => ({
      p, r: p.r / S.P,
      get X() {
        return S.X(p.x);
      },
      get Y() {
        return S.Y(p.y);
      },
    }));
    const bx1 = B - bw + Math.round(10 * f), by = Math.round(klem(H * 0.54 - bh / 2, 22, H)), zonX = veld.heet && S.X(veld.zon.x) < B * 0.3 ? S.X(veld.zon.x + veld.zon.r * 2.3) : 0, hx = Math.max(tel ? 14 : 30, Math.round(zonX)), gat = () => veld.gat && [S.X(veld.gat.x), S.Y(veld.gat.y)], balkB = tel ? 88 : 128, KLEUR = ["#5FD88A", "#FFD24A", "#FF9A2E", "#F0603C", "#FF6FB4", "#B07CFF", "#7F9CFF", "#4FE0D0"], sp = tel ? 8 : 9;
    // Het verloop. Balk na balk, tot hij van het lachen zijn bek te ver openzet.
    const LEEG = [[2.6, 5.2], [6.9, 9.1], [10.1, 11.3]], MAX = Math.max(8, Math.min(20, Math.floor((H - 20) / sp))), STRAAL = [7.7, 11.9], LACH = 14.7, HAP = 16.6, BINNEN = HAP + 1.3, UITBRAAK = BINNEN + 3.9, BOEM = UITBRAAK + 0.3, PRAAT = BOEM + 1.8, JAWEL = PRAAT + 2.2, ZUIG = JAWEL + 1.1, LIFT = veld.gat ? ZUIG + 2.6 : JAWEL + 1.4, SLEEP = LIFT + (veld.gat ? 2.2 : 2.9), DUUR = SLEEP + 4.6;
    const balken = (t) => 1 + (t > 5.9 ? 1 : 0) + (t > 9.6 ? 1 : 0) + Math.floor(klem((t - 11.9) / 1.5) * (MAX - 3));
    // Van binnenuit gaan ze er een voor een aan, steeds sneller.
    const weg = (i) => BINNEN + 0.5 + 3 * (1 - (1 - (MAX - 1 - i) / Math.max(1, MAX - 4)) ** 1.7), over = (i, t) => (i < 3 ? 1 - fase(t, ...LEEG[i]) : 1 - fase(t, weg(i), weg(i) + 0.1));
    let kogels = [], bollen = [], koel = 0, vuur = 2.4, stukken = null, held = { x: hx, y: by + bh / 2 };
    const levens = (t) => 3 - (t > STRAAL[0] + 0.35 ? 1 : 0) - (t > STRAAL[1] + 0.35 ? 1 : 0) + (t > BOEM + 0.8 ? 1 : 0) + (t > BOEM + 1.1 ? 1 : 0);
    const stoel = (t) => {
      // Zonder schip eromheen trekt het zwarte gat ook aan zijn stoel. Tot het vliegtuig hem wegsleept.
      const u = Math.max(0, t - SLEEP - 0.5), G = gat(), dicht = G && Math.hypot(G[0] - bx1 - 40 * f, G[1] - by - 50 * f) < 58 && G[0] > 80, uit = dicht ? glad(klem((t - BOEM - 0.8) / 0.9)) : 0, x = tussen(bx1 + 40 * f, G?.[0] - 62, uit) || bx1 + 40 * f, y = tussen(by + 50 * f, G?.[1] + 24, uit) || by + 50 * f, z = G ? 0.86 * glad(klem((t - ZUIG) / (SLEEP - ZUIG))) ** 1.4 * (1 - glad(klem((u - 0.2) / 1.6))) : 0, d = G ? Math.hypot(G[0] - x, G[1] - y) : 0, k = d > 6 ? z * Math.max(0, 1 - 11 / d) : 0;
      return [tussen(x, G?.[0] ?? x, k) - (u < 1 ? u * u * 14 : 28 * u - 14) * (B / 150), tussen(y, G?.[1] ?? y, k) + Math.sin(t * 2) * 3 - glad(klem(u / 3)) * H * 0.12];
    };
    // Waar het vliegtuig is nadat het eruit knalt: omhoog, een looping tussen je planeten, en dan naar de stoel.
    const los = (t) => {
      const u = t - UITBRAAK, C = [B * 0.42, H * 0.42], R = Math.min(B, H) * 0.24, s = stoel(t), van = [bx1 + 70 * f, by + 24 * f], bij = [s[0] - 36, s[1] - 1];
      if (u < 0.8) return [tussen(van[0], C[0], glad(u / 0.8)), tussen(van[1], C[1] - R, u / 0.8) - Math.sin((u / 0.8) * Math.PI) * H * 0.1];
      if (u < 2.1) {
        const a = -Math.PI / 2 - ((u - 0.8) / 1.3) * TAU;
        return [C[0] + Math.cos(a) * R, C[1] + Math.sin(a) * R];
      }
      const g = glad(klem((u - 2.1) / 1));
      return [tussen(C[0], bij[0], g) - Math.sin(g * Math.PI) * B * 0.14, tussen(C[1] - R, bij[1], g)];
    };
    const toestel = (x, y, hoek, t, gas = 1) => {
      const h = Math.round(hoek / (Math.PI / 8)) * (Math.PI / 8), om = Math.cos(h) < -0.01 ? -1 : 1;
      b.save();
      b.translate(Math.round(x), Math.round(y));
      b.rotate(h);
      b.scale(1, om);
      b.imageSmoothingEnabled = false;
      b.drawImage(VLIEGTUIG, -6, -3);
      for (let i = 0; i < 6 * gas; i++) {
        b.fillStyle = VUURKL[Math.min(6, Math.floor(i / gas))];
        b.fillRect(-7 - i, Math.round((Math.random() - 0.5) * 2), 1, i < 3 * gas ? 2 : 1);
      }
      b.restore();
    };
    const PATS = Array.from({ length: 16 }, (_, i) => ({ t: BINNEN + 0.35 + 3.3 * (1 - (1 - i / 16) ** 1.5), x: 50 + husselen(i, 21) * 52, y: 34 + husselen(i, 22) * 44, r: 6 + husselen(i, 23) * 6 }));
    return {
      duur: DUUR, snel: true,
      teken(t, dt) {
        const beeft = t > BINNEN + 0.4 ? klem((t - BINNEN) / 3.6) * 2.6 : t > HAP && t < HAP + 0.2 ? 2 : 0, bx = tussen(B + 8, bx1, zacht(t, 0.6, 2.4)) + Math.round((Math.random() - 0.5) * beeft), Y = by + Math.sin(t * 1.3) * 5 * (1 - fase(t, LACH - 0.5, LACH + 0.2)) + Math.round((Math.random() - 0.5) * beeft), oog = [bx + 30 * f, Y + 56 * f];
        const mis = [5.2, 9.1].some((q) => t > q && t < q + 0.7), straal = STRAAL.find((q) => t > q - 0.8 && t < q + 0.7), schatert = t > LACH && t < HAP, mond = [oog[0] - 11 * f, Math.round(oog[1] + 16 * f)], open = schatert ? Math.round((11 + Math.abs(Math.sin(t * 11)) * 7) * f) : 0, slikt = t >= HAP, vecht = t < LACH - 0.3;
        if (dt) {
          if (vecht && !mis && t > 2.3) {
            if (t > koel) (koel = t + 0.11), kogels.push({ x: held.x + 7, y: held.y });
            if (t > vuur) {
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
          for (const q of bollen) {
            (q.x += q.vx * dt), (q.y += q.vy * dt);
            // Je echte planeten vangen er ook een paar op.
            const p = vast.find((k) => Math.hypot(k.X - q.x, k.Y - q.y) < k.r + 1.5);
            if (p) (q.weg = true), veer.tik(p.p, q.vx, q.vy, 0.6), spat.erbij(q.x, q.y, 5, ["#FFFFFF", "#FF8AC8"], 40, 0.35);
          }
          bollen = bollen.filter((q) => !q.weg && q.x > -5 && q.y > -5 && q.y < H + 5);
          if (t < LACH + 0.5) {
            // Het vliegtuig zoekt steeds het rustigste plekje op.
            let beste = [1e9, held.y];
            for (let y = 26; y < H - 14; y += 4) {
              let k = Math.abs(y - held.y) * 0.012 + Math.abs(y - oog[1]) * 0.006;
              for (const q of bollen) {
                const u = (hx - q.x) / q.vx;
                if (u > -0.05 && u < 1.6) k += Math.exp(-(((q.y + q.vy * u - y) / 8) ** 2)) * (1.7 - u);
              }
              if (k < beste[0]) beste = [k, y];
            }
            const wil = straal ? oog[1] : t > LACH ? mond[1] + 6 : beste[1];
            held.y += klem(wil - held.y, -dt * 74, dt * 74);
            held.x = hx - zacht(t, LACH + 0.1, LACH + 0.5) * 10;
          }
        }
        S.schoon();
        M.schoon();
        // De balken, achter je planeten langs: er komt geen eind aan. Tot het van binnenuit misgaat.
        const n = balken(t);
        if (t < BOEM) S.tekst(V("EINDBAAS"), B - 5 - breed(V("EINDBAAS")), 5, 1, "#FF6A4A");
        if (t > 1.6) for (let i = 0; i < n; i++) {
          const y = 15 + i * sp + Math.max(0, t - BOEM - (n - i) * 0.03) ** 2 * 260, nieuw = t > 11.9 && t < 13.5 && i === n - 1, v = over(i, t), knal = i > 2 && t > weg(i) - 0.06 && t < weg(i) + 0.1;
          if (y > H) continue;
          M.zet(B - 6 - balkB, y, balkB + 2, 6, nieuw || knal ? "#FFFFFF" : "#0A0618"), M.zet(B - 5 - balkB, y + 1, balkB, 4, "#343A5E");
          const w2 = Math.round(balkB * v * (i ? 1 : zacht(t, 1.6, 2.4)));
          if (w2) M.zet(B - 5 - w2, y + 1, w2, 4, KLEUR[i % 8]), M.zet(B - 5 - w2, y + 1, w2, 1, "#FFFFFF");
        }
        if (t < BOEM) {
          for (const k of [36, 49, 63, 76]) for (let i = 0; i < 9; i++) if (Math.random() < 0.8) zet(bx + 115 * f + i, Y + k * f - 2 + Math.random() * 3, 1, 2, VUURKL[klem(Math.floor(i * 0.7 + Math.random()), 0, 6)]);
          for (const k of [26, 86]) zet(bx + 50 * f, Y + k * f - 2, 12 * f, 4, "#8A4E0E"), zet(bx + 50 * f, Y + k * f - 2, 12 * f, 1, "#FFD24A"), zet(bx + 49 * f, Y + k * f - 3, 2, 6, "#FFE27A");
          b.drawImage(romp, Math.round(bx), Math.round(Y));
          // Van binnenuit: builen in de romp, en licht achter de ramen.
          if (t > BINNEN) {
            for (const Q of [43, 69]) for (let x = 64; x < 98; x += 7) if (Math.random() < 0.5) zet(bx + x * f, Y + Q * f, 2, 2, een(["#FFFFFF", "#FF9A2E", "#F0603C"]));
            for (const [i, q] of PATS.entries()) {
              const u = (t - q.t) / 0.5;
              if (u < 0 || t > BOEM) continue;
              const r = q.r * f * (u < 1 ? Math.sin(klem(u * 1.4) * Math.PI * 0.62) : 0.72), X = bx + q.x * f, Q = Y + q.y * f;
              for (let j = -Math.ceil(r); j <= r; j++) for (let k = -Math.ceil(r); k <= r; k++) {
                const e = (k * k + j * j) / (r * r);
                if (e < 1) stip(X + k, Q + j, BAASKL[q.x < 60 ? "staal" : "paars"][klem(Math.round((1 - (-k * 0.5 - j * 0.62) / r - Math.sqrt(1 - e) * 0.5) * 2 + raster(k & 3, j & 3) * 0.8), 0, 4)]);
              }
              if (u < 0.5) S.poef(X, Q, 9, u * 2, i * 9);
            }
            if (t > UITBRAAK - 1.3) for (let i = 0; i < (t - UITBRAAK + 1.3) * 7; i++) {
              let X = bx + 70 * f, Q = Y + 44 * f, h = (i / 9) * TAU;
              for (let j = 0; j < 8; j++) {
                const x2 = X + Math.cos(h) * 6 * f, y2 = Q + Math.sin(h) * 6 * f;
                if (((x2 - bx) / f - 66) ** 2 / 1500 + ((y2 - Y) / f - 56) ** 2 / 900 > 1) break;
                S.lijn(X, Q, x2, y2, j % 2 ? "#FFE27A" : "#FFFFFF"), (X = x2), (Q = y2), (h += (husselen(i, j) - 0.5) * 1.5);
              }
            }
          }
          const R = Math.round(11 * f), lacht = schatert || [5.9, 9.6, 11.9].some((q) => t > q && t < q + 1.7), laad = straal && t < straal ? 1 - (straal - t) / 0.8 : 0, schrik = t > BINNEN + 0.3, tevreden = slikt && !schrik, hoek = Math.atan2(held.y - oog[1], hx - oog[0]);
          const kx = schrik ? Math.round(Math.cos(t * 9) * 5 * f) : tevreden ? 0 : Math.cos(hoek) * 4 * f, ky = schrik ? Math.round((2 + Math.sin(t * 7) * 3) * f) : tevreden ? 0 : Math.sin(hoek) * 4 * f, dicht = schatert || t % 3.1 < 0.12;
          for (let j = -R - 1; j <= R + 1; j++) for (let i = -R - 1; i <= R + 1; i++) {
            const d = Math.hypot(i, j), e = Math.hypot(i - kx, j - ky);
            if (d > R + 1) continue;
            // Schaterend knijpt hij zijn oog dicht: een boogje.
            const lid = dicht ? !(schatert && Math.abs(j - Math.round((i * i) / (R * 1.6)) + 2) < 1.4 && d < R - 1) : (lacht && j < -R * 0.15) || (tevreden && j < -R * 0.05) || (!schrik && j < -R * 0.62);
            stip(oog[0] + i, oog[1] + j, d > R ? "#23294A" : lid ? (j % 2 ? "#8450CC" : "#6A3FB8") : dicht ? "#0A0618" : e < R * (schrik ? 0.16 : 0.24) ? "#0A0618" : e < R * (schrik ? 0.34 : 0.52) ? (laad ? VUURKL[Math.floor((1 - laad) * 5)] : e < R * 0.36 ? "#FF8A5C" : "#D8443C") : i + j < 0 ? "#FFFFFF" : "#DCE6FF");
          }
          if (schrik) for (let i = 0; i < 3; i++) {
            const u = (t * 1.3 + i / 3) % 1;
            zet(oog[0] + (i - 1) * 9 * f, oog[1] - 15 * f + u * 12, 1, 2, "#A8E4FF");
          }
          // De bek: gewoon een richel met tanden, en van het schateren valt zijn kaak open.
          const mw = Math.round((schatert ? 27 : 22) * f), op = schatert ? open : lacht ? 3 + Math.round(Math.abs(Math.sin(t * 16)) * 4) : schrik ? 4 + Math.round(Math.abs(Math.sin(t * 21)) * 4) : 2, [mx, my] = mond;
          if (op > 7) {
            const ky2 = my + op;
            zet(mx, ky2 - 1, mw + 3, 7, "#23294A"), zet(mx + 1, ky2, mw + 1, 5, "#6C789E"), zet(mx + 1, ky2, mw + 1, 1, "#E8EEFA"), zet(mx + 1, ky2 + 4, mw + 1, 1, "#434C74"), zet(mx + mw, my, 3, op + 1, "#434C74");
            for (let i = 4; i < mw; i += 6) stip(mx + i, ky2 + 2, "#23294A");
          }
          zet(mx, my, mw, op, "#1A0A1E");
          if (op > 9) zet(mx + 5, my + op - 4, mw - 8, 3, "#B0407E"), zet(mx + 6, my + op - 4, mw - 11, 1, "#FF8AC8");
          for (let i = 0; i < mw - 2; i += 4) zet(mx + 1 + i, my, 2, Math.min(op > 7 ? 3 : 2, op), "#FFFFFF"), op > 4 && zet(mx + 3 + i, my + op - 2, 2, 2, "#FFFFFF");
          if (laad) for (let i = 0; i < 14; i++) {
            const h = husselen(i, 3) * TAU, r = (1 - ((t * 2.4 + husselen(i, 4)) % 1)) * 26;
            stip(oog[0] + Math.cos(h) * r, oog[1] + Math.sin(h) * r, i % 2 ? "#FFB03A" : "#FFF3B0");
          }
          if (straal && t >= straal) {
            const w2 = Math.round(6 * Math.sin(klem((t - straal) / 0.7) * Math.PI)) + 1;
            for (const [h, k] of [[w2 + 3, "#D8443C"], [w2, "#FF9A2E"], [Math.max(1, w2 - 3), "#FFFFFF"]]) zet(0, oog[1] - h / 2, oog[0] - R, h, k);
          }
          if (mis) for (let i = 0; i < 4; i++) S.poef(bx + (30 + husselen(i, 5) * 70) * f, Y + (24 + husselen(i, 6) * 62) * f, 13, (t * 1.7 + i * 0.25) % 1, i * 30);
        } else {
          // Uit elkaar: elk stuk valt zijn eigen kant op.
          stukken ??= Array.from({ length: 42 }, (_, i) => ({ i: i % 7, j: Math.floor(i / 7), vx: ((i % 7) - 3) * 16 + (husselen(i, 7) - 0.5) * 60, vy: -34 - husselen(i, 8) * 62, w: (husselen(i, 9) - 0.5) * 7 }));
          const u = t - BOEM, sw = bw / 7, sh = bh / 6;
          for (const q of stukken) {
            // Het zwarte gat ruimt op: alles draait ernaartoe en wordt steeds kleiner.
            const G = gat(), z = G ? klem((u - 0.55 - husselen(q.i, q.j) * 0.5) / 1.5) : 0, g = z ** 1.7, r = (1 - z) * z * 34 * f, h = z * 7 + q.i;
            const x = tussen(bx1 + (q.i + 0.5) * sw + q.vx * u, G?.[0] ?? 0, g) + Math.cos(h) * r, y = tussen(by + (q.j + 0.5) * sh + q.vy * u + (G ? 20 : 58) * u * u, G?.[1] ?? 0, g) + Math.sin(h) * r;
            if (y > H + 30 || z >= 1) continue;
            b.save();
            b.translate(Math.round(x), Math.round(y));
            b.rotate(Math.round((q.w * u) / 0.4) * 0.4);
            b.scale(1 - g * 0.9, 1 - g * 0.9);
            b.imageSmoothingEnabled = false;
            b.drawImage(romp, q.i * sw, q.j * sh, sw, sh, -sw / 2, -sh / 2, sw, sh);
            b.restore();
          }
          for (let i = 0; i < 16; i++) S.poef(bx1 + (4 + husselen(i, 12) * 104) * f, by + (6 + husselen(i, 13) * 98) * f, (22 + husselen(i, 14) * 20) * f, (u - i * 0.09) / 0.85, i * 50);
          // Een ring van blokjes rolt over je hemel. Je planeten deinen mee.
          if (u < 1.5) for (let i = 0; i < 64; i++) {
            const h = (i / 64) * TAU, r = u * B * 0.62;
            zet(bx1 + 62 * f + Math.cos(h) * r, by + 56 * f + Math.sin(h) * r * 0.8, u < 0.7 ? 3 : 2, u < 0.7 ? 3 : 2, u < 0.4 ? "#FFFFFF" : u < 0.9 ? "#FFE27A" : "#F0603C");
          }
          if (u > 0.8) {
            // Wie er al die tijd aan de knoppen zat.
            const [x, y] = stoel(t).map(Math.round), boos = t > PRAAT && t < PRAAT + 2 ? Math.round(Math.sin(t * 30)) : 0, mee = t > SLEEP;
            zet(x - 7, y - 4, 5, 16, "#8E2436"), zet(x - 7, y - 4, 5, 1, "#FF8A5C"), zet(x - 7, y + 8, 18, 5, "#D8443C"), zet(x - 7, y + 8, 18, 1, "#FF8A5C"), zet(x - 5, y + 13, 2, 3, "#6C789E"), zet(x + 7, y + 13, 2, 3, "#6C789E");
            S.plaat(mee && Math.floor(t * 3) % 2 ? POP.juich : POP.kijk, x - 2 + boos, y - 3);
            if (!mee) zet(x + 8 + boos, y + 5, 7, 3, "#434C74"), zet(x + 11 + boos, y + 1 - Math.abs(boos), 1, 4, "#BFC9E6"), zet(x + 10 + boos, y - 1 - Math.abs(boos), 3, 3, "#F0603C");
          }
        }
        if (veld.gat && t > BOEM + 0.6) {
          // Een hap van een heel schip: daar wordt een zwart gat even dik van.
          const u = t - BOEM - 0.6, dik = u < 2 ? Math.sin(klem(u / 2) * Math.PI) * 0.7 : 0, zuigt = zacht(t, ZUIG, ZUIG + 0.6) * (1 - zacht(t, SLEEP + 0.6, SLEEP + 1.4));
          w.duw(veld.gat, { schaal: 1 + dik + zuigt * (0.3 + Math.sin(t * 16) * 0.05), licht: 1 + dik * 0.6 + zuigt * 0.4 });
        }
        for (const p of vast) if (t > BOEM && !p.klap && Math.hypot(p.X - bx1 - 62 * f, p.Y - by - 56 * f) < (t - BOEM) * B * 0.62) (p.klap = true), veer.tik(p.p, p.X - bx1 - 62 * f, p.Y - by - 56 * f, 1.3, false);
        for (const q of kogels) zet(q.x, q.y, 6, 1, "#FFF3B0"), zet(q.x + 5, q.y, 2, 1, "#FFFFFF");
        for (const q of bollen) {
          const w2 = Math.floor(t * 10) % 2;
          zet(q.x - 2, q.y - 1, 5, 3, w2 ? "#FF8AC8" : "#D8449A"), zet(q.x - 1, q.y - 2, 3, 5, w2 ? "#FF8AC8" : "#D8449A"), zet(q.x - 1, q.y - 1, 3, 3, "#FFFFFF");
        }
        // ---- het vliegtuig
        const geraakt = STRAAL.some((q) => t > q + 0.1 && t < q + 1.3);
        if (t < LACH + 0.5) {
          if (!geraakt || Math.floor(t * 14) % 2) toestel(held.x, held.y, 0, t);
        } else if (t < HAP) {
          // Vol gas, recht zijn bek in.
          const u = klem((t - LACH - 0.5) / (HAP - LACH - 0.55)), g = u * u, X = tussen(hx - 10, mond[0] + 16 * f, g), Q = tussen(held.y, mond[1] + open * 0.5, g);
          b.save();
          b.beginPath();
          b.rect(0, 0, mond[0] + 8 * f, H);
          b.clip();
          toestel(X, Q, 0, t, 1.6 + u * 2);
          b.restore();
          for (let i = 0; i < 5; i++) zet(X - 16 - i * 9 - Math.random() * 6, Q + (Math.random() - 0.5) * 9, 5, 1, i % 2 ? "#FFFFFF" : "#7F9CFF");
          held.in = [X, Q];
        } else if (t > UITBRAAK) {
          const mee = t > SLEEP + 0.15, [X, Q] = los(t), [X2, Q2] = los(t + 0.03), stilletjes = t > UITBRAAK + 3.1, h = mee ? Math.PI : stilletjes ? 0 : Math.atan2(Q2 - Q, X2 - X);
          if (mee) {
            // Een sleepkabel. Zo doe je dat.
            const s = stoel(t);
            for (let i = 0; i <= 16; i++) stip(tussen(X + 7, s[0] - 7, i / 16), tussen(Q, s[1] + 4, i / 16) + Math.sin((i / 16) * Math.PI) * (t < SLEEP + 0.6 ? 5 : 1.5), i % 2 ? "#BFC9E6" : "#6C789E");
          }
          toestel(X, Q, h, t, mee ? 2 : 1.3);
          if (t < UITBRAAK + 0.3) S.poef(bx1 + 70 * f, by + 24 * f, 22, (t - UITBRAAK) / 0.32, 4);
          if (t < UITBRAAK + 2.2 && w.om("glans", 0.03)) spat.erbij(X, Q, 1, ["#FFF3B0", "#FFB03A", "#FFFFFF"], 12, 0.6);
        }
        for (let i = 0; i < 3; i++) S.tekst("♥", 5 + i * 8, 5, 1, i < levens(t) ? (levens(t) === 1 && Math.floor(t * 5) % 2 ? "#FFFFFF" : "#FF4A6A") : "#343A5E");
        spat.teken(dt);
        if (t > 0.2 && t < 2.2 && Math.floor(t * 4) % 2 === 0) kop(S, "EINDBAAS", 1, 9, undefined, 0.3);
        // ---- wie wat zegt
        const zegt = [oog[0] + 6, Y - 1], plek = t > UITBRAAK ? los(t) : [held.x + 4, held.y], st = stoel(t);
        praat(S, "HA! TWEEDE BALK!", ...zegt, "#FF8A5C", t - 6, 1.8, true);
        praat(S, "EN EEN DERDE.", ...zegt, "#FF8A5C", t - 9.7, 1.6, true);
        praat(S, "EN NOG EEN PAAR.", ...zegt, "#FF8A5C", t - 12, 2, true);
        praat(S, "SERIEUS?", plek[0], plek[1] - 7, "#A8E4FF", t - 13.5, 1.2, true);
        praat(S, "HA HA HA HA!", ...zegt, "#FF8A5C", t - LACH, HAP - LACH, true);
        praat(S, "!", plek[0], plek[1] - 7, "#FFFFFF", t - LACH - 0.1, 0.5, true);
        praat(S, "HAP. WEG.", ...zegt, "#FF8A5C", t - HAP - 0.15, 1.1, true);
        praat(S, "HOU OP, DAT KIETELT!", ...zegt, "#FF8A5C", t - BINNEN - 0.7, 1.8, true);
        praat(S, "O NEE.", ...zegt, "#FF8A5C", t - UITBRAAK + 0.95, 0.9, true);
        praat(S, "DAT TELT NIET!", st[0] + 3, st[1] - 9, "#5FD88A", t - PRAAT, 2, true);
        praat(S, "JAWEL.", plek[0], plek[1] - 7, "#A8E4FF", t - JAWEL, 1.2, true);
        if (veld.gat) praat(S, "EH… WAAROM SCHUIF IK?", st[0] + 3, st[1] - 9, "#5FD88A", t - ZUIG - 0.3, 2, true);
        praat(S, "LIFT NAAR HUIS?", plek[0], plek[1] - 7, "#A8E4FF", t - LIFT, 1.3, true);
        praat(S, veld.gat ? "GRAAG! GRAAG!" : "…GRAAG.", st[0] + 3, st[1] - 9, "#5FD88A", t - LIFT - 1.3, 1.4, true);
        w.achter(() => M.toon());
        S.toon();
        veer.teken();
      },
    };
  };

  // ------------------------------------------------------------------ De Lasser: een eigen, ruige held
  const ST = { staal: trap("#080B18", "#18213C", "#2E3E66", "#5870A0", "#9DB4DC", "#EAF3FF"), donker: trap("#05060E", "#10142A", "#1E2746", "#384870", "#6680AE", "#B4CAEE"), leer: trap("#100809", "#2A1514", "#4C2A20", "#7A4A32", "#AE7850", "#E6BC88"), goud: trap("#3E1A06", "#7E420E", "#C07A1C", "#F0B434", "#FFE27E", "#FFFBE0"), rood: trap("#26060E", "#5C0F1C", "#A01E28", "#DC4034", "#FF7E58", "#FFD0A8"), wit: trap("#3A4260", "#7C88AC", "#B8C4DE", "#E4ECFA", "#FFFFFF"), amber: trap("#B85A08", "#FF9A1E", "#FFC84A", "#FFF0A0", "#FFFFFF") };
  // Twee stukken bot van s naar h, met de knik aan de kant van k.
  const knik = ([x0, y0], [x1, y1], a, b, k) => {
    const dx = x1 - x0, dy = y1 - y0, d = klem(Math.hypot(dx, dy), 0.01, a + b - 0.01), h = Math.atan2(dy, dx), g = Math.acos(klem((a * a + d * d - b * b) / (2 * a * d), -1, 1));
    return [x0 + Math.cos(h + g * k) * a, y0 + Math.sin(h + g * k) * a];
  };
  // Vaste houdingen. leun: voorover. Benen: [heup, knie] voor en achter. greep: waar zijn hand de lans heeft, vanaf zijn schouder.
  const LASHOUDING = {
    sta: { leun: 0.03, v: [0.24, 0.1], a: [-0.3, 0.12], greep: [7, 11], lans: 0.95, vrij: null },
    klaar: { leun: 0.14, v: [0.62, 0.62], a: [-0.5, 0.36], greep: [7.4, 8.6], lans: 0.06, vrij: null },
    knie: { leun: 0.62, v: [1.42, 1.6], a: [-0.1, 1.62], greep: [-9, 2], lans: 2.5, vrij: [8.4, 17.4], achter: true },
    lucht: { leun: 0.24, v: [1.15, 1.5], a: [-0.35, 1], greep: [5, -4], lans: 0.55, vrij: null },
    las: { leun: 0.6, v: [1.42, 1.6], a: [-0.1, 1.62], greep: [8, 9], lans: -0.62, vrij: null },
  };
  // (X, Y) is waar zijn voeten staan. m: 1 is 56 blokjes hoog.
  function lasser(S, X, Y, t, { hoe = "sta", kant = 1, rot = 0, m = 1, f = 0, lans, mik = null, vuur = 1, wind = 0.35, sjaal = true, kijk = 0, leeg = false } = {}) {
    const ch = Math.cos(rot), sh = Math.sin(rot), Q = ([x, y]) => [X + (x * kant * ch - y * sh) * m, Y + (x * kant * sh + y * ch) * m];
    const PL = (P, T, o = {}) => S.staal(P.map(Q), T, { rand: Math.max(1, 1.5 * m), ...o }), ST2 = (a, b, r1, r2, T, o) => S.lid(...Q(a), ...Q(b), r1 * m, r2 * m, T, o), BL = (p, r, T, o) => S.bal(...Q(p), r * m, T, o);
    const loopt = hoe === "loop", H = loopt ? { leun: 0.4, v: [Math.sin(f) * 1.05 + 0.18, 0.2 + Math.max(0, Math.cos(f)) * 1.5], a: [-Math.sin(f) * 1.05 + 0.18, 0.2 + Math.max(0, -Math.cos(f)) * 1.5], greep: [-9.5, 7], lans: Math.PI + 0.5, vrij: [7 - Math.sin(f) * 4, 8 + Math.sin(f) * 2.4], achter: true } : LASHOUDING[hoe];
    const ad = hoe === "sta" || hoe === "klaar" ? Math.sin(t * 2.4) * 0.4 : 0, been = ([h, k]) => {
      const K = [Math.sin(h) * 12.6, Math.cos(h) * 12.6];
      return [K, [K[0] + Math.sin(h - k) * 11.6, K[1] + Math.cos(h - k) * 11.6], h - k];
    };
    const V1 = been(H.v), A1 = been(H.a), hy = -(Math.max(V1[1][1], A1[1][1], V1[0][1] - 1, A1[0][1] - 1) + 3.4), heup = [0, hy], op = (p) => [p[0], p[1] + hy];
    const cl = Math.cos(H.leun), sl = Math.sin(H.leun), R = ([x, y]) => [x * cl - y * sl, hy + x * sl + y * cl + ad * (y < -4 ? 1 : 0)];
    const sch = R([0.6, -16.2]), sa = R([-2.6, -15.6]), hk = R([1.4 + kijk * 0.6, -23.4 + Math.abs(kijk)]), l = mik ?? lans ?? H.lans, G = [sch[0] + H.greep[0], sch[1] + H.greep[1] + ad], L = (r, z = 0) => [G[0] + Math.cos(l) * r + Math.sin(l) * z, G[1] - Math.sin(l) * r + Math.cos(l) * z];
    const hv = H.achter ? [sch[0] + H.vrij[0], sch[1] + H.vrij[1]] : L(5), ha = H.achter ? G : L(-5);
    // Een been: dijplaat, knieschijf, scheenplaat en een zware laars.
    const teken = ([K, E, hk2], T, T2) => {
      const k = op(K), e = op(E), bot = (a, b) => {
        const dx = b[0] - a[0], dy = b[1] - a[1], q = Math.hypot(dx, dy) || 1;
        return (u, z) => [a[0] + dx * u + (dy / q) * z, a[1] + dy * u - (dx / q) * z];
      }, d = bot(heup, k), s = bot(k, e);
      PL([d(-0.05, -3.4), d(0, 3.8), d(0.96, 3), d(0.96, -2.7)], T2), PL([d(0.08, 0.2), d(0.1, 4.5), d(0.84, 3.9), d(0.9, 0.4)], T);
      PL([s(0, -2.6), s(0, 2.8), s(1, 2.4), s(1, -2.2)], T2), PL([s(0.1, 0.1), s(0.06, 4.4), s(0.8, 3.7), s(0.98, 0.3)], T, { extra: 0.3 });
      PL([s(-0.24, 0.4), s(-0.16, 4.4), s(0.1, 5), s(0.24, 3.4), s(0.16, 0)], ST.goud);
      // De laars staat plat op de grond, of wijst mee als hij springt.
      const vl = hoe === "lucht" || (loopt && e[1] < -5.6) ? hk2 : 0, c = Math.cos(vl), z = Math.sin(vl), B = ([x, y]) => [e[0] + x * c + y * z, e[1] - x * z + y * c];
      PL([B([-3.4, -2.4]), B([2.6, -2.8]), B([7, 0.6]), B([7.2, 3.4]), B([-3.8, 3.4])], T), PL([B([-3.9, 2.2]), B([7.6, 2.2]), B([7.6, 3.6]), B([-3.9, 3.6])], ST.donker);
    };
    // De lans: buis, greep, drie klauwen en een vlam van plasma.
    const staf = () => {
      ST2(L(-17), L(20), 1.15, 1.15, ST.donker), ST2(L(-7), L(7), 1.7, 1.7, ST.leer), ST2(L(-18), L(-15), 2.1, 1.7, ST.goud), ST2(L(14), L(19), 2.3, 2.6, ST.staal), ST2(L(16.4), L(17.2), 2.9, 2.9, ST.goud);
      for (const z of [-2.7, 2.7]) ST2(L(19, z), L(24, z * 0.9), 1.1, 0.6, ST.staal);
    };
    // ---- van achter naar voren: jaspanden, sjaal, gasfles, achterste arm en been
    const flap = (x0, len, br, fz, T) => {
      let p = R([x0, 1]), a = -0.12 - (loopt ? 0.95 : hoe === "lucht" ? 0.8 : 0.16 + wind * 0.4);
      const A = [], C = [];
      for (let i = 0; i <= 5; i++) {
        const w2 = br * (1 + i * 0.09), g = Math.sin(t * (loopt ? 13 : 5) - i * 0.9 + fz) * (0.05 + i * 0.035) * (loopt ? 1.7 : 1);
        A.push([p[0] - (Math.cos(a) * w2) / 2, p[1] + (Math.sin(a) * w2) / 2]), C.push([p[0] + (Math.cos(a) * w2) / 2, p[1] - (Math.sin(a) * w2) / 2]);
        (a += g - 0.03), (p = [p[0] + (Math.sin(a) * len) / 5, p[1] + (Math.cos(a) * len) / 5]);
      }
      for (let i = 0; i < 5; i++) PL([A[i], C[i], C[i + 1], A[i + 1]], T, { rand: 0.9 * m, extra: i % 2 ? -0.1 : 0.1 });
      // Een gerafelde zoom.
      for (const k of [0.2, 0.55, 0.9]) PL([[tussen(A[5][0], C[5][0], k - 0.2), tussen(A[5][1], C[5][1], k - 0.2)], [tussen(A[5][0], C[5][0], k + 0.1), tussen(A[5][1], C[5][1], k + 0.1)], [tussen(A[5][0], C[5][0], k) + Math.sin(a) * 3, tussen(A[5][1], C[5][1], k) + Math.cos(a) * 3]], T);
    };
    flap(-2.4, 23, 8.6, 0, ST.leer.slice(0, 5)), flap(1.6, 20, 6.4, 1.3, ST.leer);
    const nek = R([-1.6, -18.6]);
    if (sjaal) for (const [n, r0, dy] of [[11, 2.3, 0], [8, 1.9, 2.6]]) {
      let p = [nek[0] - 1, nek[1] + dy * 0.6], a = -0.12 - dy * 0.12;
      for (let i = 0; i < n; i++) {
        const v2 = 0.5 + wind + (loopt || hoe === "lucht" ? 0.5 : 0), s = 1.5 + v2 * 0.75;
        a = 0.62 - v2 * 0.62 + Math.sin(t * (6 + v2 * 5) - i * 0.7 + dy) * (0.12 + i * 0.05);
        (p = [p[0] - Math.cos(a) * s, p[1] + Math.sin(a) * s]), BL(p, r0 - i * 0.09, i % 4 > 2 ? ST.wit.slice(0, 4) : ST.rood);
      }
    }
    teken(A1, ST.staal.slice(0, 5), ST.donker);
    // De gasfles op zijn rug, met een kraan en een slang naar de lans.
    ST2(R([-8.6, -3.4]), R([-8.6, -15.4]), 3.4, 3.4, ST.rood), ST2(R([-8.6, -8.4]), R([-8.6, -9.8]), 3.5, 3.5, ST.wit), ST2(R([-8.6, -18.6]), R([-8.6, -20.4]), 1.5, 1.2, ST.goud);
    const eb = knik(sa, ha, 8.6, 8.6, H.achter ? 1 : -1);
    if (!H.achter) ST2(sa, eb, 2.9, 2.5, ST.leer), ST2(eb, ha, 2.7, 2.2, ST.donker), BL(ha, 2.5, ST.leer);
    // ---- romp: jas, borstplaat met een ster, riem met gereedschap
    PL([R([-6.8, -16.6]), R([5.4, -17]), R([6.2, -7]), R([4.8, 1.4]), R([-5.6, 1.4])], ST.leer);
    PL([R([-5.2, -17]), R([5.8, -17]), R([7.6, -11.4]), R([5.4, -5.4]), R([-3.8, -5.4])], ST.staal, { glans: 1 }), PL([R([-3, -6]), R([5.2, -6]), R([4.6, -1.4]), R([-2.6, -1.4])], ST.donker);
    for (const y of [-4.8, -3]) ST2(R([-1.8, y]), R([4.2, y]), 0.5, 0.5, ST.staal.slice(2));
    const st = Q(R([3.6, -11.6])), gl = Math.round(m);
    S.vak(st[0] - gl * 2, st[1], gl * 4 + 1, gl, ST.goud[4]), S.vak(st[0], st[1] - gl * 2, gl, gl * 4 + 1, ST.goud[4]), S.vak(st[0], st[1], gl, gl, WI);
    PL([R([-6, -1.6]), R([5.4, -1.6]), R([5.2, 1.8]), R([-5.8, 1.8])], ST.leer.slice(1)), PL([R([1.4, -2]), R([4.6, -2]), R([4.6, 2.2]), R([1.4, 2.2])], ST.goud), PL([R([-5.4, -0.4]), R([-1.6, -0.4]), R([-1.9, 4.6]), R([-5.2, 4.6])], ST.leer);
    teken(V1, ST.staal, ST.donker);
    if (H.achter) ST2(sa, eb, 2.9, 2.5, ST.leer), ST2(eb, ha, 2.7, 2.2, ST.donker);
    if (!leeg) staf();
    if (H.achter) BL(ha, 2.5, ST.leer);
    // ---- het hoofd: een kraag, de helm en het lasmasker met zijn gloeiende ruitje
    const HD = (x, y) => [hk[0] + x * Math.cos(H.leun * 0.35 + kijk * 0.5) - y * Math.sin(H.leun * 0.35 + kijk * 0.5), hk[1] + x * Math.sin(H.leun * 0.35 + kijk * 0.5) + y * Math.cos(H.leun * 0.35 + kijk * 0.5)];
    PL([R([-6.4, -21.4]), R([-3.4, -22.4]), R([3.4, -17.4]), R([2, -14.6]), R([-6, -15.4])], ST.leer);
    if (sjaal) ST2(R([-3.4, -18.4]), R([4, -17.4]), 2.5, 2.3, ST.rood);
    PL([HD(-5.6, -4.6), HD(-2.6, -7.4), HD(2.4, -7), HD(3.4, 3.4), HD(-1.4, 5.4), HD(-5.4, 2.4)], ST.donker, { glans: 0.6 });
    PL([HD(-0.6, -8.2), HD(4.4, -6.4), HD(7.6, -0.4), HD(6.2, 6.4), HD(2.2, 7.4), HD(-0.8, 3.4)], ST.staal, { glans: 1 });
    // Een stalen kam, een scharnier, en in een zwart kader het gloeiende ruitje.
    PL([HD(-4.4, -6.6), HD(-1.6, -10), HD(3.6, -8.4), HD(1.6, -6.4)], ST.donker), BL(HD(-1.4, 0.8), 1.9, ST.goud);
    S.veelhoek([HD(1.2, -4.9), HD(6.7, -3.3), HD(8, 1.9), HD(1.6, 1.7)].map(Q), ST.donker[0]);
    const R1 = [HD(2.2, -3.5), HD(6, -2.3), HD(6.8, 0.6), HD(2.6, 0.4)];
    S.veelhoek(R1.map(Q), ST.amber[Math.floor(t * 9) % 11 ? 1 : 2]);
    for (const [a, b, c2] of [[0.2, 0.75, 2], [0.5, 0.8, 4]]) S.lijn(...Q([tussen(R1[0][0], R1[1][0], a), tussen(R1[0][1], R1[1][1], a) + 1]), ...Q([tussen(R1[0][0], R1[1][0], b), tussen(R1[0][1], R1[1][1], b) + 1]), ST.amber[c2]);
    for (const y of [3.4, 5]) S.lijn(...Q(HD(3.6, y)), ...Q(HD(6, y - 0.4)), ST.donker[0]);
    // ---- voorste arm en de grote schouderplaat, met een bliksem erop
    const ev = knik(sch, hv, 8.8, 8.8, -1);
    ST2(sch, ev, 3, 2.6, ST.leer), ST2(ev, hv, 2.8, 2.3, ST.donker);
    const o = [hv[0] - ev[0], hv[1] - ev[1]], ol = Math.hypot(...o) || 1, U = (u, z) => [ev[0] + o[0] * u + (o[1] / ol) * z, ev[1] + o[1] * u - (o[0] / ol) * z];
    PL([U(0, -2.8), U(0.04, 3.4), U(0.84, 2.8), U(0.84, -2.6)], ST.staal), ST2(U(0.8, -2), U(0.8, 2), 0.9, 0.9, ST.goud), BL(hv, 2.7, ST.leer);
    const sp = (x, y) => [sch[0] + x, sch[1] + y];
    PL([sp(-6.4, 1.4), sp(-4.6, 4.8), sp(3.8, 5.2), sp(6, 2)], ST.donker), PL([sp(-6.8, 0.6), sp(-4.8, -4.6), sp(1.4, -6), sp(6.6, -2.2), sp(6.4, 2.6), sp(0, 3.4)], ST.staal, { glans: 1.2 });
    PL([sp(-7.4, 1.2), sp(-7, -0.4), sp(6.8, 1.6), sp(6.4, 3.2), sp(0, 4.2)], ST.goud);
    const bl = (x, y) => Q(sp(x, y));
    S.lijn(...bl(1.4, -4.2), ...bl(-0.8, -1.6), ST.goud[4], gl), S.lijn(...bl(-0.8, -1.6), ...bl(1.2, -1.6), ST.goud[4], gl), S.lijn(...bl(1.2, -1.6), ...bl(-0.6, 1), ST.goud[5], gl);
    S.omlijn(X - 62 * m, Y - 66 * m, X + 62 * m, Y + (rot ? 56 : 6) * m);
    // Wat licht geeft, komt er als laatste overheen.
    const c = S.w.c, P = S.P, rt = Q([(R1[0][0] + R1[2][0]) / 2, (R1[0][1] + R1[2][1]) / 2]), pt = Q(L(25.5));
    optellen(c, () => {
      lichtvlek(c, S.x(rt[0]), S.y(rt[1]), 13 * P * m, "255,170,50", 0.75);
      if (vuur && !leeg) {
        const k = vuur * (0.85 + 0.15 * Math.sin(t * 47));
        lichtvlek(c, S.x(pt[0]), S.y(pt[1]), 26 * P * m * k, "60,150,255", 0.8), lichtvlek(c, S.x(pt[0]), S.y(pt[1]), 9 * P * m * k, "230,246,255", 1), lichtvlek(c, S.x(pt[0]), S.y(pt[1]), 34 * P * m * k, "120,200,255", 0.7, 1.6 * P * m);
      }
    });
    return { punt: pt, mond: Q([hk[0] + 4, hk[1] - 12]), nek: Q(nek), hand: Q(hv), hoofd: Q(hk) };
  }

  // ------------------------------------------------------------------ Het monster: een gepantserde duizendpoot met vuur tussen zijn platen
  const PANTSER = trap("#07050C", "#1B1224", "#38223A", "#643C54", "#A06A74", "#F0C4AC"), LAVA = trap("#3A0A08", "#8E1E0A", "#E85414", "#FFA830", "#FFE680", "#FFFFFF");
  // Eén lid. (X, Y) is het midden, a de richting van zijn kop, r zijn halve breedte. laag 0: poten en vuur, laag 1: de platen.
  function lid16(S, X, Y, a, r, i, t, { laag = 1, heet = 0, sok = null, gaat = 1 } = {}) {
    const ca = Math.cos(a), sa = Math.sin(a), Q = (u, z) => [X + (ca * u - sa * z) * r, Y + (sa * u + ca * z) * r], T = heet > 0.3 ? PANTSER.map((q, j) => (j < 4 && heet > j * 0.25 ? LAVA[j] : q)) : PANTSER;
    if (!laag) for (const z of [-1, 1]) {
      const w = Math.sin(t * 9 * gaat - i * 0.95 + (z > 0 ? Math.PI : 0)) * 0.42, h = Q(0.1, 0.8 * z), k = Q(0.42 + w * 0.7, 1.72 * z), e = Q(-0.12 + w * 1.5, 2.6 * z);
      S.lid(...h, ...k, r * 0.24, r * 0.17, T.slice(0, 5)), S.lid(...k, ...e, r * 0.18, r * 0.09, T.slice(0, 5));
      if (sok?.(i, z) ?? true) {
        // Van ver af lijken het gloeiende punten.
        const m = [tussen(k[0], e[0], 0.42), tussen(k[1], e[1], 0.42)];
        S.lid(...m, ...e, r * 0.2, r * 0.15, ST.rood), S.lid(...[0.56, 0.62].flatMap((f) => [tussen(k[0], e[0], f), tussen(k[1], e[1], f)]), r * 0.2, r * 0.2, ST.wit);
      }
    }
    if (!laag) return S.lid(...Q(-0.72, 0), ...Q(0.3, 0), r * 0.58, r * 0.66, heet > 0.3 ? LAVA.slice(2) : LAVA.slice(0, 5), { extra: -0.2 });
    for (const z of [-1, 1]) S.staal([Q(-0.34, 0.86 * z), Q(0.2, 0.98 * z), Q(-0.98, 1.62 * z)], T, { rand: 1.2 });
    for (const z of [-1, 1]) S.staal([Q(-0.6, 0.98 * z), Q(0.2, 1.08 * z), Q(0.76, 0.64 * z), Q(0.94, 0), Q(-0.4, 0)], T, { rand: Math.max(1.2, r * 0.17), glans: 0.8 });
    // Een kam in het midden en een paar barsten waar het vuur doorheen schijnt.
    S.staal([Q(-0.5, 0.2), Q(-0.5, -0.2), Q(0.72, 0)], T, { extra: 1.2, rand: 1 });
    if (r > 9) for (const z of [-1, 1]) S.lijn(...Q(-0.2, 0.46 * z), ...Q(0.34, 0.6 * z), LAVA[3 + (Math.sin(t * 6 + i * 2) > 0.2 ? 1 : 0)], 1);
  }
  // Hetzelfde lid, maar dan gestempeld: er lopen er dertig rond. De hoek en de stand van de poten gaan in kleine stapjes.
  function lidstempel(S, X, Y, a, r, i, t, { laag = 1, heet = 0, bloot = 0, gaat = 1 } = {}) {
    const H = 64, h = ((Math.round((a / TAU) * H) % H) + H) % H, R2 = Math.max(2, Math.round(r * 2) / 2), F = 14, f = laag ? 0 : ((Math.round(((t * 9 * gaat - i * 0.95) / TAU) * F) % F) + F) % F, l = Math.round(Math.atan2(S.licht[1], S.licht[0]) * 5), g = Math.round(heet * 4) / 4;
    S.stempel(`${laag}|${h}|${R2}|${f}|${l}|${g}|${bloot}`, R2 * 6.4, X, Y, (D, m) => {
      lid16(D, m, m, (h / H) * TAU, R2, 0, ((f / F) * TAU) / 9, { laag, heet: g, sok: (_, z) => z !== bloot });
      D.omlijn(0, 0, m * 2, m * 2);
    });
  }
  // De kop: horens, zes ogen, een oven van een bek en twee grijpkaken. bek: 0 = dicht, 1 = wijd open.
  function kop1000(S, X, Y, a, r, t, { bek = 0.2, oog = 1, blij = 0 } = {}) {
    const ca = Math.cos(a), sa = Math.sin(a), Q = (u, z) => [X + (ca * u - sa * z) * r, Y + (sa * u + ca * z) * r], T = PANTSER, c = S.w.c, P = S.P;
    // Voelsprieten.
    for (const z of [-1, 1]) {
      let p = Q(0.9, 0.5 * z), h = a + z * (0.55 + Math.sin(t * 2.3 + z) * 0.12);
      for (let i = 0; i < 13; i++) {
        const q = [p[0] + Math.cos(h) * r * 0.3, p[1] + Math.sin(h) * r * 0.3];
        S.lid(...p, ...q, Math.max(0.7, r * (0.1 - i * 0.006)), Math.max(0.6, r * (0.09 - i * 0.006)), i % 3 === 2 ? LAVA.slice(1, 5) : T.slice(1));
        (p = q), (h += z * (0.05 + Math.sin(t * 5 - i * 0.6) * 0.07));
      }
    }
    for (const [z, l] of [[0.95, 1.7], [-0.95, 1.7], [0.52, 2.3], [-0.52, 2.3], [0, 2.7]]) S.staal([Q(-0.3, z * 0.9 - 0.22), Q(-0.3, z * 0.9 + 0.22), Q(-l, z * 1.35)], T, { rand: 1.3, extra: 0.4 });
    // De bek: een oven, met binnenkaken.
    if (bek > 0.05) S.bal(...Q(1.02 + bek * 0.16, 0), r * (0.34 + bek * 0.2), LAVA.slice(0, 5), { extra: Math.sin(t * 13) * 0.5 });
    for (const z of [-1, 1]) S.staal([Q(-0.72, 1.06 * z), Q(0.4, 1.16 * z), Q(1.22, 0.76 * z), Q(1.56, (0.12 + bek * 0.34) * z), Q(1.1, bek * 0.3 * z), Q(-0.6, 0)], T, { rand: Math.max(1.4, r * 0.15), glans: 1 });
    for (const z of [-1, 1]) S.staal([Q(0.05, 1.24 * z), Q(1.16, 0.86 * z), Q(1.44, 0.42 * z), Q(0.86, 0.4 * z)], T, { rand: 1.3, extra: 0.9 });
    for (let i = 0; i < 4; i++) for (const z of [-1, 1]) S.staal([Q(1.1 + i * 0.1, (0.1 + bek * 0.36 + i * 0.02) * z), Q(1.24 + i * 0.1, (0.1 + bek * 0.36) * z), Q(1.26 + i * 0.12, (0.02 + bek * 0.14) * z)], ST.wit, { rand: 0.6 });
    // De grijpkaken.
    for (const z of [-1, 1]) {
      const o = 0.35 + bek * 0.95, p = [Q(1.1, 0.86 * z), Q(1.85, (0.86 + o * 0.62) * z), Q(2.5, (0.62 + o * 0.42) * z), Q(2.95, (0.1 + o * 0.24) * z)];
      S.lid(...p[0], ...p[1], r * 0.3, r * 0.27, T, { extra: 0.4 }), S.lid(...p[1], ...p[2], r * 0.27, r * 0.19, T, { extra: 0.4 }), S.lid(...p[2], ...p[3], r * 0.18, r * 0.04, ST.wit.slice(0, 4));
      for (const f of [0.25, 0.62, 0.95]) {
        const x = tussen(1.75, 2.5, f), y = tussen(0.8 + o * 0.5, 0.52 + o * 0.36, f);
        S.staal([Q(x - 0.12, y * z), Q(x + 0.12, y * z), Q(x + 0.04, (y - 0.3) * z)], ST.wit.slice(0, 4), { rand: 0.7 });
      }
    }
    // Ogen: spleetjes van vuur. Is hij tevreden, dan zijn het boogjes.
    const O = [];
    for (const [u, z0, k] of [[0.98, 0.62, 0.17], [0.62, 0.84, 0.15], [0.26, 0.98, 0.12]]) for (const z of [-1, 1]) {
      const q = Q(u, z0 * z);
      S.bal(...q, r * (k + 0.07), [T[0]]);
      if (blij) S.lijn(...Q(u - k, (z0 - 0.02) * z), ...Q(u, (z0 + k) * z), LAVA[4], Math.max(1, Math.round(r * 0.06))), S.lijn(...Q(u, (z0 + k) * z), ...Q(u + k, (z0 - 0.02) * z), LAVA[4], Math.max(1, Math.round(r * 0.06)));
      else if (oog > 0.1) S.bal(...q, r * k, LAVA.slice(2), { ry: r * k * (0.45 + oog * 0.55), hoek: a + z * 0.4, extra: 0.8 });
      O.push(q);
    }
    S.omlijn(X - r * 5.4, Y - r * 5.4, X + r * 5.4, Y + r * 5.4);
    optellen(c, () => {
      for (const q of O) lichtvlek(c, S.x(q[0]), S.y(q[1]), r * 0.62 * P, "255,150,40", 0.55 * oog);
      const m = Q(1.5, 0);
      if (bek > 0.1) lichtvlek(c, S.x(m[0]), S.y(m[1]), r * (1.2 + bek * 1.4) * P, "255,110,30", 0.5 + bek * 0.3);
    });
    return { bek: Q(1.9, 0), boven: Q(0.4, 0) };
  }

  // ------------------------------------------------------------------ Nevelridders: een harnas met niets erin dan gas uit je eigen nevel
  function nevelridder(S, X, Y, t, { kant = 1, m = 1, T, hak = 0, weg = 0 } = {}) {
    const Q = ([x, y]) => [X + x * kant * m, Y + y * m], PL = (P, K, o = {}) => S.staal(P.map(Q), K, { rand: Math.max(1, 1.4 * m), ...o }), GS = (x, y, r, z, k = T) => S.bal(...Q([x, y]), r * m * (1 - weg * 0.4), k, { ruw: 0.5, zaad: z }), c = S.w.c, P = S.P, H = [T[0], ...ST.donker.slice(1, 4), T[T.length - 1], WI], uit = (x, y) => [x + (x * 1.6 + 6) * weg, y + (y + 24) * 1.4 * weg - weg * 12];
    // Een staart van gas.
    for (let i = 8; i >= 0; i--) {
      const f = i / 8;
      GS(-3 - i * 2.2 + Math.sin(t * 4 - i * 0.7) * i * 0.8, -14 + i * 2.9, 9 * (1 - f * 0.7) * (0.8 + 0.2 * Math.sin(t * 6 + i * 2)), i + Math.floor(t * 9) * 0.2, T.slice(0, i > 4 ? 5 : 4));
    }
    const slag = tussen(-2.3, 0.75, glad(hak)), sch = [3, -25], hand = [sch[0] + Math.cos(slag) * 12, sch[1] + Math.sin(slag) * 12];
    GS(-1, -21, 8.4, 3, T.slice(0, 4)), PL([uit(-13, -26), uit(-8, -32.6), uit(-1, -29.6), uit(-3, -21.6), uit(-10.6, -20)], H), PL([uit(-12, -30), uit(-8, -32.6), uit(-17, -38)], H, { extra: 0.6 });
    PL([uit(-5.4, -27), uit(6, -28), uit(7.6, -20.4), uit(2.6, -13.6), uit(-4, -15)], H, { glans: 1 });
    for (const y of [-19.6, -17]) S.lijn(...Q(uit(-2.6, y)), ...Q(uit(5.4, y - 0.8)), T[4]);
    // De helm, met horens en alleen twee lichtjes erin.
    GS(0.6, -34.4, 6.6, 7, T.slice(0, 3));
    PL([uit(-3.4, -36), uit(-1, -40), uit(-14, -47)], H), PL([uit(-0.6, -39.6), uit(3, -41), uit(-6.4, -53)], H, { extra: 0.5 });
    PL([uit(-4.6, -38), uit(1.6, -42), uit(6.6, -38.4), uit(3.6, -35.4), uit(-4, -33.4)], H, { glans: 1 }), PL([uit(0.8, -32), uit(7.4, -34), uit(5.6, -27), uit(1.6, -27.4)], H);
    S.lid(...Q(sch), ...Q(hand), 3 * m, 2 * m, T.slice(0, 5), { ruw: 0.3 });
    const u2 = [tussen(sch[0], hand[0], 0.5), tussen(sch[1], hand[1], 0.5)];
    PL([[u2[0] - 3, u2[1] - 3], [u2[0] + 2.6, u2[1] - 3.4], [hand[0] + 2.6, hand[1] + 1], [hand[0] - 1.4, hand[1] + 3.2]], H), PL([uit(-2.4, -27.4), uit(3, -33.4), uit(11.6, -30), uit(11, -22.4), uit(1.4, -20.6)], H, { glans: 1.2 }), PL([uit(8, -32), uit(11.6, -29.4), uit(17, -38)], H, { extra: 0.6 });
    S.omlijn(X - 40 * m, Y - 58 * m, X + 40 * m, Y + 18 * m);
    // Een sikkel van licht.
    optellen(c, () => {
      const [r, g, b] = [T[T.length - 1] & 255, (T[T.length - 1] >> 8) & 255, (T[T.length - 1] >> 16) & 255], kl = `${r},${g},${b}`, a = (1 - weg) * 0.95;
      for (let i = 0; i < 21; i++) {
        const f = i / 20, h = slag - 0.5 + f * 1.9, R = 24 + Math.sin(f * Math.PI) * 7, q = Q([hand[0] + Math.cos(h) * R - Math.cos(slag + 0.45) * 14, hand[1] + Math.sin(h) * R - Math.sin(slag + 0.45) * 14]), d = Math.sin(f * Math.PI);
        lichtvlek(c, S.x(q[0]), S.y(q[1]), (2 + d * 6.4) * P * m, kl, a * 0.7), lichtvlek(c, S.x(q[0]), S.y(q[1]), (0.8 + d * 2) * P * m, "255,255,255", a);
      }
      for (const x of [3, 6]) {
        const q = Q(uit(x, -35.6 + (x - 3) * 0.12));
        lichtvlek(c, S.x(q[0]), S.y(q[1]), 6 * P * m, kl, 0.9), lichtvlek(c, S.x(q[0]), S.y(q[1]), 1.9 * P * m, "255,255,255", 1);
      }
    });
  }
  // Vijf tinten uit de kleur van een nevel.
  const nevelkleur = (p) => {
    const [l, k, d] = (p?.tint || ["#F0D0FF", "#A060E0", "#2A1050"]).map(rgbVan);
    return [mengrgb(d, [4, 4, 16], 0.5), d, mengrgb(d, k, 0.5), k, mengrgb(k, l, 0.6), l].map((q) => kl16(...q));
  };

  // Een grote poot die naar voren komt, met een blote voet eraan. f: hoe ver de sok eroverheen zit.
  const ROZE = trap("#7E2A3C", "#C45A64", "#F09A94", "#FFC8BC", "#FFEDE4");
  function blotevoet(S, X0, Y0, X, Y, t, m, kant, f) {
    const K = knik([X0, Y0], [X, Y], Math.hypot(X - X0, Y - Y0) * 0.56, Math.hypot(X - X0, Y - Y0) * 0.56, kant), Q = (x, y) => [X + x * kant * m, Y + y * m];
    S.lid(X0, Y0, ...K, 4.6 * m, 3.6 * m, PANTSER.slice(0, 5)), S.lid(...K, ...Q(1, -3), 3.6 * m, 2.6 * m, PANTSER.slice(0, 5));
    // Hiel, wreef en vijf tenen die wiebelen. Het tocht daar.
    S.lid(...Q(1.4, 0), ...Q(-7, 3.4), 3.4 * m, 3 * m, ROZE), S.bal(...Q(2.6, 3), 3 * m, ROZE);
    for (let i = 0; i < 5; i++) S.bal(...Q(-9.4 - (i < 2 ? 1.2 - i : 0) * 0.9 + i * 0.5, 5.4 - i * 2.1 + Math.sin(t * 11 - i * 1.1) * 0.9), (1.9 - i * 0.16) * m, ROZE);
    if (f > 0) {
      // De sok gaat er van de tenen af overheen.
      const n = 14;
      for (let i = 0; i < n * f; i++) {
        const u = i / n, x = tussen(-9.6, 2.4, Math.min(1, u * 1.5)), y = u < 0.66 ? tussen(3.4, 0.6, u * 1.5) : tussen(0.6, -8, (u - 0.66) * 3);
        S.bal(...Q(x, y), (u < 0.12 ? 3 : 4) * m, i % 5 > 2 ? ST.wit.slice(0, 4) : ST.rood, { ry: (u < 0.66 ? 4.3 : 3.4) * m });
      }
    }
    S.omlijn(Math.min(X0, X) - 20 * m, Math.min(Y0, Y) - 20 * m, Math.max(X0, X) + 20 * m, Math.max(Y0, Y) + 20 * m);
  }

  // Een held die lijnen last, drie ridders uit je eigen nevels, en iets heel groots uit het zwarte gat.
  SCENES.arcade_lasser = (w) => {
    const veld = speelveld(w), { gat } = veld;
    if (!gat || w.planeten.length < 2) return null;
    const S = Laag(w, 610), A = Laag(w, 610), { B, H, ls, P } = S, veer = veren(w), cam = w.camera().z || 1, z0 = w.zicht, mh = Math.max(86, 46 / cam) / (56 * P), lang = 56 * mh * P, rk = Math.max(20, 11 / cam), puf = pufjes(S);
    // Waar het gebeurt: een planeet met ruimte eromheen, en twee om tussendoor heen te springen.
    const ruim = (p) => Math.min(p.x - z0.x0, z0.x1 - p.x, p.y - z0.y0 - lang * 0.9, z0.y1 - p.y) - Math.abs(p.x - (z0.x0 + z0.x1) / 2) * 0.08;
    const L = [...w.planeten].sort((a, b) => a.x - b.x), eerst = L.filter((p) => p.y - p.r - z0.y0 > lang * 1.12)[0] || L[0], thuis = L.filter((p) => p !== eerst).sort((a, b) => ruim(b) - ruim(a))[0];
    const afst = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), rest = L.filter((p) => p !== thuis && p.y - z0.y0 > lang * 0.8).sort((a, b) => afst(a, thuis) - afst(b, thuis)), q1 = rest.find((p) => p.x > thuis.x + 40) || rest[0] || eerst, q2 = rest.find((p) => p.x < thuis.x - 40 && p !== q1) || rest.find((p) => p !== q1) || eerst;
    const R = veld.weg(eerst, thuis, (p) => p === gat || p === veld.zon) || [[eerst, -1], [thuis, -1]], weglang = R.slice(1).reduce((n, [p], i) => n + afst(p, R[i][0]), 0);
    // De tijden.
    const VAL = 0.5, LAND = 1.1, OP = 2.1, RID = 2.2, START = 3.2, route = loper(w, R, { t0: START, v: Math.max(190, weglang / 4.4), hoog: lang * 0.5, rust: 0.22, zwaar: 1.2 });
    const AAN = Math.max(route.eind, START + 1.5), GROM = AAN + 0.3, UIT = GROM + 1.2, S1 = UIT + 2, S2 = S1 + 1.8, S3 = S2 + 1.8, KN = S3 + 0.8, KR = S3 + 1.15, VAST = KR + 2.6, STIL = VAST + 0.5, SOK = STIL + 1.5, KIJK = SOK + 1.8, VOET = KIJK + 1.1, GEEF = VOET + 2.6, WARM = GEEF + 0.9, WEG = WARM + 1.6, GAT2 = WEG + 2.6, LAS = WEG + 2.9, HEEL = LAS + 2.3, EIND = HEEL + 3.6;
    // De lijn die straks knapt: aan zijn eigen planeet, het liefst schuin omhoog.
    const vastaan = w.lijnen.filter(([a, b]) => (a === thuis || b === thuis) && afst(a, b) > thuis.r + lang * 0.72), draad = vastaan.sort((m, n) => hoogte(n) - hoogte(m))[0];
    function hoogte([a, b]) {
      const o = a === thuis ? b : a, d = afst(o, thuis) || 1;
      return Math.abs(o.x - thuis.x) / d - Math.abs((thuis.y - o.y) / d - 0.4) * 0.8;
    }
    const breuk = () => {
      const o = draad[0] === thuis ? draad[1] : draad[0], d = afst(o, thuis) || 1, u = (thuis.r + lang * 0.5) / d;
      return [tussen(thuis.x, o.x, u), tussen(thuis.y, o.y, u), Math.sign(o.x - thuis.x) || 1, o];
    };
    const N = 30, STAP = rk * 1.36, RX = lang * 1.28, RY = lang * 0.5, kantK = thuis.x + RX + rk * 3.4 < z0.x1 || thuis.x - RX - rk * 3.4 < z0.x0 ? 1 : -1;
    // ---- het pad van de kop
    let pad = null;
    const maakpad = () => {
      const T = thuis, G = gat, b = draad ? breuk() : [T.x - 60, T.y - 40, -1], top = (p) => [p.x, p.y - p.r - lang * 0.34], c0 = T.y + lang * 0.24, c1 = T.y - T.r - lang * 0.42;
      const a0 = Math.atan2((b[1] - c0) / RY, (b[0] - T.x) / RX), aE = kantK > 0 ? 0 : Math.PI, zwaai = ((((aE - a0) % TAU) + TAU) % TAU) + TAU;
      const om = (f) => [T.x + Math.cos(a0 + f * zwaai) * RX, tussen(c0, c1, f) + Math.sin(a0 + f * zwaai) * RY], dx = T.x - G.x, dy = T.y - G.y, d = Math.hypot(dx, dy) || 1, zij = (p, q, u, m) => [tussen(p[0], q[0], u) - ((q[1] - p[1]) / (Math.hypot(q[0] - p[0], q[1] - p[1]) || 1)) * m, tussen(p[1], q[1], u) + ((q[0] - p[0]) / (Math.hypot(q[0] - p[0], q[1] - p[1]) || 1)) * m];
      const p1 = [G.x, G.y], K = [[UIT, ...p1], [UIT + 0.75, ...zij(p1, top(T), 0.3, d * 0.42)], [UIT + 1.4, ...zij(p1, top(T), 0.75, -d * 0.36)], [S1 + 0.14, ...top(T)], [S1 + 0.8, T.x + (dx / d) * lang * 1.5, T.y + lang * 0.9], [S2 + 0.14, ...top(q1)], [S2 + 0.8, ...zij(top(q1), top(q2), 0.4, -lang * 1.6)], [S3 + 0.14, ...top(q2)], [KN, b[0], b[1]], [KR, ...om(0.02)]];
      const F = [T.x + kantK * lang * 0.98, T.y - T.r - lang * 0.62], een2 = bocht(K), twee = bocht([[WEG, ...F], [WEG + 0.7, F[0] + kantK * lang * 0.7, F[1] - lang * 0.7], [WEG + 1.4, tussen(F[0], G.x, 0.6), tussen(F[1], G.y, 0.6) - lang * 0.4], [GAT2 - 0.35, G.x, G.y]]);
      pad = {
        F, a0, zwaai,
        waar: (t) => (t < KR ? een2(t) : t < VAST ? om(tussen(0.02, 1, (t - KR) / (VAST - KR))) : t < WEG ? om(1).map((q, i) => tussen(q, F[i], glad(klem((t - VAST) / 0.6)))) : twee(t)),
        // Achter je planeten langs, of ervoor?
        achter: (t) => (t < KR ? [S1, S2, S3].some((s) => t > s + 0.3 && t < s + 0.72) : t < VAST ? Math.sin(a0 + ((t - KR) / (VAST - KR)) * zwaai) < 0 : false),
      };
    };
    // ---- de ridders
    const bron = w.nevels.length ? w.nevels : [gat], slagen = [0.2, 0.5, 0.8].map((f) => tussen(START + 0.3, AAN - 0.2, f)), ridders = slagen.map((T, i) => ({ T, n: bron[i % bron.length], KL: nevelkleur(bron[i % bron.length].soort === "nevel" ? bron[i % bron.length] : null), van: RID + i * 0.3, z: i % 2 ? 1 : -1 }));
    const schoten = [], gehad = new Set(), eens = (k, t0, t, doe) => t >= t0 && !gehad.has(k) && (gehad.add(k), doe());
    // De held, in de maten van het sterrenbeeld.
    const boog = (a, b, t, t0, t1) => {
      const f = klem((t - t0) / (t1 - t0));
      return { x: tussen(a.x, b.x, f), y: tussen(a.y - a.r, b.y - b.r, f) - Math.sin(f * Math.PI) * lang * 0.9, rot: f * TAU * (b.x < a.x ? -1 : 1), kant: b.x < a.x ? -1 : 1, hoe: "lucht" };
    };
    const staat = (p, t, t0, t1 = 1e9) => {
      const d = inzak(t - t0, t - t1) * 1.3;
      return w.duw(p, { dy: d }), { x: p.x, y: p.y - p.r + d, rot: 0 };
    };
    const held = (t) => {
      if (t < VAL) return null;
      if (t < LAND) return { x: eerst.x - (1 - (t - VAL) / (LAND - VAL)) * 130, y: tussen(z0.y0 - 90, eerst.y - eerst.r, (t - VAL) / (LAND - VAL)), rot: 0.5 * (1 - (t - VAL) / (LAND - VAL)), kant: 1, hoe: "lucht", komeet: true };
      if (t < START) return { ...staat(eerst, t, LAND), kant: 1, hoe: t < OP ? "knie" : "sta" };
      if (t < AAN) return route.tik(t);
      for (const [a, b, s] of [[thuis, q1, S1], [q1, q2, S2], [q2, thuis, S3]]) if (t > s - 0.12 && t < s + 0.5) return staat(a, t, s - 2, s - 0.12), staat(b, t, 1e9), boog(a, b, t, s - 0.12, s + 0.5);
      const [p, sinds] = t < S1 ? [thuis, AAN - 1] : t < S2 ? [q1, S1 + 0.5] : t < S3 ? [q2, S2 + 0.5] : [thuis, S3 + 0.5], K = pad.waar(t);
      return { ...staat(p, t, sinds), kant: t > LAS - 0.5 && draad ? breuk()[2] : t > VOET + 0.4 && t < WARM + 0.3 ? -kantK : t > VAST ? kantK : K[0] < p.x ? -1 : 1, hoe: "klaar" };
    };
    return {
      duur: EIND, snel: true,
      teken(t, dt) {
        const c = w.c;
        S.schoon(), A.schoon();
        S.licht = A.licht = w.naarZon((z0.x0 + z0.x1) / 2, (z0.y0 + z0.y1) / 2).map((q) => q * 0.9);
        maakpad();
        const h = held(t);
        // ---- het gat gaat open, en alles helt ernaartoe
        const open = zacht(t, GROM, GROM + 0.7) * (1 - zacht(t, UIT + 2.4, UIT + 3.2)) + zacht(t, WEG + 0.6, WEG + 1.2) * (1 - zacht(t, GAT2 + 0.3, GAT2 + 0.9));
        if (open > 0.01) {
          for (const p of w.lichamen) if (p !== gat) {
            const [dx, dy, k] = veld.trek(p.x, p.y, 460);
            w.duw(p, { dx: dx * 22 * open + Math.sin(t * 43 + p.x) * 1.1 * open, dy: dy * 22 * open + Math.cos(t * 39 + p.y) * 1.1 * open, sx: 1 + k * 0.2 * open });
          }
          w.duw(gat, { schaal: 1 + open * (0.95 + Math.sin(t * 17) * 0.07), licht: 1 + open * 0.6 });
          if (w.om("zuig", 0.03)) {
            const g = Math.random() * TAU, r = 80 + Math.random() * 90, x = gat.x + Math.cos(g) * r, y = gat.y + Math.sin(g) * r;
            w.vonken.push({ x, y, vx: (gat.x - x) * 1.25 - (gat.y - y) * 0.6, vy: (gat.y - y) * 1.25 + (gat.x - x) * 0.6, t: 0, leven: 0.75, maat: 2, kleur: een(["#FFB27A", "#FF7A2A", "#FFFFFF"]) });
          }
        }
        // ---- stilte voor de storm: alles dooft een beetje
        const stil = zacht(t, VAST - 0.4, STIL + 0.3) * (1 - zacht(t, SOK - 0.05, SOK + 0.5));
        if (stil) {
          for (const p of w.lichamen) if (p !== thuis) w.duw(p, { licht: 1 - stil * 0.6 });
          w.achter(() => {
            const d = w.c, x = thuis.x, y = thuis.y - lang * 0.4, g = d.createRadialGradient(x, y, lang * 0.8, x, y, lang * 4);
            g.addColorStop(0, "rgba(2,3,12,0)"), g.addColorStop(1, `rgba(2,3,12,${0.72 * stil})`);
            d.fillStyle = g, d.fillRect(z0.x0, z0.y0, w.W, w.H);
          });
        }
        // ---- de ridders: rijzen op uit de nevel, zweven, en vallen aan
        for (const [i, q] of ridders.entries()) {
          if (t < q.van || t > q.T + 0.7) continue;
          const u = klem((t - q.van) / 0.9), H2 = route.tik(q.T, true), doel = [H2.x + q.z * -lang * 0.34, H2.y - lang * 0.1], wacht = [q.n.x + (i - 1) * lang * 0.7 + Math.sin(t * 1.7 + i) * 8, q.n.y - lang * (0.7 + (i % 2) * 0.4) + Math.sin(t * 2.3 + i) * 7], g = glad(klem((t - q.T + 0.62) / 0.55)), na = klem((t - q.T) / 0.6);
          const x = tussen(tussen(q.n.x, wacht[0], glad(u)), doel[0], g), y = tussen(tussen(q.n.y + 20, wacht[1], glad(u)), doel[1], g) - Math.sin(g * Math.PI) * 20, kant = g > 0 ? (H2.x > x - 1 ? 1 : -1) : i % 2 ? -1 : 1;
          nevelridder(S, S.X(x), S.Y(y), t + i, { kant: g > 0.1 ? -q.z * -1 || kant : kant, m: mh * 0.92 * klem(u, 0.1, 1), T: q.KL, hak: na ? 1 : klem((t - q.T + 0.3) / 0.3), weg: na });
          if (u < 1 && w.om(`gas${i}`, 0.04)) w.vonk(q.n.x, q.n.y, { n: 2, kleur: q.n.tint?.slice(0, 2) || ["#C9A6FF"], kracht: 50, leven: 0.8, maat: 3, rook: true });
          w.duw(q.n, { schaal: 1 + (1 - Math.abs(u * 2 - 1)) * 0.12, licht: 1 + (1 - u) * 0.7 });
          eens(`hak${i}`, q.T, t, () => {
            w.vonk(x, y - lang * 0.3, { n: 34, kleur: [...(q.n.tint?.slice(0, 2) || ["#C9A6FF"]), "#FFFFFF"], kracht: 190, leven: 0.9, maat: 2.2 }), w.vonk(x, y - lang * 0.2, { n: 12, kleur: q.n.tint?.slice(0, 2) || ["#A060E0"], kracht: 60, leven: 1.5, maat: 8, rook: true });
          });
        }
        // ---- het monster
        const K = pad.waar(t), slaat = [S1, S2, S3].reduce((n, s) => Math.max(n, Math.exp(-(((t - s - 0.02) / 0.22) ** 2))), 0);
        let kop = null;
        if (t > UIT && t < GAT2 + 1.4) {
          // Terugkijken langs zijn eigen pad: elk lid gaat precies waar de kop al was.
          const leden = [];
          // Wat al in het gat zit, telt nog wel mee maar zie je niet.
          let p = K, ver = Math.max(0, t - (GAT2 - 0.35)) * 640, n = Math.floor(ver / STAP) + 1, T = Math.min(t, GAT2 - 0.35);
          for (let s = 0; s < 1500 && n <= N; s++) {
            const T2 = T - 1 / 90;
            if (T2 < UIT) break;
            // Staat hij stil, dan staat zijn pad ook stil.
            const q = pad.waar(T2), d = Math.hypot(p[0] - q[0], p[1] - q[1]);
            while (d > 0 && ver + d >= n * STAP && n <= N) {
              const f = (n * STAP - ver) / d;
              leden.push({ i: n, x: tussen(p[0], q[0], f), y: tussen(p[1], q[1], f), a: Math.atan2(p[1] - q[1], p[0] - q[0]), T: T2 }), n++;
            }
            (ver += d), (p = q), (T = T2);
            if (T2 > VAST + 0.6 && T2 < WEG) T = VAST + 0.6 + 1 / 90;
          }
          const maat = (x, y) => klem(Math.hypot(x - gat.x, y - gat.y) / (lang * 0.9), 0.1, 1);
          for (const laag of [0, 1]) for (const q of [...leden].reverse()) {
            const D = pad.achter(q.T) ? A : S, k = maat(q.x, q.y) * (q.i > N - 9 ? 1 - ((q.i - N + 9) / 9) * 0.62 : 1), golf = t > STIL && t < WEG ? Math.sin(t * 2.2 - q.i * 0.5) * 1.6 : 0;
            if (k > 0.14) lidstempel(D, D.X(q.x), D.Y(q.y + golf), q.a, (rk * k) / P, q.i, t, { laag, heet: veld.hitte(q.x, q.y), gaat: t > STIL && t < WEG ? 0.22 : 1, bloot: q.i === 2 && t < WARM ? (kantK > 0 ? -1 : 1) : 0 });
          }
          if (t < GAT2 - 0.35) {
            const v2 = pad.waar(t - 0.05), draai = zacht(t, VAST, VAST + 0.6) * (t < WEG ? 1 : 0), a = Math.atan2(K[1] - v2[1], K[0] - v2[0]), praatt = [SOK, VOET + 0.5, WARM + 0.1, WEG + 0.1].some((q) => t > q && t < q + 1.1) ? 0.18 + Math.abs(Math.sin(t * 15)) * 0.24 : 0, naar = kantK > 0 ? Math.PI : 0, dh = Math.atan2(Math.sin(naar - a), Math.cos(naar - a));
            const hx = K[0] + Math.sin(t * 1.9) * 2, hy = K[1] + (t > VAST ? Math.sin(t * 2.4) * 3 : 0), blij = t > WARM - 0.1 && t < WEG;
            const D = t < KR && pad.achter(t) ? A : S;
            kop = { ...kop1000(D, D.X(hx), D.Y(hy), t > VAST && t < WEG ? a + dh * draai : a, (rk * 1.32 * maat(...K)) / P, t, { bek: Math.max(slaat, praatt, t > VAST && t < SOK - 0.3 ? 0.3 + stil * 0.5 : 0.14), oog: t > SOK ? 0.9 : 0.6, blij }), x: hx, y: hy };
          }
        }
        for (const [s, p] of [[S1, thuis], [S2, q1], [S3, q2]]) eens(`hap${s}`, s + 0.12, t, () => (veer.tik(p, Math.random() - 0.5, 1, 1.6), w.vonk(p.x, p.y - p.r, { n: 26, kleur: ["#FFF3B0", "#FFA830", "#E85414"], kracht: 200, leven: 0.8, maat: 2 })));
        // ---- KNAP: een van je lijnen
        const br = draad && breuk();
        if (draad && t > KN && t < HEEL) {
          const u = t - KN, o = br[3], bij = zacht(t, LAS - 0.1, LAS + 0.7), sl = (k) => Math.exp(-u * 0.7) * Math.sin(u * 7 + k) * 16, zakt = Math.min(1, u * 1.8) * lang * 0.34, dx = o.x - br[0], dy = o.y - br[1], d = Math.hypot(dx, dy) || 1;
          const e1 = [tussen(tussen(thuis.x, br[0], 0.72) + sl(0), br[0], bij), tussen(br[1] + zakt, br[1], bij)], e2 = [tussen(br[0] + (dx / d) * 12 + sl(2), br[0], bij), tussen(br[1] + (dy / d) * 12 + zakt * 1.1, br[1], bij)];
          draad[0] === thuis ? w.knip(draad[2], e1, e2) : w.knip(draad[2], e2, e1);
          if (w.om("vonkeind", 0.09) && Math.random() < 0.6 + bij) for (const e of [e1, e2]) w.vonk(...e, { n: 2, kleur: ["#BDE9FF", "#FFFFFF", "#FFE27A"], kracht: 60, leven: 0.4, maat: 1.4 });
        }
        eens("knap", KN, t, () => draad && (w.tekst("KNAP!", br[0], br[1] - 16, 26, "#FFE27A"), w.vonk(br[0], br[1], { n: 30, kleur: ["#BDE9FF", "#FFFFFF", "#FFE27A"], kracht: 170, leven: 0.7, maat: 1.8 })));
        puf.teken(dt);
        // ---- de held
        let mond = [0, 0], D = null;
        if (h) {
          const X = S.X(h.x), Y = S.Y(h.y), sl = slagen.find((q) => Math.abs(t - q) < 0.2), last = draad && t > LAS && t < HEEL, wijs = draad && t > LAS - 0.6 && t < HEEL + 0.4, weg = klem((t - HEEL - 1.7) / 1.1), zuig = t > GROM && t < UIT + 1 ? open : 0;
          let hoe = t > AAN && t < SOK && h.hoe === "klaar" ? "klaar" : t >= SOK && !wijs ? "sta" : wijs ? "klaar" : h.hoe, mik = null;
          if (sl != null) (mik = tussen(1.5, -0.9, glad(klem((t - sl + 0.16) / 0.3)))), (hoe = h.hoe === "lucht" ? "lucht" : "klaar");
          else if (wijs) mik = Math.atan2(h.y - lang * 0.5 - br[1], Math.abs(br[0] - h.x));
          else if (kop && t > UIT && t < VAST + 0.4 && hoe === "klaar") mik = klem(Math.atan2(h.y - lang * 0.55 - kop.y, Math.abs(kop.x - h.x)), -0.9, 1.35);
          else if (t > VAST && t < SOK) mik = 0.12 + Math.sin(t * 30) * 0.02;
          if (h.komeet) optellen(c, () => {
            for (let i = 0; i < 12; i++) lichtvlek(c, h.x - i * 9, h.y - lang * 0.4 - i * 15, (30 - i * 2) * (lang / 84), i < 3 ? "190,230,255" : "60,130,255", 0.7 - i * 0.055);
          });
          const gx = X - weg * weg * B * 0.1, gy = Y - weg ** 1.7 * H * 1.15;
          D = lasser(S, gx, gy, t, { hoe: weg ? "lucht" : hoe, kant: h.kant || 1, rot: (h.rot || 0) - zuig * 0.3 * (gat.x > h.x ? 1 : -1) * (h.kant || 1) * 0, m: mh, f: (h.f || 0) * 0.95, mik, vuur: t < OP - 0.15 ? 0 : t < OP + 0.4 ? 2.4 - (t - OP + 0.15) * 2.4 : last ? 1.6 : 1, wind: h.hoe === "lucht" ? 0.8 : zuig ? 1 : 0.3, sjaal: t < GEEF, kijk: zacht(t, SOK + 1.2, SOK + 1.5) * (1 - zacht(t, VOET, VOET + 0.3)) });
          mond = D.mond;
          // De lans trekt vonken over je lijnen.
          if (h.hoe === "loop" && t < AAN && w.om("sleep", 0.025)) w.vonk(S.x(D.punt[0]), S.y(D.punt[1]), { n: 2, kleur: ["#FFF3B0", "#BDE9FF", "#FFB03A"], kracht: 70, leven: 0.45, maat: 1.5 });
          if (sl != null) optellen(c, () => {
            // Een houw van licht.
            const u = klem((t - sl + 0.16) / 0.36), sch = [X + 4 * mh * (h.kant || 1), Y - 34 * mh];
            for (let i = 0; i < 16; i++) {
              const f = i / 15, a = tussen(1.7, tussen(1.7, -1.1, glad(u)), f), R2 = 38 * mh;
              lichtvlek(c, S.x(sch[0] + Math.cos(a) * R2 * (h.kant || 1)), S.y(sch[1] - Math.sin(a) * R2), (3 + f * 13) * mh * P, "110,200,255", f * (1 - u * 0.7)), lichtvlek(c, S.x(sch[0] + Math.cos(a) * R2 * (h.kant || 1)), S.y(sch[1] - Math.sin(a) * R2), (1 + f * 4) * mh * P, "240,250,255", f * (1 - u * 0.6));
            }
          });
          if (weg) {
            const jx = gx - 8 * mh * (h.kant || 1), jy = gy - 8 * mh;
            optellen(c, () => (lichtvlek(c, S.x(jx), S.y(jy), 10 * P * mh, "90,160,255", 0.95, 22 * P * mh), lichtvlek(c, S.x(jx), S.y(jy - 4 * mh), 4 * P * mh, "240,250,255", 1, 12 * P * mh)));
            if (w.om("jet", 0.03)) puf.erbij(jx, jy + 14 * mh, 1, 4 * mh, 14 * mh);
          }
          // Lassen: een zee van vonken, en licht dat over de hele lijn terugkomt.
          if (last && t > LAS + 0.5) {
            optellen(c, () => {
              const k = 0.7 + 0.3 * Math.sin(t * 61);
              lichtvlek(c, br[0], br[1], lang * 0.62 * k, "120,190,255", 0.8), lichtvlek(c, br[0], br[1], lang * 0.16, "255,255,255", 1), lichtvlek(c, br[0], br[1], lang * 1.1 * k, "190,225,255", 0.7, 2.4);
            });
            if (w.om("las", 0.02)) w.vonken.push(...Array.from({ length: 3 }, () => ({ x: br[0], y: br[1], vx: (Math.random() - 0.5) * 190, vy: -40 + Math.random() * 150, t: 0, leven: 0.35 + Math.random() * 0.5, maat: 1.5, kleur: een(["#FFF6C0", "#FFC24A", "#FFFFFF", "#FF9A3C"]) })));
          }
          if (kop && t > UIT + 0.8 && t < S3 + 0.4 && w.om("schot", 0.34) && h.hoe === "klaar") {
            const d = Math.hypot(kop.x - h.x, kop.y - h.y) / 620, doel = pad.waar(t + d);
            schoten.push({ t, d: Math.max(0.08, d), x: S.x(D.punt[0]), y: S.y(D.punt[1]), X: doel[0] + (Math.random() - 0.5) * 20, Y: doel[1] + (Math.random() - 0.5) * 20 });
          }
        }
        eens("land", LAND, t, () => {
          for (const p of w.lichamen) if (p !== eerst) veer.tik(p, p.x - eerst.x, p.y - eerst.y, 0.9 * klem(1.3 - afst(p, eerst) / 500, 0.2, 1), false);
          for (const [a, b, i] of w.lijnen) if (a === eerst || b === eerst) w.tril(i, 9);
          for (let i = 0; i < 22; i++) puf.erbij(S.X(eerst.x) + (Math.random() - 0.5) * 30 * mh, S.Y(eerst.y - eerst.r), 1, 5 * mh, 50 * mh);
        });
        if (t > LAND && t < LAND + 0.7) w.boog(eerst.x, eerst.y - eerst.r, (t - LAND) * 330, `rgba(170,215,255,${0.7 * (1 - (t - LAND) / 0.7)})`, 3);
        eens("heel", HEEL, t, () => draad && (w.tril(draad[2], 7), w.vonk(br[0], br[1], { n: 40, kleur: ["#BDE9FF", "#FFFFFF", "#FFE27A"], kracht: 200, leven: 0.9, maat: 2 })));
        if (draad && t > HEEL && t < HEEL + 1.1) optellen(c, () => {
          const [a, b] = draad, u = (t - HEEL) / 0.8;
          for (const k of [-1, 1]) {
            const f = klem((br[0] - a.x) / (b.x - a.x || 1), 0, 1) + k * u;
            if (f > 0 && f < 1) lichtvlek(c, tussen(a.x, b.x, f), tussen(a.y, b.y, f), 26, "160,215,255", 0.95), lichtvlek(c, tussen(a.x, b.x, f), tussen(a.y, b.y, f), 7, "255,255,255", 1);
          }
        });
        for (const q of schoten) {
          const f = (t - q.t) / q.d, x = tussen(q.x, q.X, f), y = tussen(q.y, q.Y, f), a = Math.atan2(q.Y - q.y, q.X - q.x);
          if (f >= 1) {
            if (!q.raak) (q.raak = true), w.vonk(q.X, q.Y, { n: 14, kleur: ["#BDE9FF", "#FFFFFF", "#FFA830"], kracht: 150, leven: 0.5, maat: 1.7 }), Math.random() < 0.4 && w.tekst("KLANG", q.X, q.Y - 14, 16, "#BDE9FF");
            continue;
          }
          optellen(c, () => {
            for (let i = 0; i < 9; i++) lichtvlek(c, x - Math.cos(a) * i * 6, y - Math.sin(a) * i * 6, (15 - i * 1.4) * (lang / 84), i > 4 ? "60,110,255" : "120,205,255", 0.85 - i * 0.085);
            lichtvlek(c, x, y, 6 * (lang / 84), "245,252,255", 1);
          });
        }
        // ---- "DAT IS MIJN SOK."
        if (kop && t > VOET && t < WEG) {
          const u = zacht(t, VOET, VOET + 0.5) * (1 - zacht(t, WEG - 0.3, WEG)), bx = S.X(thuis.x) - kantK * 62 * mh, by = S.Y(thuis.y) + (RY * 0.9) / P, ex = S.X(thuis.x) - kantK * 33 * mh, ey = S.Y(thuis.y - thuis.r) - 34 * mh;
          // Van de andere kant komt er een poot omhoog, tot vlak voor zijn masker.
          blotevoet(S, bx, by, tussen(bx, ex, u), tussen(by, ey, u), t, mh * 1.5, -kantK, klem((t - GEEF - 0.35) / 0.55));
          if (t > GEEF && t < GEEF + 0.4 && D) {
            // De sjaal vliegt eroverheen.
            const f = (t - GEEF) / 0.4;
            for (let i = 0; i < 9; i++) S.bal(tussen(D.nek[0], ex, f) + i * 2.2 * mh * kantK, tussen(D.nek[1], ey, f) - Math.sin(f * Math.PI) * 12 * mh + Math.sin(i + t * 20) * 1.4 * mh, 2.6 * mh, i % 5 > 2 ? ST.wit.slice(0, 4) : ST.rood);
          }
        }
        logo(S, "DE LASSER", t - 1.3, 3.4, S.tel ? 0.1 : 0.05, [K16.blauw[4], K16.blauw[4], K16.blauw[3], K16.wit[4], K16.blauw[2], K16.blauw[3], K16.blauw[2]]);
        const bm = kop ? [S.X(kop.x), S.Y(kop.y) - (rk * 2.3) / P] : [0, 0], VK = K16.oranje[4];
        zeg(S, "DAT IS MIJN SOK.", ...bm, VK, t - SOK, 1.8);
        zeg(S, "…O.", ...mond, K16.blauw[4], t - KIJK, 1.1);
        zeg(S, "64 POTEN, EN ÉÉN KOUDE VOET.", ...bm, VK, t - VOET - 0.4, 2.1);
        zeg(S, "AAAH. WARM.", ...bm, VK, t - WARM - 0.1, 1.5);
        if (draad) zeg(S, "JE LIJN IS STUK, TROUWENS.", S.X(tussen(thuis.x, gat.x, 0.55)), S.Y(Math.min(thuis.y, gat.y) - lang * 0.7), VK, t - WEG - 0.9, 1.8);
        zeg(S, "BRR.", ...mond, K16.blauw[4], t - HEEL - 0.6, 1.1);
        w.achter(() => A.toon());
        S.toon();
        veer.teken();
      },
    };
  };


  // ------------------------------------------------------------------ De bewoners: figuren die in meer scènes meespelen
  const AL = { groen: trap("#0A2418", "#17573A", "#2C9458", "#5FD07E", "#A8F0B0", "#E8FFE4"), blauw: trap("#0A1434", "#1C3488", "#2E68D0", "#62AEFF", "#AEDCFF", "#F0FAFF"), roze: trap("#30082A", "#7E2260", "#C8428C", "#FF82B8", "#FFC0DC", "#FFF0F6"), geel: trap("#3E1C04", "#8A4C0C", "#D68A1C", "#FFC83C", "#FFE88C", "#FFFCE4"), paars: trap("#160A38", "#3A2078", "#6844BC", "#9A78E8", "#CDB6FF", "#F4EEFF"), steen: trap("#100C16", "#2C2634", "#524858", "#807486", "#B4A8B2", "#ECE4E0"), wit: trap("#2A3050", "#5E688C", "#9AA6C6", "#D0DAEE", "#F2F6FF", "#FFFFFF"), nacht: trap("#020208", "#060818", "#0E1230", "#1C2454", "#364488", "#6A7CC8") };
  // Alles in eigen maten tekenen en dan draaien, spiegelen en vergroten.
  const stand16 = (S, X, Y, { m = 1, kant = 1, rot = 0 } = {}) => {
    const ch = Math.cos(rot), sh = Math.sin(rot), Q = (x, y) => [X + (x * kant * ch - y * sh) * m, Y + (x * kant * sh + y * ch) * m];
    return {
      Q, m,
      P: (L, T, o = {}) => S.staal(L.map((q) => Q(...q)), T, { rand: Math.max(1, 1.3 * m), ...o }),
      L: (x1, y1, x2, y2, r1, r2, T, o) => S.lid(...Q(x1, y1), ...Q(x2, y2), r1 * m, r2 * m, T, o),
      O: (x, y, r, T, o = {}) => S.bal(...Q(x, y), r * m, T, { hoek: rot * 1 + (o.hoek || 0) * kant, ...o, ...(o.ry ? { ry: o.ry * m } : {}) }),
      lijn: (x1, y1, x2, y2, k, d = 1) => S.lijn(...Q(x1, y1), ...Q(x2, y2), k, Math.max(1, Math.round(d * m))),
      vlek: (x, y, b, h, k) => {
        const [a, c] = Q(x, y);
        S.vak(a - (b * m) / 2, c - (h * m) / 2, Math.max(1, Math.round(b * m)), Math.max(1, Math.round(h * m)), k);
      },
      rand: (r) => S.omlijn(X - r * m, Y - r * m, X + r * m, Y + r * m),
    };
  };
  // De alien met drie ogen op steeltjes. (X, Y) is waar zijn voeten staan. armen: hoeken, 0 = omlaag, 1 = recht omhoog.
  function alien16(S, X, Y, t, { m = 1, kant = 1, rot = 0, K = AL.groen, armen = [0.15, 0.15], loop = 0, zit = false, boos = 0, bril = false, pet = null, slaap = false, schrik = 0, mond = 0, kijk = 0.8, rand = true, benen = true } = {}) {
    const D = stand16(S, X, Y, { m, kant, rot }), ad = Math.sin(t * 2.8) * 0.4, s = Math.sin(t * 15) * loop, hy = zit ? -5 : -8 - Math.abs(Math.cos(t * 15)) * loop * 1.2;
    if (benen) for (const k of [-1, 1]) {
      const v = k * s * 4.6;
      if (zit) D.L(k * 2.4, hy, k * 2.8 + 6, hy + 1, 2, 1.8, K), D.L(k * 2.8 + 6, hy + 1, k * 2.8 + 7, hy + 5.4, 1.8, 1.6, K), D.O(k * 2.8 + 8.4, hy + 6, 2.4, K, { ry: 1.5 });
      else D.L(k * 2.6, hy, k * 2.8 + v, -2, 2, 1.7, K), D.O(k * 2.8 + v + 1.2, -1.4 - Math.max(0, k * s) * 2.4, 2.6, K, { ry: 1.7 });
    }
    const arm = (k, h) => {
      const g = tussen(0.25, 2.75, h), sx = k * 4.6, sy = hy - 9 + ad, e = [sx + Math.sin(g) * 5 * k, sy + Math.cos(g) * 5], g2 = g + (h > 0.5 ? 0.3 : 0.5), a = [e[0] + Math.sin(g2) * 5 * k, e[1] + Math.cos(g2) * 5];
      D.L(sx, sy, ...e, 1.9, 1.6, K), D.L(...e, ...a, 1.6, 1.4, K), D.O(...a, 2, K);
      return a;
    };
    const h1 = arm(-1, armen[0]);
    D.O(0, hy - 5.6, 6, K, { ry: 7.6 }), D.O(1, hy - 4.2, 3.4, K.slice(2), { ry: 4.6 });
    const h2 = arm(1, armen[1]), ky = hy - 17 + ad;
    // Drie ogen op steeltjes, met daaronder de kop.
    for (const [i, x] of [-6, 0.4, 6.8].entries()) {
      const zw = Math.sin(t * 3 + i * 2) * 0.6 * (1 + schrik * 2), oy = ky - (i === 1 ? 12.6 : 10) - schrik * 3;
      D.L(x * 0.5, ky - 3, x + zw, oy, 1.3, 1.1, K);
      if (slaap || (t + i * 0.13) % 3.6 < 0.12) D.O(x + zw, oy, 3, K);
      else if (bril) D.O(x + zw, oy, 3.5, AL.nacht), D.vlek(x + zw - 1, oy - 1.4, 1, 1, WI);
      else {
        D.O(x + zw, oy, 3.1 + schrik * 0.7, AL.wit.slice(2)), D.O(x + zw + kijk, oy + 0.3, 1.4, [ZW]), D.vlek(x + zw + kijk - 0.8, oy - 0.8, 0.9, 0.9, WI);
        if (boos) D.lijn(x + zw - 3.4, oy - 3.4 + (i - 1) * -0.8, x + zw + 3.4, oy - 2 + (i - 1) * 0.8, K[0], 1.2);
      }
    }
    if (bril) D.lijn(-6, ky - 10, 0.4, ky - 12.6, ZW), D.lijn(0.4, ky - 12.6, 6.8, ky - 10, ZW);
    D.O(0, ky, 8.4, K, { ry: 6.6 }), D.O(-5.2, ky + 1.4, 1, K.slice(1, 3), { ry: 0.7 }), D.O(5.6, ky + 2.4, 0.8, K.slice(1, 3), { ry: 0.6 });
    if (mond > 0.1) D.O(1.6, ky + 2.4, 2.4, [K[0]], { ry: 0.6 + mond * 1.8 });
    else D.lijn(-1.8, ky + 2.4 - boos, 1.4, ky + 3.4 + (boos ? -1.4 : 0), K[0]), D.lijn(1.4, ky + 3.4 + (boos ? -1.4 : 0), 4.6, ky + 2.2 + boos, K[0]);
    if (pet) {
      // Een dienstpet, of een badmuts.
      if (pet === "bad") D.O(0, ky - 4, 8.8, AL.roze, { ry: 4.6 }), [-6, -2, 2, 6].forEach((x) => D.O(x, ky - 1.6, 1.8, AL.roze.slice(2)));
      else D.P([[-8.4, ky - 3.4], [-7, ky - 8.4], [7, ky - 8.4], [8.6, ky - 3.4]], AL.blauw), D.P([[-8.8, ky - 4.4], [12.6, ky - 4], [12, ky - 2.4], [-8.6, ky - 2.6]], AL.nacht), D.vlek(1.6, ky - 6, 2.4, 2.4, K16.goud[3]);
    }
    if (rand) S.omlijn(X - 30 * m, Y - 48 * m, X + 30 * m, Y + (rot ? 40 : 5) * m);
    return { h1: D.Q(...h1), h2: D.Q(...h2), mond: D.Q(1, ky - 18), Q: D.Q };
  }
  // Een brok steen dat rondtolt. Gestempeld, want er vliegen er veel.
  function rots16(S, X, Y, r, h, z, heet = 0) {
    const N = 20, a = ((Math.round((h / TAU) * N) % N) + N) % N, R2 = Math.max(2, Math.round(r)), g = Math.round(heet * 3) / 3, T = AL.steen.map((q, i) => (g > i * 0.17 ? LAVA[Math.min(5, i + 1)] : q));
    S.stempel(`rots|${z}|${R2}|${a}|${g}|${Math.round(Math.atan2(S.licht[1], S.licht[0]) * 5)}`, R2 * 3, X, Y, (D, m) => {
      const n = 9, H = (a / N) * TAU, P = Array.from({ length: n }, (_, i) => {
        const b = (i / n) * TAU + H, q = R2 * (0.84 + husselen(z, i) * 0.26);
        return [m + Math.cos(b) * q, m + Math.sin(b) * q];
      });
      D.staal(P, T, { rand: Math.max(1.4, R2 * 0.24), bol: 0.34 });
      for (let i = 0; i < 5; i++) {
        const b = H + husselen(z, i + 20) * TAU, q = R2 * husselen(z, i + 30) * 0.62, k = R2 * (0.1 + husselen(z, i + 40) * 0.13);
        if (k > 0.9) D.bal(m + Math.cos(b) * q, m + Math.sin(b) * q, k, T.slice(0, 4)), D.bal(m + Math.cos(b) * q + k * 0.24, m + Math.sin(b) * q + k * 0.3, k * 0.74, T.slice(0, 3));
      }
      D.omlijn(0, 0, m * 2, m * 2);
    });
  }
  // Een sleepbootje voor in de ruimte: rond, mintgroen, met een grote ruit. h: waar de neus heen wijst.
  function sloep16(S, X, Y, h, m, t, gas = 0) {
    const om = Math.cos(h) < 0 ? -1 : 1, D = stand16(S, X, Y, { m, kant: om, rot: om < 0 ? h - Math.PI : h }), T = trap("#06221E", "#125046", "#1E8C76", "#4CC8A4", "#A4F0D0", "#F0FFF8");
    D.P([[-11, -8.6], [-4, -6.4], [-5, -3], [-12, -5]], AL.geel), D.P([[-11, 8.6], [-4, 6.4], [-5, 3], [-12, 5]], AL.geel);
    D.L(-10, 0, -12.6, 0, 3.6, 3, AL.steen), D.P([[-10, -5.4], [2, -7.4], [11, -3.4], [13.4, 0], [11, 3.4], [2, 7.4], [-10, 5.4]], T, { glans: 1, rand: 1.8 * m });
    D.O(3.4, -1.4, 4.4, VISOR, { ry: 3.6 }), D.L(-7.6, -4.6, -7.6, 4.6, 0.9, 0.9, AL.geel), D.L(12, 0, 17, 0, 1.5, 1.1, AL.wit), D.vlek(-2.4, 4, 2, 1, WI);
    D.rand(21);
    if (gas > 0.02) {
      const c = S.w.c, P = S.P;
      optellen(c, () => {
        for (let i = 0; i < 6; i++) {
          const q = D.Q(-14 - i * 3.4 * gas, 0);
          lichtvlek(c, S.x(q[0]), S.y(q[1]), (7 - i * 0.9) * P * m * gas, i > 2 ? "255,90,30" : "255,190,90", 0.9 - i * 0.12);
        }
      });
    }
    return D.Q(17, 0);
  }
  // Een badkuip op pootjes, met schuim en iemand erin.
  function badkuip(S, X, Y, t, { m = 1, rot = 0, bril = false, schrik = 0, mond = 0, armen = [0.2, 0.2] } = {}) {
    const D = stand16(S, X, Y, { m, rot });
    for (const x of [-15, 15]) D.O(x, 9, 2.6, AL.geel, { ry: 2 });
    alien16(S, ...D.Q(-2, 10), t, { m, rot, zit: true, armen, bril, schrik, mond, pet: "bad", rand: false, benen: false });
    for (let i = 0; i < 9; i++) D.O(-14 + i * 3.5, -5 + Math.sin(t * 2.4 + i * 1.7) * 0.7, 2.6 + husselen(i, 3) * 1.4, AL.wit.slice(2));
    D.P([[-20, -5], [20, -5], [16, 7], [10, 9.6], [-10, 9.6], [-16, 7]], AL.wit, { glans: 1.4, rand: 1.8 * m }), D.L(-20.6, -5, 20.6, -5, 1.6, 1.6, AL.wit.slice(2));
    // Een eendje op de rand.
    D.O(12, -8.4, 2.6, AL.geel, { ry: 2 }), D.O(14, -11, 1.8, AL.geel), D.vlek(16.2, -10.6, 2, 1, K16.oranje[3]), D.vlek(14.4, -11.6, 0.8, 0.8, ZW);
    D.rand(44);
    return { mond: D.Q(-1, -30) };
  }
  // Een klein zwart gat met een gloeiende ring, ogen en vooral een bek. dik: hoe vol hij zit.
  function happer16(S, X, Y, t, { m = 1, bek = 0.5, kant = 1, rot = 0, heet = 0, dik = 0, blij = 0, schrik = 0 } = {}) {
    const D = stand16(S, X, Y, { m: m * (1 + dik * 0.9), kant, rot }), T = AL.nacht.map((q, i) => (heet > 0.2 && i > 0 ? K16.rood[Math.min(4, i - 1 + (heet > 0.7 ? 1 : 0))] : q)), R = 9, ring = (voor) => {
      for (let i = 0; i < 46; i++) {
        const a = (i / 46) * TAU + t * 3, y = Math.sin(a);
        if (y > 0 !== voor) continue;
        const q = 1.52 + Math.sin(a * 3 - t * 9) * 0.07;
        D.O(Math.cos(a) * R * q, y * R * 0.42 + 1, 1.5, [K16.oranje[1 + (i % 2)], K16.oranje[3], K16.goud[3], K16.goud[4]]);
      }
    };
    ring(false);
    for (const k of [-1, 1]) D.L(k * 3.4, 6, k * 4.6 + Math.sin(t * 16 + k) * 2, 12, 1.7, 1.5, T.slice(1)), D.O(k * 4.6 + Math.sin(t * 16 + k) * 2 + 1, 12.4, 2.5, K16.oranje, { ry: 1.6 });
    D.O(0, 0, R, T);
    for (let i = 0; i < 7; i++) D.vlek((husselen(i, 3) - 0.6) * 12, (husselen(i, 4) - 0.5) * 11, 0.8, 0.8, K16.blauw[3]);
    // Een muil die tot achter zijn oren opengaat, vol tanden.
    const o = 1 + bek * 5.4, ry = 2.2;
    D.O(4.4, ry, 6.2, [K16.rood[0], K16.rood[0], K16.rood[1]], { ry: o });
    if (bek > 0.3) D.O(4.6, ry + o * 0.5, 3.4, K16.roze.slice(1), { ry: o * 0.36 });
    for (let i = 0; i < 4; i++) {
      const x = 0.4 + i * 2.7, k = Math.sqrt(Math.max(0, 1 - ((x - 4.4) / 6.2) ** 2)) * o;
      D.P([[x - 1.2, ry - k], [x + 1.2, ry - k], [x, ry - k + 1.6 + bek * 1.3]], AL.wit.slice(2), { rand: 0.6 }), D.P([[x - 1.2, ry + k], [x + 1.2, ry + k], [x, ry + k - 1.4 - bek]], AL.wit.slice(2), { rand: 0.6 });
    }
    for (const x of [1.2, 7.2]) {
      D.O(x, -7.6 - schrik, 3.4 + schrik * 0.6, AL.wit.slice(2));
      if (blij) D.lijn(x - 2, -7, x, -8.6, ZW, 1.2), D.lijn(x, -8.6, x + 2, -7, ZW, 1.2);
      else D.O(x + 1, -7.4 - schrik, 1.5, [ZW]), D.vlek(x + 0.2, -8.6 - schrik, 0.9, 0.9, WI);
    }
    ring(true);
    S.omlijn(X - 26 * m * (1 + dik), Y - 26 * m * (1 + dik), X + 26 * m * (1 + dik), Y + 26 * m * (1 + dik));
    return { bek: D.Q(6, 3), boven: D.Q(0, -16) };
  }
  // Een sliert nevel met één oog. bang: dan wordt hij wit en trilt.
  function spook16(S, X, Y, t, { m = 1, kant = 1, T, bang = 0, hoest = 0 } = {}) {
    const D = stand16(S, X + Math.sin(t * 50) * bang * 0.8, Y, { m, kant }), K = bang > 0.4 ? AL.wit : T;
    for (let i = 7; i >= 0; i--) D.O(-i * 2.6 + Math.sin(t * 6 - i * 0.8) * i * 0.4, i * 0.9 + Math.sin(t * 7 - i) * i * 0.35, 7.6 * (1 - i * 0.1), K.slice(0, 5), { ruw: 0.55, zaad: i + Math.floor(t * 8) * 0.2 });
    D.L(3, 3, 9, 5 + Math.sin(t * 8) * 2, 1.8, 1.2, K.slice(1, 5), { ruw: 0.4 }), D.L(-2, 5, 3, 9 + Math.cos(t * 8) * 2, 1.8, 1.2, K.slice(1, 5), { ruw: 0.4 });
    D.O(3, -1.6, 4.4 + bang * 0.6, AL.wit.slice(2)), D.O(4.4 - bang * 1.4, -1.4, 2 - bang * 0.6, [ZW]), D.vlek(3.4, -3, 1, 1, WI);
    if (!bang) D.lijn(-1, -6.6, 6.6, -4.6, K[0], 1.4);
    if (hoest) D.O(6, 5.4, 1.6, [K[0]], { ry: 1 + hoest });
    D.rand(26);
  }

  // ------------------------------------------------------------------ Wat elke scène in de hemel nodig heeft
  const toneel = (w, fijn = 610) => {
    const S = Laag(w, fijn), z = w.zicht, cam = w.camera().z || 1, gehad = new Set(), veer = veren(w);
    return {
      S, z, cam, veer, P: S.P, veld: speelveld(w), puf: pufjes(S), mx: (z.x0 + z.x1) / 2, my: (z.y0 + z.y1) / 2,
      // Hoe groot: een figuur van zoveel blokjes hoog, u maten hoog in je sterrenbeeld maar op een telefoon minstens min beeldpunten.
      maat: (u, min, hoog) => Math.max(u, min / cam) / (hoog * S.P),
      eens: (k, t0, t, doe) => t >= t0 && !gehad.has(k) && (gehad.add(k), doe(), true),
      begin() {
        S.schoon();
        S.licht = w.naarZon((z.x0 + z.x1) / 2, (z.y0 + z.y1) / 2).map((q) => q * 0.9);
      },
      eind() {
        S.toon();
        veer.teken();
      },
      stand(naam, n, t, cijfers = 5) {
        const y = Math.round(tussen(-12, 7, zacht(t, 0.2, 0.8)) * S.ls), l = V(naam) + ": ";
        S.tekst(l, 7 * S.ls, y, S.ls, WI), S.tekst(String(Math.floor(n)).padStart(cijfers, "0"), 7 * S.ls + l.length * 6 * S.ls, y, S.ls, K16.goud[3]);
      },
    };
  };
  // Een schot: een gloeiende schicht, met kleur en maat.
  const schicht16 = (w, x, y, h, m, k1 = "70,110,255", k2 = "120,205,255") => optellen(w.c, () => {
    const c = w.c, a = Math.cos(h), b = Math.sin(h);
    for (let i = 0; i < 8; i++) lichtvlek(c, x - a * i * 5 * m, y - b * i * 5 * m, (13 - i * 1.4) * m, i > 3 ? k1 : k2, 0.85 - i * 0.09);
    lichtvlek(c, x, y, 5 * m, "250,253,255", 1);
  });

  // ------------------------------------------------------------------ Rotsenveld: tussen je planeten door, en in één ervan woont iemand
  function huisrots(S, X, Y, r, t, los = 0) {
    const m = r / 30, D = stand16(S, X, Y, { m }), T = AL.steen;
    for (const k of [-1, 1]) {
      // Twee helften: bij een voltreffer drijven ze uit elkaar.
      const x = k * los * 46, h = k * los * 0.5, E = stand16(S, ...D.Q(x, los * 6), { m, rot: h });
      if (k > 0) E.P([[9, -34], [17, -34], [17, -20], [9, -20]], ST.rood), E.L(8, -34, 18, -34, 1.6, 1.6, AL.wit);
      E.P([[0, -31], [k * 18, -25], [k * 30, -8], [k * 29, 11], [k * 17, 26], [0, 30]], T, { rand: 6 * m, bol: 0.36 });
      for (const [a, b, q] of [[14, -14, 5], [22, 8, 4], [9, 20, 3.4]]) E.O(k * a, b, q, T.slice(0, 4)), E.O(k * a + q * 0.24, b + q * 0.3, q * 0.74, T.slice(0, 3));
      if (k < 0) {
        E.P([[-21, 3], [-9, 3], [-9, 22], [-21, 20]], ST.leer), E.O(-11.4, 12.6, 1.1, AL.geel), E.L(-21.6, 2, -8.4, 2, 1.3, 1.3, AL.wit);
        E.P([[-31, 12], [-25, 12], [-25, 16], [-31, 16]], AL.blauw), E.vlek(-28, 11, 1.4, 3, ST.rood[3]);
      } else E.P([[5, -4], [19, -4], [19, 8], [5, 8]], AL.wit), E.P([[6.4, -2.6], [17.6, -2.6], [17.6, 6.6], [6.4, 6.6]], AL.geel.slice(2)), E.vlek(12, 2, 1.4, 11, AL.wit[2]), E.vlek(12, 2, 12, 1.4, AL.wit[2]);
    }
    if (los < 0.02) D.P([[-7, -14], [3, -14], [3, -3], [-7, -3]], AL.wit), D.P([[-5.8, -12.8], [1.8, -12.8], [1.8, -4.2], [-5.8, -4.2]], AL.geel.slice(2));
    D.rand(76 + los * 40);
    return { schouw: D.Q(13, -36) };
  }
  SCENES.arcade_rotsen = (w) => {
    const T = toneel(w), { S, z, veld, veer, P, puf, eens, mx, my } = T, { zon, gat } = veld, RR = Math.max(38, 22 / T.cam), ms = Math.max(38, 24 / T.cam) / (34 * P), HUIS = 15.5;
    const R = Math.hypot(w.W, w.H) * 0.5, nieuw = (h, r) => {
      const x = mx + Math.cos(h) * (R + r), y = my + Math.sin(h) * (R + r), d = Math.atan2(my + (Math.random() - 0.5) * w.H * 0.6 - y, mx + (Math.random() - 0.5) * w.W * 0.6 - x), v = 62 + Math.random() * 30;
      return { x, y, vx: Math.cos(d) * v, vy: Math.sin(d) * v, r, h: Math.random() * TAU, w: (Math.random() - 0.5) * 2.4, z: Math.floor(Math.random() * 7), heet: 0 };
    };
    let L = Array.from({ length: S.tel ? 6 : 9 }, (_, i) => nieuw((i / (S.tel ? 6 : 9)) * TAU + 0.5, RR * (0.7 + Math.random() * 0.45))), K = [], punten = 0, huis = null;
    const thuis = [mx, z.y0 + w.H * 0.7], s = { x: thuis[0], y: z.y1 + 60, vx: 0, vy: -60, h: -Math.PI / 2, koel: 0, gas: 0 };
    const boem = (q, k, dt) => {
      (q.weg = true), (punten += q.r > RR * 0.7 ? 20 : q.r > RR * 0.4 ? 50 : 100);
      w.knal(q.x, q.y, 0.25 + (q.r / RR) * 0.5), w.vonk(q.x, q.y, { n: 12, kleur: ["#B4A8B2", "#807486", "#FFC24A"], kracht: 130, leven: 0.8, maat: 2.6, hoekig: true });
      if (q.r > RR * 0.42) for (const e of [-1, 1]) {
        const h = Math.atan2(k.vy, k.vx) + e * (0.9 + Math.random() * 0.5), v = 70 + Math.random() * 60;
        L.push({ x: q.x + Math.cos(h) * q.r * 0.4, y: q.y + Math.sin(h) * q.r * 0.4, vx: q.vx * 0.4 + Math.cos(h) * v, vy: q.vy * 0.4 + Math.sin(h) * v, r: q.r * 0.62, h: q.h, w: q.w * 1.7 + e, z: (q.z + 3) % 7, heet: q.heet * 0.6 });
      }
    };
    return {
      duur: HUIS + 20, snel: true,
      teken(t, dt) {
        T.begin();
        const klaar = t > HUIS, c = w.c;
        // ---- de rotsen: ketsen op je planeten, smelten bij de zon en verdwijnen in het zwarte gat
        for (const q of L) {
          const [gx, gy, k] = veld.trek(q.x, q.y, 260), hit = veld.hitte(q.x, q.y);
          (q.vx += gx * 330 * dt), (q.vy += gy * 330 * dt), (q.x += q.vx * dt), (q.y += q.vy * dt), (q.h += q.w * dt), (q.heet = klem(q.heet + (hit > 0.08 ? hit * 1.5 : -0.35) * dt));
          if (hit > 0.15) {
            q.r -= dt * 26 * hit;
            if (w.om(`druip${Math.floor(q.x)}`, 0.06)) w.vonk(q.x, q.y + q.r * 0.6, { n: 1, kleur: ["#FFA830", "#E85414"], kracht: 20, leven: 0.8, maat: 2.4 });
            if (q.r < 9) (q.weg = true), w.tekst("TSSS", q.x, q.y - 12, 18, "#FFC27A"), puf.erbij(S.X(q.x), S.Y(q.y), 8, 6 * ms, 30);
          }
          if (gat && Math.hypot(gat.x - q.x, gat.y - q.y) < gat.r + 10) (q.weg = true), w.tekst("SLURP", gat.x, gat.y - 28, 20, "#FFB27A"), (gat.slurp = t);
          for (const p of w.planeten) {
            const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1, over = q.r * 0.86 + p.r - d;
            if (over < 0) continue;
            const n = [dx / d, dy / d], v = q.vx * n[0] + q.vy * n[1];
            (q.x += n[0] * over), (q.y += n[1] * over);
            if (v < 0) (q.vx -= 2 * v * n[0]), (q.vy -= 2 * v * n[1]), (q.w = -q.w), veer.tik(p, -n[0], -n[1], 0.9 + q.r / RR);
          }
          const m = R * 0.2 + q.r, W2 = w.W / 2 + m, H2 = w.H / 2 + m;
          if (Math.abs(q.x - mx) > W2) klaar ? (q.weg = true) : (q.x = mx - Math.sign(q.x - mx) * (W2 - 2));
          if (Math.abs(q.y - my) > H2) klaar ? (q.weg = true) : (q.y = my - Math.sign(q.y - my) * (H2 - 2));
          if (k > 0.75 && !q.weg) q.r *= 1 - dt * 1.5;
        }
        if (gat?.slurp && t - gat.slurp < 0.6) w.duw(gat, { schaal: 1 + Math.sin(((t - gat.slurp) / 0.6) * Math.PI) * 0.6 });
        // ---- het sleepbootje: draait, mikt voor de rots uit, en blijft bij de zon en het gat vandaan
        let ax = (thuis[0] - s.x) * 1.4, ay = (thuis[1] - s.y) * 1.4, doel = null;
        const duw = (x, y, r, f) => {
          const dx = s.x - x, dy = s.y - y, d = Math.hypot(dx, dy) || 1;
          if (d < r) (ax += (dx / d) * f * (1 - d / r)), (ay += (dy / d) * f * (1 - d / r));
        };
        for (const q of L) duw(q.x + q.vx * 0.4, q.y + q.vy * 0.4, q.r + 95, 900);
        for (const p of w.lichamen) duw(p.x, p.y, p === zon && veld.heet ? 150 : p === gat ? 170 : p.r + 50, 700);
        if (!klaar) doel = L.filter((q) => Math.abs(q.x - mx) < w.W / 2 && Math.abs(q.y - my) < w.H / 2).sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0];
        else if (huis && t < huis.t + 3.3) doel = { ...huis, vx: 0, vy: 0 };
        if (!klaar || (huis && t < huis.t + 9)) {
          s.vx = klem((s.vx + ax * dt) * (1 - dt * 1.6), -170, 170), s.vy = klem((s.vy + ay * dt) * (1 - dt * 1.6), -170, 170), (s.x += s.vx * dt), (s.y += s.vy * dt);
          const d = doel && Math.hypot(doel.x - s.x, doel.y - s.y) / 460, wil = doel ? Math.atan2(doel.y + doel.vy * d - s.y, doel.x + doel.vx * d - s.x) : huis ? Math.atan2(huis.y - s.y, huis.x - s.x) : s.h, dh = Math.atan2(Math.sin(wil - s.h), Math.cos(wil - s.h));
          (s.h += klem(dh, -dt * 5.4, dt * 5.4)), (s.gas = tussen(s.gas, klem(Math.hypot(ax, ay) / 380), dt * 6));
          if (doel && Math.abs(dh) < 0.13 && t > s.koel && t > 1.6 && (!klaar || t > huis.t + 2.9)) (s.koel = t + (klaar ? 9 : 0.24)), K.push({ x: s.x + Math.cos(s.h) * 18, y: s.y + Math.sin(s.h) * 18, vx: Math.cos(s.h) * 460, vy: Math.sin(s.h) * 460, t });
        }
        for (const k of K) {
          const [gx, gy] = veld.trek(k.x, k.y, 200);
          (k.vx += gx * 1500 * dt), (k.vy += gy * 1500 * dt), (k.x += k.vx * dt), (k.y += k.vy * dt);
          const q = L.find((e) => !e.weg && Math.hypot(e.x - k.x, e.y - k.y) < e.r + 5), p = !q && w.planeten.find((e) => Math.hypot(e.x - k.x, e.y - k.y) < e.r + 3);
          if (q) (k.weg = true), boem(q, k);
          else if (p) (k.weg = true), veer.tik(p, k.vx, k.vy, 0.7), w.vonk(k.x, k.y, { n: 8, kleur: ["#BDE9FF", "#FFFFFF"], kracht: 90, leven: 0.5, maat: 1.7 });
          else if (huis && !huis.raak && Math.hypot(huis.x - k.x, huis.y - k.y) < huis.r) (k.weg = true), (huis.raak = t), w.knal(huis.x, huis.y, 1), w.vonk(huis.x, huis.y, { n: 40, kleur: ["#B4A8B2", "#807486", "#FFC24A"], kracht: 240, leven: 1.2, maat: 4, hoekig: true });
          if (t - k.t > 1.7) k.weg = true;
        }
        (L = L.filter((q) => !q.weg)), (K = K.filter((q) => !q.weg));
        // Tegen het einde ruimt hij de laatste vlot op.
        if (t > HUIS - 2 && L.length && w.om("rap", 0.16)) boem(een(L), { vx: 1, vy: 0 });
        if (t > HUIS && !huis) (huis = { t, x: z.x1 + 90, y: my, r: RR * 1.7, X: mx + w.W * 0.16, Y: z.y0 + w.H * 0.66 }), (L = []);
        for (const k of K) schicht16(w, k.x, k.y, Math.atan2(k.vy, k.vx), 0.8 * ms * P, "40,190,140", "150,255,220");
        for (const q of L) rots16(S, S.X(q.x), S.Y(q.y), q.r / P, q.h, q.z, q.heet);
        // ---- de laatste rots. Met een deur.
        let mondS = [S.X(s.x), S.Y(s.y) - 14 * ms], mondB = null;
        if (huis) {
          const u = t - huis.t, f = glad(klem(u / 2.6)), los = huis.raak ? glad(klem((t - huis.raak) / 2.4)) : 0, v = huis.raak ? t - huis.raak : 0;
          (huis.x = tussen(z.x1 + 90, huis.X, f)), (huis.y = huis.Y + Math.sin(t * 1.3) * 5);
          const weg = klem((v - 4) / 5), H = los < 1 || weg < 1 ? huisrots(S, S.X(huis.x), S.Y(huis.y + weg * weg * w.H * 0.6), huis.r / P, t, los + weg * 1.4) : null;
          if (H && !los && w.om("schoorsteen", 0.22)) puf.erbij(...H.schouw, 1, 4 * ms, 12);
          if (huis.raak) {
            // Iemand zat net lekker in bad.
            const naarzon = glad(klem((v - 6.4) / 3)), D = veld.heet ? [zon.x + zon.r * 2.5 * (zon.x < mx ? 1 : -1), zon.y + 6] : w.planeten[0] ? [w.planeten[0].x, w.planeten[0].y - w.planeten[0].r - 20] : [mx, my], bx = tussen(huis.x, D[0], naarzon), by = tussen(huis.y, D[1], naarzon) - Math.sin(naarzon * Math.PI) * 40 + Math.sin(t * 2) * 3, ligt = v > 9.6;
            const B = badkuip(S, S.X(bx), S.Y(by), t, { m: Math.max(54, 34 / T.cam) / (42 * P), rot: Math.sin(t * 1.6) * 0.06, schrik: v < 2.8 ? 1 : 0, mond: v < 3.2 && Math.sin(v * 16) > 0 ? 1 : 0.1, armen: v < 3.2 ? [0.9, 0.9] : ligt ? [0.55, 0.55] : [0.2, 0.2], bril: ligt && veld.heet });
            mondB = B.mond;
            if (ligt && w.om("stoom", 0.14)) puf.erbij(S.X(bx) + (Math.random() - 0.5) * 24 * ms, S.Y(by) - 8 * ms, 1, 3.4 * ms, 12);
            if (v > 5.8 && v < 9.6) {
              // Zwijgend duwt hij hem naar een plekje in de zon.
              const zij = D[0] < huis.x ? 1 : -1, g = glad(klem((v - 5.8) / 0.6));
              (s.x = tussen(s.x, bx + zij * 46, g)), (s.y = tussen(s.y, by + 2, g)), (s.h = zij > 0 ? Math.PI : 0), (s.gas = 1);
            } else if (v >= 9.6) (s.h += klem(Math.atan2(Math.sin(-0.5 - s.h), Math.cos(-0.5 - s.h)), -dt * 3, dt * 3)), (s.gas = 1), v > 11.6 && ((s.x += Math.cos(s.h) * (v - 11.6) * 260 * dt), (s.y += Math.sin(s.h) * (v - 11.6) * 260 * dt));
            if (v > 13.6) this.duur = Math.min(this.duur, t);
          }
        }
        puf.teken(dt);
        sloep16(S, S.X(s.x), S.Y(s.y), s.h, ms, t, s.gas);
        T.stand("SPELER 1", punten, t);
        logo(S, "ROTSENVELD", t - 0.3, 3.6, S.tel ? 0.1 : 0.05);
        if (huis?.raak && mondB) {
          const v = t - huis.raak;
          mondS = [S.X(s.x), S.Y(s.y) - 14 * ms];
          zeg(S, "HÉ!", ...mondB, AL.groen[4], v - 0.5, 1);
          zeg(S, "IK WOONDE DAAR!", ...mondB, AL.groen[4], v - 1.6, 1.7);
          zeg(S, "EH… SORRY?", ...mondS, AL.geel[4], v - 3.6, 1.7);
          zeg(S, veld.heet ? "O. WEL LEKKER WARM." : "O. MOOI UITZICHT.", ...mondB, AL.groen[4], v - 10, 2.2);
        }
        T.eind();
      },
    };
  };

  // ------------------------------------------------------------------ Scènes die over je eigen lijnen gaan
  // Een weg over je lijnen als één lang lint: van afstand naar plek. R komt uit veld.weg() of is een rij [lichaam, lijn].
  const lint = (R) => {
    const D = [0];
    for (let k = 1; k < R.length; k++) D.push(D[k - 1] + Math.hypot(R[k][0].x - R[k - 1][0].x, R[k][0].y - R[k - 1][0].y));
    return {
      R, D, tot: D.at(-1),
      // Waar je bent na s maten: plek, richting, en op welke lijn (f: hoe ver, gerekend vanaf het begin van die lijn zelf).
      op(s) {
        s = klem(s, 0, D.at(-1) - 0.01);
        let k = 1;
        while (k < D.length - 1 && D[k] <= s) k++;
        const [a] = R[k - 1], [b, i] = R[k], u = (s - D[k - 1]) / (D[k] - D[k - 1] || 1);
        return { x: tussen(a.x, b.x, u), y: tussen(a.y, b.y, u), h: Math.atan2(b.y - a.y, b.x - a.x), i, a, b, u, k, L: D[k] - D[k - 1] };
      },
      bij: (p) => D[R.findIndex(([q]) => q === p)] ?? -1,
    };
  };
  // Zoveel gewicht op deze plek van de lijn. Geeft terug hoe ver hij daar zakt.
  const drukop = (w, q, zak) => {
    if (q.i < 0) return 0;
    const z = Math.min(zak, q.L * 0.3) * 4 * q.u * (1 - q.u), l = w.lijnen.find((e) => e[2] === q.i);
    if (z > 0.3 && l) w.buig(q.i, l[0] === q.a ? q.u : 1 - q.u, 0, z);
    return z;
  };
  // Het lichaam dat het verst van p af ligt, gemeten over de lijnen.
  const verste = (w, veld, p, niet = () => false) => {
    let beste = null, ver = 0;
    for (const q of w.lichamen) if (q !== p && !niet(q)) {
      const R = veld.weg(p, q, niet);
      if (R && lint(R).tot > ver) (ver = lint(R).tot), (beste = R);
    }
    return beste;
  };

  // ---- Happer: een klein zwart gat eet de lichtjes van je lijnen. En dan alles.
  SCENES.arcade_happer = (w) => {
    const T = toneel(w), { S, veld, veer, P, puf, eens } = T, { zon, gat } = veld;
    if (!zon) return null;
    const heen = verste(w, veld, zon, (p) => p === gat);
    if (!heen || heen.length < 4) return null;
    // Van ver weg naar de zon, en daarna heet en wel weer terug.
    const m = T.maat(40, 25, 24), rij = [...heen].reverse(), R = rij.map(([p], i) => [p, i ? rij[i - 1][1] : -1]), V0 = Math.max(150, lint(R).tot / 5.4), AAN = 0.9 + lint(R).tot / V0, HEET = AAN + 1.9, spoken = [], bron = w.nevels.length ? w.nevels : w.sterren.slice(0, 2), KN = bron.map((p) => (p.soort === "nevel" ? nevelkleur(p) : AL.paars));
    for (let i = 0; i < 3; i++) spoken.push({ n: bron[i % bron.length], T: i === 2 && bron.length < 3 ? AL.roze : KN[i % KN.length], i, op: 0 });
    // De lichtjes: precies die van jouw lijnen.
    const eten = [];
    for (const [a, b, i] of w.lijnen) {
      const l = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.round((l - 40) / 30));
      for (let j = 0; j < n; j++) eten.push({ a, b, i, f: (20 + ((j + 0.5) / n) * (l - 40)) / l, weg: 0 });
    }
    const V1 = V0 * 1.05, VANG = [1, 1.9, 2.8].map((q) => HEET + q), prooi = [...R].reverse().map(([p]) => p).find((p, i) => p.soort === "planeet" && i > 1) || w.planeten[0], OPETEN = Math.max(VANG[2] + 0.5, HEET + (prooi ? (lint(R).tot - lint(R).bij(prooi)) / V1 : 4)), VOL = OPETEN + 0.4, BOER = VOL + 3.6, MAMA = BOER + 1.5, EIND = MAMA + (gat ? 6.4 : 2.5);
    let punten = 0;
    return {
      duur: EIND, snel: true, klaar: () => w.voor.parentElement?.classList.remove("pulsloos"),
      teken(t, dt) {
        T.begin();
        w.voor.parentElement?.classList.toggle("pulsloos", t < EIND - 1);
        const c = w.c, Lt = lint(R), sHeen = klem((t - 0.9) * V0, 0, Lt.tot - zon.r * 0.9), sTerug = Lt.tot - zon.r * 0.9 - Math.max(0, t - HEET) * V1, ip = R.findIndex(([p]) => p === prooi), bijProoi = prooi && ip > 0 ? Lt.D[ip] + prooi.r * 0.6 : Lt.tot * 0.3, verder = ip > 0 ? tussen(bijProoi, (Lt.D[ip] + Lt.D[ip - 1]) / 2, glad(klem((t - VOL) / 1.1))) : bijProoi, s = t < HEET ? sHeen : t < VOL ? Math.max(bijProoi, sTerug) : verder, heet = t > AAN + 0.4 ? 1 - zacht(t, VANG[2] + 0.2, VANG[2] + 1.4) : 0;
        const q = Lt.op(s), n = VANG.filter((e) => t > e).length, dik = t > BOER ? Math.max(0, 0.9 * (1 - (t - BOER) * 4)) : n * 0.12 + zacht(t, OPETEN, VOL) * 0.55, hik = t > VOL && t < BOER ? Math.max(0, Math.sin((t - VOL) * 5.4)) ** 8 : 0;
        // ---- de lichtjes op de lijnen
        optellen(c, () => {
          for (const e of eten) {
            const x = tussen(e.a.x, e.b.x, e.f), y = tussen(e.a.y, e.b.y, e.f);
            if (!e.weg && t < BOER && Math.hypot(x - q.x, y - q.y) < 15) (e.weg = t), (punten += 10);
            const k = e.weg && t < BOER + 0.8 ? 0 : 0.7 + 0.3 * Math.sin(t * 5 + e.f * 30 + e.i);
            if (k) lichtvlek(c, x, y, 7, "150,205,255", k * 0.8), lichtvlek(c, x, y, 2.6, "255,255,255", k);
          }
        });
        // ---- hij loopt over de lijn, en die zakt door. Hoe voller, hoe dieper
        const zak = drukop(w, q, 6 + n * 7 + (t < BOER ? dik * 70 : 0)) + (t > VOL && t < BOER ? Math.sin((t - VOL) * 5.4) * 3 : 0), links = Math.cos(q.h) < 0, kant = t < HEET ? (links ? -1 : 1) : links ? 1 : -1;
        let x = q.x, y = q.y + zak - (12 * m * P) * (1 + dik * 0.9), rot = klem(Math.atan(Math.tan(q.h)) * 0.5, -0.5, 0.5), schrik = 0, bek = 0.5 + 0.5 * Math.sin(t * 17), blij = 0;
        if (t < 0.9) (y = tussen(T.z.y0 - 40, y, (t / 0.9) ** 2)), (bek = 0.2);
        if (t > AAN && t < HEET) {
          // Eén hapje van de zon. Dat had hij beter niet kunnen doen.
          const u = t - AAN;
          bek = u < 0.45 ? 1 : 0.15 + (u > 0.8 ? Math.abs(Math.sin(t * 20)) * 0.4 : 0), (schrik = u > 0.8 ? 1 : 0);
          if (u > 0.8) (y -= Math.abs(Math.sin(u * 12)) * 14), (x += Math.sin(t * 50) * 1.4);
          w.duw(zon, { schaal: 1 - 0.2 * Math.exp(-Math.max(0, u - 0.4) * 1.6) * (u > 0.4 ? 1 : 0) });
          if (u > 0.8 && w.om("oren", 0.05)) for (const k of [-1, 1]) puf.erbij(S.X(x) + k * 9 * m, S.Y(y) - 4 * m, 1, 3.4 * m, 26 * m);
        }
        // ---- de spoken: komen uit je nevels, zitten hem achterna, en dan andersom
        for (const g of spoken) {
          const start = 1 + g.i * 0.5, bang = t > HEET ? 1 : 0, op = t > VANG[g.i], achter = tussen(210, 62, klem((t - start) / (AAN - start))) + g.i * 34, sg = t < HEET ? s - achter : Lt.tot - zon.r - 62 - g.i * 34 - Math.max(0, t - HEET - 0.25) * V1 * (1 - 0.2 * (1 - g.i * 0.12));
          if (t < start) continue;
          if (op && t < BOER) continue;
          let gx, gy, e = Lt.op(Math.max(4, sg));
          if (t < BOER) {
            const f = glad(klem((t - start) / 1.2)), vang = klem((t - VANG[g.i] + 0.28) / 0.28);
            (gx = tussen(g.n.x, e.x, f)), (gy = tussen(g.n.y, e.y - 10, f) + Math.sin(t * 5 + g.i) * 4);
            if (vang > 0) (gx = tussen(gx, x, vang)), (gy = tussen(gy, y, vang));
          } else {
            // Uitgeboerd. Kuchend terug naar de nevel.
            const u = (t - BOER) / 2.6, f = glad(klem(u - g.i * 0.1));
            if (f >= 1) continue;
            (gx = tussen(x + (g.i - 1) * 30, g.n.x, f)), (gy = tussen(y - 20, g.n.y, f) - Math.sin(f * Math.PI) * (70 + g.i * 24));
            if (eens(`kuch${g.i}`, BOER + 0.5 + g.i * 0.4, t, () => w.tekst("KUCHE KUCHE", gx, gy - 24, 13, "#E0C8FF"))) puf.erbij(S.X(gx), S.Y(gy), 4, 3 * m, 24);
          }
          const vl = t > HEET ? -1 : 1, dir = Math.cos(e.h) < 0 ? -1 : 1;
          spook16(S, S.X(gx), S.Y(gy), t + g.i, { m: m * 0.95, T: g.T, bang: t < BOER ? bang : 0, kant: dir * vl, hoest: t > BOER ? Math.max(0, Math.sin(t * 14)) * 2 : 0 });
          if (t < start + 0.8) w.duw(g.n, { schaal: 1.08, licht: 1.4 });
        }
        for (const [i, e] of VANG.entries()) eens(`hap${i}`, e, t, () => ((punten += 200 * 2 ** i), w.tekst("HAP", x, y - 30, 20, "#FFE27A")));
        // ---- vuur uit zijn keel, als hij heet is
        if (t > HEET - 0.4 && t < VANG[2] + 0.3) {
          bek = 1;
          if (w.om("vuur", 0.02)) for (let i = 0; i < 2; i++) w.vonken.push({ x: x + kant * 14, y: y + 3, vx: kant * (170 + Math.random() * 120) * Math.abs(Math.cos(q.h)) , vy: (t > HEET ? -1 : 1) * Math.sin(q.h) * 200 * 1 + (Math.random() - 0.5) * 60, t: 0, leven: 0.35 + Math.random() * 0.25, maat: 5 + Math.random() * 5, kleur: een(["#FFE27A", "#FF9A3C", "#F0502C"]) });
        }
        // ---- een hele planeet. Die past er net in
        let bol = null;
        if (prooi) {
          if (t > OPETEN - 0.3 && t < BOER) {
            const f = klem((t - OPETEN + 0.3) / 0.3);
            w.duw(prooi, { dx: (x - prooi.x) * f, dy: (y - prooi.y) * f, schaal: 1 - f * 0.9, weg: f });
            if (f < 1) bek = 1;
          } else if (t >= BOER && t < BOER + 1.6) {
            // En er weer uit.
            const f = klem((t - BOER) / 1.5), g = glad(f);
            w.duw(prooi, { dx: (x - prooi.x) * (1 - g), dy: (y - prooi.y) * (1 - g) - Math.sin(g * Math.PI) * 130, schaal: 0.3 + 0.7 * klem(f * 3), hoek: (1 - g) * 14 });
            bol = f;
          }
          eens("terug", BOER + 1.5, t, () => veer.tik(prooi, 0.4, 1, 0.9, false));
        }
        if (t > VOL && t < BOER) (bek = hik > 0.3 ? 0.4 : 0.02), (schrik = hik), (y -= hik * 9);
        if (t > BOER - 0.6 && t < BOER) bek = 0.1 + Math.sin(t * 40) * 0.06;
        let mz = m, weg = 0;
        if (t > BOER) {
          // De terugslag: achterstevoren de hemel door. Recht op het zwarte gat af.
          const u = klem((t - BOER - 0.15) / (MAMA - BOER - 0.15)), D = gat ? [gat.x - 46 * (gat.x > x ? 1 : -1), gat.y - 8] : [x + 900, y - 300];
          (x = tussen(x, D[0], glad(u))), (y = tussen(y, D[1], glad(u)) - Math.sin(u * Math.PI) * 90), (rot = u < 1 ? u * 13 : 0), (bek = u < 1 ? 1 : 0.12), (schrik = u < 1 ? 1 : 0);
          if (gat && t > MAMA + 3.8) (weg = klem((t - MAMA - 3.8) / 1.2)), (x = tussen(D[0], gat.x, weg)), (y = tussen(D[1], gat.y, weg)), (mz = m * (1 - weg * 0.95));
        }
        puf.teken(dt);
        const H = mz > m * 0.08 ? happer16(S, S.X(x), S.Y(y), t, { m: mz, kant: t > MAMA && gat ? (gat.x > x ? 1 : -1) : kant, rot: rot * (t > BOER ? 1 : kant * (kant < 0 ? 1 : 1) * (Math.sin(q.h) * Math.cos(q.h) < 0 ? 1 : 1)), bek, heet, dik, schrik, blij }) : null, mond = H ? H.boven : [S.X(x), S.Y(y) - 20];
        // ---- het zwarte gat blijkt familie
        if (gat && t > MAMA - 0.5) {
          const u = zacht(t, MAMA - 0.3, MAMA + 0.2) * (1 - zacht(t, EIND - 0.9, EIND - 0.4)), gx = S.X(gat.x), gy = S.Y(gat.y) - 20 * m * u, kijk = Math.sign(x - gat.x) * 1.8, D = stand16(S, gx, gy, { m: m * 1.25 * u + 0.01 }), dicht = (t % 3.2) < 0.12, streng = t > MAMA + 1.3 && t < MAMA + 3.4;
          w.duw(gat, { schaal: 1 + 0.5 * u, licht: 1 + 0.3 * u });
          if (u > 0.05) {
            for (const k of [-1, 1]) {
              D.O(k * 6, 0, 5, dicht ? AL.nacht : AL.wit.slice(2));
              if (!dicht) D.O(k * 6 + kijk, 1, 2.2, [ZW]), D.vlek(k * 6 + kijk - 1, 0, 1.2, 1.2, WI);
              // Wimpers. Het is een mevrouw.
              for (const a of [-0.5, 0, 0.5]) D.lijn(k * 6 + Math.sin(a + k * 0.4) * 5, -4, k * 6 + Math.sin(a + k * 0.5) * 8, -8, ZW, 1);
              if (streng) D.lijn(k * 10, -9 + (k > 0 ? -2.4 : -2.4), k * 2, -6, ZW, 1.6);
            }
            D.rand(18);
          }
        }
        T.stand("SPELER 1", punten, t);
        logo(S, "HAPPER", t - 0.3, 3, S.tel ? 0.1 : 0.05);
        const bg = gat ? [S.X(gat.x), S.Y(gat.y) - 36 * m] : [0, 0];
        zeg(S, zon.maan ? "BRR! IJS! IJS!" : "HEET! HEET! HEET!", ...mond, K16.goud[3], t - AAN - 0.8, 1.1);
        if (t > VOL) for (const [i, u] of [0.35, 1.5, 2.65].entries()) eens(`hik${i}`, VOL + u, t, () => w.tekst("HIK", x + 16, y - 34, 20, "#FFFFFF"));
        if (eens("boer", BOER, t, () => w.vonk(x, y, { n: 34, kleur: ["#FFB27A", "#C9A6FF", "#FFFFFF"], kracht: 190, leven: 0.9, maat: 2.4 }))) for (const p of w.lichamen) if (p !== prooi) veer.tik(p, p.x - x, p.y - y, 1.1, false);
        const bu = t - BOER;
        if (bu > 0 && bu < 1.3) S.tekst(V("BOERP!"), klem(S.X(q.x) - breed(V("BOERP!"), 3 * S.ls) / 2, 4, S.B - breed(V("BOERP!"), 3 * S.ls) - 4), Math.max(20, S.Y(q.y) - 70 * m), (S.tel ? 2 : 3) * S.ls, ROODJ);
        if (gat) {
          zeg(S, "O. HOI MAM.", ...mond, K16.blauw[4], t - MAMA - 0.2, 1.1);
          zeg(S, "HEB JE WEER TUSSENDOOR GEGETEN?", ...bg, K16.oranje[4], t - MAMA - 1.4, 1.9);
          zeg(S, "…NEE. HIK.", ...mond, K16.blauw[4], t - MAMA - 3.3, 1.2);
        } else zeg(S, "PARDON.", ...mond, K16.blauw[4], t - BOER - 0.8, 1.4);
        T.eind();
      },
    };
  };

  // ---- Lichtslang: kruipt over je lijnen, eet je sterren op, en ziet dan een heerlijke staart
  SCENES.arcade_slang = (w) => {
    const T = toneel(w), { S, z, veld, veer, P, puf, eens, mx } = T, { zon, gat } = veld, KL = [AL.roze, AL.paars, AL.blauw, trap("#042A2C", "#0C6068", "#1EA4A0", "#5CE0C8", "#B8FFEC", "#F4FFFC"), AL.groen, AL.geel];
    if (w.sterren.length < 2 || !w.lijnen.length) return null;
    const rk = Math.max(9.5, 6 / T.cam), STAP = rk * 1.15;
    // Zijn weg: van een uithoek over de lijnen naar de zon, en dan een andere kant weer op.
    const begin = zon || w.lichamen[0], A = verste(w, veld, begin, (p) => p === gat) || [[begin, -1]], rij1 = [...A].reverse(), R1 = rij1.map(([p], i) => [p, i ? rij1[i - 1][1] : -1]), gebruikt = new Set(R1.map(([, i]) => i));
    // Terug langs lijnen waar hij nog niet was.
    const R2 = [[begin, -1]], gezien = new Set(R1.slice(0, -3).map(([p]) => p));
    for (let p = begin, n = 0; n < 9; n++) {
      const v = veld.buur.get(p).filter(([q]) => q !== gat && !gezien.has(q) && !R2.some(([e]) => e === q)).sort((a, b) => gebruikt.has(a[1]) - gebruikt.has(b[1]) || Math.random() - 0.5)[0];
      if (!v) break;
      R2.push(v), (p = v[0]);
    }
    const R = [...R1, ...R2.slice(1)], prooi = [...new Set(R.map(([p]) => p).filter((p) => p.soort === "ster"))];
    const T0 = 0.6, N0 = 12, PER = 4;
    // Van de lijnen af, de ruimte in, voor een rondje.
    let MAX = N0 + prooi.length * PER;
    const straal = () => (MAX * STAP * 1.02) / TAU, tm = (s) => T0 + (s + 60) / V0;
    let hap = null;
    // Zijn weg als één doorlopende lijn: over je lijnen, en met een boog om elke planeet heen.
    const maakpad = () => {
      const Q = [], M = new Map();
      R.forEach(([p], k) => {
        const a = R[k - 1]?.[0], b = R[k + 1]?.[0], vast = p.soort === "planeet" || p === zon, ruim = p === zon ? p.r + 24 : p.r + rk + 4, h1 = a && Math.atan2(a.y - p.y, a.x - p.x), h2 = b && Math.atan2(b.y - p.y, b.x - p.x), n0 = Q.length;
        if (!vast || !a || !b) Q.push([p.x, p.y]);
        else if (p === zon) {
          // Een krap bochtje vlak voor de zon.
          for (let i = 0; i <= 8; i++) {
            const g = h1 + Math.sin((i / 8) * Math.PI * 2) * 0.42, d = ruim + (1 - Math.sin((i / 8) * Math.PI)) * 22;
            Q.push([p.x + Math.cos(g) * d, p.y + Math.sin(g) * d]);
          }
        } else {
          let d = Math.atan2(Math.sin(h2 - h1), Math.cos(h2 - h1));
          if (Math.abs(d) < 2) d -= Math.sign(d || 1) * TAU;
          for (let i = 0; i <= 14; i++) Q.push([p.x + Math.cos(h1 + (d * i) / 14) * ruim, p.y + Math.sin(h1 + (d * i) / 14) * ruim]);
        }
        M.set(k, [n0, Q.length - 1]);
      });
      const D = [0];
      for (let i = 1; i < Q.length; i++) D.push(D[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]));
      return {
        tot: D.at(-1), einde: Q.at(-1),
        bij: (k) => (D[M.get(k)[0]] + D[M.get(k)[1]]) / 2,
        op(s) {
          let lo = 0, hi = D.length - 1;
          while (hi - lo > 1) {
            const m = (lo + hi) >> 1;
            D[m] <= s ? (lo = m) : (hi = m);
          }
          const u = klem((s - D[lo]) / (D[hi] - D[lo] || 1));
          return { x: tussen(Q[lo][0], Q[hi][0], u), y: tussen(Q[lo][1], Q[hi][1], u), h: Math.atan2(Q[hi][1] - Q[lo][1], Q[hi][0] - Q[lo][0]) };
        },
      };
    };
    const V0 = Math.max(175, maakpad().tot / 10);
    const plek = (Lt, C, s) => {
      if (s < 0) {
        const q = Lt.op(0);
        return [q.x - Math.cos(q.h) * -s, q.y - Math.sin(q.h) * -s - s * 0.3];
      }
      if (s < Lt.tot) {
        const q = Lt.op(s), g = Math.sin(s * 0.06) * 3.2;
        return [q.x - Math.sin(q.h) * g, q.y + Math.cos(q.h) * g];
      }
      // Het rondje: een cirkel in de vrije ruimte.
      const u = s - Lt.tot, E = { x: Lt.einde[0], y: Lt.einde[1] }, over = Math.min(1, u / C.aan), a = C.a0 + ((u - C.aan) / C.r) * C.k;
      const c1 = [C.x + Math.cos(a) * C.r, C.y + Math.sin(a) * C.r * C.pl];
      return u < C.aan ? [tussen(E.x, C.x + Math.cos(C.a0) * C.r, glad(over)), tussen(E.y, C.y + Math.sin(C.a0) * C.r * C.pl, over)] : c1;
    };
    let AU = Infinity;
    const spuug = [];
    return {
      duur: 60, snel: true,
      teken(t, dt) {
        T.begin();
        const c = w.c, Lt = maakpad(), E = { x: Lt.einde[0], y: Lt.einde[1] }, r = Math.min(straal(), w.H * 0.34, w.W * 0.3), C = { r, x: klem(E.x + (E.x < mx ? 1 : -1) * r * 0.9, z.x0 + r + 20, z.x1 - r - 20), y: z.y1 - r * 0.72 - 26, pl: 0.72, a0: -Math.PI / 2, k: E.x < mx ? 1 : -1 };
        C.aan = Math.hypot(E.x - C.x, E.y - (C.y - C.r * C.pl)) || 1;
        // Eén likje aan de zon houdt hem even op.
        const sZon = zon ? Lt.bij(R1.length - 1) - 6 : -1, tZon = sZon > 0 ? tm(sZon) : Infinity, rust = t > tZon ? Math.min(t - tZon, 1.7) : 0;
        let s = Math.min((t - T0 - rust) * V0 - 60, 1e9);
        // Hoeveel sterren hij op heeft.
        const op = prooi.filter((p) => (p.op ||= Lt.bij(R.findIndex(([q]) => q === p)) < s - 4 ? t : 0)).length, lang = N0 + op * PER;
        const eindS = Lt.tot + C.aan + Math.max(TAU * r * 0.87 * 0.98, lang * STAP * 0.96);
        if (s > eindS) (s = eindS), AU === Infinity && (AU = t);
        const na = t - AU, HIK0 = AU + 3.4, tussenpoos = klem(3.6 / prooi.length, 0.16, 0.6), teruggegeven = prooi.filter((_, i) => t > HIK0 + i * tussenpoos).length, klaar = HIK0 + prooi.length * tussenpoos + 0.7, nu = Math.max(5, lang - teruggegeven * PER - Math.max(0, na - 3.4) * 1.4), weg = Math.max(0, t - klaar - 2.6);
        // ---- het lijf, van staart naar kop
        const L = [], kopS = s + weg * V0 * 1.2, schrik = na > 0 && na < 1.6 ? 1 : 0;
        for (let i = 0; i <= nu; i++) {
          let [x, y] = plek(Lt, C, kopS - i * STAP);
          if (na > 0 && na < 2.6) (x += Math.sin(t * 46 + i) * 2.6 * Math.exp(-na * 1.6)), (y += Math.cos(t * 41 + i * 0.7) * 2.6 * Math.exp(-na * 1.6));
          L.push([x, y]);
        }
        // Zijn gewicht trekt de lijn waar zijn kop is een stukje omlaag.
        if (s > 0 && s < Lt.tot) {
          const K2 = lint(R), q = K2.op((s / Lt.tot) * K2.tot);
          drukop(w, q, 7);
        }
        optellen(c, () => L.forEach(([x, y], i) => i % 3 === 0 && lichtvlek(c, x, y, rk * 3.1, ["255,110,190", "170,110,255", "90,150,255", "70,230,210", "110,240,140", "255,210,90"][Math.floor(((i * 0.25 - t * 5) % 6) + 6) % 6], 0.3)));
        for (let i = L.length - 1; i > 0; i--) {
          // Bulten: elke ster die hij doorslikt, zakt langzaam naar achteren.
          const bult = prooi.reduce((n, p) => (p.op ? Math.max(n, Math.exp(-(((i * STAP - (t - p.op) * V0 * 0.42 - 8) / (STAP * 1.5)) ** 2))) : n), 0), staart = Math.min(1, (L.length - i) / 5), k = (rk / P) * (0.72 + 0.28 * staart) * (1 + bult * 0.62) * (0.4 + 0.6 * staart), q = Math.floor(((i * 0.25 - t * 5) % 6) + 6) % 6;
          S.bal(S.X(L[i][0]), S.Y(L[i][1]), k, KL[q], { extra: bult });
        }
        S.omlijn(0, 0, S.B, S.H);
        const [kx, ky] = L[0], [vx, vy] = L[1] || L[0], h0 = Math.atan2(ky - vy, kx - vx), lik = t > tZon - 0.4 && t < tZon + 0.5, au = t > tZon + 0.5 && t < tZon + 1.7, hik = na > 3.4 && t < klaar ? Math.max(0, 1 - (((t - HIK0) % tussenpoos) / tussenpoos) * 2) : 0;
        // ---- zijn kop: twee grote ogen, een brede bek en een tong van licht
        {
          const D = stand16(S, S.X(kx), S.Y(ky), { m: (rk / P / 7) * 1.12, kant: Math.cos(h0) < 0 ? -1 : 1, rot: Math.cos(h0) < 0 ? h0 - Math.PI : h0 }), hap2 = na > -0.7 && na < 0 ? 1 : na > 3.4 && t < klaar ? hik : au ? 0.7 : 0;
          const tong = lik ? 1 : Math.max(0, Math.sin(t * 3.4)) ** 6;
          if (tong > 0.1) D.L(9, 2, 10 + tong * 11, 2 + Math.sin(t * 20), 1.1, 1, ST.rood.slice(2)), D.L(10 + tong * 11, 2, 13 + tong * 11, -0.6, 0.9, 0.6, ST.rood.slice(2)), D.L(10 + tong * 11, 2, 13 + tong * 11, 4.4, 0.9, 0.6, ST.rood.slice(2));
          D.O(0, 0, 9, AL.groen, { ry: 7.6 }), D.O(6, 1 - hap2 * 2, 6.4, AL.groen, { ry: 4.6 });
          if (hap2 > 0.05) D.O(8, 3.4, 4.6, [K16.rood[0], K16.rood[0], K16.rood[1]], { ry: 1 + hap2 * 4 }), D.O(6, 5.6 + hap2 * 2.4, 6, AL.groen.slice(0, 5), { ry: 2.4 });
          else D.lijn(4, 3.6, 12, 3, AL.groen[0]);
          for (const [x, y] of [[1, -7], [6, -6.4]]) {
            D.O(x, y, 3.8 + schrik, AL.wit.slice(2));
            if (na > 0.1 && na < 1.2) D.lijn(x - 2, y - 2, x + 1.6, y, ZW, 1.2), D.lijn(x + 1.6, y, x - 2, y + 2, ZW, 1.2);
            else D.O(x + 1.3, y, 1.7, [ZW]), D.vlek(x + 0.6, y - 1.2, 1, 1, WI);
          }
          D.rand(24);
        }
        if (au && w.om("tong", 0.06)) puf.erbij(S.X(kx) + Math.cos(h0) * 12, S.Y(ky) + Math.sin(h0) * 12, 1, 4, 22);
        puf.teken(dt);
        // ---- je sterren: op, en later hik voor hik weer terug
        prooi.forEach((p, i) => {
          if (!p.op) return;
          const u = (t - HIK0 - i * tussenpoos) / 0.9;
          if (u < 0) return w.duw(p, { weg: 1 - 0.001 });
          if (u < 1) {
            const f = glad(u), x = tussen(kx, p.x, f), y = tussen(ky, p.y, f) - Math.sin(f * Math.PI) * 60;
            w.duw(p, { dx: x - p.x, dy: y - p.y, schaal: 0.6 + u * 0.4, licht: 1.6, hoek: (1 - f) * 9 });
            if (w.om(`st${i}`, 0.03)) w.vonk(x, y, { n: 1, kleur: ["#FFF6C0", "#BDE9FF"], kracht: 14, leven: 0.6, maat: 2.2 });
          } else if (u < 2.4) w.duw(p, { licht: 1 + 1.4 * Math.exp(-(u - 1) * 3), schaal: 1 + 0.6 * Math.exp(-(u - 1) * 4) });
          if (eens(`hik${i}`, HIK0 + i * tussenpoos, t, () => i % Math.max(1, Math.round(prooi.length / 7)) === 0 && w.tekst("HIK", kx, ky - 26, 16, "#FFFFFF"))) veer.tik(p, 0, 0, 0, false);
        });
        T.stand("LENGTE", nu, t, 1);
        logo(S, "LICHTSLANG", t - 0.3, 3, S.tel ? 0.1 : 0.05);
        const mond = [S.X(kx), S.Y(ky) - (rk * 2.4) / P];
        if (zon) zeg(S, zon.maan ? "BRR. IJSJE." : "AU! HEET!", ...mond, K16.goud[3], t - tZon - 0.55, 1.1);
        zeg(S, "AU!", ...mond, K16.roze[4], na - 0.05, 1.1);
        zeg(S, "…DAT WAS IK ZELF.", ...mond, AL.groen[4], na - 1.5, 1.8);
        zeg(S, "WAT WAS DAT LEKKER.", ...mond, AL.groen[4], t - klaar - 0.6, 2);
        if (weg > 4) this.duur = Math.min(this.duur, t);
        T.eind();
      },
    };
  };

  // ---- Zweefrace: over je lijnen, van de zon naar het zwarte gat. Dat laatste had iemand moeten zeggen
  SCENES.arcade_race = (w) => {
    const T = toneel(w), { S, veld, veer, P, puf, eens } = T, { zon, gat } = veld;
    if (!gat) return null;
    // De mooiste route: een lange, met planeten erop.
    let R = null;
    const start = zon || [...w.lichamen].sort((a, b) => a.x - b.x)[0], zoek = (p, pad) => {
      if (p === gat) return void ((!R || lint(pad).tot > lint(R).tot) && (R = pad));
      if (pad.length > 14) return;
      for (const [q, i] of veld.buur.get(p)) if (!pad.some(([e]) => e === q) && (n += 1) < 4000) zoek(q, [...pad, [q, i]]);
    };
    let n = 0;
    zoek(start, [[start, -1]]);
    if (!R || R.length < 3) return null;
    const m = T.maat(34, 21, 30), tot0 = lint(R).tot, GO = 3.4, DUUR = klem(tot0 / 150, 6, 11), STOP = GO + DUUR, SLAK = STOP + 7.6, WIN = SLAK + 1.9, EIND = WIN + 5.6;
    const L = [{ K: AL.rood || ST.rood, A: AL.groen, z: 0.2, k: 1 }, { K: AL.blauw, A: AL.roze, z: 1.9, k: 2 }, { K: AL.geel, A: AL.paars, z: 3.7, k: 3 }];
    const stopper = (i) => lint(R).tot - gat.r - 62 - i * 52;
    // Een zweefkar met een alien erin.
    const kar = (X, Y, q, t, rot, kant, gas, rem) => {
      const D = stand16(S, X, Y, { m, kant, rot }), c = w.c;
      if (gas > 0.05) optellen(c, () => {
        for (let i = 0; i < 6; i++) {
          const e = D.Q(-15 - i * 3.6 * gas, -4);
          lichtvlek(c, S.x(e[0]), S.y(e[1]), (6.4 - i * 0.9) * P * m, i > 2 ? "70,120,255" : "150,220,255", 0.9 - i * 0.13);
        }
        const e = D.Q(0, 1.4);
        lichtvlek(c, S.x(e[0]), S.y(e[1]), 14 * P * m, "120,200,255", 0.5, 4 * P * m);
      });
      alien16(S, ...D.Q(-3, -3), t + q.z, { m: m * 0.62, kant, rot, K: q.A, zit: true, benen: false, armen: [0.4, 0.45], rand: false, schrik: rem ? 1 : 0, mond: rem ? 1 : 0 });
      D.P([[-14, -9], [-9, -7], [4, -6], [16, -3], [17, 0], [8, 2], [-12, 2], [-15, -3]], q.K, { glans: 1.2 }), D.P([[-16, -14], [-11, -13], [-9, -7], [-14, -8]], q.K, { extra: 0.6 });
      D.O(-1, -3.2, 3.2, AL.wit.slice(2)), D.vlek(-1, -3, 1, 3.4, ZW), D.O(12, 1.6, 2.2, AL.steen, { ry: 1.4 }), D.O(-9, 1.6, 2.6, AL.steen, { ry: 1.6 });
      D.rand(32);
    };
    const slak = (X, Y, t, rot, kant, k = 1) => {
      const D = stand16(S, X, Y, { m: m * k, kant, rot }), kr = Math.sin(t * 5) * 1.2;
      D.L(-12, -1.6, 9 + kr, -1.6, 2, 2.6, AL.geel), D.L(8 + kr, -2, 12 + kr, -9, 2.6, 2.4, AL.geel);
      for (const x of [11, 14]) D.L(x + kr, -10, x + 1.4 + kr, -15 + Math.sin(t * 3 + x), 0.7, 0.6, AL.geel), D.O(x + 1.6 + kr, -16 + Math.sin(t * 3 + x), 1.8, AL.wit.slice(2)), D.vlek(x + 2.4 + kr, -16 + Math.sin(t * 3 + x), 1, 1, ZW);
      for (const [r, T2] of [[8, AL.paars], [5.6, AL.roze], [3.2, AL.paars], [1.3, AL.roze]]) D.O(-3 + (8 - r) * 0.16, -9 + (8 - r) * 0.1, r, T2);
      // Rugnummer en een raketje dat het niet doet.
      D.P([[-15, -13], [-9, -15], [-8, -12], [-14, -10]], ST.rood), D.L(12 + kr, -5.6, 14.6 + kr, -5, 0.6, 0.6, [K16.rood[0]]);
      D.rand(24);
    };
    return {
      duur: EIND, snel: true,
      teken(t, dt) {
        T.begin();
        const c = w.c, Lt = lint(R), zet = (s, zij, doe) => {
          const q = Lt.op(s), [nx, ny, rot] = bovenlangs(q.a, q.b), zak = drukop(w, q, 9), kant = (q.b.x - q.a.x) * Math.cos(rot) + (q.b.y - q.a.y) * Math.sin(rot) < 0 ? -1 : 1;
          // Over een planeet heen springen ze.
          let hop = 0;
          for (const p of [q.a, q.b]) if (p.soort === "planeet") {
            const d = Math.hypot(q.x - p.x, q.y - p.y), b = p.r + 46;
            if (d < b) hop = Math.max(hop, (1 - (d / b) ** 2) * (p.r + 26));
          }
          const h = 5 + zij * 5 + hop;
          doe(q.x + nx * h, q.y + ny * h + zak, rot, kant, hop, q);
        };
        // ---- het startsein, en dan los
        const u = klem((t - GO) / DUUR), rem = t > STOP - 0.9;
        const stand = L.map((q, i) => {
          const dolle = Math.sin(u * 9 + q.z) * 26 * Math.sin(u * Math.PI) + Math.sin(u * 17 + q.z * 2) * 14 * Math.sin(u * Math.PI), e = stopper(i);
          return { q, i, s: tussen(start.r + 88 - i * 31, e, u ** 1.15 * (1 - 0.12 * (1 - u) * u)) + dolle };
        });
        // De slak vertrekt ook. Rustig aan.
        const sSlak = t < GO ? start.r + 6 : t < SLAK ? tussen(start.r + 6, stopper(0) + 44, glad(klem((t - GO) / (SLAK - GO))) ** 1.3) : tussen(stopper(0) + 44, Lt.tot, klem((t - SLAK) / (WIN - SLAK)));
        for (const e of [...stand].sort((a, b) => a.s - b.s)) zet(e.s, (e.i % 2) * 0.8, (x, y, rot, kant, hop, q) => {
          const tril = t < GO ? Math.sin(t * 50 + e.i) * 0.7 : rem && t < STOP + 0.6 ? Math.sin(t * 60) * 1.2 : 0;
          (e.x = x), (e.y = y), kar(S.X(x) + tril, S.Y(y) + Math.sin(t * 7 + e.i * 2) * 0.8, e.q, t, rot + (hop ? -0.18 * kant : 0) + (rem && t < STOP + 0.4 ? 0.16 * kant : 0), kant, t < GO ? 0.3 + 0.2 * Math.sin(t * 30) : rem ? 0 : 1, rem);
          if (rem && t < STOP + 0.3 && w.om(`rem${e.i}`, 0.04)) w.vonk(x, y, { n: 2, kleur: ["#FFF3B0", "#FFB03A"], kracht: 80, leven: 0.5, maat: 1.6 });
          if (hop > 4) for (const p of [q.a, q.b]) if (p.soort === "planeet" && Math.hypot(x - p.x, y - p.y) < p.r + 40 && w.om(`hop${e.i}${p.id}`, 1)) veer.tik(p, 0, 1, 0.8, false);
        });
        const S2 = { x: 0, y: 0 };
        if (t < WIN) zet(sSlak, 0, (x, y, rot, kant) => {
          const f = klem((t - SLAK - 0.9) / (WIN - SLAK - 0.9)), k = 1 - f * 0.92;
          (S2.x = x), (S2.y = y), slak(S.X(x), S.Y(y), t, rot + f * f * 9, kant, k);
          if (t > GO && w.om("slijm", 0.35)) w.vonk(x, y + 4, { n: 1, kleur: ["#D8FFB0"], kracht: 3, leven: 2.2, maat: 2.2 });
        });
        // Bij de zon is het heet: daar wil iedereen snel weg.
        if (veld.heet && t < GO && w.om("zweet", 0.12)) puf.erbij(S.X(start.x) + (Math.random() - 0.3) * 60 * m, S.Y(start.y - start.r) - 6 * m, 1, 3 * m, 14 * m);
        puf.teken(dt);
        // ---- het zwarte gat trekt alvast
        const open = zacht(t, STOP - 1, STOP) * (1 - zacht(t, EIND - 1.2, EIND - 0.4)), slok = Math.exp(-(((t - WIN) / 0.25) ** 2));
        w.duw(gat, { schaal: 1 + open * (0.45 + Math.sin(t * 15) * 0.05) + slok * 0.6, licht: 1 + open * 0.4 });
        if (open > 0.2 && w.om("zuig", 0.05)) {
          const g = Math.random() * TAU, r = 70 + Math.random() * 60, x = gat.x + Math.cos(g) * r, y = gat.y + Math.sin(g) * r;
          w.vonken.push({ x, y, vx: (gat.x - x) * 1.3 - (gat.y - y) * 0.6, vy: (gat.y - y) * 1.3 + (gat.x - x) * 0.6, t: 0, leven: 0.7, maat: 2, kleur: een(["#FFB27A", "#C9A6FF", "#FFFFFF"]) });
        }
        // "FINISH", in blokjesletters boven het gat.
        const fi = V("FINISH"), fs = (S.tel ? 1 : 1) * S.ls;
        if (t > 0.6 && t < EIND - 1) S.tekst(fi, S.X(gat.x) - breed(fi, fs) / 2, S.Y(gat.y - gat.r) - 16 * S.ls + Math.sin(t * 3) * 2, fs, Math.floor(t * 3) % 2 ? WI : K16.goud[3]);
        const af = t - 0.9;
        for (const [i, q] of ["3", "2", "1", "GO!"].entries()) if (af > i * 0.8 + 0.1 && af < i * 0.8 + 0.8) S.tekst(V(q), S.X(start.x) - breed(V(q), 3 * S.ls) / 2 + 6 * S.ls, Math.max(14, S.Y(start.y - start.r) - 52 * m), (S.tel ? 2 : 3) * S.ls, i === 3 ? (j) => K16.groen[klem(4 - (j >> 1), 1, 4)] : ROODJ);
        logo(S, "ZWEEFRACE", t - 0.3, 3, S.tel ? 0.1 : 0.05);
        // ---- wie wil er winnen?
        const mond = (i) => [S.X(stand[i].x), S.Y(stand[i].y) - 27 * m], KT = [ST.rood[4], AL.blauw[4], AL.geel[4]];
        zeg(S, "WACHT. DAT IS DE FINISH?", ...mond(0), KT[0], t - STOP - 0.3, 1.9);
        zeg(S, "NA JOU.", ...mond(1), KT[1], t - STOP - 2.2, 1.1);
        zeg(S, "NEE NEE, NA JOU.", ...mond(2), KT[2], t - STOP - 3.2, 1.4);
        zeg(S, "IK WORD GRAAG TWEEDE.", ...mond(0), KT[0], t - STOP - 4.6, 1.8);
        const sm = [S.X(S2.x), S.Y(S2.y) - 22 * m];
        zeg(S, "MAG IK ER EVEN LANGS?", ...sm, AL.geel[4], t - SLAK + 1.1, 1.5);
        if (eens("win", WIN, t, () => w.vonk(gat.x, gat.y, { n: 50, kleur: BOTS16, kracht: 220, leven: 1.6, maat: 3, hoekig: true }))) for (const p of w.lichamen) if (p !== gat) veer.tik(p, p.x - gat.x, p.y - gat.y, 0.6, false);
        const v = t - WIN, gm = [S.X(gat.x), S.Y(gat.y - gat.r * 1.6) - 6 * m];
        zeg(S, "GEWONNEEEEN!", ...gm, AL.geel[4], v - 0.3, 1.5);
        // De beker komt eruit. Een beetje uitgerekt.
        if (v > 1.9) {
          const f = glad(klem((v - 1.9) / 0.9)), x = S.X(gat.x) + f * 4 * m, y = S.Y(gat.y) - f * 44 * m, D = stand16(S, x, y, { m: m * (0.2 + f * 0.8), rot: Math.sin(t * 2) * 0.12 });
          D.L(0, 18, 0, -8, 1, 1, AL.geel), D.P([[-5, 18], [5, 18], [6, 21], [-6, 21]], AL.geel), D.P([[-4, -24], [4, -24], [2, -8], [-2, -8]], AL.geel, { glans: 1 }), D.L(-4, -21, -7, -17, 0.8, 0.8, AL.geel), D.L(-7, -17, -3, -12, 0.8, 0.8, AL.geel), D.L(4, -21, 7, -17, 0.8, 0.8, AL.geel), D.L(7, -17, 3, -12, 0.8, 0.8, AL.geel);
          D.rand(32);
        }
        zeg(S, "HIJ IS WEL WAT UITGEREKT.", ...mond(1), KT[1], v - 3, 2);
        T.eind();
      },
    };
  };
  const BOTS16 = ["#FF8AC8", "#FFD27A", "#7FE0C4", "#8FD3FF", "#C9B8FF", "#FFFFFF"];

  // ------------------------------------------------------------------ Flipperkast: je sterrenbeeld is de kast
  // De planeten zijn de bumpers, je lijnen de katapulten, het zwarte gat de vanger. Er komt alleen een bal bij.
  function bal16(S, X, Y, r, h, { heet = 0, open = 0 } = {}) {
    const m = r / 9, D = stand16(S, X, Y, { m, rot: h }), T = heet > 0.3 ? K16.oranje.map((q, i) => (heet > 0.7 && i > 1 ? K16.goud[i] : q)) : AL.wit;
    if (!open) {
      D.O(0, 0, 9, T), D.L(-8.4, 0, 8.4, 0, 1.2, 1.2, AL.steen);
      // Er kijkt iemand door een ruitje naar buiten.
      D.O(0, -0.4, 5, AL.nacht), D.O(0, 0.4, 3.8, AL.groen), D.O(-1.6, -1, 1.3, AL.wit.slice(3)), D.O(1.8, -1, 1.3, AL.wit.slice(3)), D.vlek(-1.4, -1, 0.8, 0.8, ZW), D.vlek(2, -1, 0.8, 0.8, ZW), D.O(0.2, 2.2, 1.2, [ZW], { ry: 1.4 });
      D.rand(13);
    } else {
      for (const k of [-1, 1]) {
        const E = stand16(S, ...D.Q(k * open * 14, open * 8), { m, rot: h + k * open * 1.2 });
        E.P([[0, -9], [k * 6, -7], [k * 9, 0], [k * 6, 7], [0, 9]], T, { rand: 2.4 * m, bol: 0.4 });
      }
      D.rand(30);
    }
  }
  SCENES.arcade_flipper = (w) => {
    const T = toneel(w), { S, z, cam, veld, veer, P, puf, eens, mx } = T, { zon, gat } = veld, r = Math.max(13, 8 / cam), STOP = 19, vast = w.lichamen.filter((p) => p.soort !== "nevel" && p !== gat);
    if (vast.length < 4 || !w.lijnen.length) return null;
    const los = [...w.lichamen].sort((a, b) => b.y - a.y)[0], nieuwe = (x, y, vx, vy) => ({ x, y, vx, vy, h: 0, heet: 0, t: 0, spoor: [] });
    let L = [], punten = 0, ballen = 3, wacht = 1, gegooid = 0, vang = null, tilt = 0, extra = false;
    const G = 270, raak = new Map(), bots = (p, n, k) => {
      (punten += n), raak.set(p.id, { p, t: w.t }), w.tekst(String(n), p.x, p.y - p.r - 12, n > 100 ? 20 : 15, n > 100 ? "#FFE27A" : "#FFFFFF"), w.vonk(k.x, k.y, { n: 9, kleur: ["#FFFFFF", "#FFE27A", "#8FD3FF"], kracht: 120, leven: 0.5, maat: 1.8 });
    };
    let klaar = null;
    return {
      duur: STOP + 11.5, snel: true,
      teken(t, dt) {
        T.begin();
        // ---- de volgende bal schiet van onderaf omhoog
        if (t < STOP - 1.5 && L.length < (t > 4 ? 2 : 1) && !vang && t > wacht) {
          // Het liefst midden door je sterrenbeeld heen, maar niet recht onder een ander.
          const q = een(vast), x = klem(q.x + (Math.random() < 0.5 ? -1 : 1) * (22 + Math.random() * 26), z.x0 + 60, z.x1 - 60), hoog = z.y1 - (Math.min(...vast.map((p) => p.y)) - 30);
          L.push(nieuwe(x, z.y1 + 20, (Math.random() - 0.5) * 60, -Math.sqrt(2 * G * hoog) * 1.02)), (wacht = t + 2.6), (L.at(-1).vrij = t + 0.55 * Math.sqrt((2 * hoog) / G)), gegooid++;
          for (let i = 0; i < 10; i++) puf.erbij(S.X(x) + (Math.random() - 0.5) * 20, S.B > 0 ? S.H - 2 : 0, 1, 5, 40);
        }
        const N = 4, d = dt / N;
        for (let s = 0; s < N; s++) for (const q of L) {
          (q.vy += G * d), (q.x += q.vx * d), (q.y += q.vy * d), (q.t += d);
          const [gx, gy, k] = veld.trek(q.x, q.y, 150), hit = veld.hitte(q.x, q.y);
          (q.vx += gx * 1700 * d), (q.vy += gy * 1700 * d), (q.heet = klem(q.heet + (hit > 0.1 ? hit * 2 : -0.3) * d));
          // Tegen een planeet, een ster of de zon: boing. Bij het afschieten vliegt hij er nog langs.
          if (!(q.vrij > t)) for (const p of vast) {
            const dx = q.x - p.x, dy = q.y - p.y, a = Math.hypot(dx, dy) || 1, ruim = (p.soort === "ster" ? 7 : p.r) + r;
            if (a > ruim) continue;
            const nx = dx / a, ny = dy / a, v = q.vx * nx + q.vy * ny;
            (q.x = p.x + nx * ruim), (q.y = p.y + ny * ruim);
            if (v > 0) continue;
            const kracht = p.soort === "ster" ? 170 : p === zon ? 560 : 390, uit = Math.max(kracht, -v * 0.9);
            (q.vx += (uit - v) * nx), (q.vy += (uit - v) * ny);
            if (p === zon && veld.heet) (q.heet = 1), w.om("heetbal", 1.2) && w.tekst("HEET!", q.x, q.y - 26, 18, "#FFC27A");
            bots(p, p.soort === "ster" ? 50 : p === zon ? 500 : 100, q), veer.tik(p, -nx, -ny, p.soort === "ster" ? 0.4 : 1.3, p.soort === "planeet");
          }
          // Op een lijn: die rekt uit, en katapulteert hem weg.
          for (const [a, b, i] of w.lijnen) {
            const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy, u = ((q.x - a.x) * dx + (q.y - a.y) * dy) / l2;
            if (u < 0.12 || u > 0.88 || q.vy < 60) continue;
            const l = Math.sqrt(l2), ny = -Math.abs(dx) / l, nx = (dy / l) * (dx > 0 ? 1 : -1), a2 = (q.x - a.x - dx * u) * nx + (q.y - a.y - dy * u) * ny;
            if (a2 > r || a2 < -26 || Math.abs(dx) / l < 0.35 || (q.lijn === i && t < q.lijnT + 0.5) || q.los > t) continue;
            q.op?.i === i || (q.kiest = Math.random());
            if (q.op?.i !== i && q.kiest < (a.y + b.y > los.y * 1.7 ? 0.12 : 0.5)) (q.los = t + 0.2);
            else {
              // Veer: hoe dieper, hoe harder terug.
              const diep = r - a2;
              (q.op = { i, u, t }), (q.vx += nx * diep * 210 * d * 6), (q.vy += ny * diep * 210 * d * 6);
              if (q.vx * nx + q.vy * ny > 0) (q.lijn = i), (q.lijnT = t), (q.vx += nx * 190 + (Math.random() - 0.5) * 120), (q.vy += ny * 190), w.tril(i, 9), (punten += 30);
            }
          }
          if (q.x < z.x0 + r) (q.x = z.x0 + r), (q.vx = Math.abs(q.vx) * 0.8);
          if (q.x > z.x1 - r) (q.x = z.x1 - r), (q.vx = -Math.abs(q.vx) * 0.8);
          const v = Math.hypot(q.vx, q.vy);
          if (v > 780) (q.vx *= 780 / v), (q.vy *= 780 / v);
          q.h += (q.vx * d) / r;
          // Het zwarte gat slikt hem in. Even later komen er drie uit.
          if (gat && k > 0.7 && Math.hypot(gat.x - q.x, gat.y - q.y) < gat.r + 8) (q.weg = true), (vang = vang || { t, n: extra ? 1 : 3 }), (extra = true), (punten += 1000);
          if (q.y > z.y1 + 40) q.weg = true;
        }
        for (const q of L) if (q.op && t - q.op.t < 0.05) {
          const l = w.lijnen.find((e) => e[2] === q.op.i), u = q.op.u, x = tussen(l[0].x, l[1].x, u), y = tussen(l[0].y, l[1].y, u);
          w.buig(q.op.i, u, (q.x - x) * 0.6, Math.max(0, q.y + r - y));
        }
        const had = L.length;
        L = L.filter((q) => !q.weg);
        if (had > L.length && !vang) (wacht = Math.min(wacht, t + 0.5)), (ballen = Math.max(0, ballen - 1));
        if (vang) {
          const u = t - vang.t;
          w.duw(gat, { schaal: 1 + Math.min(1, u * 2) * 0.6 + Math.sin(t * 30) * 0.06 });
          eens(`vang${vang.t}`, vang.t, t, () => w.tekst(vang.n > 1 ? "DRIE BALLEN!" : "SLURP", gat.x, gat.y - 34, 22, "#FFE27A"));
          if (u > 1.1) {
            for (let i = 0; i < vang.n; i++) {
              const h = -Math.PI / 2 + (i - (vang.n - 1) / 2) * 0.7 + (gat.x > mx ? -0.35 : 0.35);
              L.push(nieuwe(gat.x + Math.cos(h) * 60, gat.y + Math.sin(h) * 60, Math.cos(h) * 620, Math.sin(h) * 620));
            }
            veer.tik(gat, 0, 1, 1, false), (vang = null);
          }
        }
        for (const [id, q] of raak) {
          const u = t - q.t;
          if (u > 0.6) raak.delete(id);
          else w.duw(q.p, { licht: 1 + 1.3 * (1 - u / 0.6), schaal: 1 + 0.3 * Math.exp(-u * 7) * Math.cos(u * 22) });
        }
        // ---- en dan duwt er iemand tegen de kast
        if (t > STOP && !tilt) (tilt = t), (klaar = L[0] || nieuwe(mx, T.my, 0, 0)), (L = []);
        const na = tilt ? t - tilt : -1;
        if (tilt) {
          const uit = zacht(na, 0, 0.25) * (1 - zacht(na, 6.2, 7)), scheef = Math.sin(Math.min(1, na * 2.2) * Math.PI * 0.5) * (1 - zacht(na, 6, 6.8)) + Math.exp(-na * 2) * Math.sin(na * 24) * 0.6;
          for (const p of w.lichamen) w.duw(p, { licht: 1 - uit * 0.72, dx: -(p.y - T.my) * 0.07 * scheef, dy: (p.x - mx) * 0.07 * scheef, hoek: 0.07 * scheef });
          const X = tussen(klaar.x, mx, glad(klem(na / 1.6))), Y = tussen(klaar.y, z.y0 + w.H * 0.7, glad(klem(na / 1.6))), op2 = glad(klem((na - 1.8) / 0.7)), weg = klem((na - 9.2) / 1.6), m = T.maat(46, 30, 34);
          if (!op2) bal16(S, S.X(X), S.Y(Y), r / P, klaar.h + na * 5, { heet: klaar.heet });
          else {
            if (op2 < 1 || weg === 0) bal16(S, S.X(X), S.Y(Y + (weg ? 0 : 0) + (na > 2.6 ? (na - 2.6) ** 2 * 90 : 0)), r / P, 0, { open: op2 + Math.max(0, na - 2.5) });
            // Hij zit er al die tijd in. Wat duizelig.
            const zwaai = Math.exp(-(na - 1.8) * 0.5), A2 = alien16(S, S.X(X) + Math.sin(na * 6) * 5 * zwaai * m, S.Y(Y - weg ** 2 * w.H) + 15 * m, t, { m: m * (0.3 + 0.7 * op2), rot: Math.sin(na * 6) * 0.35 * zwaai, armen: na > 7 ? [0.9, 0.9] : [0.3, 0.3], schrik: na < 4 ? 0.6 : 0, mond: na > 7 && na < 8.4 ? 0.8 : 0.1 });
            if (na < 6) for (let i = 0; i < 4; i++) {
              const h = t * 6 + (i * TAU) / 4;
              S.tekst("+", A2.mond[0] + Math.cos(h) * 15 * m - 2, A2.mond[1] + Math.sin(h) * 4 * m - 4, 1, K16.goud[3]);
            }
            zeg(S, "WIE DUWT ER TEGEN DE KAST?!", A2.mond[0], A2.mond[1] - 6 * m, AL.groen[4], na - 2.8, 2.2);
            zeg(S, "…NOG EEN KEER!", A2.mond[0], A2.mond[1] - 6 * m, AL.groen[4], na - 7, 1.7);
          }
          const s = (S.tel ? 3 : 4) * S.ls, q = V("TILT!");
          if (na < 2.4 && Math.floor(na * 3.4) % 2 === 0) S.tekst(q, S.B / 2 - breed(q, s) / 2, S.H * 0.3, s, ROODJ);
        }
        for (const q of L) {
          q.spoor.push([q.x, q.y]), q.spoor.length > 9 && q.spoor.shift();
          optellen(w.c, () => q.spoor.forEach(([x, y], i) => lichtvlek(w.c, x, y, r * (0.4 + i * 0.1), q.heet > 0.4 ? "255,120,40" : "140,200,255", 0.07 + i * 0.03)));
          bal16(S, S.X(q.x), S.Y(q.y), r / P, q.h, { heet: q.heet });
        }
        puf.teken(dt);
        T.stand("SCORE", punten, t);
        for (let i = 0; i < ballen; i++) S.bal((14 + i * 14) * S.ls, 24 * S.ls, 4.4 * S.ls, AL.wit);
        logo(S, "FLIPPERKAST", t - 0.3, 3, S.tel ? 0.15 : 0.05);
        T.eind();
      },
    };
  };

  // ------------------------------------------------------------------ Planetenpingpong: twee van je planeten, en een bal die er genoeg van krijgt
  SCENES.arcade_pong = (w) => {
    const T = toneel(w), { S, z, veld, veer, P, puf, eens, my } = T, { zon } = veld, L = [...w.planeten].sort((a, b) => a.x - b.x);
    if (L.length < 2) return null;
    // De twee met de meeste ruimte ertussen.
    const A = L[0], Bp = L.at(-1), m = T.maat(30, 18, 24), pub = w.lichamen.filter((p) => p !== A && p !== Bp && p !== veld.gat);
    // Het hele verloop vooraf: steeds sneller heen en weer. Wie slaat er wanneer, en waar?
    const K = [];
    let t0 = 2.4, d = 1.25;
    for (let i = 0; i < 17; i++) K.push({ t: t0, k: i % 2, h: (Math.random() - 0.5) * 2 }), (t0 += d), (d = Math.max(0.24, d * 0.86));
    const STOP = K.at(-1).t + 0.16, HO = STOP + 0.4, WEG = HO + 5.4, RUZIE = WEG + 1.6, EIND = RUZIE + 5.2;
    const plek = (q) => {
      // Waar de planeet staat als hij slaat: hij schuift een stuk omhoog of omlaag.
      const p = q.k ? Bp : A, r = Math.min(w.H * 0.16, 90);
      return [p.x + (q.k ? -1 : 1) * (p.r + 13), klem(p.y + q.h * r, z.y0 + 40, z.y1 - 60), klem(p.y + q.h * r, z.y0 + 40, z.y1 - 60) - p.y];
    };
    const komeet = (X, Y, t, { benen = 0, loop = 0, schrik = 0, mond = 0, pleister = 0, heet = 0, kant = 1, rot = 0 } = {}) => {
      const D = stand16(S, X, Y, { m, kant, rot }), KL = heet ? K16.vuur.slice(0, 6).reverse() : AL.geel;
      if (benen) for (const k of [-1, 1]) {
        const v = Math.sin(t * 12) * k * 3.4 * loop;
        D.L(k * 3, 6, k * 3 + v, 6 + 6 * benen, 1.3, 1.2, K16.oranje), D.O(k * 3 + v + 1.4, 6.6 + 6 * benen, 2.3, ST.rood, { ry: 1.5 });
      }
      D.O(0, 0, 8, KL);
      for (const x of [-1.6, 3.8]) D.O(x, -2, 2.6 + schrik * 0.6, AL.wit.slice(2)), D.O(x + 0.8, -1.8, 1.1, [ZW]);
      if (mond > 0.1) D.O(1.4, 3.2, 2.2, [ZW], { ry: 0.6 + mond * 1.6 });
      else D.lijn(-1, 3.8, 3.6, 3.2, ZW);
      if (pleister) D.L(-5.4, -5.6, 0.6, -7.4, 1.3, 1.3, K16.roze.slice(2)), D.L(-3.6, -8.4, -1.4, -4.8, 1.3, 1.3, K16.roze.slice(2));
      D.rand(18);
      return D.Q(1, -12);
    };
    return {
      duur: EIND, snel: true,
      teken(t, dt) {
        T.begin();
        const c = w.c, i = K.findIndex((q) => t < q.t), spel = t < STOP;
        // ---- de twee spelers
        for (const [k, p] of [[0, A], [1, Bp]]) {
          const vorig = [...K].reverse().find((q) => q.k === k && q.t <= t), straks = K.find((q) => q.k === k && q.t > t);
          const y0 = vorig ? plek(vorig)[2] : 0, y1 = spel && straks ? plek(straks)[2] : 0, f = straks ? glad(klem((t - (vorig?.t ?? 0.8)) / Math.max(0.1, (straks.t - (vorig?.t ?? 0.8)) * 0.8))) : glad(klem((t - STOP) / 1)), stoot = vorig ? Math.exp(-(((t - vorig.t) / 0.09) ** 2)) : 0;
          const boos = t > RUZIE ? Math.sin(t * 30 + k) * 2.4 * (Math.floor((t - RUZIE) / 0.8) % 2 === k ? 1 : 0) : 0;
          w.duw(p, { dx: (k ? -1 : 1) * stoot * 16 + boos, dy: tussen(y0, y1, f), schaal: 1 + stoot * 0.16, licht: 1 + stoot * 0.7 });
          p.dyNu = tussen(y0, y1, f);
        }
        // ---- de bal
        let x, y, h = 0;
        const eind = plek(K.at(-1)), hier = [tussen(A.x, Bp.x, 0.5), tussen(eind[1], my, 0.4)];
        if (i > 0) {
          const a = K[i - 1], b = K[i], pa = plek(a), pb = plek(b), f = (t - a.t) / (b.t - a.t);
          (x = tussen(pa[0], pb[0], f)), (y = tussen(pa[1], pb[1], f) - Math.sin(f * Math.PI) * Math.min(60, (b.t - a.t) * 60)), (h = Math.atan2(pb[1] - pa[1], pb[0] - pa[0]));
          for (const e of [a]) eens(`tik${e.t}`, e.t, t, () => (w.vonk(...plek(e).slice(0, 2), { n: 12, kleur: ["#FFFFFF", "#FFE27A"], kracht: 150, leven: 0.4, maat: 1.8 }), w.tekst(e.k ? "PONG" : "PING", plek(e)[0], plek(e)[1] - 24, 14, "#FFFFFF")));
        } else if (i === 0) {
          const pb = plek(K[0]), f = klem((t - 1.2) / (K[0].t - 1.2));
          (x = tussen((A.x + Bp.x) / 2, pb[0], f)), (y = tussen(z.y0 - 30, pb[1], f * f));
        } else {
          const f = glad(klem((t - STOP) / 0.3));
          (x = tussen(eind[0], hier[0], f)), (y = tussen(eind[1], hier[1], f));
        }
        const snel = i > 0 ? klem(1 - (K[i].t - K[i - 1].t - 0.24) / 0.9) : 0, heet = spel && i > 9;
        if (spel && i >= 0) {
          optellen(c, () => {
            for (let j = 0; j < 14; j++) lichtvlek(c, x - Math.cos(h) * j * (5 + snel * 16), y - Math.sin(h) * j * (5 + snel * 16), (15 - j) * 1.3, heet ? (j < 4 ? "255,220,120" : "255,90,30") : "255,226,150", 0.8 - j * 0.055);
          });
          if (heet && w.om("vlam", 0.03)) w.vonk(x, y, { n: 1, kleur: ["#FFB03A", "#F0603C"], kracht: 40, leven: 0.5, maat: 3 });
        }
        // Het publiek kijkt mee: links, rechts, links, rechts.
        if (spel && i >= 0) for (const p of pub) w.duw(p, { dx: klem((x - p.x) / 40, -6, 6), hoek: klem((x - p.x) / 1400, -0.22, 0.22) });
        const na = t - STOP, loopt = t > WEG ? 1 : 0, wx = Math.max(0, t - WEG) * 105 * (x < (z.x0 + z.x1) / 2 ? -1 : 1);
        const mond = komeet(S.X(x + (na > 0 ? wx : 0)), S.Y(y - (loopt ? Math.abs(Math.sin(t * 12)) * 3 : 0)), t, { heet: heet ? 1 : 0, rot: spel ? t * 9 * (0.4 + snel) : na < 2 ? Math.sin(na * 14) * 0.5 * Math.exp(-na * 2) : 0, benen: klem(na * 2 - 0.4), loop: loopt, schrik: na > 0 && na < 1 ? 1 : 0, mond: (na > 0.4 && na < 5.2 && Math.sin(t * 17) > 0) || spel ? 0.9 : 0, pleister: na > 1.6, kant: loopt && wx < 0 ? -1 : 1 });
        eens("ho", STOP, t, () => puf.erbij(S.X(x), S.Y(y), 12, 5 * m, 60));
        puf.teken(dt);
        // De stand. Die klopt al een tijdje niet meer.
        const p1 = V("STAND"), n = Math.max(0, i < 0 ? 17 : i), st = `${Math.ceil(n / 2)} - ${n > 11 ? "?" : Math.floor(n / 2)}`;
        S.tekst(p1, S.B / 2 - breed(p1, S.ls) / 2, 7 * S.ls, S.ls, WI), S.tekst(st, S.B / 2 - breed(st, S.ls) / 2, 17 * S.ls, S.ls, K16.goud[3]);
        logo(S, "PLANETENPINGPONG", t - 0.2, 2.2, S.tel ? 0.14 : 0.11);
        zeg(S, "HO. STOP.", ...mond, AL.geel[4], t - HO, 1.2);
        zeg(S, "WETEN JULLIE HOE HARD DAT AANKOMT?", ...mond, AL.geel[4], t - HO - 1.4, 2.1);
        zeg(S, "IK GA NAAR HUIS.", ...mond, AL.geel[4], t - HO - 3.7, 1.6);
        const bA = [S.X(A.x), S.Y(A.y + (A.dyNu || 0) - A.r) - 6], bB = [S.X(Bp.x), S.Y(Bp.y + (Bp.dyNu || 0) - Bp.r) - 6];
        zeg(S, "WIE WON ER NOU?", ...bA, K16.blauw[4], t - RUZIE + 0.2, 1.4);
        zeg(S, "IK.", ...bB, K16.oranje[4], t - RUZIE - 1.3, 0.9), zeg(S, "NEE, IK.", ...bA, K16.blauw[4], t - RUZIE - 2.2, 1), zeg(S, "NEE, IK!", ...bB, K16.oranje[4], t - RUZIE - 3.1, 1);
        T.eind();
      },
    };
  };

  // ------------------------------------------------------------------ Game over: je hele sterrenbeeld geeft het op
  // Tot iemand op CONTINUE drukt. Doet niemand dat binnen tien tellen, dan is er altijd nog een alien die het niet uithoudt.
  SCENES.arcade_over = (w) => {
    const T = toneel(w), { S, z, veld, veer, P, puf, eens, mx } = T, { zon, gat } = veld, u1 = S.u, m = T.maat(40, 25, 34), doel = zon || gat || w.planeten[0];
    if (!doel) return null;
    const RAAK = 3.1, VAL = 3.9, TEL = VAL + 3.4, AUTO = TEL + 10, vak = w.voor.parentElement, L = [...w.lichamen].sort((a, b) => b.y - a.y), los = new Map(L.map((p, i) => [p, { t: VAL + i * 0.09 + Math.random() * 0.12, w: (Math.random() - 0.5) * 5, h: (Math.random() - 0.5) * 1.3, dx: (Math.random() - 0.5) * 60, z: Math.random() * 9 }]));
    const G = 900, diepte = (p) => z.y1 - (p.soort === "ster" ? 9 : p.soort === "nevel" ? 20 : p.r * 0.94) - 2;
    let knop = null, druk = null, wie = null;
    const start = [z.x0 - 60, z.y0 + w.H * 0.72];
    return {
      duur: 1e9, snel: true, klaar: () => (knop?.weg(), vak?.classList.remove("naamloos")),
      teken(t, dt) {
        T.begin();
        const c = w.c, cam = w.camera(), naD = druk == null ? -1 : t - druk;
        vak?.classList.toggle("naamloos", t > VAL && naD < 1.4);
        // ---- iemand let niet op
        if (t < RAAK) {
          const f = klem((t - 0.3) / (RAAK - 0.3)), x = tussen(start[0], doel.x, f), y = tussen(start[1], doel.y, f ** 1.5) - Math.sin(f * Math.PI) * 50 + Math.sin(t * 6) * 4, x2 = tussen(start[0], doel.x, f + 0.02), y2 = tussen(start[1], doel.y, (f + 0.02) ** 1.5) - Math.sin((f + 0.02) * Math.PI) * 50, k = doel === zon ? 1 : 1 - f ** 5 * 0.8;
          sloep16(S, S.X(x), S.Y(y), Math.atan2(y2 - y, x2 - x), m * k, t, 0.9);
          zeg(S, "LALALAA…", S.X(x), S.Y(y) - 16 * m, AL.groen[4], t - 0.7, 1.1), zeg(S, doel === zon && veld.heet ? "GOH. WARM HIER." : "WAT TREKT DAT ZO?", S.X(x), S.Y(y) - 16 * m, AL.groen[4], t - 1.95, 1.1);
        }
        eens("plof", RAAK, t, () => {
          w.knal(doel.x, doel.y, 1), w.vonk(doel.x, doel.y, { n: 30, kleur: ["#4CC8A4", "#FFE27A", "#FFFFFF"], kracht: 220, leven: 1.2, maat: 3, hoekig: true });
          for (const p of w.lichamen) if (p !== doel) veer.tik(p, p.x - doel.x, p.y - doel.y, 1.1, false);
        });
        if (t > RAAK) w.duw(doel, { schaal: 1 + 0.4 * Math.exp(-(t - RAAK) * 2.4) });
        // ---- een voor een laten ze los. PLOF. PLOF PLOF
        if (t > VAL) for (const p of L) {
          const q = los.get(p), u = t - q.t, d = diepte(p) - p.y;
          if (u < 0) continue;
          const v = Math.sqrt((2 * d) / G), na = u - v;
          let dy = u < v ? (G / 2) * u * u : d - (na < 0.44 ? Math.sin((na / 0.44) * Math.PI) * 38 : na < 0.7 ? Math.sin(((na - 0.44) / 0.26) * Math.PI) * 11 : 0), dx = q.dx * klem(u / (v + 0.7)), hoek = q.h * klem(u / (v + 0.7)), licht = tussen(1, 0.62, klem(na));
          if (eens(`neer${p.id}`, q.t + v, t, () => puf.erbij(S.X(p.x + dx), S.Y(z.y1 - 4), 3, 4 * u1, 26))) q.neer = t;
          if (naD > 0) {
            // En weer omhoog, elk naar zijn eigen plek.
            const f = klem((naD - 0.12 - (q.z % 1) * 0.5) / 1.15), g = f < 1 ? 1 - (1 - f) ** 2.4 : 1, over = f > 0 && f < 1 ? Math.sin(f * Math.PI) * 26 : 0;
            (dy = dy * (1 - g) - over), (dx *= 1 - g), (hoek = hoek * (1 - g) + (1 - g) * f * 6), (licht = tussen(licht, 1.5 - 0.5 * klem(naD - 1.6), klem(f * 2)));
            if (f === 1 && !q.op) (q.op = true), veer.tik(p, 0, -1, 0.6, false), w.vonk(p.x, p.y, { n: 6, kleur: ["#FFF6C0", "#FFFFFF"], kracht: 50, leven: 0.7, maat: 1.8 });
          }
          w.duw(p, { dx, dy, hoek, licht });
          // Kruisjes als ogen. Af en toe gluurt er een.
          if (p.soort !== "ster" && p.soort !== "nevel" && na > 0.3 && (naD < 0 || naD < 0.3)) {
            const X = S.X(p.x + dx), Y = S.Y(p.y + dy), k = klem((p.r / P) * 0.3, 2.4, 6), tel = t - TEL, gluurt = tel > 0 && Math.floor(tel + q.z) % 5 === 0 && tel % 1 > 0.35;
            for (const [i, x] of [-0.42, 0.42].entries()) {
              const cx = X + (x * p.r) / P, cy = Y - (0.12 * p.r) / P;
              if ((gluurt && i) || naD > 0) S.bal(cx, cy, k * 1.15, AL.wit.slice(3)), S.bal(cx, cy - k * 0.4, k * 0.5, [ZW]);
              else S.lijn(cx - k * 0.7, cy - k * 0.7, cx + k * 0.7, cy + k * 0.7, ZW, Math.max(1, Math.round(u1))), S.lijn(cx + k * 0.7, cy - k * 0.7, cx - k * 0.7, cy + k * 0.7, ZW, Math.max(1, Math.round(u1)));
            }
            S.bal(X + 1, Y + (0.36 * p.r) / P, k * 0.9, [ZW], { ry: k * 0.4 });
            if (!gluurt && naD < 0) S.bal(X + k * 0.7, Y + (0.5 * p.r) / P, k * 0.6, K16.roze.slice(1), { ry: k * 0.8 });
          }
        }
        puf.teken(dt);
        // ---- GAME OVER, letter voor letter
        const s = Math.max(2, Math.min(Math.floor((S.B * (S.tel ? 0.92 : 0.6)) / 53), Math.floor(S.H / 60))), TI = "GAME OVER", yT = Math.round(S.H * 0.2), g0 = [K16.goud[4], K16.goud[4], K16.goud[3], K16.oranje[3], K16.oranje[2], K16.rood[2], K16.rood[1]];
        if (t > VAL + 0.6 && naD < 0.2) [...TI].forEach((l, i) => {
          const u = (t - VAL - 0.6 - i * 0.09) / 0.45;
          if (u <= 0 || l === " ") return;
          const y = u >= 1 ? 0 : u < 0.65 ? (1 - (u / 0.65) ** 2) * -(yT + 9 * s) : -Math.sin(((u - 0.65) / 0.35) * Math.PI) * 2 * s, x = Math.round(S.B / 2 - breed(TI, s) / 2 + i * 6 * s);
          S.tekst(l, x + s, yT + y + s, s, K16.rood[0], null), S.tekst(l, x, yT + y, s, (j) => g0[j]);
        });
        // ---- aftellen, en een echte knop
        const tel = t - TEL, kb = Math.round(84 * S.ls), kh = Math.round(20 * S.ls), kx = Math.round(S.B / 2 - kb / 2), ky = Math.round(yT + 7 * s + S.H * 0.24), px = (X, Y) => [S.x(X) * cam.z + cam.x, S.y(Y) * cam.z + cam.y];
        if (tel > 0 && (naD < 0 || naD < 0.25)) {
          const n = Math.max(0, 10 - Math.floor(tel)), s2 = Math.max(2, s - 1) + (tel % 1 < 0.1 ? 1 : 0), dr = knop?.druk || naD >= 0 ? 2 * S.ls : 0;
          S.tekst(String(n), S.B / 2 - breed(String(n), s2) / 2, yT + 7 * s + S.H * 0.05, s2, (j) => (n <= 3 ? K16.rood : K16.blauw)[klem(4 - (j >> 1), 1, 4)]);
          S.vak(kx - S.ls, ky, kb + 2 * S.ls, kh + 3 * S.ls, ZW), S.vak(kx, ky - S.ls, kb, kh + 5 * S.ls, ZW), S.vak(kx, ky + 3 * S.ls, kb, kh, ST.goud[1]);
          S.staal([[kx, ky + dr], [kx + kb, ky + dr], [kx + kb, ky + dr + kh - S.ls], [kx, ky + dr + kh - S.ls]], ST.goud.slice(2), { rand: 2.4 * S.ls, glans: 1, bol: 0.1, extra: knop?.over ? 0.6 : 0 });
          S.tekst("CONTINUE", kx + kb / 2 - breed("CONTINUE", S.ls) / 2, ky + dr + (kh - 8 * S.ls) / 2, S.ls, ST.goud[0], null);
          for (let i = 0; i < 10; i++) S.vak(kx + (kb / 10) * i + S.ls, ky + kh + 8 * S.ls, Math.round(kb / 10) - 2 * S.ls, 3 * S.ls, i < 10 - tel ? (n <= 3 ? K16.rood[3] : K16.groen[3]) : AL.nacht[3]);
          const [a, b] = px(kx - 4 * S.ls, ky - 4 * S.ls), [a2, b2] = px(kx + kb + 4 * S.ls, ky + kh + 6 * S.ls);
          if (naD < 0) knop ||= w.knop({ x: a, y: b, b: a2 - a, h: b2 - b, tekst: "Continue", klik: () => druk == null && ((druk = w.t), (wie = "jij")) });
          if (knop) knop.el.style.cssText = `left:${a}px;top:${b}px;width:${a2 - a}px;height:${b2 - b}px`;
        }
        // Niemand? Dan springt er iemand bovenop.
        const alien = t - AUTO;
        if (wie !== "jij" && alien > -2.2) {
          const f = klem((alien + 2.2) / 1.5), spr = klem((alien + 0.7) / 0.7), x0 = tussen(S.B + 20, kx + kb + 30 * m, f), x = tussen(x0, S.B / 2, spr), weg = Math.max(0, alien - 1), y = tussen(S.H - 4, ky - 1, spr) - Math.sin(spr * Math.PI) * 60 * m;
          if (weg < 2.5) {
            const A = alien16(S, x - weg ** 2 * 60 * m, weg ? tussen(ky, S.H + 60 * m, klem(weg / 1.6) ** 2) - Math.sin(klem(weg / 1.6) * Math.PI) * 40 * m : y, t, { m, kant: -1, loop: f < 1 ? 1 : 0, zit: spr === 1 && weg === 0, armen: spr > 0 && spr < 1 ? [0.9, 0.9] : [0.2, 0.2], boos: alien < -0.7 ? 1 : 0 });
            zeg(S, "NOU ZEG.", ...A.mond, AL.groen[4], alien + 1.9, 1.1), zeg(S, "MOET IK OOK ALLES ZELF DOEN.", ...A.mond, AL.groen[4], alien - 0.1, 1.9);
          }
        }
        if (druk == null && t >= AUTO) (druk = t), (wie = "alien");
        if (eens("aan", druk ?? Infinity, t, () => {
          knop?.weg(), (knop = null);
          w.vonk(S.x(S.B / 2), S.y(ky), { n: 50, kleur: ["#FFE27A", "#FFFFFF", "#8FD3FF"], kracht: 260, leven: 1, maat: 2.4 });
        })) for (const [, , i] of w.lijnen) w.tril(i, 6);
        // Ook de brokkenpiloot krijgt een nieuw leven.
        if (naD > 1.6 && naD < 5) {
          const f = (naD - 1.6) / 3, x = tussen(doel.x, doel.x < mx ? z.x1 + 80 : z.x0 - 80, f ** 1.4), y = doel.y - Math.sin(f * 2.6) * 120, x2 = tussen(doel.x, doel.x < mx ? z.x1 + 80 : z.x0 - 80, (f + 0.02) ** 1.4), y2 = doel.y - Math.sin((f + 0.02) * 2.6) * 120;
          sloep16(S, S.X(x), S.Y(y), Math.atan2(y2 - y, x2 - x), m * klem((naD - 1.6) * 3, 0.1, 1), t, 1);
          zeg(S, "WAAR WAS IK?", S.X(x), S.Y(y) - 16 * m, AL.groen[4], naD - 2.1, 1.3);
        }
        if (naD > 5) return w.stop();
        T.eind();
      },
    };
  };

  // ------------------------------------------------------------------ Maanlanding: op een van je eigen planeten. Dat mag daar niet
  function lander16(S, X, Y, t, { m = 1, rot = 0, gas = 0, open = 0 } = {}) {
    const D = stand16(S, X, Y, { m, rot }), c = S.w.c;
    if (gas > 0.02) optellen(c, () => {
      for (let i = 0; i < 7; i++) {
        const q = D.Q(Math.sin(t * 40 + i) * 0.6, -4 + i * 3.6 * gas);
        lichtvlek(c, S.x(q[0]), S.y(q[1]), (8 - i * 0.9) * S.P * m * gas, i > 2 ? "255,110,40" : "255,220,140", 0.9 - i * 0.11);
      }
    });
    for (const k of [-1, 1]) D.L(k * 7, -12, k * 13, -1.6, 1.1, 1, AL.steen), D.L(k * 5, -7, k * 11, -5, 0.8, 0.8, AL.steen), D.L(k * 10.4, -0.8, k * 15.6, -0.8, 1.2, 1.2, AL.geel);
    D.P([[-4, -8], [4, -8], [5.4, -3.4], [-5.4, -3.4]], AL.steen), D.P([[-10, -16], [10, -16], [8.6, -7.6], [-8.6, -7.6]], AL.geel, { glans: 1.2 });
    D.P([[-8, -24], [-4.6, -29], [4.6, -29], [8, -24], [7.4, -16], [-7.4, -16]], AL.wit, { glans: 1 }), D.O(3, -23.4, 3, VISOR), D.L(-6, -29, -9, -35, 0.6, 0.6, AL.wit), D.O(-9.4, -35.6, 1.6, ST.rood);
    if (open) D.P([[-5.4, -23], [-1, -23], [-1, -15.4], [-5.4, -15.4]], AL.nacht);
    D.vlek(-6, -12, 3, 2, ST.rood[3]), D.vlek(-6, -10.6, 3, 1, AL.wit[4]);
    D.rand(40);
    return { top: D.Q(0, -40), deur: D.Q(-8, -10) };
  }
  SCENES.arcade_lander = (w) => {
    const T = toneel(w), { S, z, veld, veer, P, puf, eens, mx } = T, { zon, gat } = veld, m = T.maat(46, 28, 36), hoog = 36 * m * P, L = w.planeten.filter((p) => p.y - p.r - z.y0 > hoog * 2.1);
    if (!L.length) return null;
    const p = L.sort((a, b) => Math.abs(a.x - mx) - Math.abs(b.x - mx))[0], TREK = 2.6, RUST = 6.4, RAAK = 9.2, UIT = RAAK + 1.7, STAP = UIT + 1.5, ROND = STAP + 2.6, AG = ROND + 0.4, BON = AG + 2.6, KLEM = BON + 5, WEG = KLEM + 1.6, EIND = WEG + 6.4, zij = p.x < mx ? 1 : -1;
    const mh = m * 0.62;
    return {
      duur: EIND, snel: true,
      teken(t, dt) {
        T.begin();
        const c = w.c, top = [p.x, p.y - p.r], G = gat || zon || p, van = [z.x0 + (zij > 0 ? w.W * 0.1 : w.W * 0.9), z.y0 - 60];
        // ---- de weg omlaag: langs de zon (heet) en langs het zwarte gat (trekt)
        const K = [[0.2, ...van], [1.8, ...(veld.heet ? [zon.x + zon.r * 2.1, zon.y - zon.r * 2.4] : [van[0], z.y0 + 60])], [TREK + 1.2, G.x - (G.x > p.x ? 95 : -95), G.y - 90], [RUST - 1.4, G.x - (G.x > p.x ? 62 : -62), G.y - 46], [RUST, tussen(G.x, p.x, 0.5), Math.min(G.y, top[1]) - hoog * 1.5], [RAAK - 1.1, p.x + 6, top[1] - hoog * 1.1], [RAAK, p.x + 5, top[1]]], op = bocht(K);
        const [lx, ly] = op(Math.min(t, RAAK)), [lx2, ly2] = op(Math.min(t + 0.05, RAAK)), brand = t < TREK ? tussen(100, 74, t / TREK) : t < RUST ? tussen(74, 6, (t - TREK) / (RUST - TREK)) : t < RAAK - 1.1 ? 6 : 0, trilt = t > TREK + 0.6 && t < RUST - 0.6 ? 1 : 0;
        const zak = inzak(t - RAAK, -1) * 1.5, landt = zacht(t, RAAK, RAAK + 0.5);
        // Straks trekt hij de hele planeet mee omhoog. Aan zijn wielklem.
        const u = t - WEG, jojo = u > 0 && u < 3.6 ? [Math.sin(klem(u / 0.9) * Math.PI * 0.5) * 120, 0][u < 0.9 ? 0 : 1] || (u < 1.5 ? 120 * Math.cos(((u - 0.9) / 0.6) * Math.PI * 0.5) : Math.abs(Math.sin((u - 1.5) * 4.4)) * 70 * Math.exp(-(u - 1.5) * 1.5)) : 0;
        if (t > RAAK) w.duw(p, { dy: zak - jojo, hoek: jojo ? Math.sin(t * 40) * 0.03 : 0 });
        if (t < 1.8 + 1 && veld.heet && veld.hitte(lx, ly) > 0.05 && w.om("zweet", 0.06)) puf.erbij(S.X(lx), S.Y(ly) - 20 * m, 1, 3 * m, 20);
        if (gat && t > TREK && t < RUST) w.duw(gat, { schaal: 1.3 + Math.sin(t * 16) * 0.06, licht: 1.3 });
        const X = S.X(lx) + (trilt ? Math.sin(t * 60) * 0.9 : 0), Y = S.Y(ly + (t > RAAK ? zak - jojo : 0)), rot = t < RAAK ? klem((lx2 - lx) * 0.02, -0.5, 0.5) + (trilt ? 0.25 * Math.sign(p.x - G.x || 1) : 0) : landt * 0.3 * zij;
        const Q = lander16(S, X, Y, t, { m, rot, gas: t < TREK ? 0.5 : t < RUST ? 1.2 : t < RAAK - 1.1 ? 0.35 : u > 0 && u < 0.9 ? 1.4 : 0, open: t > UIT ? 1 : 0 });
        eens("raak", RAAK, t, () => {
          veer.tik(p, 0, 1, 1.2, false);
          for (const [a, b, i] of w.lijnen) if (a === p || b === p) w.tril(i, 9);
          for (let i = 0; i < 16; i++) puf.erbij(S.X(p.x) + (Math.random() - 0.5) * 34 * m, S.Y(top[1]), 1, 4 * m, 40);
        });
        // ---- de astronaut. Eén kleine stap is hier meteen een rondje om de hele planeet
        const loop = klem((t - STAP) / (ROND - STAP)), ah = t < STAP ? tussen(-0.3, -1.25, zacht(t, UIT + 0.2, STAP)) * zij : (-1.25 - loop * (TAU - 0.12)) * zij, r = p.r + 1;
        if (t > UIT && t < WEG + 0.2) {
          const ax = p.x + Math.sin(ah) * r, ay = p.y - Math.cos(ah) * r + zak;
          held16(S, S.X(ax), S.Y(ay), t, { m: mh, hoe: (t > STAP && loop < 1) || (t > UIT + 0.2 && t < STAP) ? "loop" : "sta", rot: ah, kant: -zij * (t > ROND ? -1 : 1) * (t > ROND ? 1 : 1), f: t * 13, til: t > BON + 1.8 && t < BON + 3 ? 0.8 : 0 });
        }
        const aX = S.X(p.x + Math.sin(ah) * (r + 26 * mh * P)), aY = S.Y(p.y - Math.cos(ah) * (r + 26 * mh * P)) - 22 * mh;
        // ---- en dan komt er iemand aan. Met een pet
        const link = w.lijnen.filter(([a, b]) => a === p || b === p).map(([a, b, i]) => ({ o: a === p ? b : a, i, a })).sort((a, b) => zij * (b.o.x - a.o.x))[0], bx = link ? link.o.x : p.x + zij * 200, by = link ? link.o.y : p.y;
        let wm = null;
        if (t > AG - 1.2 && t < EIND) {
          const f = glad(klem((t - AG + 1.2) / 2)), weg = klem((t - EIND + 1.6) / 1.4), d = Math.hypot(bx - p.x, by - p.y) || 1, stop = Math.min(0.8, (p.r + 34 * m * P * 0.95) / d), k = tussen(1, stop, f) + weg * (1 - stop), x = tussen(p.x, bx, k), y = tussen(p.y, by, k), za = Math.min(12, d * 0.06) * 4 * k * (1 - k);
          if (link && k < 0.98) w.buig(link.i, link.a === p ? k : 1 - k, 0, za);
          wm = alien16(S, S.X(x), S.Y(y + za), t, { m: m * 0.95, pet: "agent", kant: -zij * (weg ? -1 : 1), loop: f < 1 || weg ? 1 : 0, armen: t > BON - 0.3 && t < KLEM + 1 ? [0.2, 0.45 + Math.sin(t * 22) * 0.05] : [0.15, 0.15], boos: 0.6, mond: [AG + 1, BON, BON + 2.6].some((q) => t > q && t < q + 1.2) && Math.sin(t * 18) > 0 ? 0.7 : 0 });
          if (t > BON - 0.3 && t < KLEM + 0.6) S.staal([[wm.h2[0] - 3 * m, wm.h2[1] - 5 * m], [wm.h2[0] + 4 * m, wm.h2[1] - 5 * m], [wm.h2[0] + 4 * m, wm.h2[1] + 3 * m], [wm.h2[0] - 3 * m, wm.h2[1] + 3 * m]], AL.wit), S.omlijn(wm.h2[0] - 6 * m, wm.h2[1] - 8 * m, wm.h2[0] + 7 * m, wm.h2[1] + 6 * m);
        }
        // De gele klem om zijn poot, en een bon op de planeet zelf.
        if (t > KLEM) {
          const [kx, ky] = [X + 13 * m * Math.cos(rot), Y + 13 * m * Math.sin(rot) - 1 * m];
          S.lid(kx - 5 * m, ky, kx + 5 * m, ky, 3 * m, 3 * m, AL.geel), S.lid(kx, ky, kx - 3 * m * zij, ky + 9 * m, 1.6 * m, 1.6 * m, AL.geel), S.omlijn(kx - 12 * m, ky - 8 * m, kx + 12 * m, ky + 14 * m);
          const bX = S.X(p.x - zij * p.r * 0.3), bY = S.Y(p.y + zak - jojo);
          S.staal([[bX - 4 * m, bY - 3 * m], [bX + 4 * m, bY - 4 * m], [bX + 4.4 * m, bY + 5 * m], [bX - 3.6 * m, bY + 6 * m]], AL.wit), S.vak(bX - 2 * m, bY - 1 * m, 4 * m, 1, ST.rood[3]), S.vak(bX - 2 * m, bY + 2 * m, 4 * m, 1, AL.steen[2]), S.omlijn(bX - 7 * m, bY - 7 * m, bX + 7 * m, bY + 9 * m);
        }
        eens("klem", KLEM, t, () => w.tekst("KLIK", S.x(X), S.y(Y) - 30, 18, "#FFE27A"));
        eens("terug", WEG + 1.5, t, () => (veer.tik(p, 0, 1, 1.6, false), w.tekst("BOING", p.x, p.y - p.r - 50, 28, "#FFE27A")));
        puf.teken(dt);
        // ---- het dashboard
        const hud = zacht(t, 0.3, 0.9) * (1 - zacht(t, RAAK + 0.8, RAAK + 1.4)), y0 = Math.round(tussen(-40, 7, hud) * S.ls);
        if (hud) for (const [i, [n, v2]] of [["HOOGTE", t >= RAAK ? 0 : Math.round(Math.hypot(top[0] - lx, top[1] - ly) * 3)], ["BRANDSTOF", `${Math.round(brand)}%`]].entries()) S.tekst(V(n), 7 * S.ls, y0 + i * 11 * S.ls, S.ls, WI), S.tekst(String(v2), 74 * S.ls, y0 + i * 11 * S.ls, S.ls, i && brand < 15 && Math.floor(t * 6) % 2 ? K16.rood[3] : K16.goud[3]);
        logo(S, "MAANLANDING", t - 0.2, 2.6, S.tel ? 0.14 : 0.06);
        if (veld.heet) zeg(S, "HEET. HEET. HEET.", ...Q.top, K16.goud[3], t - 1.5, 1);
        if (gat) zeg(S, G.x < p.x ? "HIJ TREKT NAAR LINKS!" : "HIJ TREKT NAAR RECHTS!", ...Q.top, K16.goud[3], t - TREK - 1, 1.7);
        zeg(S, "BRANDSTOF OP.", ...Q.top, K16.rood[4], t - RAAK + 1.5, 1.1);
        zeg(S, "GELAND… ZO ONGEVEER.", ...Q.top, AL.groen[4], t - RAAK - 0.5, 1.5);
        zeg(S, "ÉÉN KLEINE STAP…", aX, aY, K16.blauw[4], t - STAP + 0.9, 1.6), zeg(S, "O. DIT WAS HET AL.", aX, aY, K16.blauw[4], t - ROND + 0.2, 1.4);
        if (wm) {
          zeg(S, "U STAAT HIER FOUT.", ...wm.mond, AL.groen[4], t - AG - 1, 1.5), zeg(S, "DAT WORDT EEN BON.", ...wm.mond, AL.groen[4], t - BON, 1.5);
          zeg(S, "MAAR IK BEN DE EERSTE!", aX, aY, K16.blauw[4], t - BON - 1.6, 1.4), zeg(S, "EN JIJ STAAT HIER AL VIER MILJARD JAAR.", ...wm.mond, AL.groen[4], t - BON - 3.1, 2.1);
        }
        zeg(S, "WIELKLEM!", ...Q.top, K16.rood[4], u - 0.5, 1), zeg(S, "…IK BETAAL WEL.", ...Q.top, K16.blauw[4], u - 3.4, 1.7);
        T.eind();
      },
    };
  };

  // ------------------------------------------------------------------ Volle rij: iemand vindt je sterrenbeeld een rommeltje
  SCENES.arcade_rij = (w) => {
    const T = toneel(w), { S, z, veld, veer, P, puf, eens, mx } = T, { zon } = veld, m = T.maat(50, 30, 30), D0 = [...w.lichamen].filter((p) => p.soort !== "nevel" && p !== veld.gat).sort((a, b) => b.r * (b.soort === "ster" ? 0.4 : 1) - a.r * (a.soort === "ster" ? 0.4 : 1));
    if (D0.length < 5) return null;
    // Van groot naar klein, op één kaarsrechte rij. Zoals het hoort.
    const N = Math.min(D0.length, S.tel ? 11 : 16), rij = D0.slice(0, N), breedte = (p) => (p.soort === "ster" ? 11 : p.r) * 2 + 14, tot = rij.reduce((n, p) => n + breedte(p), 0), sch = Math.min(1, (w.W * 0.86) / tot), RY = z.y0 + w.H * 0.76;
    let X0 = mx - (tot * sch) / 2;
    const plek = new Map(rij.map((p) => [p, (X0 += breedte(p) * sch) - (breedte(p) * sch) / 2]));
    // De zon als laatste: die is zwaar, en heet.
    const volg = [...rij.filter((p) => p !== zon), ...(rij.includes(zon) ? [zon] : [])], START = 3.2, tijden = [];
    let tt = START;
    volg.forEach((p, i) => {
      const d = p === zon ? 2.6 : Math.max(0.42, 1 * 0.88 ** i);
      tijden.push([p, tt, tt + d]), (tt += d);
    });
    const VOL = tt + 0.3, KNAK = VOL + 3.6, EIND = KNAK + 5.2;
    return {
      duur: EIND, snel: true, klaar: () => w.voor.parentElement?.classList.remove("naamloos"),
      teken(t, dt) {
        T.begin();
        w.voor.parentElement?.classList.toggle("naamloos", t > START + 1 && t < KNAK + 1.2);
        const c = w.c, bezig = tijden.find(([, a, b]) => t >= a && t < b), na = t - KNAK;
        // ---- waar het schoteltje nu is
        let ux = mx, uy = z.y0 + w.H * 0.3, straal = null;
        if (t < START) {
          const f = glad(klem((t - 0.4) / 1.6)), E = tijden[0][0];
          (ux = tussen(z.x1 + 80, mx, f)), (uy = z.y0 + w.H * 0.36 + Math.sin(t * 2) * 6);
          const g = glad(klem((t - 2.6) / 0.6));
          (ux = tussen(ux, E.x, g)), (uy = tussen(uy, E.y - E.r - 46 * m * P * 0.6, g));
        }
        const hang = 34 * m * P;
        for (const [i, [p, a, b]] of tijden.entries()) {
          const X = plek.get(p), klaar = t >= b, f = klem((t - a) / (b - a));
          if (t < a) break;
          // Heen en weer: oppakken, neerzetten, en door naar de volgende.
          const draagt = klem(f / 0.6), g = glad(draagt), volgende = tijden[i + 1]?.[0];
          let dx = (X - p.x) * g, dy = (RY - p.y) * g - Math.sin(g * Math.PI) * 40 * (klaar ? 0 : 1);
          if (na > 0) {
            // De lijnen hebben er genoeg van. Alles schiet terug.
            const u = na, k = Math.exp(-u * 2.6) * Math.cos(u * 11);
            (dx = (X - p.x) * k), (dy = (RY - p.y) * k);
          } else if (t > VOL) {
            const span = klem((t - VOL) / (KNAK - VOL));
            (dx += Math.sin(t * 50 + i) * 2.4 * span ** 2), (dy += Math.cos(t * 46 + i * 2) * 2.4 * span ** 2);
          }
          w.duw(p, { dx, dy, schaal: na > 0 ? 1 : tussen(1, Math.min(1, sch * 1.1), g), licht: 1 + (t > VOL && t < VOL + 1.4 ? 0.7 * (Math.floor((t - VOL) * 5) % 2) : 0) });
          if (bezig?.[0] === p) {
            const h = p === zon ? Math.sin(t * 40) * 2 : 0, hx = p.x + dx, hy = p.y + dy, doorNaar = klem((f - 0.62) / 0.38);
            (ux = hx + h), (uy = hy - p.r - hang * 0.7), (straal = doorNaar ? null : [hx, hy]);
            if (doorNaar && volgende) (ux = tussen(ux, volgende.x, glad(doorNaar))), (uy = tussen(uy, volgende.y - volgende.r - hang * 0.7, glad(doorNaar)));
            if (p === zon && veld.heet && w.om("heet", 0.06)) puf.erbij(S.X(ux) + (Math.random() - 0.5) * 20 * m, S.Y(uy), 1, 3.4 * m, 26);
          }
          eens(`zet${p.id}`, a + (b - a) * 0.6, t, () => (w.vonk(X, RY, { n: 8, kleur: ["#9FF3EA", "#FFFFFF"], kracht: 70, leven: 0.5, maat: 1.8 }), w.tekst("KLIK", X, RY - p.r - 14, 13, "#9FF3EA")));
        }
        if (t >= VOL - 0.3 && na < 0) {
          const f = glad(klem((t - VOL + 0.3) / 0.7)), E = volg.at(-1);
          (ux = tussen(plek.get(E), mx, f)), (uy = tussen(RY - E.r - hang * 0.7, RY - 110, f) + Math.sin(t * 2) * 5);
        } else if (na >= 0) {
          // Weg is hij.
          (ux = mx + na * 90 * Math.sin(na * 9) + na ** 2 * 420), (uy = RY - 110 - na * 640 + na ** 2 * 40);
        }
        if (straal) optellen(c, () => {
          const g = c.createLinearGradient(0, uy, 0, straal[1] + 20);
          g.addColorStop(0, "rgba(150,255,235,.6)"), g.addColorStop(1, "rgba(120,255,225,.08)");
          c.fillStyle = g, c.beginPath(), c.moveTo(ux - 6, uy), c.lineTo(ux + 6, uy), c.lineTo(straal[0] + 28, straal[1] + 18), c.lineTo(straal[0] - 28, straal[1] + 18), c.fill();
        });
        // ---- het schoteltje, met een zeer nette alien erin
        const U = [S.X(ux), S.Y(uy)], rot = na > 0 ? na * 14 : Math.sin(t * 2.2) * 0.06, D = stand16(S, ...U, { m, rot }), praat2 = [[1.1, 2.5], [VOL + 0.3, VOL + 1.6], [VOL + 1.9, VOL + 3.2]].some(([a, b]) => t > a && t < b);
        alien16(S, ...D.Q(0, 4), t, { m: m * 0.8, rot, K: AL.blauw, zit: true, benen: false, rand: false, armen: na > 0 ? [0.95, 0.95] : t > VOL ? [0.35, 0.35] : [0.3, 0.3], schrik: na > -0.5 ? 1 : 0, mond: na > 0 ? 1 : praat2 && Math.sin(t * 18) > 0 ? 0.6 : 0, boos: t < 2.6 ? 1 : 0 });
        D.O(0, 3, 17, AL.paars, { ry: 5 }), D.O(0, 6, 9, AL.steen, { ry: 3.4 });
        for (let i = -2; i <= 2; i++) D.O(i * 6, 4.6 - Math.abs(i) * 0.5, 1.6, (Math.floor(t * 5) + i + 9) % 3 ? AL.geel.slice(2) : AL.wit.slice(3));
        D.rand(44);
        if (eens("twang", KNAK, t, () => w.tekst("TWANG!", mx, RY - 40, 40, "#FFE27A"))) for (const [, , i] of w.lijnen) w.tril(i, 14);
        if (na > 0 && na < 0.1) for (const p of w.lichamen) if (p.soort === "nevel" || p === veld.gat) eens(`n${p.id}`, 0, t, () => veer.tik(p, Math.random() - 0.5, 1, 1.4, false));
        puf.teken(dt);
        T.stand("RIJEN", na > 0 ? 0 : t > VOL ? 1 : 0, t, 1);
        logo(S, "VOLLE RIJ", t - 0.3, 2.8, S.tel ? 0.1 : 0.04);
        const mond = [U[0], U[1] - 34 * m];
        zeg(S, "WAT EEN ROMMELTJE.", ...mond, AL.blauw[4], t - 1.1, 1.6);
        zeg(S, "ZO. VEEL BETER.", ...mond, AL.blauw[4], t - VOL - 0.3, 1.4), zeg(S, "…WAT KRAAKT DAAR?", ...mond, AL.blauw[4], t - VOL - 1.9, 1.5);
        zeg(S, "MORGEN KOM IK TERUUUUG…", S.B * 0.6, 40 * S.ls, AL.blauw[4], na - 1.6, 2);
        T.eind();
      },
    };
  };

  // ------------------------------------------------------------------ Veel vuurkracht, en toch loopt het anders
  // Een jager: wit, met rode vleugels en een te groot kanon onder zijn neus.
  function jager16(S, X, Y, t, { m = 1, kant = 1, rot = 0, gas = 0.6, rand = 32 } = {}) {
    const D = stand16(S, X, Y, { m, kant, rot }), c = S.w.c, P = S.P;
    if (gas > 0.02) optellen(c, () => {
      for (let i = 0; i < 7; i++) {
        const q = D.Q(-21 - i * 4 * gas, 0);
        lichtvlek(c, S.x(q[0]), S.y(q[1]), (9 - i) * P * m * (0.6 + gas * 0.5), i > 2 ? "60,120,255" : "190,230,255", 0.9 - i * 0.11);
      }
    });
    D.P([[-10, -3], [-23, -15], [-16, -16], [-2, -5]], ST.rood), D.L(-15, 0, -20, 0, 5, 4, ST.donker);
    D.P([[-17, -6], [-3, -8.6], [11, -6], [25, -0.8], [25, 1.2], [9, 6], [-16, 6]], ST.wit, { glans: 1.2, rand: 1.8 * m }), D.P([[-16, 1.6], [18, 1.6], [9, 6], [-16, 6]], ST.staal, { rand: m });
    D.P([[-3, -7.8], [5, -11], [12, -7.2], [15, -3.6], [0, -4]], VISOR, { glans: 1 }), D.vlek(-10, -3.2, 6, 1.6, ST.rood[3]), D.vlek(-10, -1, 4, 1, ST.rood[2]);
    D.L(-1, 5, -1, 9, 1.6, 1.6, ST.donker), D.L(-2, 9, 19, 9, 2.7, 2.3, ST.staal), D.L(19, 9, 23, 9, 3.3, 3.3, ST.goud), D.O(24.4, 9, 2.2, [ZW]);
    D.P([[-13, 3], [1, 3], [-8, 14], [-19, 15]], ST.rood, { glans: 0.8 });
    if (rand) D.rand(rand);
    return { neus: D.Q(25, 9), top: D.Q(4, -18), Q: D.Q, D };
  }
  const WATER = trap("#04142C", "#0C3560", "#1A62A0", "#3C98CE", "#8CD6F0");
  // De hengelvis: koper en klinknagels, een onderkaak van staal, en een lamp aan een steel. Kijk goed door zijn patrijspoort.
  function hengelvis(S, X, Y, t, { m = 1, kant = 1, rot = 0, bek = 0.3, moe = 0, klok = 0 } = {}) {
    const D = stand16(S, X, Y, { m, kant, rot }), K = ST.goud, zw = Math.sin(t * 5), c = S.w.c, H = Array.from({ length: 10 }, (_, i) => [tussen(0, 41, i / 9), -19 - Math.sin((i / 9) * Math.PI * 0.8) * 23 + (Math.sin(t * 2.2 - i * 0.24) * 2.4 * i) / 9]), lamp = H.at(-1);
    optellen(c, () => {
      const q = D.Q(...lamp), f = 0.85 + Math.sin(t * 7) * 0.1;
      lichtvlek(c, S.x(q[0]), S.y(q[1]), 40 * S.P * m, "255,206,110", 0.7 * f), lichtvlek(c, S.x(q[0]), S.y(q[1]), 15 * S.P * m, "255,250,220", f);
    });
    for (let i = 1; i < 10; i++) D.L(...H[i - 1], ...H[i], 1.9 - i * 0.08, 1.9 - i * 0.09, ST.staal);
    D.O(...lamp, 4.6, [K16.oranje[3], K16.goud[3], K16.goud[4], WI]);
    // Staart, ribben en rugstekels.
    D.P([[-28, -5], [-47, -20 + zw * 3], [-41, zw], [-47, 20 + zw * 3], [-28, 5]], ST.staal, { glans: 1, rand: 1.8 * m }), D.L(-14, 0, -31, zw * 0.6, 15, 6, K);
    for (let i = 0; i < 4; i++) D.L(-18 - i * 4.2, -(12.6 - i * 2.4), -18 - i * 4.2, 12.6 - i * 2.4, 0.8, 0.8, K.slice(0, 3)), D.P([[-18 + i * 8, -13 - i * 1.4], [-23 + i * 8, -27 - i * 1.4], [-9 + i * 8, -15 - i * 1.2]], ST.staal, { glans: 1 });
    D.O(0, 0, 25, K, { ry: 20.5 });
    // Naden en klinknagels.
    for (let i = -5; i <= 5; i++) {
      const y = i * 3.6, x = -1 + Math.cos(i / 5) * 3;
      D.vlek(x, y, 1, 3.8, K[1]);
      if (i % 2) D.O(x - 3.4, y, 1, K.slice(2)), D.O(x + 3.4, y, 1, K.slice(2));
    }
    // De muil: van binnen donker, met een gloed.
    D.O(18, 6, 15, [ZW, K16.rood[0], K16.rood[0], K16.rood[1]], { ry: 5 + bek * 9 });
    const y0 = 2.4 - bek * 4, g = bek * 0.42, J = (x, y) => [2 + (x - 2) * Math.cos(g) - (y - 8) * Math.sin(g), 8 + (x - 2) * Math.sin(g) + (y - 8) * Math.cos(g)];
    for (let i = 0; i < 6; i++) D.P([[11.6 + i * 3.9, y0 - 1], [15.4 + i * 3.9, y0 - 1], [13.9 + i * 3.9, y0 + 6.6 - (i % 2) * 2.6]], ST.wit, { rand: 0.7 });
    D.P([[4, -13], [22, -13], [34, -5], [36, y0], [18, y0], [4, 1]], K, { glans: 1.2, rand: 1.8 * m });
    for (let i = 0; i < 6; i++) D.P([J(12 + i * 4.3, 9), J(16.2 + i * 4.3, 9), J(14.6 + i * 4.3, 0.6 + (i % 2) * 2.8)], ST.wit, { rand: 0.7 });
    D.P([J(-1, 6.6), J(37, 7.6), J(41, 12), J(29, 22), J(5, 21)], ST.staal, { glans: 1.4, rand: 2.2 * m });
    for (let i = 0; i < 5; i++) D.O(...J(6 + i * 6.4, 14.6), 1.1, ST.staal.slice(2));
    // Het oog.
    D.O(15, -10.4, 7.4, ST.staal), D.O(15.4, -10.4, 5.5, [K16.rood[1], K16.rood[2], K16.rood[3], K16.oranje[3], K16.goud[3]]), D.O(17, -10, 1.9, [ZW], { ry: 3.6 }), D.vlek(14, -13, 1.6, 1.4, WI);
    if (moe) D.O(15, -13.6 + moe * 2, 7.6, ST.staal, { ry: 4.6 });
    else D.P([[5, -20], [26, -14.4], [25, -11.4], [6, -15.4]], ST.staal, { glans: 1 });
    // De patrijspoort, met iets oranjes erachter.
    D.O(-11, -2, 7, ST.staal), D.O(-11, -2, 5.2, WATER), D.O(-11 + Math.sin(t * 1.4) * 2.6, -1.6 + Math.sin(t * 2.3) * 0.8, 2, K16.oranje.slice(1), { ry: 1.4 });
    // De vin. Daar kan ook een horloge in.
    let hand = D.Q(-4, 22);
    if (klok) {
      const f = [tussen(2, 25, klok), tussen(20, -1, klok)];
      D.L(-3, 10, ...f, 5, 3.4, ST.staal), D.O(f[0] + 4, f[1] - 3, 4.8, ST.goud), D.O(f[0] + 4, f[1] - 3, 3.4, AL.wit.slice(3)), D.lijn(f[0] + 4, f[1] - 3, f[0] + 4, f[1] - 5.4, ZW), D.lijn(f[0] + 4, f[1] - 3, f[0] + 5.8, f[1] - 2.4, ZW);
      hand = D.Q(f[0] + 4, f[1] - 3);
    } else D.P([[-9, 8], [4, 8], [-3 + zw * 2, 26], [-15 + zw * 2, 23]], ST.staal, { glans: 1, rand: 1.6 * m });
    D.rand(60);
    return { mond: D.Q(8, -50), staart: D.Q(-46, 0), hand };
  }
  // En dit zat erin: een goudvis in een kom, met een stuurtje.
  function viskom(S, X, Y, t, { m = 1, kant = 1, rot = 0, mond = 0 } = {}) {
    const D = stand16(S, X, Y, { m, kant, rot }), zw = Math.sin(t * 9), y = 1 + Math.sin(t * 2.1) * 1.4;
    D.O(0, 0, 16, WATER, { ry: 15 }), D.L(-8, 13.6, 8, 13.6, 2, 2, AL.wit.slice(1)), D.L(-8.4, -13, 8.4, -13, 1.6, 1.6, AL.wit.slice(2));
    D.P([[-7, y], [-13 , y - 5 + zw * 2], [-11, y + 0.6], [-13, y + 6 + zw * 2]], K16.oranje), D.O(-1, y, 7.4, K16.oranje, { ry: 5.4 }), D.O(0.4, y + 2.2, 4.6, [K16.goud[2], K16.goud[3], K16.goud[4]], { ry: 2.6 });
    D.P([[-3, y - 4.6], [-6, y - 9], [2, y - 5]], K16.oranje), D.P([[-2, y + 1], [-6 - zw, y + 5], [0, y + 3]], K16.oranje.slice(0, 4));
    D.O(3.4, y - 1.6, 2.9, AL.wit.slice(3)), D.O(4.2, y - 1.5, 1.5, [ZW]), D.vlek(3.6, y - 2.4, 0.9, 0.9, WI), D.O(6.4, y + 1.4, 1.2, [K16.rood[0]], { ry: 0.6 + mond * 1.3 });
    // Het stuur, een paar bellen en een glans over het glas.
    for (let i = 0; i < 10; i++) D.L(11 + Math.cos(i * 0.628) * 1.8, y + 3 + Math.sin(i * 0.628) * 4.2, 11 + Math.cos(i * 0.628 + 0.628) * 1.8, y + 3 + Math.sin(i * 0.628 + 0.628) * 4.2, 0.8, 0.8, ST.leer);
    for (let i = 0; i < 3; i++) D.O(7 + Math.sin(t * 3 + i * 2) * 1.4, 4 - ((t * 7 + i * 6) % 16), 0.9, AL.blauw.slice(4));
    D.L(-10.6, -7, -12.6, -1, 1, 0.8, AL.wit.slice(4)), D.vlek(-11.6, 2.4, 1.4, 1.4, WI);
    D.rand(24);
    return D.Q(2, -22);
  }

  // Een straal als één vloeiend lint, dik van voren en spits van achteren. L: de punten, van kop naar staart.
  const lintstraal = (c, L, b, lagen = [["50,110,255", 1, 0.4], ["110,200,255", 0.6, 0.6], ["248,253,255", 0.28, 0.95]]) => {
    if (L.length < 3) return;
    const N = L.map(([x, y], i) => {
      const [x0, y0] = L[Math.max(0, i - 1)], [x1, y1] = L[Math.min(L.length - 1, i + 1)], d = Math.hypot(x1 - x0, y1 - y0) || 1, r = b * (1 - i / (L.length - 1)) ** 0.7;
      return [x, y, (-(y1 - y0) / d) * r, ((x1 - x0) / d) * r];
    });
    optellen(c, () => {
      for (const [k, s, a] of lagen) {
        c.fillStyle = `rgba(${k},${a})`;
        c.beginPath();
        N.forEach(([x, y, m, n], i) => c[i ? "lineTo" : "moveTo"](x + m * s, y + n * s));
        for (let i = N.length - 1; i >= 0; i--) c.lineTo(N[i][0] - N[i][2] * s, N[i][1] - N[i][3] * s);
        c.fill();
      }
    });
  };

  // ------------------------------------------------------------------ Straal opladen: hij mist, maar het zwarte gat gooit hem terug
  SCENES.arcade_straal = (w) => {
    const T = toneel(w), { S, z, veld, veer, P, puf, eens, mx } = T, { zon, gat } = veld, G = gat || zon || [...w.planeten].sort((a, b) => b.r - a.r)[0];
    if (!G) return null;
    const zij = G.x > mx ? 1 : -1, ms = T.maat(44, 26, 30), mv = T.maat(132, 70, 66), hv = 22 * mv * P, lv = 44 * mv * P, RO = 70;
    const vis0 = () => [klem(G.x - zij * (RO + 24 + lv), z.x0 + lv + 14, z.x1 - lv - 14), klem(G.y + w.H * 0.17, z.y0 + hv * 3.4, z.y1 - hv * 2.4)], krap = Math.abs(vis0()[0] - (mx - zij * w.W * 0.34)) < lv + 34 * ms * P + 30;
    const schip0 = () => [krap ? mx - zij * w.W * 0.26 : mx - zij * w.W * 0.34, vis0()[1] + (krap ? hv * 3.4 : 0)];
    const BRUL = 2.9, LAAD = 4.6, VAST = 8.8, VOL = 12.2, VUUR = 13.1;
    // De weg van de straal: over de vis heen, anderhalf keer om het zwarte gat, en van achteren weer terug.
    const baan = ([nx, ny], [vx, vy]) => {
      const K = [[0, nx, ny], [0.34, vx, vy - hv * 1.25]];
      let u = 0.34 + Math.hypot(G.x - vx, G.y - RO - vy + hv) / 640;
      for (let i = 0; i <= 12; i++, u += 0.1) {
        const a = -Math.PI / 2 + (zij * i * Math.PI) / 4, q = RO - Math.sin((i / 12) * Math.PI) * 26;
        K.push([u, G.x + Math.cos(a) * q, G.y + Math.sin(a) * q * 0.86]);
      }
      return K.push([u + 0.2, vx + zij * lv, vy]), K;
    };
    const REIS = baan(schip0(), vis0()).at(-1)[0], RAAK = VUUR + REIS, BOINK = RAAK + 10, EIND = BOINK + 4.4;
    // Wat er daarna van over is, stuitert nog langs je planeten. Naar de verkeerde.
    const L2 = w.planeten.filter((p) => p !== G).sort((a, b) => zij * (b.x - a.x)), hups = L2.filter((_, i) => L2.length < 5 || i % Math.ceil(L2.length / 4) === 0).slice(0, 4);
    const bron = [zon, ...w.sterren].filter((p) => p && p !== G).slice(0, 10), stukken = [];
    const bol = (c, x, y, k, a = 1) => (lichtvlek(c, x, y, 58 * k, "50,110,255", 0.75 * a), lichtvlek(c, x, y, 32 * k, "120,205,255", 0.95 * a), lichtvlek(c, x, y, 17 * k, "250,254,255", a));
    return {
      duur: EIND, snel: true,
      teken(t, dt) {
        T.begin();
        const c = w.c, V0 = vis0(), S0 = schip0(), na = t - RAAK, laad = klem((t - LAAD) / (VOL - LAAD)), pct = t < LAAD ? 0 : t < VAST ? Math.floor(99 * klem((t - LAAD) / (VAST - LAAD)) ** 0.75) : t < VOL ? 99 : 100;
        // ---- de vis: komt groot binnen, brult, en wacht dan netjes
        const duik = zacht(t, VUUR - 0.25, VUUR + 0.1) * (1 - zacht(t, VUUR + 1.1, VUUR + 1.5)), vx = tussen(V0[0] + zij * (z.x1 - z.x0) * 0.8, V0[0], glad(klem((t - 1) / 1.7))) - zij * 24 * Math.max(0, Math.sin((t - BRUL) * 2.4)) * (t > BRUL && t < BRUL + 1.3 ? 1 : 0), vy = V0[1] + Math.sin(t * 1.5) * 5 + duik * hv * 1.35, brul = t > BRUL && t < BRUL + 1.2 ? Math.sin(((t - BRUL) / 1.2) * Math.PI) : 0;
        let sx = tussen(mx - zij * w.W * 0.7, S0[0], glad(klem((t - 0.3) / 1.6))), sy = S0[1] + Math.sin(t * 2.1) * 4, srot = Math.sin(t * 2.1 + 1) * 0.04;
        if (brul) for (const p of w.lichamen) p !== G && w.duw(p, { dx: Math.sin(t * 38 + p.x) * 3 * brul, dy: Math.cos(t * 34 + p.y) * 3 * brul });
        eens("brul", BRUL, t, () => {
          for (const [, , i] of w.lijnen) w.tril(i, 6);
          w.tekst("GRAAAAAH!", vx - zij * lv, vy - hv * 1.5, 34, "#FF9A6A");
        });
        // ---- opladen: het licht komt van de zon en de sterren
        const zuigt = t > LAAD && t < VUUR ? Math.min(1, (t - LAAD) * 2) : 0;
        if (t > LAAD - 0.1 && t < VUUR + 0.9) for (const p of bron) w.duw(p, { licht: tussen(1, 0.45, laad * (1 - zacht(t, VUUR, VUUR + 0.8))), schaal: tussen(1, p === zon ? 0.9 : 0.75, laad * (1 - zacht(t, VUUR, VUUR + 0.8))) });
        if (t > BOINK) (sx += zij * ((t - BOINK) * 380)), (sy -= Math.sin((t - BOINK) * 2.2) * 90), (srot += (t - BOINK) * 9);
        else if (t > VUUR) sx -= zij * 34 * Math.exp(-(t - VUUR) * 2.6) * Math.min(1, (t - VUUR) * 14);
        const J = jager16(S, S.X(sx) + (zuigt && laad > 0.5 ? Math.sin(t * 60) * laad * 0.8 : 0), S.Y(sy), t, { m: ms, kant: zij, rot: srot * zij, gas: t < 2 ? 1.2 : 0.4 }), neus = [S.x(J.neus[0]), S.y(J.neus[1])];
        if (zuigt) optellen(c, () => {
          for (const [n, p] of bron.entries()) for (let i = 0; i < 7; i++) {
            const u = (t * 0.62 + i / 7 + n * 0.13) % 1, f = u * u, x = tussen(p.x, neus[0], f) + Math.sin(f * Math.PI) * 26 * (n % 2 ? 1 : -1), y = tussen(p.y, neus[1], f) - Math.sin(f * Math.PI) * 34;
            lichtvlek(c, x, y, (3 + f * 5) * (p === zon ? 1.5 : 1), p === zon ? "255,214,120" : "150,205,255", zuigt * Math.min(1, u * 5) * 0.9);
          }
          const k = (0.2 + laad * 0.8) * (1 + Math.sin(t * 30) * 0.07);
          bol(c, ...neus, k * 0.95, zuigt);
        });
        // ---- VUUR!
        const u = t - VUUR;
        eens("vuur", VUUR, t, () => (w.vonk(...neus, { n: 40, kleur: ["#BDE9FF", "#FFFFFF", "#62AEFF"], kracht: 260, leven: 0.8, maat: 2.4 }), w.tekst("FWOESJ", neus[0], neus[1] - 30, 26, "#BDE9FF")));
        if (u > 0 && na < 0.12) {
          const K = baan([S0[0] + zij * 25 * ms * P, S0[1] + 9 * ms * P], [vx, V0[1]]), k = REIS / K.at(-1)[0], op = bocht(K.map(([q, ...r]) => [q * k, ...r]));
          optellen(c, () => {
            for (let i = 0; i < 26; i++) {
              const v2 = u - i * 0.02;
              if (v2 > 0) lichtvlek(c, ...op(Math.min(v2, REIS)), 46 * (1 - i / 30), "50,110,255", 0.3);
            }
            bol(c, ...op(Math.min(u, REIS)), 1.25, 1);
          });
          const L = [];
          for (let i = 0; i < 60 && u - i * 0.0095 > 0; i++) L.push(op(Math.min(u - i * 0.0095, REIS)));
          lintstraal(c, L, 17);
          const d = Math.hypot(op(u)[0] - G.x, op(u)[1] - G.y);
          if (d < RO * 1.5) w.duw(G, { schaal: 1 + 0.45 * klem(1.5 - d / RO), licht: 1.5 }), w.om("slinger", 0.05) && w.vonk(...op(u), { n: 2, kleur: ["#BDE9FF", "#FFFFFF"], kracht: 60, leven: 0.6, maat: 1.8 });
        }
        let mondV = [S.X(vx), S.Y(vy) - 50 * mv];
        if (na < 0) {
          const kl = zacht(t, 9, 9.5) * (1 - zacht(t, VUUR - 0.45, VUUR - 0.25)), praat = [[7.1, 8.9], [10.7, 12.1], [VUUR - 0.4, VUUR + 0.8], [VUUR + 1.5, RAAK]].some(([a, b]) => t > a && t < b) ? Math.abs(Math.sin(t * 13)) * 0.45 : 0;
          const F = hengelvis(S, S.X(vx), S.Y(vy), t, { m: mv, kant: -zij, rot: (duik * 0.5 - brul * 0.16) * -zij, bek: Math.max(brul, praat, 0.12), moe: t > LAAD + 1 && t < VUUR ? 1 : 0, klok: kl });
          mondV = F.mond;
          // Zijn horloge valt. Precies op tijd.
          if (t > VUUR - 0.42 && t < VUUR + 1.6) {
            const v2 = t - VUUR + 0.42, x = S.X(V0[0] - zij * lv * 0.62), y = S.Y(V0[1] + Math.min(hv * 1.9, v2 * v2 * 260 - v2 * 40));
            S.bal(x, y, 4.8 * mv, ST.goud), S.bal(x, y, 3.4 * mv, AL.wit.slice(3)), S.omlijn(x - 7 * mv, y - 7 * mv, x + 7 * mv, y + 7 * mv);
          }
        }
        // ---- van achteren
        eens("raak", RAAK, t, () => {
          for (const [a, b, s] of [[0, 0, 1.6], [-0.5, -0.3, 1], [0.5, 0.35, 1.1], [0.2, -0.5, 0.8]]) w.knal(V0[0] + a * lv, V0[1] + b * hv, s);
          w.vonk(...V0, { n: 60, kleur: ["#FFE27E", "#F0B434", "#EAF3FF"], kracht: 320, leven: 1.5, maat: 3.4, hoekig: true }), w.tekst("AU.", V0[0], V0[1] - hv * 1.6, 30, "#FFFFFF");
          for (const p of w.lichamen) veer.tik(p, p.x - V0[0], p.y - V0[1], 1.1, false);
          for (let i = 0; i < 18; i++) {
            const h = (i / 18) * TAU + Math.random() * 0.3, v = 60 + Math.random() * 130, r = (4 + Math.random() * 7) * mv;
            stukken.push({ x: V0[0] + Math.cos(h) * 20, y: V0[1] + Math.sin(h) * 14, vx: Math.cos(h) * v, vy: Math.sin(h) * v, h, w: (Math.random() - 0.5) * 8, T: i % 3 ? ST.goud : ST.staal, V: Array.from({ length: 4 + (i % 3) }, (_, j, L = 4 + (i % 3)) => [Math.cos((j / L) * TAU) * r * (0.6 + Math.random() * 0.6), Math.sin((j / L) * TAU) * r * (0.6 + Math.random() * 0.6)]) });
          }
        });
        for (const q of stukken) {
          const [gx, gy, k] = veld.trek(q.x, q.y, 300);
          (q.vx = (q.vx + gx * 520 * dt) * (1 - dt * 0.25)), (q.vy = (q.vy + gy * 520 * dt) * (1 - dt * 0.25)), (q.x += q.vx * dt), (q.y += q.vy * dt), (q.h += q.w * dt);
          if (gat && Math.hypot(gat.x - q.x, gat.y - q.y) < gat.r + 8) (q.weg = true), (gat.hap = t);
          if (q.x < z.x0 - 40 || q.x > z.x1 + 40 || q.y < z.y0 - 40 || q.y > z.y1 + 40) q.weg = true;
          const a = Math.cos(q.h), b = Math.sin(q.h), s = k > 0.6 ? 1 - (k - 0.6) * 2 : 1, X = S.X(q.x), Y = S.Y(q.y);
          S.staal(q.V.map(([m, n]) => [X + (m * a - n * b) * s, Y + (m * b + n * a) * s]), q.T, { rand: 1.6 * mv, glans: 1 }), S.omlijn(X - 14 * mv, Y - 14 * mv, X + 14 * mv, Y + 14 * mv);
        }
        for (let i = stukken.length - 1; i >= 0; i--) if (stukken[i].weg) stukken.splice(i, 1);
        if (gat?.hap && t - gat.hap < 0.5) w.duw(gat, { schaal: 1 + Math.sin(((t - gat.hap) / 0.5) * Math.PI) * 0.3 });
        let mondK = null;
        if (na > 0.15) {
          const praat = [[1.6, 2.6], [3, 4.6], [6.9, 8.5], [11, 12.6]].some(([a, b]) => na > a && na < b);
          mondK = viskom(S, S.X(V0[0] + Math.sin(na * 0.5) * 8), S.Y(V0[1] + Math.sin(t * 1.7) * 6), t, { m: Math.max(mv * 0.95, 26 / T.cam / (30 * P)), kant: -zij, rot: Math.sin(na * 5) * 0.5 * Math.exp(-na * 0.8) + Math.sin(t * 1.2) * 0.07, mond: praat ? Math.abs(Math.sin(t * 12)) : 0 });
        }
        // ---- en de rest van de straal komt zo nog langs
        if (na > 0.1 && t < BOINK) {
          const eindT = BOINK - RAAK, K = [[0.1, ...V0], ...hups.map((p, i) => [1.4 + (i * (eindT - 3)) / Math.max(1, hups.length), p.x, p.y - p.r - 15]), [eindT - 0.75, S0[0] - zij * 150, S0[1] + 34], [eindT, S0[0] - zij * 22 * ms * P, S0[1]]], op = bocht(K);
          hups.forEach((p, i) => eens(`hup${i}`, RAAK + K[i + 1][0], t, () => (veer.tik(p, 0, 1, 1.1), w.vonk(p.x, p.y - p.r, { n: 10, kleur: ["#BDE9FF", "#FFFFFF"], kracht: 90, leven: 0.5, maat: 1.8 }))));
          optellen(c, () => {
            bol(c, ...op(na), 0.5, 1);
          });
          const L = [];
          for (let i = 0; i < 24 && na - i * 0.02 > 0.1; i++) L.push(op(na - i * 0.02));
          lintstraal(c, L, 8);
        }
        eens("boink", BOINK, t, () => (w.knal(S0[0] - zij * 20 * ms * P, S0[1], 0.6), w.tekst("BOINK", S0[0], S0[1] - 34, 30, "#FFE27A")));
        puf.teken(dt);
        // ---- de balk onderin
        const hud = zacht(t, LAAD - 0.4, LAAD) * (1 - zacht(t, VUUR + 0.5, VUUR + 1));
        if (hud) {
          const b = Math.round(110 * S.ls), h = 9 * S.ls, x = Math.round(S.B / 2 - b / 2), y = Math.round(tussen(S.H + 30, S.H - (S.tel ? 58 : 26) * S.ls, hud)), n = 22, vol = (pct / 100) * n, tx = `${V("STRAAL")} ${pct}%`;
          S.vak(x - 2 * S.ls, y - 2 * S.ls, b + 4 * S.ls, h + 4 * S.ls, ZW), S.vak(x - S.ls, y - S.ls, b + 2 * S.ls, h + 2 * S.ls, ST.staal[3]), S.vak(x, y, b, h, AL.nacht[1]);
          for (let i = 0; i < n; i++) if (i < Math.floor(vol) || (pct === 99 && i === n - 1 && Math.sin(t * 7) > 0)) {
            const a = x + Math.round((i * b) / n) + 1, q = pct === 100 ? K16.goud : i > n - 3 ? K16.oranje : K16.blauw;
            S.vak(a, y + S.ls, Math.round(b / n) - 1, h - 2 * S.ls, q[3]), S.vak(a, y + S.ls, Math.round(b / n) - 1, S.ls, q[4]);
          }
          S.tekst(tx, S.B / 2 - breed(tx, S.ls) / 2, y - 12 * S.ls, S.ls, pct === 100 ? K16.goud[3] : WI);
        }
        logo(S, "STRAAL OPLADEN", t - 0.2, 2.6, S.tel ? 0.1 : 0.05);
        const mS = J.top;
        zeg(S, "HO! WACHT EVEN!", ...mS, K16.goud[4], t - 4.1, 1.2), zeg(S, "HIJ MOET NOG OPLADEN.", ...mS, K16.goud[4], t - 5.4, 1.6);
        zeg(S, "O. TUURLIJK. DOE RUSTIG AAN.", ...mondV, AL.geel[4], t - 7.1, 1.9), zeg(S, "99 PROCENT…", ...mS, K16.goud[4], t - 9.3, 1.3), zeg(S, "ALTIJD DIE LAATSTE.", ...mondV, AL.geel[4], t - 10.7, 1.4), zeg(S, "JA!", ...mS, K16.goud[4], t - VOL - 0.1, 0.8);
        if (na < 0) zeg(S, "O, MIJN HORLOGE.", ...mondV, AL.geel[4], t - VUUR + 0.4, 1.2), zeg(S, "HA! MIS! JE HEBT…", ...mondV, AL.geel[4], t - VUUR - 1.55, REIS - 1.5);
        zeg(S, "MIS…", ...mS, K16.goud[4], t - VUUR - 0.8, 0.8);
        if (mondK) for (const [q, tekst, d] of [[1.6, "BLUB?", 1], [3, "O, HALLO! WIE BEN JIJ?", 1.7], [6.9, "O, HALLO! WIE BEN JIJ?", 1.7], [11, "O, HALLO! WIE BEN… NIEMAND.", 2.2]]) zeg(S, tekst, ...mondK, K16.oranje[4], na - q, d);
        zeg(S, "IK HEB JE NET OPGEBLAZEN.", ...mS, K16.goud[4], na - 4.9, 1.8), zeg(S, "…LAAT MAAR.", ...mS, K16.goud[4], na - 8.8, 1.1);
        T.eind();
      },
    };
  };

  // ------------------------------------------------------------------ Volle vuurkracht: elk sterretje een wapen erbij, en dan de vijand
  const WAPENS = ["LASER", "RAKETTEN", "BOOR", "BOKSHANDSCHOEN", "SUPERKANON", "NOG EEN LASER", "GOOTSTEEN"];
  // De jager met alles erop en eraan. op[i]: 0 tot 1, hoe ver wapen i erop zit. af[i]: zoveel tellen geleden eraf gevallen.
  function vuurschip(S, X, Y, t, { m = 1, kant = 1, rot = 0, gas = 0.5, op = [], af = [], klap = 0, terug = 0 } = {}) {
    const D = stand16(S, X, Y, { m, kant, rot }), M = (i, ax, ay, teken) => {
      const u = op[i] || 0, a = Math.max(0, af[i] || 0);
      if (u <= 0 || a > 3) return;
      const s = u >= 1 ? 1 : u * (1 + Math.sin(u * Math.PI) * 0.9), [x, y] = D.Q(ax, ay), E = stand16(S, x + a * (i % 2 ? 30 : -30) * m, y + (a * a * 190 - a * 50) * m, { m: m * s, kant, rot: rot + a * (i % 2 ? 3.4 : -3.4) });
      teken(E);
      if (a) E.rand(34);
      return E;
    };
    M(4, -4 - terug * 9, -25, (E) => {
      // Het superkanon: hoe groter, hoe beter.
      E.L(-4, 14, -2, 2, 3, 3, ST.donker), E.L(-16, 1, 32, -3, 7, 7.6, ST.staal), E.L(-16, 1, -20, 1.4, 7.4, 5, ST.donker), [-8, 4, 16].forEach((q) => E.P([[q, -8.6 - q * 0.08], [q + 4.4, -8.8 - q * 0.08], [q + 4.4, 8.6 - q * 0.08], [q, 8.8 - q * 0.08]], ST.goud, { rand: 1.2 * m })), E.O(33, -3, 8, ST.goud, { ry: 8.6 }), E.O(35, -3.2, 5.6, [ZW], { ry: 6 });
    });
    M(5, 0, -36, (E) => (E.L(-3, 3, -3, 0, 1, 1, ST.donker), E.L(-6, 0, 8, -0.6, 1.8, 1.4, ST.rood), E.O(9.4, -0.7, 1.7, K16.rood.slice(2))));
    M(1, -8, -8, (E) => {
      E.P([[-13, -13], [9, -13], [9, 0], [-13, 0]], ST.donker, { glans: 1, rand: 1.6 * m });
      for (const y of [-10.4, -6.4, -2.4]) E.L(8, y, 13, y, 1.9, 0.9, K16.rood), E.vlek(-9, y, 3, 1.4, K16.goud[3]);
    });
    M(6, -10, 16, (E) => {
      // En een gootsteen.
      E.L(-9, -6, -9, 2, 0.7, 0.7, ST.staal.slice(2)), E.L(7, -6, 7, 2, 0.7, 0.7, ST.staal.slice(2)), E.L(-6, 3, -6, -4, 1.5, 1.5, ST.staal.slice(1)), E.L(-6, -4, 0, -4, 1.5, 1.3, ST.staal.slice(1)), E.L(0, -4, 0, -2, 1.3, 1.3, ST.staal.slice(1)), E.O(-6, -6.4, 1.7, ST.rood);
      E.vlek(0, -1 + ((t * 9) % 7), 1.2, 2, K16.blauw[3]), E.P([[-14, 4], [13, 4], [9, 14], [-10, 14]], AL.wit, { glans: 1.4, rand: 1.8 * m }), E.L(-14.4, 4, 13.4, 4, 1.7, 1.7, AL.wit.slice(2)), E.L(0, 14, 0, 17, 1.3, 1.3, AL.steen), E.L(0, 17, 5, 17, 1.3, 1.3, AL.steen);
    });
    const J = jager16(S, X, Y, t, { m, kant, rot, gas, rand: 0 });
    M(0, -4, 14, (E) => (E.L(4, -4, 4, 0, 1.6, 1.6, ST.donker), E.L(-6, 1, 22, 1, 2.6, 2.1, ST.staal), E.L(6, 1, 8, 1, 3.2, 3.2, ST.goud), E.O(23.6, 1, 3, K16.blauw.slice(1))));
    M(2, 24, 0, (E) => {
      E.O(0, 0, 6.4, ST.donker), E.P([[1, -6.4], [21, 0], [1, 6.4]], ST.goud, { glans: 1, rand: 1.6 * m });
      for (let i = 0; i < 4; i++) {
        const x = 2 + ((t * 26 + i * 5) % 19), h = 6 * (1 - x / 21);
        E.lijn(x, -h, x + 2, h, ST.goud[1], 1.2);
      }
    });
    M(3, 4, 22, (E) => {
      const u = klap * 74;
      E.L(-6, -6, -2, 0, 2, 2, ST.donker), E.L(-4, 0, 2, 0, 3.4, 3.4, ST.staal);
      for (let i = 0; i < 8; i++) E.lijn(4 + ((i / 8) * (10 + u)), i % 2 ? -3.6 : 3.6, 4 + ((i + 1) / 8) * (10 + u), i % 2 ? 3.6 : -3.6, ST.staal[4], 1.3);
      E.L(15 + u, -2.6, 15 + u, 2.6, 2.4, 2.4, AL.wit), E.O(22 + u, 0, 7.6, ST.rood), E.O(20 + u, -5.4, 3.4, ST.rood.slice(1)), E.O(24 + u, -2.6, 2.2, ST.rood.slice(3));
    });
    D.rand(56);
    return { ...J, D, mond: [D.Q(23, 15), D.Q(6, -14), D.Q(46, 0), D.Q(30 + klap * 74, 22), D.Q(34, -28), D.Q(10, -37), D.Q(-8, 24)] };
  }
  function vlieg16(S, X, Y, t, { m = 1, kant = 1, vliegt = 1, poets = 0, rot = 0 } = {}) {
    const D = stand16(S, X, Y, { m, kant, rot }), f = vliegt ? Math.sin(t * 95) * 2.6 : 0, p = poets ? Math.sin(t * 26) * 0.9 : 0;
    for (const [i, x] of [-3, -0.6, 1.8].entries()) D.lijn(x, 1, x - 1.4 + i * (vliegt ? 0.6 : 1.4), 4.4 - (poets && i === 2 ? 2.6 : 0) + (i === 2 ? p : 0), AL.nacht[4]);
    D.L(-0.4, -2, -5.4, -5.6 - f, 1, 2.2, AL.wit.slice(1)), D.O(-3.2, 0, 3.8, AL.nacht.slice(1), { ry: 2.7 }), D.vlek(-4.4, 0, 1, 3, AL.groen[3]), D.vlek(-2.2, 0, 1, 3, AL.groen[3]), D.O(1, -0.6, 2.8, AL.nacht.slice(2)), D.L(0.6, -2.2, -2.4, -7 - f, 1, 2.2, AL.wit.slice(2));
    D.O(4.2, -1, 2.6, AL.nacht.slice(1)), D.O(4.6, -1.8, 1.9, K16.rood.slice(1)), D.vlek(5, -2.6, 0.8, 0.8, WI);
    D.rand(13);
    return D.Q(2, -12);
  }
  SCENES.arcade_vuur = (w) => {
    const T = toneel(w), { S, z, veld, veer, P, puf, eens, mx, my } = T, { zon, gat } = veld, ruim = (p) => p !== zon && p !== gat && p.soort !== "nevel" && veld.hitte(p.x, p.y) < 0.05 && (!gat || Math.hypot(p.x - gat.x, p.y - gat.y) > 80), goed = w.sterren.filter(ruim), bron = goed.length > 3 ? goed : w.lichamen.filter(ruim);
    if (bron.length < 3) return null;
    // Hij schiet straks de kant van de zon op.
    const zij = zon && zon.x > mx ? 1 : -1, L = [...bron].sort((a, b) => zij * (b.x - a.x)), N = WAPENS.length, stops = WAPENS.map((_, i) => L[Math.min(L.length - 1, Math.floor((i / N) * L.length))]), m = T.maat(44, 26, 30), mg = Math.max(13, 11 / T.cam) / (12 * P);
    const START = 1.7, STAP = 0.88, POST = START + STAP * N + 0.3, ALARM = POST + 0.7, KOMT = ALARM + 2.1, SLOT = KOMT + 0.7, VUUR = SLOT + 1.5, STIL = VUUR + 4.7, KIJK = STIL + 1.9, LAMP = KIJK + 2.3, BZT = LAMP + 2.6, TELT = BZT + 1.1, AF = TELT + 1.5, EIND = AF + 3.4;
    const post = () => [mx - zij * w.W * (S.tel ? 0.24 : 0.3), z.y0 + w.H * 0.66], doel0 = () => [mx + zij * w.W * (S.tel ? 0.2 : 0.1), z.y0 + w.H * (S.tel ? 0.42 : 0.52)];
    // Waar de vlieg op afgaat: de zon als die heet is, anders het gat, anders een ster.
    const lamp = veld.heet ? zon : gat || L[0];
    let K = [], roet = 0;
    const vlieg = (t) => {
      const [x, y] = doel0(), a = Math.max(0, KOMT + 0.9 - t);
      return [x + Math.sin(t * 5.1) * 15 + Math.sin(t * 11.7) * 6 + zij * a * 190, y + Math.cos(t * 6.3) * 11 + Math.sin(t * 13.1) * 5 - a * a * 130];
    };
    return {
      duur: EIND, snel: true,
      teken(t, dt) {
        T.begin();
        const c = w.c, [px, py] = post();
        // ---- van ster tot ster, en bij elke ster een wapen erbij
        const R = [[0.2, zij > 0 ? z.x1 + 80 : z.x0 - 80, my], ...stops.map((p, i) => [START + i * STAP, p.x + (i && stops[i - 1] === p ? zij * -14 : 0), p.y - 12]), [POST + 0.4, px, py]];
        if (zij > 0) R[0][1] = z.x1 + 80;
        const op = bocht(R), [ax, ay] = op(Math.min(t, POST + 0.4)), [bx] = op(Math.min(t + 0.05, POST + 0.4)), draait = klem((t - POST - 0.3) / 0.4), kant = t < POST + 0.5 ? (Math.abs(bx - ax) > 0.3 ? Math.sign(bx - ax) : -zij) : zij;
        const heeft = stops.map((_, i) => (i === 6 && t > VUUR + 4 ? 0 : klem((t - START - i * STAP) / 0.32))), zwaar = heeft.reduce((a, b) => a + b, 0) / N, eraf = stops.map((_, i) => t - AF - (N - 1 - i) * 0.17);
        for (const [i, p] of stops.entries()) {
          const u = t - START - i * STAP;
          if (u > 0 && u < 1.4) w.duw(p, { licht: 1 + 1.8 * Math.exp(-u * 3), schaal: 1 + Math.exp(-u * 4) });
          eens(`w${i}`, START + i * STAP, t, () => {
            w.vonk(p.x, p.y, { n: 16, kleur: ["#FFF6C0", "#FFE27A", "#FFFFFF"], kracht: 110, leven: 0.7, maat: 2 });
            for (const [a, b, j] of w.lijnen) if (a === p || b === p) w.tril(j, 5);
          });
        }
        // ---- vuren met alles, in volgorde van herrie
        const vuurt = t > VUUR && t < STIL - 0.3, [vx, vy] = vlieg(t), groot = [VUUR + 1.3, VUUR + 3.1], knalt = groot.reduce((a, q) => a + (t > q ? Math.exp(-(t - q) * 4) : 0), 0), stoot = vuurt ? 1 - Math.exp(-(t - VUUR) * 2) : t >= STIL - 0.3 ? Math.exp(-(t - STIL + 0.3) * 2.2) : 0, klap = [VUUR + 0.8, VUUR + 2.2, VUUR + 3.7].reduce((a, q) => a + (t > q && t < q + 0.44 ? Math.sin(((t - q) / 0.44) * Math.PI) : 0), 0);
        const schudt = t > KIJK + 1.2 && t < LAMP - 0.2 ? Math.sin(t * 44) * 0.09 : 0, weg = Math.max(0, t - AF - 1.9), x = ax - zij * (stoot * 26 + knalt * 34) + (vuurt ? Math.sin(t * 70) * 1.6 : 0) - zij * 0 + zij * weg ** 2 * 260, y = ay + Math.sin(t * 2) * 4 + zwaar * (t < POST ? Math.sin(t * 9) * 3 : 0) - weg ** 2 * 60, rot = kant * ((t < POST ? klem((op(t + 0.05)[1] - ay) * 0.03, -0.4, 0.4) * Math.sign(1) : 0) - zij * 0 + knalt * -0.16) + schudt;
        const F = vuurschip(S, S.X(x), S.Y(y), t, { m, kant, rot, gas: weg ? 1.2 : t < POST ? 0.9 - zwaar * 0.3 + Math.sin(t * 30) * zwaar * 0.3 : 0.35, op: heeft, af: eraf, klap, terug: klem(knalt) });
        if (t > AF) stops.forEach((_, i) => eens(`af${i}`, AF + (N - 1 - i) * 0.17 + 0.25, t, () => i < 6 && w.tekst(i % 2 ? "KLONK" : "KLENG", S.x(F.mond[i][0]), S.y(F.mond[i][1]) + 40, 13, "#C9D5F2")));
        if (vuurt) {
          const naar = (i) => {
            const [a, b] = F.mond[i], X = S.x(a), Y = S.y(b);
            return [X, Y, Math.atan2(vy + (Math.random() - 0.5) * 34 - Y, vx + (Math.random() - 0.5) * 34 - X)];
          }, schot = (i, v, soort) => {
            const [X, Y, h] = naar(i);
            K.push({ x: X, y: Y, vx: Math.cos(h) * v, vy: Math.sin(h) * v, soort, t });
          };
          if (w.om("l", 0.1)) schot(0, 620, "laser");
          if (w.om("k", 0.16)) schot(5, 700, "mini");
          if (w.om("r", 0.34)) schot(1, 330, "raket");
          if (w.om("b", 0.7)) schot(2, 420, "laser");
          for (const q of groot) eens(`g${q}`, q, t, () => (schot(4, 380, "bol"), w.knal(S.x(F.mond[4][0]), S.y(F.mond[4][1]), 0.5), puf.erbij(...F.mond[4], 8, 5 * m, 50)));
          eens("steen", VUUR + 4, t, () => (schot(6, 300, "steen"), w.tekst("EN DE GOOTSTEEN!", x, y + 60, 20, "#FFFFFF")));
          // Overal rond de vlieg gaat het af. Alleen niet op de vlieg.
          if (w.om("boem", 0.24)) {
            const h = Math.random() * TAU, r = 26 + Math.random() * 40;
            w.knal(vx + Math.cos(h) * r, vy + Math.sin(h) * r, 0.35 + Math.random() * 0.3), puf.erbij(S.X(vx + Math.cos(h) * r), S.Y(vy + Math.sin(h) * r), 2, 9 * m, 16, AL.steen.slice(1)), (roet = t);
          }
        }
        if (t > VUUR && t < STIL + 0.9 && w.om("rook", 0.07)) puf.erbij(S.X(doel0()[0] + (Math.random() - 0.5) * 120), S.Y(doel0()[1] + (Math.random() - 0.5) * 70), 1, 12 * m, 9, AL.steen.slice(1));
        for (const q of K) {
          const [gx, gy] = veld.trek(q.x, q.y, 220), h = Math.atan2(q.vy, q.vx);
          (q.vx += gx * 1600 * dt), (q.vy += gy * 1600 * dt), (q.x += q.vx * dt), (q.y += q.vy * dt);
          const p = t - q.t > 0.12 && w.planeten.find((e) => Math.hypot(e.x - q.x, e.y - q.y) < e.r + (q.soort === "bol" ? 12 : 4));
          if (p) (q.weg = true), veer.tik(p, q.vx, q.vy, { bol: 2.2, raket: 1.3, steen: 1.8 }[q.soort] || 0.6), w.vonk(q.x, q.y, { n: q.soort === "bol" ? 24 : 8, kleur: ["#BDE9FF", "#FFFFFF", "#FFC27A"], kracht: 120, leven: 0.5, maat: 1.9 }), q.soort === "raket" && w.knal(q.x, q.y, 0.4), q.soort === "steen" && w.tekst("KLOINK", q.x, q.y - 20, 20, "#FFFFFF");
          if (veld.hitte(q.x, q.y) > 0.75) (q.weg = true), w.vonk(q.x, q.y, { n: 8, kleur: ["#FFE27A", "#FF9A3C"], kracht: 60, leven: 0.6, maat: 2 });
          if (gat && Math.hypot(gat.x - q.x, gat.y - q.y) < gat.r + 6) (q.weg = true), (gat.hap = t);
          if (q.x < z.x0 - 50 || q.x > z.x1 + 50 || q.y < z.y0 - 50 || q.y > z.y1 + 50) q.weg = true;
          if (q.soort === "laser") schicht16(w, q.x, q.y, h, 0.9 * m * P);
          else if (q.soort === "mini") schicht16(w, q.x, q.y, h, 0.45 * m * P, "255,60,40", "255,160,120");
          else if (q.soort === "bol") optellen(c, () => (lichtvlek(c, q.x, q.y, 44 * m * P, "255,110,30", 0.9), lichtvlek(c, q.x, q.y, 24 * m * P, "255,200,90", 1), lichtvlek(c, q.x, q.y, 13 * m * P, "255,255,235", 1)));
          else if (q.soort === "raket") {
            const D = stand16(S, S.X(q.x), S.Y(q.y), { m: m * 0.8, rot: h });
            D.P([[-6, -1.4], [-10, -5], [-10, 5], [-6, 1.4]], ST.rood), D.L(-6, 0, 4, 0, 2.6, 2.6, ST.wit), D.L(5, 0, 9, 0, 2.5, 0.8, ST.rood), D.rand(13), w.om(`rk${q.t}`, 0.04) && puf.erbij(S.X(q.x), S.Y(q.y), 1, 2.6 * m, 6);
          } else {
            const D = stand16(S, S.X(q.x), S.Y(q.y), { m, rot: (t - q.t) * 9 });
            D.P([[-14, -5], [13, -5], [9, 5], [-10, 5]], AL.wit, { glans: 1.4 }), D.L(-6, -6, -6, -12, 1.5, 1.5, ST.staal.slice(1)), D.L(-6, -12, 0, -12, 1.5, 1.3, ST.staal.slice(1)), D.rand(20);
          }
        }
        K = K.filter((q) => !q.weg);
        if (gat?.hap && t - gat.hap < 0.5) w.duw(gat, { schaal: 1 + Math.sin(((t - gat.hap) / 0.5) * Math.PI) * 0.4 });
        // ---- de vijand
        let mondV = null;
        const looptop = F.D.Q(4, -44), zit = t > STIL && t < LAMP;
        if (t > KOMT && t < BZT) {
          let X = S.X(vx), Y = S.Y(vy), kv = Math.sin(t * 5.1 + 1.57) * 0 + -zij;
          if (zit) (X = looptop[0]), (Y = looptop[1]), (kv = -kant);
          else if (t >= LAMP) {
            // Steeds kleinere rondjes om de lamp.
            const f = glad(klem((t - LAMP) / (BZT - LAMP))), a = t * 7, r = 46 * (1 - f) * klem((t - LAMP) * 2);
            (X = tussen(looptop[0], S.X(lamp.x), f) + (Math.cos(a) * r) / P), (Y = tussen(looptop[1], S.Y(lamp.y), f) + (Math.sin(a) * r * 0.6) / P), (kv = Math.sin(a) > 0 ? -1 : 1);
          }
          if (!(t > STIL && t < STIL + 0.9)) mondV = vlieg16(S, X, Y, t, { m: mg, kant: kv, vliegt: !zit, poets: zit });
          // Mikken: vier hoeken die dichtklappen.
          if (t > SLOT && t < VUUR + 0.6) {
            const f = zacht(t, SLOT, SLOT + 0.5), r = tussen(120, 24, f) / P, q = Math.floor(t * 3) % 2 || t < SLOT + 0.5 ? K16.rood[3] : K16.goud[3], l = Math.max(4, r * 0.4), d = Math.max(1, S.ls);
            for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) S.vak(X + a * r - (a > 0 ? l : 0), Y + b * r, l, d, q), S.vak(X + a * r, Y + b * r - (b > 0 ? l : 0), d, l, q);
            const n = V("DOEL: VLIEG");
            if (t > SLOT + 0.4) S.tekst(n, X - breed(n, S.ls) / 2, Y + r + 4 * S.ls, S.ls, q);
          }
        }
        if (t > LAMP && t < BZT + 0.8) w.duw(lamp, { licht: 1 + 0.25 * Math.sin(t * 7) ** 2 });
        eens("bzt", BZT, t, () => (w.tekst(lamp === gat ? "SLURP" : "BZZZT!", lamp.x, lamp.y - (lamp.r || 10) - 26, 34, "#BDE9FF"), w.vonk(lamp.x, lamp.y, { n: 34, kleur: ["#BDE9FF", "#FFFFFF", "#8FD3FF"], kracht: 170, leven: 0.6, maat: 2 }), puf.erbij(S.X(lamp.x), S.Y(lamp.y - (lamp.r || 8)), 5, 5 * m, 14, AL.steen.slice(1))));
        if (t > BZT && t < BZT + 0.5) w.duw(lamp, { licht: 1 + 1.2 * Math.exp(-(t - BZT) * 6), schaal: 1 + 0.12 * Math.exp(-(t - BZT) * 6) });
        puf.teken(dt);
        // ---- wat er in beeld staat
        logo(S, "VOLLE VUURKRACHT", t - 0.2, 2.8, S.tel ? 0.1 : 0.04);
        for (const [i, n] of WAPENS.entries()) {
          const u = t - START - i * STAP;
          if (u > 0 && u < 1) {
            const tx = `+ ${V(n)}`, X = klem(S.X(stops[i].x) - breed(tx, S.ls) / 2, 4 * S.ls, S.B - breed(tx, S.ls) - 4 * S.ls);
            S.tekst(tx, X, Math.max(4 * S.ls, S.Y(stops[i].y) - 46 * m - u * 16), S.ls, (j) => K16.goud[klem(4 - (j >> 1), 1, 4)]);
          }
        }
        const al = t - ALARM;
        if (al > 0 && al < 2.9) {
          // Rustig aan en uit, voor wie niet tegen flitsen kan.
          const q = K16.rood[Math.sin(al * 6.4) > -0.3 ? 3 : 2], tx = V("WAARSCHUWING"), s = Math.max(1, Math.min(4 * S.ls, Math.floor((S.B * (S.tel ? 0.9 : 0.42)) / breed(tx)))), y = Math.round(S.H * 0.27), t2 = V("ER NADERT EEN ENORME VIJAND");
          S.tekst(tx, S.B / 2 - breed(tx, s) / 2, y, s, q), S.tekst(t2.slice(0, Math.floor(al * 22)), S.B / 2 - breed(t2, S.ls) / 2, y + 10 * s, S.ls, K16.goud[3]);
        }
        if (mondV && t < SLOT + 0.6 && t > KOMT + 0.7) zeg(S, "BZZ.", ...mondV, WI, t - KOMT - 0.8, 0.9);
        const top = F.D.Q(6, -50);
        zeg(S, "VUUR!", ...top, K16.goud[4], t - VUUR + 0.5, 0.9), zeg(S, "GERAAKT?", ...top, K16.goud[4], t - STIL - 0.6, 1.2);
        if (mondV) zeg(S, "BZZT?", ...mondV, WI, t - KIJK, 1.1), zeg(S, "O! EEN LAMP!", ...mondV, WI, t - LAMP + 0.6, 1.5);
        zeg(S, "…", ...top, K16.goud[4], t - BZT - 0.5, 0.7), zeg(S, "DAT TELT.", ...top, K16.goud[4], t - TELT - 0.2, 1.3);
        T.eind();
      },
    };
  };

  // ------------------------------------------------------------------ Kortsluiting: een monteur loopt je lijnen na, en trekt de verkeerde stekker eruit
  function monteur16(S, X, Y, t, { m = 1, kant = 1, rot = 0, hoe = "sta", f = 0, arm = 0.15, mond = 0, mes = 0, prop = 0, rand = true } = {}) {
    const D = stand16(S, X, Y, { m, kant, rot }), s = hoe === "loop" ? Math.sin(f) : 0, hy = -8 - (hoe === "loop" ? Math.abs(Math.cos(f)) * 1.2 : 0), ky = hy - 23.4 + (hoe === "sta" ? Math.sin(t * 2.4) * 0.5 : 0);
    for (const k of [-1, 1]) {
      const v = hoe === "lucht" ? k * 2.4 + 1 : k * s * 4.8;
      D.L(k * 4, hy, k * 4 + v, -2, 1.9, 1.7, AL.steen), D.O(k * 4 + v + 1.4, -1.7 - Math.max(0, k * s) * 2.6, 3.4, ST.leer, { ry: 2 });
    }
    D.L(-9, hy - 10, -13 - s * 3, hy - 4, 1.7, 1.5, AL.steen), D.O(-13 - s * 3, hy - 3, 2.2, AL.geel);
    // Zijn lijf is een gereedschapskist.
    D.P([[-10.6, hy - 14], [10.6, hy - 14], [11.6, hy + 0.6], [-11.6, hy + 0.6]], ST.rood, { glans: 1.4, rand: 1.9 * m }), D.L(-10.8, hy - 9.4, 10.8, hy - 9.4, 0.8, 0.8, ST.rood.slice(0, 2)), D.P([[-2.6, hy - 11.6], [2.6, hy - 11.6], [2.6, hy - 7], [-2.6, hy - 7]], ST.goud);
    D.P([[5.6, hy - 6.4], [8.6, hy - 6.4], [7, hy - 3.6], [8.8, hy - 3.6], [5.2, hy + 0.2], [6.2, hy - 2.8], [4.6, hy - 2.8]], K16.goud.slice(2), { rand: 0.5 });
    D.L(0, hy - 14, 1, ky + 5, 2, 1.8, AL.steen);
    // De helm met een lamp, en één oog.
    D.O(1.4, ky - 4.4, 9.4, AL.geel, { ry: 6.4 }), D.P([[-7, ky - 4], [10, ky - 4], [10.6, ky + 5.4], [-7.4, ky + 5.4]], AL.wit, { glans: 1, rand: 1.6 * m }), D.L(-8.6, ky - 4.2, 13, ky - 4.2, 1.3, 1.3, AL.geel);
    D.O(4, ky + 0.4, 4.5, ST.donker), D.O(4.4, ky + 0.4, 3.4, VISOR), D.vlek(5.6, ky - 1, 1.4, 1.4, WI), D.O(9.4, ky - 7.6, 2.4, [K16.goud[2], K16.goud[3], K16.goud[4], WI]);
    D.vlek(-3.6, ky + 2.8, 4, mond > 0.2 ? 1.8 : 0.8, mond > 0.2 ? K16.groen[3] : K16.groen[1]);
    if (prop) for (const k of [-1, 1]) D.L(1, ky - 12, 1 + k * 12 * Math.cos(t * 34), ky - 12.4, 1, 1.4, AL.steen.slice(2));
    // De arm met een schroevendraaier, of met wat hij vastpakt.
    const g = tussen(0.35, 2.6, arm), e = [9 + Math.sin(g) * 6, hy - 10 + Math.cos(g) * 6], h = [e[0] + Math.sin(g + 0.35) * 6.4, e[1] + Math.cos(g + 0.35) * 6.4];
    D.L(9, hy - 10, ...e, 1.9, 1.7, AL.steen), D.L(...e, ...h, 1.7, 1.5, AL.steen), D.O(...h, 2.7, AL.geel);
    if (mes) D.L(...h, h[0] + Math.sin(g + 0.8) * 4, h[1] + Math.cos(g + 0.8) * 4, 1.6, 1.6, K16.oranje), D.L(h[0] + Math.sin(g + 0.8) * 5, h[1] + Math.cos(g + 0.8) * 5, h[0] + Math.sin(g + 0.8) * 12, h[1] + Math.cos(g + 0.8) * 12, 0.7, 0.7, AL.wit.slice(2));
    if (rand) S.omlijn(X - 34 * m, Y - 46 * m, X + 34 * m, Y + (rot ? 34 : 5) * m);
    return { hand: D.Q(...h), lamp: D.Q(9.4, ky - 7.6), oog: D.Q(4.4, ky + 0.4), mond: D.Q(1, ky - 15), D, ky };
  }
  const SNOER = [ST.rood, AL.blauw, AL.geel, AL.groen, AL.nacht.slice(1), K16.oranje, AL.paars, AL.roze];
  // Een knoop van snoeren met een humeur. netjes: 0 = een kluwen, 1 = keurig opgerold met bandjes erom.
  function kabelmonster(S, X, Y, t, { m = 1, netjes = 0, boos = 1, mond = 0, kijk = 0, wild = 0, ogen = true, zwaai = 0 } = {}) {
    const D = stand16(S, X, Y, { m, rot: zwaai }), los = 1 - netjes, tt = t * (1 + wild * 2.4);
    // Aan twee haken aan je lijn.
    for (const [k, T] of [[-1, AL.steen], [1, ST.rood]]) D.L(k * 9, -10, k * 7, -27, 1.7, 1.5, T), D.L(k * 7, -27, k * 7 + 3, -29.4, 1.4, 1.2, ST.staal);
    // Slierten met stekkers eraan.
    if (los > 0.05) for (const [i, [h, T]] of [[2.2, AL.geel], [1.5, AL.blauw], [0.8, AL.roze]].entries()) {
      let p = [Math.cos(h) * 12, Math.sin(h) * 11];
      for (let j = 0; j < 7; j++) {
        const a = h + Math.sin(tt * 2.2 + i * 2 - j * 0.6) * 0.6 * (1 + wild * 0.7), q = [p[0] + Math.cos(a) * 3.6 * los, p[1] + Math.sin(a) * 3.6 * los];
        D.L(...p, ...q, 1.6, 1.5, T), (p = q);
      }
      D.O(p[0], p[1] + 1, 2.8, AL.wit), D.L(p[0] - 1.3, p[1] + 3, p[0] - 1.3, p[1] + 6, 0.6, 0.6, ST.goud), D.L(p[0] + 1.3, p[1] + 3, p[0] + 1.3, p[1] + 6, 0.6, 0.6, ST.goud);
    }
    // Acht snoeren door elkaar, om en om getekend: elk een roos met lussen, tot ze netjes liggen.
    const plek = (i, j) => {
      const a = (j / 30) * TAU, g = a * (1 + (i % 2)) + i * 0.785 + Math.sin(tt * 0.7 + i) * 0.3, s = 11.5 + 8.6 * Math.sin(a * (2 + (i % 3)) + i * 2.1 + tt * (0.8 + i * 0.06)), r = 10 + i * 1.5;
      return [tussen(Math.cos(g) * s, Math.cos(a) * r, netjes), tussen(Math.sin(g) * s * 0.94, Math.sin(a) * r * 0.96, netjes)];
    };
    for (let j = 0; j < 30; j++) for (let k = 0; k < 8; k++) {
      const i = netjes > 0.5 ? k : (k * 5 + (j >> 2) * 3) % 8;
      D.L(...plek(i, j), ...plek(i, j + 1), 1.9, 1.9, SNOER[i]);
    }
    if (netjes > 0.7) for (const h of [0.6, 2.54, 4.71]) D.L(Math.cos(h) * 9, Math.sin(h) * 9, Math.cos(h) * 22, Math.sin(h) * 21, 1.5, 1.5, AL.wit.slice(2)), D.vlek(Math.cos(h) * 23, Math.sin(h) * 22, 2.4, 2.4, WI);
    // Het gezicht, in het midden.
    D.O(0, 0, 10, AL.nacht, { ry: 9.4 });
    if (ogen) for (const [k, r] of [[-1, 4.4], [1, 3.6]]) {
      D.O(k * 4.4, -2.2, r, AL.wit.slice(3));
      if (boos <= 0) D.O(k * 4.4 + kijk, -2, r * 0.5, [ZW]), D.vlek(k * 4.4 + kijk - 0.7, -3.4, 1, 1, WI);
      else D.O(k * 4.4 + kijk * 1.4, -1.8, r * 0.38, [K16.rood[2]]), D.L(k * 8.4, -7.4, k * 1.2, -4.6, 1.2, 1.2, AL.nacht.slice(0, 3));
    }
    if (boos > 0) for (let i = 0; i < 5; i++) D.P([[-5 + i * 2.2, 3.4], [-2.8 + i * 2.2, 3.4], [-3.9 + i * 2.2, 6.2 + mond * 2.6]], K16.goud.slice(2), { rand: 0.5 });
    else if (mond > 0.1) D.O(0.4, 4.6, 2.6, [K16.rood[1]], { ry: 0.6 + mond * 2 });
    else D.lijn(-3, 3.8, 0, 5.6, WI), D.lijn(0, 5.6, 3.4, 3.8, WI);
    D.rand(46);
    return { mond: D.Q(0, -32), stekker: D.Q(-10, 34), D, ogen: [D.Q(-4.4, -2.2), D.Q(4.4, -2.2)] };
  }
  // In het donker: alleen wat in de lichtkegel zit, zie je nog. (x, y): de lamp, h: waar hij heen schijnt.
  const inhetdonker = (S, x0, y0, x1, y1, k, [lx, ly], h, aan) => {
    const { px, B, H } = S;
    for (let y = Math.max(0, Math.floor(y0)); y < Math.min(H, y1); y++) for (let x = Math.max(0, Math.floor(x0)); x < Math.min(B, x1); x++) {
      const n = y * B + x, q = px[n];
      if (!q) continue;
      const dx = x - lx, dy = y - ly, d = Math.hypot(dx, dy) || 1, bij = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - h), Math.cos(Math.atan2(dy, dx) - h))), licht = Math.max(aan * klem((0.62 - bij) * 5) * klem(1.3 - d / (S.H * 0.3)), aan * klem(1 - d / (14 * S.u)) * 0.7), f = tussen(1, 0.07 + licht * 0.93, k);
      px[n] = ((255 << 24) | (Math.round(((q >> 16) & 255) * f) << 16) | (Math.round(((q >> 8) & 255) * f) << 8) | Math.round((q & 255) * f)) >>> 0;
    }
  };
  const bliksem = (c, x0, y0, x1, y1, dik, z) => {
    const n = 9, L = Array.from({ length: n + 1 }, (_, i) => [tussen(x0, x1, i / n) + (i % n ? (husselen(i, z) - 0.5) * 26 : 0), tussen(y0, y1, i / n) + (i % n ? (husselen(i, z + 7) - 0.5) * 26 : 0)]);
    optellen(c, () => {
      for (const [b, k] of [[dik * 5, "rgba(70,130,255,.35)"], [dik * 2.2, "rgba(140,205,255,.8)"], [dik, "#FFFFFF"]]) {
        (c.strokeStyle = k), (c.lineWidth = b), (c.lineJoin = "round"), c.beginPath(), L.forEach((q, i) => c[i ? "lineTo" : "moveTo"](...q)), c.stroke();
      }
    });
  };
  SCENES.arcade_storing = (w) => {
    const T = toneel(w), { S, z, veld, veer, P, puf, eens, mx, my } = T, { zon, gat } = veld, m = T.maat(50, 28, 42), mk = T.maat(74, 42, 60), mijd = (p) => p === zon || p === gat, half = 24 * mk * P, ik = 13 * m * P;
    // Een lijn die lang genoeg is, zo dicht mogelijk bij het midden, met een weg ernaartoe.
    const keus = [];
    for (const [a, b, i] of w.lijnen) for (const [p, q] of [[a, b], [b, a]]) {
      const l = Math.hypot(p.x - q.x, p.y - q.y);
      if (mijd(p) || mijd(q) || l < 78 || l < (half + ik) * 1.7) continue;
      const y = (p.y + q.y) / 2;
      if (y + half * 2.4 > z.y1) continue;
      // Van zo ver mogelijk, maar niet eindeloos.
      let R = null, ver = 0;
      for (const v of w.lichamen) if (v !== p && v !== q && !mijd(v)) {
        const r = veld.weg(v, p, (e) => mijd(e) || e === q), d = r && lint(r).tot;
        if (r && d > ver && d < 620) (R = r), (ver = d);
      }
      if (R) keus.push({ p, q, i, R, l, n: Math.hypot((p.x + q.x) / 2 - mx, y - my) - ver * 0.35 - (["planeet", "satelliet"].includes(p.soort) ? 70 : 0) });
    }
    const k0 = keus.sort((a, b) => a.n - b.n)[0];
    if (!k0) return null;
    const { p: A, q: Bp, i: lijn, R } = k0, loop = loper(w, R, { t0: 1.5, v: Math.max(140, lint(R).tot / 3.6), rust: 0.2 });
    const AAN = loop.eind, PRAAT = AAN + 0.3, STAP = PRAAT + 3, ZAP = STAP + 1.9, PAK = ZAP + 2.1, UIT = PAK + 1.5, AN = UIT + 7, KLAAR = AN + 2.2, REK = KLAAR + 2.5, SCHRIK = REK + 2.5, EIND = SCHRIK + 4.4;
    // In welke volgorde alles straks weer aanspringt: vanaf de zon, je lijnen langs.
    const orde = new Map(), rij = [zon || A];
    while (rij.length) {
      const p = rij.shift();
      if (orde.has(p)) continue;
      orde.set(p, orde.size), rij.push(...veld.buur.get(p).map(([q]) => q));
    }
    for (const p of w.lichamen) if (!orde.has(p)) orde.set(p, orde.size);
    const spring = (p) => AN + 0.25 + (orde.get(p) / Math.max(1, orde.size)) * 1.5, vak = w.voor.parentElement;
    return {
      duur: EIND, snel: true, klaar: () => (w.donker(0), vak?.classList.remove("naamloos", "pulsloos")),
      teken(t, dt) {
        T.begin();
        const c = w.c, nacht = zacht(t, UIT, UIT + 0.14) * (1 - zacht(t, AN + 0.6, AN + 2)), donker = t > UIT && t < AN + 2 ? nacht : 0, storing = t < UIT ? zacht(t, 0.4, 1.2) : t > SCHRIK + 0.7 ? zacht(t, SCHRIK + 0.7, SCHRIK + 1.2) : 0;
        w.donker(donker), vak?.classList.toggle("naamloos", t > UIT && t < AN + 1.2), vak?.classList.toggle("pulsloos", t > UIT && t < AN + 1.9);
        // ---- het licht hapert. Rustig, voor wie niet tegen flitsen kan
        for (const p of w.lichamen) {
          let l = 1;
          if (storing) {
            const d = klem(1.2 - Math.hypot(p.x - (A.x + Bp.x) / 2, p.y - (A.y + Bp.y) / 2) / (w.W * 0.6)), n = husselen(Math.floor(t * 2.6 + orde.get(p) * 0.37), orde.get(p));
            l = 1 - storing * d * (n > 0.62 ? 0.62 : 0);
          }
          if (t > UIT && t < AN + 2.6) {
            const u = t - spring(p);
            l = t < AN ? tussen(1, 0.035, nacht) : u < 0 ? 0.035 : u < 0.3 ? 0.4 : u < 0.5 ? 0.12 : 1 + 0.9 * Math.exp(-(u - 0.5) * 4);
            if (u > 0.5) eens(`aan${p.id}`, 0, t, () => w.vonk(p.x, p.y, { n: 5, kleur: ["#FFF6C0", "#FFFFFF"], kracht: 40, leven: 0.5, maat: 1.6 }));
          }
          if (l !== 1) w.duw(p, { licht: l });
        }
        // ---- de lijn waar het aan hangt
        const [nx, ny, rot0, L] = bovenlangs(A, Bp), weg = klem((t - SCHRIK - 1.9) / 2.2), fm = 0.56, zakM = Math.min(26, L * 0.16) * (1 + Math.sin(t * 1.7) * 0.06), Mx = tussen(A.x, Bp.x, fm), My = tussen(A.y, Bp.y, fm) + zakM, netjes = zacht(t, UIT + 3.4, UIT + 5.6) * (1 - zacht(t, SCHRIK + 0.55, SCHRIK + 0.8)), wild = (t > ZAP - 0.5 && t < ZAP + 0.5) || t > SCHRIK + 0.55 ? 1 : 0;
        w.buig(lijn, fm, 0, zakM);
        if (t < UIT && w.om("knetter", 0.5)) w.vonk(Mx + (Math.random() - 0.5) * 30, My + half * (0.4 + Math.random()), { n: 6, kleur: ["#BDE9FF", "#FFFFFF", "#8FD3FF"], kracht: 100, leven: 0.4, maat: 1.8 });
        // ---- de monteur
        let h = null, X = 0, Y = 0, rot = 0, kant = 1, hoe = "sta", arm = 0.12;
        const vol = klem((t - STAP) / 1.1), naar = klem(fm - (half + ik * 0.7) / L, 0.12, 0.5), rk = (Bp.x - A.x) * Math.cos(rot0) + (Bp.y - A.y) * Math.sin(rot0) < 0 ? -1 : 1, staat = ["planeet", "satelliet", "zon"].includes(A.soort) ? A.r : 8;
        const oplijn = (f) => {
          const g = (f / fm) * zakM + Math.sin(f * Math.PI) * 3;
          return [tussen(A.x, Bp.x, f), tussen(A.y, Bp.y, f) + g];
        };
        if (t < AAN) (h = loop.tik(t)) && ((X = h.x), (Y = h.y), (rot = h.rot), (kant = h.kant), (hoe = h.hoe));
        else {
          const [x1, y1] = oplijn(naar), begin = [A.x, A.y - staat], f = glad(vol);
          if (t < STAP) ([X, Y] = begin), (Y += inzak(t - AAN, -1)), w.duw(A, { dy: inzak(t - AAN, -1) });
          else if (vol < 0.3) (X = tussen(begin[0], oplijn(naar * 0.3)[0], vol / 0.3)), (Y = tussen(begin[1], oplijn(naar * 0.3)[1], vol / 0.3) - Math.sin((vol / 0.3) * Math.PI) * 14), (hoe = "lucht"), (rot = rot0 * (vol / 0.3));
          else ([X, Y] = oplijn(tussen(naar * 0.3, naar, klem((vol - 0.3) / 0.7)))), (hoe = vol < 1 ? "loop" : "sta"), (rot = rot0);
          kant = rk;
          if (weg) (X = tussen(x1, x1 - rk * w.W * 0.3, weg ** 1.5)), (Y = tussen(y1, z.y0 - 90, weg ** 1.3)), (hoe = "lucht"), (rot = Math.sin(t * 5) * 0.12), (kant = -rk);
        }
        // Een schok: heel even zie je wat erin zit.
        const schok = t > ZAP && t < ZAP + 0.75, bibber = schok ? Math.sin(t * 70) * 1.6 : 0, trekt = t > PAK && t < UIT ? Math.sin(klem((t - PAK) / (UIT - PAK)) * Math.PI * 0.5) : 0;
        const MX = S.X(Mx), MY = S.Y(My) + 29 * mk;
        const praatM = [[PRAAT + 1.6, 1.2], [UIT + 0.7, 1.9], [KLAAR, 2.2], [SCHRIK, 0.7]].some(([a, d]) => t > a && t < a + d) ? Math.abs(Math.sin(t * 14)) : 0, praatR = [[1.6, 1.5], [PRAAT, 1.4], [ZAP + 0.9, 1.1], [PAK - 0.1, 1.1], [UIT + 2.7, 1.2], [REK, 2.3], [SCHRIK + 2, 1.2]].some(([a, d]) => t > a && t < a + d) ? Math.abs(Math.sin(t * 16)) : 0;
        const M = kabelmonster(S, MX, MY, t, { m: mk, netjes, boos: t > UIT && t < SCHRIK + 0.55 ? 0 : 1, mond: praatM, kijk: Math.sign(X - Mx) * 1.2 * (Math.abs(X - Mx) > 4 ? 1 : 0), wild, zwaai: Math.sin(t * 1.7) * 0.07 + (trekt ? Math.sin(t * 24) * 0.04 : 0) });
        let mondR = null;
        if (t > 1.5 || h) {
          if (t > PAK - 0.3 && t < UIT + 0.4) arm = tussen(0.12, 0.5, zacht(t, PAK - 0.3, PAK));
          else if (t > UIT + 3 && t < AN) arm = 0.55 + Math.sin(t * 15) * 0.12;
          else if (t > REK && t < SCHRIK) arm = 0.62;
          else if (t > ZAP && t < ZAP + 0.7) arm = 0.95;
          const F = monteur16(S, S.X(X) + bibber, S.Y(Y), t, { m, kant, rot, hoe, f: h ? h.f : t * 15, arm, mond: praatR, mes: t > UIT + 3 && t < AN ? 1 : 0, prop: weg > 0 ? 1 : 0 });
          mondR = F.mond;
          if (schok) {
            // Röntgen: veren, tandwielen, en zijn lunch.
            const a = Math.floor((t - ZAP) / 0.25) % 2 === 0;
            if (a) {
              const D = F.D, X0 = Math.max(0, Math.floor(S.X(X) - 34 * m)), X1 = Math.min(S.B, S.X(X) + 34 * m);
              for (let y = Math.max(0, Math.floor(S.Y(Y) - 46 * m)); y < Math.min(S.H, S.Y(Y) + 34 * m); y++) for (let x = X0; x < X1; x++) if (S.px[y * S.B + x] && S.px[y * S.B + x] !== ZW && Math.hypot(x - S.X(X), y - S.Y(Y) + 20 * m) < 32 * m) S.px[y * S.B + x] = K16.blauw[0];
              for (let i = 0; i < 9; i++) D.L(4 + Math.cos(i * 0.7) * 3.4, F.ky + Math.sin(i * 0.7) * 3.4, 4 + Math.cos(i * 0.7 + 0.7) * 3.4, F.ky + Math.sin(i * 0.7 + 0.7) * 3.4, 0.9, 0.9, [WI]);
              for (let i = 0; i < 5; i++) D.lijn(-1.4, -21 - i * 1.6, 2.4, -21.8 - i * 1.6, WI);
              D.P([[-8, -9.6], [3, -9.6], [-2.4, -19]], [K16.goud[2], K16.goud[4], WI], { rand: 1 }), D.L(-6.4, -11.6, 1.6, -11.6, 0.8, 0.8, [K16.groen[3]]), D.L(-5.6, -13.4, 0.6, -13.4, 0.8, 0.8, [K16.rood[3]]);
              for (const k of [-1, 1]) D.lijn(k * 4, -8, k * 4, -2, WI, 1.2);
            }
          }
          // De stekker: eruit getrokken, en straks weer erin.
          if (t > PAK && t < AN + 0.5) {
            const los = zacht(t, UIT - 0.05, UIT + 0.1) * (1 - zacht(t, AN - 0.25, AN)), van = [S.X(Mx) - Math.sign(Mx - X) * 9 * mk, MY + 2 * mk], hnd = F.hand;
            for (let i = 0; i < 10; i++) {
              const q = (j) => [tussen(van[0], hnd[0], j / 10), tussen(van[1], hnd[1], j / 10) + Math.sin((j / 10) * Math.PI) * 12 * mk * (0.3 + los * 0.7) * (1 - trekt * 0.7)];
              S.lid(...q(i), ...q(i + 1), 1.8 * mk, 1.8 * mk, AL.wit);
            }
            S.bal(...hnd, 3.4 * m, AL.wit.slice(1)), S.omlijn(Math.min(van[0], hnd[0]) - 6 * mk, Math.min(van[1], hnd[1]) - 6 * mk, Math.max(van[0], hnd[0]) + 6 * mk, Math.max(van[1], hnd[1]) + 18 * mk);
          }
          if (donker) {
            // Het licht is uit: alleen de lamp op zijn helm doet het nog.
            const lampje = t > UIT + 2.5 ? 1 : 0, r = Math.atan2(MY - F.lamp[1], MX - F.lamp[0]) + Math.sin(t * 1.9) * 0.16;
            inhetdonker(S, Math.min(MX - 50 * mk, S.X(X) - 40 * m), Math.min(MY - 40 * mk, S.Y(Y) - 50 * m), Math.max(MX + 50 * mk, S.X(X) + 40 * m), Math.max(MY + 50 * mk, S.Y(Y) + 40 * m), donker, F.lamp, r, lampje);
            if (lampje) optellen(c, () => {
              const x = S.x(F.lamp[0]), y = S.y(F.lamp[1]), l = Math.min(w.H * 0.34, 190), g = c.createRadialGradient(x, y, 0, x, y, l);
              g.addColorStop(0, `rgba(255,240,190,${0.5 * donker})`), g.addColorStop(1, "rgba(255,230,160,0)");
              (c.fillStyle = g), c.beginPath(), c.moveTo(x, y), c.arc(x, y, l, r - 0.5, r + 0.5), c.fill(), lichtvlek(c, x, y, 16, "255,250,225", donker);
            });
            // Verder zie je alleen ogen.
            if (Math.sin(t * 1.3) > -0.96) {
              for (const [i, o] of M.ogen.entries()) S.bal(...o, (4.4 - i * 0.8) * mk, AL.wit.slice(3)), S.bal(o[0] + Math.sign(S.X(X) - o[0]) * 1.4 * mk, o[1] + 0.3 * mk, 2 * mk, [ZW]);
              S.bal(...F.oog, 3.4 * m, VISOR.slice(2));
            }
          }
        }
        // ---- KRAK
        if (schok) bliksem(c, S.x(MX) + Math.sign(X - Mx) * half * 0.7, S.y(MY), S.x(S.X(X)), S.y(S.Y(Y) - 22 * m), 2.2, Math.floor(t * 9));
        eens("zap", ZAP, t, () => {
          w.tekst("BZZZZT!", X, Y - 60 * m * P, 34, "#BDE9FF"), w.vonk(X, Y - 22 * m * P, { n: 30, kleur: ["#BDE9FF", "#FFFFFF", "#FFE27A"], kracht: 170, leven: 0.6, maat: 2 });
          for (const [, , i] of w.lijnen) w.tril(i, 5);
        });
        if (t > ZAP + 0.7 && t < ZAP + 2.4 && w.om("damp", 0.14)) puf.erbij(S.X(X), S.Y(Y) - 40 * m, 1, 3 * m, 10, AL.steen.slice(1));
        eens("plop", UIT, t, () => w.tekst("PLOP", Mx, My - 20, 30, "#FFFFFF"));
        for (const [i, [q, tk]] of [[3.5, "RITS"], [4.1, "TIK TIK"], [4.7, "RITS"], [5.3, "KNIP"], [5.8, "RITS"]].entries()) eens(`g${i}`, UIT + q, t, () => w.tekst(tk, Mx + (i % 2 ? 46 : -40), My + half * (0.6 + (i % 3) * 0.6), 17, "#FFE9A8"));
        eens("klik", AN, t, () => w.tekst("KLIK", X, Y - 56 * m * P, 24, "#FFE27A"));
        for (let i = 0; i < 3; i++) eens(`pang${i}`, SCHRIK + 0.45 + i * 0.14, t, () => (w.tekst("PANG", Mx + [-64, 60, 0][i], My + half * [0.7, 0.9, 2.9][i], 22, "#FFFFFF"), w.vonk(Mx, My + half, { n: 8, kleur: ["#FFFFFF", "#C9D5F2"], kracht: 190, leven: 0.8, maat: 2.6, hoekig: true })));
        puf.teken(dt);
        logo(S, "KORTSLUITING", t - 0.2, 2.8, S.tel ? 0.1 : 0.05);
        if (mondR) {
          zeg(S, "JA HOOR, IK KOM ERAAN.", ...mondR, ST.rood[5], t - 1.7, 1.6), zeg(S, "GOEDEMIDDAG. STORING?", ...mondR, ST.rood[5], t - PRAAT, 1.4), zeg(S, "AU. 230 VOLT.", ...mondR, ST.rood[5], t - ZAP - 0.9, 1.1), zeg(S, "DEZE HOORT HIER NIET.", ...mondR, ST.rood[5], t - PAK + 0.1, 1.5);
          zeg(S, "IK. NIET BEWEGEN.", ...mondR, ST.rood[5], t - UIT - 2.7, 1.3), zeg(S, "DAT IS DAN DRIE UUR VOORRIJKOSTEN.", ...mondR, ST.rood[5], t - REK, 2.3), zeg(S, "TOT MORGEN!", ...mondR, ST.rood[5], t - SCHRIK - 1.7, 1.3);
        }
        zeg(S, "KSSSSST!", ...M.mond, K16.blauw[4], t - PRAAT - 1.6, 1.2), zeg(S, "WIE DEED DAT LICHT UIT?", ...M.mond, K16.blauw[4], t - UIT - 0.7, 1.8), zeg(S, "O. IK VOEL ME ZO OPGERUIMD.", ...M.mond, K16.blauw[4], t - KLAAR, 2.3), zeg(S, "DRIE UUR?!", ...M.mond, K16.blauw[4], t - SCHRIK, 1.1);
        T.eind();
      },
    };
  };

  return SCENES;
}

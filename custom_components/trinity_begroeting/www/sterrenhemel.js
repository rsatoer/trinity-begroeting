// Trinity Begroeting – het sterrenhemel-paneel.
// Per moment een sterrenbeeld: zon (begin), nevels (keuzes), planeten (gegevens), sterren (wat Trinity zegt)
// en een satelliet (einde). Slepen om te verplaatsen, vanaf het bolletje slepen om te verbinden.
// Gewoon JavaScript, zonder build-stap.

const MOMENTEN = ["ochtend", "middag", "avond", "nacht"];
const MOMENTNAAM = { ochtend: "Ochtend", middag: "Middag", avond: "Avond", nacht: "Nacht" };
const DAGEN = ["ma", "di", "wo", "do", "vr", "za", "zo"];
const SOORTNAAM = {
  zon: "Zon · begin van het moment",
  nevel: "Nevel · keuze",
  planeet: "Planeet · gegevens",
  ster: "Ster · wat Trinity zegt",
  satelliet: "Einde · waar Trinity spreekt",
};
const PLANEETKLEUR = {
  weer: ["#CDEBFF", "#4E8FE0", "#0E2A66", "190,220,255"],
  zon: ["#FFE9B5", "#E8893A", "#6E2C0E", "255,214,160"],
  verbruik: ["#C4FBE8", "#1FA57C", "#06382A", "170,245,215"],
  herkomst: ["#E9DCFF", "#8B6BE0", "#2C1A66", "210,190,255"],
  planten: ["#DCF7B8", "#5BAA2A", "#1E4A0B", "200,240,160"],
  sensoren: ["#FFE0D6", "#D86A4A", "#5A2010", "255,200,180"],
  meldingen: ["#FAD3EA", "#C0558F", "#4A1538", "250,200,230"],
};
const PLANEETUITLEG = {
  weer: "De voorspelling van vandaag en of het glad kan zijn.",
  zon: "Zonnevoorspelling, basisverbruik en de boiler: wanneer kunnen apparaten op de zon.",
  verbruik: "Het verbruik van gisteren en vorige week, met het deel eigen zonnestroom.",
  herkomst: "De plek met een label waar iemand vandaan komt, met de beschrijving van het label.",
  planten: "Planten met een probleem of die vandaag water nodig hebben.",
  sensoren: "Sensoren die niet reageren of een bijna lege batterij hebben.",
  meldingen: "Meldingen in Home Assistant en storingen die aan staan.",
};
const TRIGGERNAAM = {
  opstaan: "Opstaan",
  thuis: "Thuiskomen",
  bed: "Naar bed",
  entiteit: "Een entiteit verandert",
  tijd: "Een vaste tijd",
};
const TRIGGERUITLEG = {
  opstaan: "Telefoon van de lader, dan beweging, en alarm uit als het aan stond. Gaat in deze tijd voor Ochtend.",
  thuis: "Alarm uit met een eigen code, of thuis via de telefoon, dan een deur, dan beweging. Gaat in deze tijd voor Middag en Avond.",
  bed: "Het alarm gaat op Thuis terwijl de telefoon aan de lader ligt. Gaat in deze tijd voor Nacht.",
  entiteit: "Bijvoorbeeld de wasmachine wordt klaar, of er gaat een deurbel.",
  tijd: "Trinity vertelt het op deze tijd aan wie er thuis is.",
};
const NEVELHINT = {
  persoon: "De naam van een persoon, meerdere met komma's. * = iedereen anders.",
  dag: "Dagen, zoals za,zo. * = de andere dagen.",
  herkomst: "Een plek (zoals curium), een label (label:werk) of geen. * = de rest.",
  kans: "Een percentage, zoals 33. * = de andere keer.",
};

const esc = (t) =>
  String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const kloon = (o) => JSON.parse(JSON.stringify(o));

// ------------------------------------------------------------------ licht, ruis en plaatjes
// De filmische stijl: alles wat oplicht of wolkt is een plaatje dat één keer gerekend wordt, daarna is het alleen schuiven.

const TAU = Math.PI * 2;
const klem = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const fase = (t, a, b) => klem((t - a) / (b - a));
const glad = (x) => x * x * (3 - 2 * x);
const tussen = (a, b, f) => a + (b - a) * f;
// Een hoek tussen -180 en 180 graden: zo komt iets dat tolde langs de kortste weg weer recht.
const rechtom = (h) => Math.atan2(Math.sin(h), Math.cos(h));

const toeval = (n) => () => (n = (n * 16807) % 2147483647) / 2147483647;
const husselen = (i, j = 0) => {
  let k = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0;
  k = Math.imul(k ^ (k >>> 13), 1274126177);
  return ((k ^ (k >>> 16)) >>> 0) / 4294967296;
};
const doekje = (b, h) => {
  const k = document.createElement("canvas");
  k.width = Math.max(1, Math.ceil(b));
  k.height = Math.max(1, Math.ceil(h));
  return [k, k.getContext("2d")];
};
// Wolkenruis in lagen. Met een periode sluit hij in de breedte naadloos aan (voor een bol die draait).
const wolkenruis = (zaad) => {
  const z = zaad * 997;
  const v = (x, y, per) => {
    const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, u = fx * fx * (3 - 2 * fx), q = fy * fy * (3 - 2 * fy);
    const a = (((X % per) + per) % per) + z, b = ((((X + 1) % per) + per) % per) + z;
    return tussen(tussen(husselen(a, Y), husselen(b, Y), u), tussen(husselen(a, Y + 1), husselen(b, Y + 1), u), q);
  };
  return (x, y, per = 1e6, lagen = 5) => {
    let s = 0, g = 0.5, f = 1, som = 0;
    for (let i = 0; i < lagen; i++) {
      s += g * v(x * f, y * f + i * 17.3, per * f);
      som += g;
      g *= 0.5;
      f *= 2;
    }
    return s / som;
  };
};
// Een plaatje dat per beeldpunt gerekend wordt; f(x, y) geeft [r, g, b, a] of niets.
const perPunt = (b, h, f) => {
  const [k, c] = doekje(b, h), I = c.createImageData(k.width, k.height), D = I.data;
  for (let y = 0, i = 0; y < k.height; y++) for (let x = 0; x < k.width; x++, i += 4) {
    const q = f(x, y);
    if (!q) continue;
    D[i] = q[0];
    D[i + 1] = q[1];
    D[i + 2] = q[2];
    D[i + 3] = q[3] ?? 255;
  }
  c.putImageData(I, 0, 0);
  return k;
};

const _rgb = new Map();
// "#RRGGBB" of "rgb(…)" naar [r, g, b].
const rgbVan = (kl) => {
  if (Array.isArray(kl)) return kl;
  let q = _rgb.get(kl);
  if (!q) {
    q = kl[0] === "#" ? (kl.length === 4 ? [1, 2, 3].map((i) => parseInt(kl[i] + kl[i], 16)) : [1, 3, 5].map((i) => parseInt(kl.slice(i, i + 2), 16))) : (kl.match(/[\d.]+/g) || [255, 255, 255]).slice(0, 3).map(Number);
    if (_rgb.size > 400) _rgb.clear();
    _rgb.set(kl, q);
  }
  return q;
};
const mengrgb = (a, b, f) => [0, 1, 2].map((i) => Math.round(tussen(a[i], b[i], f)));

const _gloed = new Map();
// Een zachte lichtvlek. kleur is "r,g,b". Optellen moet de aanroeper zelf aanzetten ("lighter").
const lichtvlek = (c, x, y, r, kleur, a = 1, ry = r) => {
  if (a <= 0.004 || r <= 0) return;
  let k = _gloed.get(kleur);
  if (!k) {
    const [d, g] = doekje(96, 96), v = g.createRadialGradient(48, 48, 0, 48, 48, 48);
    for (const [o, b] of [[0, 1], [0.12, 0.66], [0.3, 0.27], [0.55, 0.075], [1, 0]]) v.addColorStop(o, `rgba(${kleur},${b})`);
    g.fillStyle = v;
    g.fillRect(0, 0, 96, 96);
    if (_gloed.size > 120) _gloed.clear();
    _gloed.set(kleur, (k = d));
  }
  const was = c.globalAlpha;
  c.globalAlpha = was * klem(a);
  c.drawImage(k, x - r, y - ry, r * 2, ry * 2);
  c.globalAlpha = was;
};
// Optellen zoals licht dat doet, en daarna weer gewoon.
const optellen = (c, doe) => {
  const was = c.globalCompositeOperation;
  c.globalCompositeOperation = "lighter";
  doe();
  c.globalCompositeOperation = was;
};

const PLUKKLEUR = {
  heet: [[255, 150, 50], [255, 226, 150], [255, 255, 240]],
  vuur: [[120, 22, 6], [240, 92, 20], [255, 206, 110]],
  rook: [[7, 6, 12], [34, 29, 38], [92, 76, 76]],
  stoom: [[120, 134, 160], [196, 208, 228], [250, 252, 255]],
  inkt: [[8, 4, 20], [34, 18, 66], [78, 52, 130]],
};
const _plukken = {};
// Een pluk vuur, rook, stoom of inkt uit wolkenruis: zo kolkt een explosie echt.
const pluk = (soort, i) => {
  const s = soort + (i % 3);
  if (_plukken[s]) return _plukken[s];
  const n = wolkenruis(60 + (i % 3) * 7), K = PLUKKLEUR[soort];
  return (_plukken[s] = perPunt(96, 96, (x, y) => {
    const dx = x / 48 - 1, dy = y / 48 - 1, q = Math.hypot(dx, dy);
    if (q > 1) return null;
    const w = n(dx * 1.6 + 5, dy * 1.6 + 5, 1e6, 3), a = n(dx * 2.6 + 9 + w * 2, dy * 2.6 + 9 + w * 2, 1e6, 5), h = klem((a - 0.3) * 2.3 - q * 0.75 + 0.18), f = klem(h * 1.5);
    return [...(f < 0.5 ? mengrgb(K[0], K[1], f * 2) : mengrgb(K[1], K[2], f * 2 - 1)), 255 * glad(klem(h * 1.9)) * glad(klem((1 - q) * 3.2))];
  }));
};

// ------------------------------------------------------------------ vormen

const STERKLEUR = {
  wit: ["#FFFFFF", "190,225,255"],
  blauw: ["#D8ECFF", "120,180,255"],
  geel: ["#FFF3CC", "255,200,100"],
  rood: ["#FFD6CC", "255,120,100"],
  groen: ["#DDFFF0", "110,230,170"],
  paars: ["#EFE3FF", "180,140,255"],
};
const KLEURNAAM = { wit: "Wit", blauw: "Blauw", geel: "Geel", rood: "Rood", groen: "Groen", paars: "Paars" };
const PLANEETVORM = { weer: "banden", zon: "ring", verbruik: "maantje", herkomst: "maantjes", planten: "wolken", sensoren: "kraters", meldingen: "stippen" };
const VORMNAAM_PLANEET = { banden: "Wolkenbanden", ring: "Ring", maantje: "Met maantje", maantjes: "Twee maantjes", wolken: "Wolken en land", kraters: "Kraters", stippen: "Stippenring" };
const VORMNAAM_STER = { fonkel: "Fonkelster", straal: "Stralende ster", pulsar: "Pulsar (stelt een vraag)", komeet: "Komeet", hoop: "Sterrenhoop" };
const EINDENAAM = { zwart_gat: "Zwart gat", supernova: "Supernova" };
const VERGELIJKING = { is: "is", niet: "is niet", boven: "hoger dan", onder: "lager dan" };

const slug = (t) => {
  let u = String(t ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "_").replace(/^_+|_+$/g, "");
  if (!u || /^\d/.test(u)) u = "p_" + u;
  return u;
};

const vormSter = (l) =>
  l.vorm || (l.naam === "Groet" ? "straal" : l.vraag ? "pulsar" : /grap|vrolijk|idee/i.test(l.naam || "") ? "komeet" : "fonkel");
const kleurSter = (l) => STERKLEUR[l.kleur] || STERKLEUR[vormSter(l) === "straal" ? "geel" : "wit"];
const vormPlaneet = (l) => l.vorm || (l.bron === "eigen" ? "ring" : PLANEETVORM[l.bron] || "ring");
const kleurPlaneet = (l) => {
  if (l.bron === "eigen" || l.kleur) {
    const eigen = { wit: ["#F2F6FF", "#9DB3DA", "#2E3B5C", "220,230,255"], blauw: PLANEETKLEUR.weer, geel: PLANEETKLEUR.zon, rood: PLANEETKLEUR.sensoren, groen: PLANEETKLEUR.verbruik, paars: PLANEETKLEUR.herkomst };
    return eigen[l.kleur || "paars"] || PLANEETKLEUR.herkomst;
  }
  return PLANEETKLEUR[l.bron] || PLANEETKLEUR.weer;
};

// ------------------------------------------------------------------ hemellichamen
// Een planeet is een echte bol: elk beeldpunt weet welk stukje van de kaart het laat zien en hoeveel zon daar valt.

const KAART_B = 320, KAART_H = 160;
const _kaarten = new Map(), _kaartrij = [];
const banden = (P, q) => {
  const n = P.length, a = ((q % n) + n) % n, i = Math.floor(a);
  return mengrgb(P[i], P[(i + 1) % n], glad(a - i));
};
// Kraters in een hoogtekaart: donkere bodem, lichte rand, een waas eromheen.
const kraterkaart = (zaad, aantal) => {
  const K = new Float32Array(KAART_B * KAART_H), R = toeval(zaad);
  for (let i = 0; i < aantal; i++) {
    const cx = R() * KAART_B, cy = (0.1 + R() * 0.8) * KAART_H, r = 3 + R() ** 3 * 17, rek = 1 / Math.max(0.35, Math.cos((cy / KAART_H - 0.5) * Math.PI));
    for (let y = Math.max(0, Math.floor(cy - r * 1.4)); y <= Math.min(KAART_H - 1, cy + r * 1.4); y++) for (let x = Math.floor(cx - r * 1.4 * rek); x <= cx + r * 1.4 * rek; x++) {
      const q = Math.hypot((x - cx) / rek, y - cy) / r, p = y * KAART_B + (((x % KAART_B) + KAART_B) % KAART_B);
      if (q < 0.82) K[p] = Math.min(K[p], -0.36 + q * 0.12);
      else if (q < 1.05) K[p] = 0.42 * (1 - Math.abs(q - 0.95) / 0.13);
      else if (q < 1.4) K[p] += 0.12 * (1.4 - q);
    }
  }
  return K;
};
// De kaart van een planeet, in de vorm en de kleur die je koos. Het vierde getal is glans (water).
const KAARTMAKER = {
  banden: (u, v, n, m, [l, k, d]) => {
    const t = n(u * 6, v * 8, 6, 5) - 0.5, g = m(u * 12, v * 28, 12, 4) - 0.5, wit = mengrgb(l, [255, 255, 255], 0.55);
    return mengrgb(banden([mengrgb(d, k, 0.55), k, l, mengrgb(k, l, 0.4), mengrgb(d, k, 0.3), wit, k], v * 10 + t * 1.8 + g * 0.8), wit, klem((m(u * 9 + 3, v * 9, 9, 4) - 0.6) * 4));
  },
  ring: (u, v, n, m, [l, k, d]) => {
    const t = n(u * 6, v * 9, 6, 5) - 0.5, g = m(u * 14, v * 34, 14, 4) - 0.5, vlek = Math.hypot((u - 0.32) * 7.4, (v - 0.63) * 11 + t * 0.7);
    const q = banden([mengrgb(k, d, 0.3), mengrgb(l, k, 0.35), l, mengrgb(k, d, 0.15), mengrgb(k, l, 0.5), mengrgb(k, d, 0.45)], v * 11 + t * 1.3 + g * 0.7);
    return vlek < 1 ? mengrgb(q, mengrgb(d, k, 0.35), glad(klem((1 - vlek) * 2.2)) * 0.8) : q;
  },
  maantje: (u, v, n, m, [l, k, d]) => {
    const h = n(u * 5, v * 3.4, 5, 6), w = klem((m(u * 7 + h, v * 7, 7, 5) - 0.54) * 5);
    return mengrgb(h < 0.5 ? mengrgb(d, k, klem((h - 0.28) * 4.2)) : mengrgb(k, l, klem((h - 0.5) * 3.4)), [250, 252, 255], w * 0.7);
  },
  wolken: (u, v, n, m, [l, k, d]) => {
    const h = n(u * 5, v * 3.2, 5, 6), kl = m(u * 6, v * 4, 6, 4), land = h > 0.51, breed = Math.abs(v - 0.5) * 2, zee = mengrgb(d, [14, 58, 120], 0.6);
    let q = land ? mengrgb(mengrgb(k, d, klem((h - 0.51) * 5)), mengrgb(l, [168, 138, 92], 0.45), klem((kl - 0.4) * 2.6)) : mengrgb(zee, mengrgb(zee, [70, 170, 200], 0.55), klem(1 - (0.51 - h) * 9));
    q = mengrgb(q, [236, 243, 250], klem((breed - 0.8 + (kl - 0.5) * 0.3) * 12));
    const w = klem((m(u * 7 + h * 0.8, v * 6 + 9, 7, 6) - 0.52) * 5.2);
    return [...mengrgb(q, [250, 252, 255], w * 0.94), land ? 0 : 255 * (1 - w), land && w < 0.4 && breed < 0.7 && kl > 0.4 ? 1 : 0];
  },
  kraters: (u, v, n, m, [l, k, d], krater) => {
    const q = klem(0.52 + (n(u * 9, v * 6, 9, 6) - 0.5) * 0.9 + krater);
    return q < 0.5 ? mengrgb(d, k, q * 2) : mengrgb(k, l, q * 2 - 1);
  },
  stippen: (u, v, n, m, [l, k, d]) => {
    const w = n(u * 4, v * 4, 4, 4), g = m(u * 5 + w * 2.6, v * 6 + w * 2.2, 5, 5), q = klem((g - 0.3) * 2.5);
    return q < 0.5 ? mengrgb(d, k, q * 2) : mengrgb(k, mengrgb(l, [255, 255, 255], 0.3), q * 2 - 1);
  },
  zon: (u, v, n) => {
    const a = klem((n(u * 16, v * 11, 16, 5) - 0.3) * 2.4);
    return [255, tussen(150, 236, a), tussen(46, 170, a * a)];
  },
};
KAARTMAKER.maantjes = KAARTMAKER.maantje;
const maakKaart = (vorm, kleur) => {
  const T = new Uint8ClampedArray(KAART_B * KAART_H * 4), N = new Uint8Array(KAART_B * KAART_H), zaad = 3 + Object.keys(KAARTMAKER).indexOf(vorm) * 4, n = wolkenruis(zaad), m = wolkenruis(zaad + 30);
  const krater = vorm === "kraters" ? kraterkaart(41, 62) : null, maak = KAARTMAKER[vorm];
  for (let y = 0, i = 0; y < KAART_H; y++) for (let x = 0; x < KAART_B; x++, i++) {
    const q = maak(x / KAART_B, y / KAART_H, n, m, kleur, krater ? krater[i] : 0);
    T[i * 4] = q[0];
    T[i * 4 + 1] = q[1];
    T[i * 4 + 2] = q[2];
    T[i * 4 + 3] = q[3] || 0;
    // Stadslichtjes op de nachtkant.
    if (q[4] && husselen(x, y) > 0.8) N[i] = 210;
  }
  return { T, N, vorm };
};
// Een kaart kost even rekenen. Tot hij klaar is, krijgt de bol een effen kleur; per beeld komt er één bij.
const kaartVan = (vorm, kleur) => {
  const s = vorm + kleur.join();
  const er = _kaarten.get(s);
  if (er) return er;
  const T = new Uint8ClampedArray(KAART_B * KAART_H * 4), k = { T, N: new Uint8Array(KAART_B * KAART_H), vorm, wacht: true };
  for (let i = 0; i < T.length; i += 4) T.set(kleur[1], i);
  _kaarten.set(s, k);
  _kaartrij.push(() => Object.assign(k, maakKaart(vorm, kleur), { wacht: false }));
  return k;
};
const kaartStap = () => {
  const doe = _kaartrij.shift();
  doe?.();
  return !!doe;
};

// Een bol met straal r (in schermpunten van het doek). licht: richting naar de zon [x, y, z], tint: kleur van dat licht.
class Bol {
  constructor(vorm, kleur, r, { kantel = 0.35, waas = null, zelf = false } = {}) {
    Object.assign(this, { r, kantel, waas, zelf, kaart: kaartVan(vorm, kleur) });
    const d = (this.d = 2 * Math.ceil(r + 1) + 1), max = d * d;
    [this.k, this.c] = doekje(d, d);
    this.I = this.c.createImageData(d, d);
    this.ix = new Int32Array(max);
    this.U = new Float32Array(max);
    this.V = new Int32Array(max);
    this.P = new Float32Array(max * 3);
    const ct = Math.cos(kantel), st = Math.sin(kantel), m = d / 2;
    let n = 0;
    for (let y = 0; y < d; y++) for (let x = 0; x < d; x++) {
      const dx = (x + 0.5 - m) / r, dy = (y + 0.5 - m) / r, q = dx * dx + dy * dy, a = klem((1 - Math.sqrt(q)) * r + 0.5);
      if (a <= 0) continue;
      const z = Math.sqrt(Math.max(0, 1 - q)), lx = dx * ct + dy * st, ly = -dx * st + dy * ct;
      this.ix[n] = (y * d + x) * 4;
      this.U[n] = (Math.atan2(lx, z) / TAU + 0.5) * KAART_B;
      this.V[n] = klem(Math.floor((Math.asin(klem(ly, -1, 1)) / Math.PI + 0.5) * KAART_H), 0, KAART_H - 1) * KAART_B;
      this.P.set([dx, dy, z], n * 3);
      this.I.data[(y * d + x) * 4 + 3] = a * 255;
      n++;
    }
    this.n = n;
    this.L = new Float32Array(n);
    this.S = new Float32Array(n);
    this.Z = new Float32Array(n);
    this.A = new Float32Array(n);
    this.belicht([-0.6, -0.5, 0.45]);
  }

  // Alleen opnieuw rekenen als de zon echt ergens anders staat.
  belicht(l, tint = [255, 246, 232]) {
    const s = l.map((q) => q.toFixed(2)).join() + tint;
    if (s === this.stand) return;
    this.stand = s;
    this.tint = tint.map((q) => q / 255);
    const g = Math.hypot(...l), [a, b, c] = l.map((q) => q / g), h = Math.hypot(a, b, c + 1);
    for (let i = 0; i < this.n; i++) {
      const dx = this.P[i * 3], dy = this.P[i * 3 + 1], z = this.P[i * 3 + 2], nl = dx * a + dy * b + z * c, dag = glad(klem((nl + 0.1) / 0.72));
      this.L[i] = this.zelf ? tussen(0.72, 1.12, z) : 0.042 + dag * 1.16 * (0.5 + 0.5 * z ** 0.4);
      this.S[i] = this.zelf ? 0 : (klem((dx * a + dy * b + z * (c + 1)) / h) ** 46 * 190) / 255;
      this.Z[i] = this.zelf ? 0 : (1 - dag) ** 5;
      this.A[i] = this.zelf || !this.waas ? 0 : (1 - z) ** 2.4 * klem(nl * 1.2 + 0.32) * 0.95;
    }
    this.gloor = null;
    if (!this.waas) return;
    // Het laagje lucht dat aan de zonkant buiten de bol oplicht.
    const R = Math.min(this.r, 60), w = this.waas;
    this.gloor = perPunt(R * 3, R * 3, (x, y) => {
      const dx = (x + 0.5) / R - 1.5, dy = (y + 0.5) / R - 1.5, q = Math.hypot(dx, dy);
      if (q < 0.94 || q > 1.5) return null;
      return [...w, 160 * Math.exp(-(q - 0.985) * 13) * klem(((dx * a + dy * b) / q) * 0.75 + 0.42) * klem((q - 0.94) * 24)];
    });
  }

  // Midden op (x, y) tekenen; u = schermpunten per eenheid van het doek, draai = stand van de kaart.
  teken(c, x, y, u, draai) {
    const { T, N } = this.kaart, D = this.I.data, rot = ((draai % KAART_B) + KAART_B) % KAART_B, [tr, tg, tb] = this.tint, w = this.waas || [0, 0, 0];
    for (let j = 0; j < this.n; j++) {
      const p = this.U[j] + rot, a = Math.floor(p), f = p - a, i0 = (this.V[j] + (a % KAART_B)) * 4, i1 = (this.V[j] + ((a + 1) % KAART_B)) * 4, i = this.ix[j], l = this.L[j], s = this.S[j] * T[i0 + 3], z = this.Z[j] * N[i0 >> 2], v = this.A[j];
      D[i] = (T[i0] + (T[i1] - T[i0]) * f) * l * tr + w[0] * v + s + z;
      D[i + 1] = (T[i0 + 1] + (T[i1 + 1] - T[i0 + 1]) * f) * l * tg + w[1] * v + s + z * 0.78;
      D[i + 2] = (T[i0 + 2] + (T[i1 + 2] - T[i0 + 2]) * f) * l * tb + w[2] * v + s * 0.92 + z * 0.42;
    }
    this.c.putImageData(this.I, 0, 0);
    const r = this.r / u, m = this.d / u / 2;
    if (this.gloor) optellen(c, () => c.drawImage(this.gloor, x - r * 1.5, y - r * 1.5, r * 3, r * 3));
    c.drawImage(this.k, x - m, y - m, m * 2, m * 2);
  }
}

// Trinity's sterrenstelsel van bovenaf: twee armen van sterren om een warme kern. Het paneel kantelt en draait het.
const stelselbeeld = (() => {
  let klaar = null;
  return () => {
    if (klaar) return klaar;
    const [k, g] = doekje(420, 420), Q = toeval(5);
    g.translate(210, 210);
    g.globalCompositeOperation = "lighter";
    lichtvlek(g, 0, 0, 205, "120,110,255", 0.4);
    lichtvlek(g, 0, 0, 120, "150,130,255", 0.35);
    for (let i = 0; i < 2600; i++) {
      const t = Q() ** 0.75, r = 12 + t * 188, h = (i % 2) * Math.PI + Math.log(r / 12) * 2.15 + (Q() - 0.5) * (0.9 - t * 0.35) * (Q() + 0.25) * 1.5;
      const kl = t < 0.22 ? "255,226,180" : Q() > 0.82 ? "255,150,200" : "160,196,255";
      g.fillStyle = `rgba(${kl},${(1 - t * 0.6) * (0.35 + Q() * 0.65)})`;
      g.beginPath();
      g.arc(Math.cos(h) * r, Math.sin(h) * r, 0.7 + Q() ** 6 * 2.4, 0, TAU);
      g.fill();
    }
    for (let i = 0; i < 46; i++) {
      const t = i / 46, r = 20 + t * 160, h = (i % 2) * Math.PI + Math.log(r / 12) * 2.15;
      lichtvlek(g, Math.cos(h) * r, Math.sin(h) * r, 30, t < 0.4 ? "190,160,255" : "90,130,255", 0.24);
    }
    lichtvlek(g, 0, 0, 62, "255,224,178", 0.95);
    lichtvlek(g, 0, 0, 24, "255,255,246", 1);
    return (klaar = k);
  };
})();

// De diepte achter het sterrenbeeld: twee lagen nevel met donkere stofbanen, op een kwart van de grootte gerekend.
const _dek = {};
const nevelhemel = (laag) => (_dek[laag] ||= (() => {
  const n = wolkenruis(laag ? 14 : 3), m = wolkenruis(laag ? 19 : 8), K = laag ? [[20, 92, 122], [150, 74, 40]] : [[34, 66, 150], [128, 44, 132]];
  return perPunt(400, 260, (x, y) => {
    const X = x / 74, Y = y / 74, w = n(X * 0.9, Y * 0.9, 1e6, 3), q = n(X + w * 1.7, Y * 1.3 + w * 1.3, 1e6, 5), k = klem((m(X * 0.55 + 5, Y * 0.55, 1e6, 3) - 0.36) * 3.4), st = m(X * 1.7 + w * 2.2, Y * 2.2, 1e6, 4);
    const f = klem((q - (laag ? 0.5 : 0.43)) * 3) ** 1.5 * (1 - 0.75 * klem((st - 0.5) * 4.5));
    return [...mengrgb(K[0], K[1], k), 235 * f];
  });
})());
// Een tegel met sterren in allerlei groottes en tinten; de lagen schuiven met een eigen snelheid.
const sterrentegel = (laag) => (_dek[`t${laag}`] ||= (() => {
  const b = [600, 800, 1000][laag], [k, g] = doekje(b, b), R = toeval(77 + laag * 13), KL = ["255,236,214", "206,222,255", "255,255,255", "255,214,180"];
  g.globalCompositeOperation = "lighter";
  for (let i = 0; i < [210, 150, 46][laag]; i++) {
    const x = 20 + R() * (b - 40), y = 20 + R() * (b - 40), h = R() ** 4, kl = KL[Math.floor(R() * 4)], r = [0.45, 0.6, 0.8][laag] + h * [0.35, 0.6, 1][laag];
    g.fillStyle = `rgba(${kl},${[0.35, 0.5, 0.75][laag] + h * 0.25})`;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
    if (h > 0.5) lichtvlek(g, x, y, r * 6, kl, 0.45);
  }
  return k;
})());
// Een flonkering met vier zachte stralen, zoals door een lens.
const glinster = (kleur, L = 17, dik = 0.8) => {
  const [k, c] = doekje(L * 4, L * 4);
  c.scale(2, 2);
  c.globalCompositeOperation = "lighter";
  sprankel(c, L, L, L, kleur, 1, dik);
  lichtvlek(c, L, L, L * 0.45, kleur, 0.9);
  lichtvlek(c, L, L, L * 0.14, "255,255,255", 1);
  return k;
};
const sprankel = (c, x, y, L, kleur, a = 1, dik = 0.8) => {
  lichtvlek(c, x, y, L, kleur, a, dik);
  lichtvlek(c, x, y, dik, kleur, a, L);
};

// Het zwarte gat: een schijf van gloeiend gas, de boog licht die eromheen buigt, en in het midden niets.
function tekenGat(c, r, T, fel = 1) {
  c.save();
  c.rotate(-0.22);
  c.globalCompositeOperation = "lighter";
  lichtvlek(c, 0, 0, r * 4.6, "255,130,50", 0.42 * fel, r * 2.6);
  const helft = (van, tot) => {
    for (let i = 0; i < 13; i++) {
      const f = i / 12, q = r * (1.42 + f * 1.65), g = c.createLinearGradient(-q, 0, q, 0), kl = f < 0.25 ? "255,240,214" : f < 0.6 ? "255,182,96" : "232,92,36", a = (0.95 - f * 0.75) * (0.72 + 0.28 * Math.sin(i * 2.7 + T * 0.8)) * fel;
      g.addColorStop(0, `rgba(${kl},${a})`);
      g.addColorStop(0.55, `rgba(${kl},${a * 0.55})`);
      g.addColorStop(1, `rgba(${kl},${a * 0.22})`);
      c.strokeStyle = g;
      c.lineWidth = r * 0.17;
      c.beginPath();
      c.ellipse(0, 0, q, q * 0.23, 0, van, tot);
      c.stroke();
    }
  };
  helft(Math.PI, TAU);
  for (const [q, b, a] of [[1.3, 0.34, 0.3], [1.22, 0.16, 0.65]]) {
    const g = c.createLinearGradient(-r * 1.4, 0, r * 1.4, 0);
    g.addColorStop(0, `rgba(255,226,180,${a})`);
    g.addColorStop(1, `rgba(255,140,60,${a * 0.35})`);
    c.strokeStyle = g;
    c.lineWidth = r * b;
    c.beginPath();
    c.arc(0, 0, r * q, 0, TAU);
    c.stroke();
  }
  c.globalCompositeOperation = "source-over";
  c.fillStyle = "#010105";
  c.beginPath();
  c.arc(0, 0, r * 1.08, 0, TAU);
  c.fill();
  c.globalCompositeOperation = "lighter";
  c.strokeStyle = "rgba(255,238,210,.9)";
  c.lineWidth = r * 0.055;
  c.beginPath();
  c.arc(0, 0, r * 1.1, 0, TAU);
  c.stroke();
  helft(0, Math.PI);
  c.setLineDash([r * 0.7, r * 1.6, r * 0.25, r * 2.1]);
  c.strokeStyle = "rgba(255,244,222,.5)";
  c.lineWidth = r * 0.07;
  for (const [q, v] of [[1.6, 3.4], [2.1, 2.4], [2.7, 1.6]]) {
    c.lineDashOffset = T * v * r;
    c.beginPath();
    c.ellipse(0, 0, r * q, r * q * 0.23, 0, 0, Math.PI);
    c.stroke();
  }
  c.restore();
}

const coronabeeld = (z) => (_dek[`c${z}`] ||= (() => {
  const v = wolkenruis(20 + z);
  return perPunt(240, 240, (x, y) => {
    const dx = x / 120 - 1, dy = y / 120 - 1, q = Math.hypot(dx, dy);
    if (q > 1 || q < 0.12) return null;
    const f = Math.exp(-(q - 0.2) * 7) * (0.35 + 1.25 * v((Math.atan2(dy, dx) / TAU + 0.5) * 18, q * 2.2, 18, 4) ** 1.6) * glad(klem((1 - q) * 3));
    return [255, 176 + 50 * f, 84 + 90 * f, 255 * klem(f)];
  });
})());
// Wat er na een ontploffing van een ster overblijft: een rafelige schil van gas.
const schilbeeld = () => (_dek.schil ||= (() => {
  const v = wolkenruis(52), m = wolkenruis(57);
  return perPunt(200, 200, (x, y) => {
    const dx = x / 100 - 1, dy = y / 100 - 1, w = v(dx * 2.4 + 7, dy * 2.4 + 7, 1e6, 4) - 0.5, q = Math.hypot(dx, dy) + w * 0.36;
    if (q > 1) return null;
    const draad = 1 - Math.abs(2 * m(dx * 4 + w * 3 + 9, dy * 4 + w * 3 + 9, 1e6, 5) - 1), schil = Math.exp(-(((q - 0.6) / 0.17) ** 2)), kern = Math.exp(-((q / 0.36) ** 2)), k = klem(q * 1.35 - 0.2);
    const kl = k < 0.5 ? mengrgb([255, 214, 150], [255, 112, 92], k * 2) : mengrgb([255, 112, 92], [126, 100, 255], k * 2 - 1);
    return [...kl, 255 * klem((schil * (0.25 + draad ** 5 * 1.5) + kern * 0.5) * glad(klem((1 - Math.hypot(dx, dy)) * 4)))];
  });
})());
const staartbeeld = (kleur) => (_dek[`s${kleur}`] ||= (() => {
  const v = wolkenruis(66), [r, g, b] = kleur.split(",").map(Number);
  return perPunt(150, 72, (x, y) => {
    const l = 1 - x / 150, breedte = 0.12 + l * 0.8, q = Math.abs(y / 36 - 1) / breedte;
    if (q > 1) return null;
    const f = v(l * 2.2 + 3, (y / 36 - 1) / breedte * 5 + 9, 1e6, 4), a = glad(klem((1 - q) * 1.6)) * (1 - l) ** 1.35 * (0.35 + 1.1 * f);
    return [tussen(255, r, klem(l * 2.4 + 0.1)), tussen(255, g, klem(l * 2.4 + 0.1)), tussen(255, b, klem(l * 2.4 + 0.1)), 255 * klem(a)];
  });
})());

const PLANEETSTRAAL = 21, ZONSTRAAL = 22;
// De ring van een planeet, met de schaduw van de bol erop. Alles in eenheden van de planeetstraal.
const ringbeeld = (R, kleur, l) => {
  const v = wolkenruis(44), B = R * 3.8, st = Math.sin(-0.36), ct = Math.cos(-0.36), s = 0.27, w = Math.sqrt(1 - s * s), g = Math.hypot(...l), [a, b, c] = l.map((q) => q / g);
  return perPunt(B, B * 0.62, (x, y) => {
    const dx = (x + 0.5 - B / 2) / R, dy = (y + 0.5 - B * 0.31) / R, U = dx * ct + dy * st, W = (-dx * st + dy * ct) / s, q = Math.hypot(U, W);
    if (q < 1.22 || q > 1.82 || (q > 1.55 && q < 1.59)) return null;
    const d = v(q * 26, 3, 1e6, 4), P = [dx, dy, W * w], t = P[0] * a + P[1] * b + P[2] * c, ver = Math.hypot(P[0] - a * t, P[1] - b * t, P[2] - c * t), schaduw = t < 0 ? klem((ver - 0.93) * 7) : 1;
    const kl = mengrgb(kleur[1], kleur[0], klem(d * 1.5 - 0.1)), licht = 0.12 + 0.98 * schaduw;
    return [...kl.map((k) => k * licht), 235 * klem((q - 1.22) * 18) * klem((1.82 - q) * 14) * klem(0.25 + d * 0.95)];
  });
};

// Eén hemellichaam met zijn eigen doekje. Het paneel geeft de klok, het licht en de scherpte door.
const LIJFMAAT = {
  zon: [214, 214], planeet: [96, 84], zwart_gat: [96, 66], supernova: [92, 92],
  fonkel: [56, 56], straal: [76, 76], pulsar: [76, 76], komeet: [92, 56], hoop: [64, 64],
};
class Lijf {
  constructor(l) {
    this.l = l;
    this.eigen = ((l.x || 0) * 0.13 + (l.y || 0) * 0.37) % TAU;
    [this.k, this.c] = doekje(1, 1);
    this.k.className = "lijf";
    this.k.setAttribute("aria-hidden", "true");
    this.u = 0;
    this.vuil = true;
  }

  get wat() {
    const l = this.l;
    return l.soort === "zon" || l.soort === "planeet" ? l.soort : l.soort === "ster" ? vormSter(l) : l.vorm === "supernova" ? "supernova" : "zwart_gat";
  }

  // Alles wat van vorm, kleur en scherpte afhangt.
  opnieuw(u) {
    const l = this.l, wat = this.wat, [b, h] = LIJFMAAT[wat] || LIJFMAAT.fonkel, stand = `${wat}|${u}|${l.soort === "planeet" ? vormPlaneet(l) + kleurPlaneet(l).join() : l.kleur}|${!!l.maan}`;
    if (stand === this.stand) return;
    this.stand = stand;
    this.u = u;
    this.b = b;
    this.h = h;
    this.k.width = Math.ceil(b * u);
    this.k.height = Math.ceil(h * u);
    this.k.style.width = `${b}px`;
    this.k.style.height = `${h}px`;
    this.bol = this.ring = this.manen = null;
    this.vuil = true;
    if (wat === "zon") {
      const maan = [[238, 242, 252], [176, 188, 214], [78, 90, 122]];
      this.bol = new Bol(l.maan ? "kraters" : "zon", l.maan ? maan : [[255, 236, 170], [255, 190, 90], [255, 150, 46]], ZONSTRAAL * u, l.maan ? { waas: [150, 176, 240], kantel: 0.2 } : { zelf: true });
      if (l.maan) this.bol.belicht([-0.5, -0.45, 0.74], [236, 242, 255]);
    } else if (wat === "planeet") {
      const K = kleurPlaneet(l), k = K.slice(0, 3).map(rgbVan), v = vormPlaneet(l);
      this.kleur = k;
      this.bol = new Bol(KAARTMAKER[v] ? v : "banden", k, PLANEETSTRAAL * u, { waas: v === "kraters" ? mengrgb(k[2], k[1], 0.35) : mengrgb(k[1], K[3].split(",").map(Number), 0.45), kantel: { ring: 0.32, stippen: -0.4 }[v] ?? 0.4 });
      if (v === "maantje" || v === "maantjes") this.manen = [[3.7, 31, 9, 0, 9], ...(v === "maantjes" ? [[2.7, 27, 13, 2.2, -15]] : [])].map(([r, ...q]) => [new Bol("kraters", [[244, 246, 252], [186, 194, 212], [92, 100, 124]], r * u), r, ...q]);
    }
  }

  // T: seconden, aan: beweegt dit soort lichaam, licht en tint: waar de zon staat en welke kleur hij geeft.
  teken(T, aan, licht, tint) {
    const { c, u, b, h, l } = this, t = aan ? T : 3;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.k.width, this.k.height);
    c.setTransform(u, 0, 0, u, (b / 2) * u, (h / 2) * u);
    c.globalAlpha = 1;
    c.globalCompositeOperation = "source-over";
    this[{ zon: "_zon", planeet: "_planeet", zwart_gat: "_gat", supernova: "_nova" }[this.wat] || "_ster"](c, u, t, licht, tint, l);
    this.vuil = false;
  }

  _zon(c, u, t, licht, tint, l) {
    const r = ZONSTRAAL;
    c.globalCompositeOperation = "lighter";
    if (l.maan) {
      lichtvlek(c, 0, 0, r * 4, "150,180,255", 0.42);
      lichtvlek(c, 0, 0, r * 2, "206,220,255", 0.4);
      c.globalCompositeOperation = "source-over";
      return this.bol.teken(c, 0, 0, u, 40);
    }
    lichtvlek(c, 0, 0, r * 4.8, "255,150,60", 0.5);
    for (const i of [0, 1]) {
      const d = r * (4.5 + 0.12 * Math.sin(t * 0.7 + i * 2));
      c.save();
      c.rotate((i ? -1 : 1) * t * 0.035);
      c.drawImage(coronabeeld(i), -d, -d, d * 2, d * 2);
      c.restore();
    }
    c.globalCompositeOperation = "source-over";
    this.bol.teken(c, 0, 0, u, t * 1.6);
    c.globalCompositeOperation = "lighter";
    lichtvlek(c, 0, 0, r * 1.9, "255,226,170", 0.75);
    lichtvlek(c, 0, 0, r * 4.8, "255,200,130", 0.45, 1.6);
  }

  _planeet(c, u, t, licht, tint, l) {
    const v = vormPlaneet(l), r = PLANEETSTRAAL;
    this.bol.belicht(licht, tint);
    const tempo = { banden: 5, ring: 6, stippen: -4.5, kraters: 2.4 }[v] || 3.4, wiebel = Math.sin(t * 0.5) * 0.05;
    if (v === "ring") {
      const s = licht.map((q) => q.toFixed(1)).join();
      if (!this.ring || this.ringstand !== s) (this.ring = ringbeeld(r * u, this.kleur, licht)), (this.ringstand = s);
    }
    const ring = (voor) => {
      c.save();
      c.rotate(wiebel - 0.36);
      c.beginPath();
      c.rect(-60, voor ? 0 : -60, 120, 60);
      c.clip();
      c.rotate(0.36);
      const B = this.ring.width / u, H = this.ring.height / u;
      c.drawImage(this.ring, -B / 2, -H / 2, B, H);
      c.restore();
    };
    // Rotsblokken in een baan: eerst wat erachter zit, dan de bol, dan wat ervoor komt.
    const gordel = (voor) => {
      const ct = Math.cos(-0.3), st = Math.sin(-0.3);
      for (let i = 0; i < 46; i++) {
        const h = husselen(i, 3) * TAU + t * (0.24 + husselen(i, 5) * 0.05), q = r * (1.5 + husselen(i, 4) * 0.28), X = Math.cos(h) * q, Y = Math.sin(h) * q * 0.27;
        if (Math.sin(h) > 0 !== voor) continue;
        const x = X * ct - Y * st, y = X * st + Y * ct, m = 0.45 + husselen(i, 6) ** 3 * 1.5, z = klem(0.5 + (x * licht[0] + y * licht[1]) / r * 0.5, 0.2, 1);
        c.fillStyle = `rgb(${mengrgb(this.kleur[2], mengrgb(this.kleur[0], [255, 255, 255], 0.3), z).join()})`;
        c.beginPath();
        c.ellipse(x, y, m, m * 0.8, i, 0, TAU);
        c.fill();
      }
    };
    const maantjes = (voor) => {
      for (const [bol, m, rx, ry, h0, duur] of this.manen || []) {
        const h = h0 + (t / duur) * TAU, y = Math.sin(h);
        if (y > 0 !== voor) continue;
        bol.belicht(licht, tint);
        bol.teken(c, Math.cos(h) * rx, y * ry - Math.cos(h) * 6, u, t * 4);
      }
    };
    if (v === "ring") ring(false);
    if (v === "stippen") gordel(false);
    maantjes(false);
    this.bol.teken(c, 0, 0, u, t * tempo);
    maantjes(true);
    if (v === "ring") ring(true);
    if (v === "stippen") gordel(true);
  }

  _ster(c, u, t, licht, tint, l) {
    const [kern, gloed] = kleurSter(l), wit = rgbVan(kern).join(), v = this.wat, f = 0.5 + 0.5 * Math.sin(t * 1.96 + this.eigen);
    c.globalCompositeOperation = "lighter";
    if (v === "straal") {
      lichtvlek(c, 0, 0, 34, gloed, 0.55);
      c.rotate(t * 0.13);
      sprankel(c, 0, 0, 35, gloed, 0.85, 1.7);
      sprankel(c, 0, 0, 31, wit, 0.95, 0.8);
      c.rotate(Math.PI / 4);
      sprankel(c, 0, 0, 19 + f * 3, gloed, 0.7, 1.1);
      lichtvlek(c, 0, 0, 13, wit, 0.95);
      lichtvlek(c, 0, 0, 7, "255,255,255", 1);
    } else if (v === "pulsar") {
      const p = (t % 2.4) / 2.4;
      lichtvlek(c, 0, 0, 24, gloed, 0.55);
      c.strokeStyle = `rgba(${gloed},${0.55 * (1 - p)})`;
      c.lineWidth = 1.4 * (1 - p) + 0.2;
      c.beginPath();
      c.arc(0, 0, 6 + p * 22, 0, TAU);
      c.stroke();
      c.save();
      c.rotate(t * 2.1 + 0.5);
      // Twee bundels licht, zoals een vuurtoren.
      for (const k of [-1, 1]) {
        const g = c.createLinearGradient(0, 0, 0, k * 34);
        g.addColorStop(0, `rgba(${wit},.95)`);
        g.addColorStop(0.35, `rgba(${gloed},.42)`);
        g.addColorStop(1, `rgba(${gloed},0)`);
        c.fillStyle = g;
        for (const b of [5.5, 3, 1.2]) {
          c.globalAlpha = 0.5;
          c.beginPath();
          c.moveTo(-0.6, 0);
          c.lineTo(-b, k * 34);
          c.lineTo(b, k * 34);
          c.lineTo(0.6, 0);
          c.fill();
        }
        c.globalAlpha = 1;
      }
      c.restore();
      lichtvlek(c, 0, 0, 10, wit, 0.95);
      lichtvlek(c, 0, 0, 5, "255,255,255", 1);
    } else if (v === "komeet") {
      c.save();
      c.translate(9, 1);
      c.rotate(0.26);
      const a = 0.8 + 0.2 * Math.sin(t * 3.7 + this.eigen);
      c.globalAlpha = a;
      c.drawImage(staartbeeld(gloed), -50, -12, 54, 24);
      c.globalAlpha = 0.6;
      c.drawImage(staartbeeld("190,214,255"), -44, -6 + Math.sin(t * 1.3) * 0.8, 47, 12);
      c.restore();
      lichtvlek(c, 9, 1, 15, gloed, 0.75);
      sprankel(c, 9, 1, 12, wit, 0.6, 0.7);
      lichtvlek(c, 9, 1, 7, wit, 1);
      lichtvlek(c, 9, 1, 4, "255,255,255", 1);
    } else if (v === "hoop") {
      lichtvlek(c, 0, 0, 27, gloed, 0.5);
      for (let i = 0; i < 24; i++) {
        const h = husselen(i, 11) * TAU, q = husselen(i, 12) ** 1.5 * 15, m = i < 5 ? 1.9 : 0.8 + husselen(i, 13), a = 0.55 + 0.45 * Math.sin(t * (1.2 + husselen(i, 14)) + i * 2);
        lichtvlek(c, Math.cos(h) * q, Math.sin(h) * q, m * 3.4, i % 3 ? wit : gloed, a);
        lichtvlek(c, Math.cos(h) * q, Math.sin(h) * q, m * 1.3, "255,255,255", a);
        if (i < 4) sprankel(c, Math.cos(h) * q, Math.sin(h) * q, 7 * a, wit, 0.6, 0.5);
      }
    } else {
      lichtvlek(c, 0, 0, 22 + f * 3, gloed, 0.55);
      sprankel(c, 0, 0, 17 + f * 8, gloed, 0.8, 1.2);
      sprankel(c, 0, 0, 15 + f * 7, wit, 0.9, 0.6);
      lichtvlek(c, 0, 0, 9, wit, 0.95);
      lichtvlek(c, 0, 0, 4.6, "255,255,255", 1);
    }
  }

  _gat(c, u, t) {
    tekenGat(c, 9.6, t);
  }

  _nova(c, u, t) {
    const p = (t % 5.2) / 5.2, k = 1 + Math.sin(t * 1.2) * 0.03;
    c.globalCompositeOperation = "lighter";
    lichtvlek(c, 0, 0, 44, "255,130,90", 0.4);
    for (const [s, h, a] of [[1, 0.02, 0.95], [0.8, -0.03, 0.55]]) {
      c.save();
      c.rotate(t * h + s);
      c.globalAlpha = a;
      c.drawImage(schilbeeld(), -40 * s * k, -40 * s * k, 80 * s * k, 80 * s * k);
      c.restore();
    }
    c.strokeStyle = `rgba(255,226,190,${0.5 * (1 - p) ** 1.5})`;
    c.lineWidth = 1.6 * (1 - p) + 0.2;
    c.beginPath();
    c.ellipse(0, 0, 8 + p * 34, (8 + p * 34) * 0.9, 0.3, 0, TAU);
    c.stroke();
    sprankel(c, 0, 0, 30, "255,214,170", 0.85, 1.1);
    lichtvlek(c, 0, 0, 14, "255,232,200", 0.95);
    lichtvlek(c, 0, 0, 7, "255,255,255", 1);
  }
}

// ------------------------------------------------------------------ nevels

const NEVELVORM = { persoon: "vlinder", dag: "ring", herkomst: "zuilen", kans: "spiraal" };
const NEVELKLEUR = { persoon: "paars", dag: "blauw", herkomst: "geel", kans: "rood" };
const VORMNAAM_NEVEL = { vlinder: "Vlindernevel", ring: "Ringnevel", zuilen: "Zuilennevel", spiraal: "Spiraalnevel" };
// Buitenkant, midden, tweede gas en kern.
const NEVELPALET = {
  paars: [[70, 40, 170], [170, 95, 245], [255, 105, 195], [255, 236, 252]],
  blauw: [[20, 60, 160], [70, 145, 255], [60, 230, 215], [232, 250, 255]],
  geel: [[120, 65, 20], [240, 170, 70], [90, 200, 130], [255, 247, 220]],
  rood: [[120, 20, 50], [240, 75, 80], [255, 165, 70], [255, 240, 222]],
  groen: [[10, 85, 75], [55, 200, 130], [130, 180, 255], [235, 255, 242]],
  wit: [[70, 85, 130], [165, 185, 225], [225, 205, 245], [255, 255, 255]],
};
const vormNevel = (l) => (VORMNAAM_NEVEL[l.vorm] ? l.vorm : NEVELVORM[l.keuze] || "vlinder");
// De kleuren van een hemellichaam, van licht naar donker, voor wie het in een andere stijl natekent.
const lijfkleur = (l) => {
  if (l.soort === "planeet") return kleurPlaneet(l).slice(0, 3);
  if (l.soort === "nevel") return [2, 1, 0].map((i) => `rgb(${NEVELPALET[kleurNevel(l)][i].join()})`);
  if (l.soort === "ster") return [kleurSter(l)[0], `rgb(${kleurSter(l)[1]})`, `rgb(${mengrgb(kleurSter(l)[1].split(",").map(Number), [20, 20, 50], 0.6).join()})`];
  return l.vorm === "supernova" ? ["#FFE9C0", "#FF7A5C", "#6A3AD0"] : ["#FFE2A8", "#FF8A3C", "#7A2E12"];
};
const kleurNevel = (l) => (NEVELPALET[l.kleur] ? l.kleur : NEVELKLEUR[l.keuze] || "paars");

const _nevels = {};
// Tekent een nevel één keer als plaatje (ruis in lagen), daarna komt hij uit het geheugen.
function nevelBeeld(vorm, kleur) {
  const sleutel = `${vorm}-${kleur}`;
  if (_nevels[sleutel]) return _nevels[sleutel];
  const W = 340, H = 230;
  const pal = NEVELPALET[kleur];
  const hash = (x, y, z) => {
    let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const ruis = (x, y, z) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    let fx = x - xi, fy = y - yi;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    const a = hash(xi, yi, z), b = hash(xi + 1, yi, z), c = hash(xi, yi + 1, z), d = hash(xi + 1, yi + 1, z);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  const wolk = (x, y, z, n = 5) => {
    let s = 0, g = 0.5;
    for (let i = 0; i < n; i++) {
      s += g * ruis(x, y, z + i);
      x = x * 2.03 + 11.3;
      y = y * 2.03 + 5.7;
      g *= 0.5;
    }
    return s;
  };
  const g2 = (d, b) => Math.exp(-(d * d) / (b * b));
  const zaad = { vlinder: 11, ring: 23, zuilen: 37, spiraal: 51 }[vorm];
  // Hoe dicht het gas is op (u, v), en hoe dicht bij de kern.
  const dichtheid = (u, v) => {
    const r = Math.hypot(u, v), h = Math.atan2(v, u);
    if (vorm === "ring") return [g2(r - 0.56, 0.17) + 0.28 * g2(r, 0.42), g2(r - 0.52, 0.07) * 0.6 + g2(r, 0.1)];
    if (vorm === "spiraal") {
      const arm = Math.pow(0.5 + 0.5 * Math.cos(2 * h - 7.5 * Math.pow(r, 0.7)), 1.6);
      return [(0.2 + arm) * g2(r, 0.62) * 1.15, g2(r, 0.2)];
    }
    if (vorm === "zuilen") {
      let z = 0;
      for (const [x, top, b] of [[-0.42, -0.45, 0.13], [-0.05, -0.7, 0.16], [0.34, -0.25, 0.13]]) {
        const breed = b * (1 + 0.5 * (v - top));
        const op = 1 / (1 + Math.exp(-(v - top) * 14));
        z = Math.max(z, g2(u - x - 0.08 * Math.sin(v * 4), breed) * op);
      }
      return [(z + 0.32 * g2(r, 0.6)) * g2(v - 0.1, 0.85) * 1.1, z * g2(v + 0.4, 0.3)];
    }
    const vleugel = Math.abs(Math.cos(h));
    return [Math.pow(vleugel, 1.5) * g2(r - 0.36, 0.36) * 1.25 + 0.6 * g2(r, 0.24), g2(r, 0.18)];
  };
  const meng = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
  const lagen = [0, 1].map((laag) => {
    const doek = document.createElement("canvas");
    doek.width = W;
    doek.height = H;
    const ctx = doek.getContext("2d");
    const beeld = ctx.createImageData(W, H);
    const z = zaad + laag * 100;
    for (let y = 0, i = 0; y < H; y++) {
      for (let x = 0; x < W; x++, i += 4) {
        const u = (x / W) * 2 - 1, v = ((y / H) * 2 - 1) * 0.95;
        // De vorm zelf door ruis laten vervormen, dan rafelt hij.
        const wx = wolk(u * 2.4 + 9, v * 2.4, z, 4) - 0.47, wy = wolk(u * 2.4, v * 2.4 + 17, z + 7, 4) - 0.47;
        const [d, kern] = dichtheid(u + wx * 0.62, v + wy * 0.62);
        const gas = wolk(u * 3.4 + wx * 2.5, v * 3.4 + wy * 2.5, z + 20);
        const draad = 1 - Math.abs(2 * wolk(u * 4.5 + wx * 3, v * 4.5 + wy * 3, z + 40) - 1);
        const stof = wolk(u * 3 - wy * 3, v * 3 + wx * 3, z + 60, 4);
        let a = d * (0.25 + 1.35 * gas) * (0.55 + 0.6 * Math.pow(draad, 5));
        a *= 1 - 0.78 * Math.max(0, Math.min(1, (stof - 0.52) * 6)) * (1 - kern);
        // Zacht uitlopen naar de rand van het plaatje.
        a *= Math.max(0, Math.min(1, (1 - Math.max(Math.abs(u), Math.abs(v) / 0.95)) * 5));
        const t = Math.max(0, Math.min(1, a * 1.15));
        const tweede = Math.max(0, Math.min(1, (wolk(u * 1.8 + 31, v * 1.8, z + 80, 3) - 0.38) * 5));
        const licht = Math.min(1, kern * 0.8 + Math.pow(draad, 10) * d * 0.35);
        for (let k = 0; k < 3; k++) {
          const gasKleur = meng(pal[1][k], pal[2][k], laag ? 1 - tweede : tweede);
          beeld.data[i + k] = meng(meng(pal[0][k], gasKleur, t * 1.8), pal[3][k], licht);
        }
        beeld.data[i + 3] = 255 * Math.min(1, t * (laag ? 0.6 : 1));
      }
    }
    ctx.putImageData(beeld, 0, 0);
    // Jonge sterren in het gas.
    for (let n = 0; n < (laag ? 9 : 16); n++) {
      const x = W * (0.16 + 0.68 * hash(n, 3, z)), y = H * (0.18 + 0.64 * hash(n, 5, z)), s = 0.7 + 1.5 * hash(n, 7, z) ** 3;
      const gloed = ctx.createRadialGradient(x, y, 0, x, y, s * 4);
      gloed.addColorStop(0, "rgba(255,255,255,.95)");
      gloed.addColorStop(0.25, "rgba(255,255,255,.45)");
      gloed.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = gloed;
      ctx.fillRect(x - s * 4, y - s * 4, s * 8, s * 8);
    }
    return doek.toDataURL("image/png");
  });
  return (_nevels[sleutel] = lagen);
}

// ------------------------------------------------------------------ ruimteverkeer
// Bezoekers en ontmoetingen op één doek achter de sterrenbeelden. Het doek tekent alleen als er iets vliegt.
// Alles vliegt van links naar rechts; de helft van de keren wordt het hele tafereel gespiegeld.

// ---- materiaal: hoe een figuur het licht vangt
// Waar de zon staat, gezien vanuit het figuur dat nu getekend wordt. zet() vult dit in.
const LICHT = { x: -0.6, y: -0.7 };
// Wat zelf licht geeft (lampjes, motoren, een straal) komt er na de schaduw pas op.
const NAGLOED = [];
const straks = (c, doe) => NAGLOED.push([c.getTransform(), c.globalAlpha, doe]);
const _tinten = new Map(), _paden = new Map();
// Van één kleur vier tinten: in de zon, gewoon, in de schaduw en diep in de schaduw.
const tinten = (kl) => {
  let q = _tinten.get(kl);
  if (!q) {
    const b = rgbVan(kl), rgb = (d, f) => `rgb(${mengrgb(b, d, f).join()})`;
    q = { l: rgb([255, 250, 236], 0.58), b: `rgb(${b.join()})`, d: rgb([10, 12, 36], 0.52), z: rgb([5, 7, 24], 0.8) };
    if (_tinten.size > 500) _tinten.clear();
    _tinten.set(kl, q);
  }
  return q;
};
const pad = (d) => {
  let p = _paden.get(d);
  if (!p) {
    if (_paden.size > 400) _paden.clear();
    _paden.set(d, (p = new Path2D(d)));
  }
  return p;
};
const veeg = (c, kl, d) => {
  c.fillStyle = kl;
  c.fill(pad(d));
};
const rond = (c, kl, x, y, r, r2 = r, h = 0) => {
  c.fillStyle = kl;
  c.beginPath();
  c.ellipse(x, y, r, r2, h, 0, 7);
  c.fill();
};
const streep = (c, kl, b, ...p) => {
  c.strokeStyle = kl;
  c.lineWidth = b;
  c.lineCap = c.lineJoin = "round";
  c.beginPath();
  p.forEach(([x, y], i) => c[i ? "lineTo" : "moveTo"](x, y));
  c.stroke();
};
// Een bolle vorm.
const bolrond = (c, kl, x, y, r, r2 = r, h = 0) => {
  const q = tinten(kl), g = c.createRadialGradient(x + LICHT.x * r * 0.52, y + LICHT.y * r2 * 0.52, Math.min(r, r2) * 0.06, x + LICHT.x * r * 0.12, y + LICHT.y * r2 * 0.12, Math.max(r, r2) * 1.14);
  g.addColorStop(0, q.l);
  g.addColorStop(0.36, q.b);
  g.addColorStop(0.78, q.d);
  g.addColorStop(1, q.z);
  rond(c, g, x, y, r, r2, h);
};
// Een arm, been, kabel of tentakel: rond in de doorsnede.
const buisje = (c, kl, b, ...p) => {
  const q = tinten(kl);
  for (const [k, dik, o] of [[q.d, b, 0], [q.b, b * 0.7, b * 0.11], [q.l, b * 0.24, b * 0.24]]) streep(c, k, dik, ...p.map(([x, y]) => [x + LICHT.x * o, y + LICHT.y * o]));
};
// Een plaat van een romp. metaal spiegelt sterker en heeft een donkere band.
const romp = (c, kl, d, r = 14, x = 0, y = 0, metaal = true) => {
  const q = tinten(kl), g = c.createLinearGradient(x + LICHT.x * r, y + LICHT.y * r, x - LICHT.x * r, y - LICHT.y * r);
  for (const [o, k] of metaal ? [[0, q.l], [0.28, q.b], [0.58, q.d], [0.86, q.z], [1, q.d]] : [[0, q.l], [0.42, q.b], [1, q.d]]) g.addColorStop(o, k);
  veeg(c, g, d);
};
// Een oog dat glimt; open: 0 dicht tot 1 open, kijk: waarheen.
const oog = (c, x, y, r, iris, open = 1, kijk = [0.25, 0.05]) => {
  if (open < 0.2) return streep(c, tinten(iris).z, r * 0.4, [x - r * 0.8, y], [x + r * 0.8, y]);
  const g = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r * 1.05);
  g.addColorStop(0, "#FFFFFF");
  g.addColorStop(0.6, "#E2E9F2");
  g.addColorStop(1, "#7F8CA6");
  rond(c, g, x, y, r, r * open);
  const ix = x + kijk[0] * r, iy = y + kijk[1] * r;
  rond(c, tinten(iris).b, ix, iy, r * 0.58, r * 0.58 * open);
  rond(c, "#05070F", ix, iy, r * 0.32, r * 0.36 * open);
  rond(c, "rgba(255,255,255,.95)", x - r * 0.12, y - r * 0.32, r * 0.2);
};
// Een straal uit een motor: van wit via de kleur naar niets.
const vlam = (c, x, y, l, b, kleur, hoek = 0) => {
  c.save();
  c.translate(x, y);
  c.rotate(hoek);
  lichtvlek(c, -l * 0.25, 0, l * 0.95, kleur, 0.6, b * 3);
  const g = c.createLinearGradient(0, 0, -l, 0);
  g.addColorStop(0, "rgba(255,255,255,.95)");
  g.addColorStop(0.24, `rgba(${kleur},.8)`);
  g.addColorStop(1, `rgba(${kleur},0)`);
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(0, -b);
  c.quadraticCurveTo(-l * 0.5, -b * 0.8, -l, 0);
  c.quadraticCurveTo(-l * 0.5, b * 0.8, 0, b);
  c.fill();
  lichtvlek(c, -0.5, 0, b * 2.4, "235,246,255", 0.9);
  c.restore();
};
const lampje = (c, x, y, r, kleur, a = 1) => {
  lichtvlek(c, x, y, r * 4.2, kleur, a * 0.8);
  lichtvlek(c, x, y, r * 1.5, "255,255,255", a);
};

// ---- schepen van vlakken, echt in 3D gedraaid; elk vlak vangt het licht op zijn eigen manier
function lichaam3d() {
  const punten = [], vlakken = [];
  return {
    punten,
    vlakken,
    vlak(kleur, ...ps) {
      const i = ps.map((p) => punten.push(p) - 1);
      vlakken.push([kleur, i, 0]);
    },
    // Een vlak van een dichte vorm. `uit` wijst naar buiten; van achteren hoeft het dan niet getekend te worden.
    wand(uit, kleur, ...ps) {
      this.vlak(kleur, ...ps);
      const [a, b, d] = ps, u = b.map((q, i) => q - a[i]), v = d.map((q, i) => q - a[i]);
      vlakken.at(-1)[2] = Math.sign((u[1] * v[2] - u[2] * v[1]) * uit[0] + (u[2] * v[0] - u[0] * v[2]) * uit[1] + (u[0] * v[1] - u[1] * v[0]) * uit[2]);
    },
    // Een buis door doorsneden [x, straal, plat]; kleur(i, j) kiest de tint van ring i en vlak j.
    buis(sneden, n, kleur) {
      const ring = ([x, r, p = 1, y = 0]) => Array.from({ length: n }, (_, i) => [x, y + r * p * Math.cos((i / n) * TAU), r * Math.sin((i / n) * TAU)]), R = sneden.map(ring);
      for (let i = 1; i < R.length; i++) for (let j = 0; j < n; j++) {
        const h = ((j + 0.5) / n) * TAU;
        this.wand([0, Math.cos(h), Math.sin(h)], kleur(i, j), R[i - 1][j], R[i][j], R[i][(j + 1) % n], R[i - 1][(j + 1) % n]);
      }
      return R;
    },
  };
}
const gloeiend = (r, g, b) => Object.assign([r, g, b], { gloed: `${r},${g},${b}` });

// De Komeetjager: een druppelvormige romp in een ring met vier motoren.
const KOMEETJAGER = (() => {
  const m = lichaam3d(), wit = [226, 234, 246], teal = [40, 178, 180], donker = [52, 70, 94], oranje = [240, 122, 58], glas = Object.assign([34, 82, 132], { glas: 1 });
  // De bovenkant (vlak 0 en zijn buren) is de kap van glas.
  const boven = (j) => j >= 6 && j <= 9;
  const R = m.buis([[20, 0.4], [17, 2.4], [12.5, 4.6], [6, 6.6], [-1, 7.2], [-7, 6.4], [-11, 4.6]], 16, (i, j) => (i > 2 && i < 5 && boven(j) ? glas : i === 1 ? oranje : i === 6 ? donker : i === 5 ? teal : (j === 3 || j === 12) && i > 1 ? teal : wit));
  m.wand([-1, 0, 0], gloeiend(255, 176, 96), ...R.at(-1).slice().reverse());
  // De hoepel, met op vier plekken een motor.
  const n = 28, ring = (x, r) => Array.from({ length: n }, (_, i) => [x, r * Math.cos(((i + 0.5) / n) * TAU), r * Math.sin(((i + 0.5) / n) * TAU)]), bu = ring(-1, 17.4), bi = ring(-0.4, 14.8), au = ring(-7.4, 17.4), ai = ring(-7.4, 14.8);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, motor = i % 7 === 2 || i % 7 === 3, k = motor ? oranje : i % 7 < 2 ? wit : [176, 190, 212];
    const uit = [0, bu[i][1] + bu[j][1], bu[i][2] + bu[j][2]];
    m.wand([1, 0, 0], motor ? donker : wit, bi[i], bu[i], bu[j], bi[j]);
    m.wand([-1, 0, 0], motor ? gloeiend(110, 214, 255) : donker, au[i], ai[i], ai[j], au[j]);
    m.wand(uit, k, bu[i], au[i], au[j], bu[j]);
    m.wand(uit.map((q) => -q), donker, ai[i], bi[i], bi[j], ai[j]);
  }
  // Vier spaken van romp naar hoepel.
  for (let i = 0; i < 4; i++) {
    const h = (i / 4) * TAU + Math.PI / 4, c = Math.cos(h), s = Math.sin(h), dc = Math.cos(h + 0.12), ds = Math.sin(h + 0.12);
    m.vlak(teal, [0, c * 6, s * 6], [-1.4, c * 15, s * 15], [-6, dc * 15, ds * 15], [-7, dc * 6, ds * 6]);
  }
  return m;
})();

// De Nachtvlinder: een slanke romp met vier uitklapbare zonnezeilen. open gaat van 0 (dicht) tot 1.
const _vlinders = {};
function nachtvlinder(open) {
  const o1 = Math.round(open * 20) / 20;
  if (_vlinders[o1]) return _vlinders[o1];
  const m = lichaam3d(), zilver = [206, 212, 230], paars = [98, 76, 164], diep = [52, 42, 96], raam = gloeiend(255, 222, 150);
  const R = m.buis([[50, 0.4, 0.75], [42, 3, 0.75], [30, 5.8, 0.75], [14, 8.8, 0.75], [-4, 9.4, 0.75], [-18, 8.6, 0.75], [-30, 6, 0.75], [-37, 4.4, 0.75]], 14, (i, j) => (i === 1 ? zilver : i === 7 ? [150, 158, 186] : j % 7 === 0 ? zilver : i % 2 ? paars : i === 6 ? diep : [112, 90, 182]));
  m.wand([-1, 0, 0], gloeiend(120, 210, 255), ...R.at(-1).slice().reverse());
  // Verlichte raampjes op de flanken.
  for (const z of [-1, 1]) for (const [rij, y] of [[0, -1.6], [1, 1.4]]) for (let i = 0; i < 6; i++) {
    const x = 20 - i * 6 - rij * 3, q = z * (9.3 - Math.abs(x - 2) * 0.03);
    m.vlak(raam, [x, y - 0.7, q], [x + 2.6, y - 0.7, q], [x + 2.6, y + 0.7, q], [x, y + 0.7, q]);
  }
  // Zeilen: ingeklapt liggen ze langs de romp naar achteren, open staan ze als vleugels.
  const o = 0.25 + o1 * 0.95;
  for (const op of [-1, 1]) for (const z of [-1, 1]) {
    const punt = (x, l) => [x - l * (1 - o1) * 0.7, op * l * Math.sin(o) * 0.95, z * (6 + l * Math.cos(o) * 0.8)], [a, b] = op < 0 ? [6, -10] : [-12, -26], l = op < 0 ? 44 : 32;
    for (let i = 0; i < 4; i++) {
      const f = i / 4, g = (i + 1) / 4, x = (q, h) => tussen(a, b, q) - h * (4 + q * 6), v = (q) => l * (1 - Math.abs(q - 0.12) * 0.42);
      const kl = i % 2 ? [188, 160, 236] : [136, 98, 210];
      m.vlak(Object.assign(kl, { zeil: 1 }), punt(x(f, 0), 0), punt(x(f, 1), v(f)), punt(x(g, 1), v(g)), punt(x(g, 0), 0));
    }
    m.vlak(zilver, punt(a + 1, 0), punt(a - 3, l), punt(a - 4.6, l), punt(a - 1.4, 0));
  }
  return (_vlinders[o1] = m);
}

// Een slang van vlakken langs een pad van punten [x, y, z, straal]: voor armen, scharen en sprieten.
function tak3d(m, P, n, kleur) {
  const R = P.map(([x, y, z, r], i) => {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], T = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...T) || 1, [tx, ty, tz] = T.map((q) => q / l);
    // Twee richtingen haaks op het pad.
    const u = Math.abs(ty) < 0.9 ? [tz, 0, -tx] : [0, -tz, ty], lu = Math.hypot(...u) || 1, [ux, uy, uz] = u.map((q) => q / lu), w = [ty * uz - tz * uy, tz * ux - tx * uz, tx * uy - ty * ux];
    return Array.from({ length: n }, (_, j) => {
      const h = (j / n) * TAU, c = Math.cos(h) * r, s = Math.sin(h) * r;
      return [x + ux * c + w[0] * s, y + uy * c + w[1] * s, z + uz * c + w[2] * s, [ux * c + w[0] * s, uy * c + w[1] * s, uz * c + w[2] * s]];
    });
  });
  for (let i = 1; i < R.length; i++) for (let j = 0; j < n; j++) {
    const k = (j + 1) % n, uit = [0, 1, 2].map((q) => R[i][j][3][q] + R[i][k][3][q] + R[i - 1][j][3][q] + R[i - 1][k][3][q]);
    m.wand(uit, kleur(i, j), ...[R[i - 1][j], R[i][j], R[i][k], R[i - 1][k]].map((q) => q.slice(0, 3)));
  }
}

// De Stekelaar: de jager van de boze aliens. Een gepantserde kever met twee scharen en een kam van stekels.
const STEKELAAR = (() => {
  const m = lichaam3d(), rood = [138, 34, 46], donker = [62, 24, 40], koper = [214, 124, 66], staal = [120, 104, 122], glas = Object.assign([190, 96, 20], { glas: 1 });
  const R = m.buis([[23, 0.4, 0.7], [19, 2.4, 0.7], [13, 4.6, 0.72], [6, 6.4, 0.74], [5, 5.6, 0.74], [-2, 7, 0.74], [-3, 6, 0.74], [-9, 5.6, 0.76], [-14, 3.8, 0.8]], 12, (i, j) => (i > 1 && i < 4 && j > 4 && j < 7 ? glas : i === 4 || i === 6 ? koper : i === 8 ? donker : j === 5 || j === 6 ? donker : j % 3 ? rood : [112, 28, 42]));
  m.wand([-1, 0, 0], gloeiend(255, 96, 50), ...R.at(-1).slice().reverse());
  for (const z of [-1, 1]) {
    tak3d(m, [[-5, 0, z * 5, 2.6], [-6, 0.6, z * 12, 2.4], [0, 1, z * 17, 2.2], [10, 1, z * 17.6, 1.9], [19, 0.6, z * 13.4, 1.3], [25, 0, z * 8.6, 0.2]], 6, (i) => (i === 2 ? koper : i > 3 ? staal : i % 2 ? rood : donker));
    m.vlak(gloeiend(255, 96, 50), [-8.6, -1.4, z * 10.6], [-8.6, -1.4, z * 14], [-8.6, 2.4, z * 14], [-8.6, 2.4, z * 10.6]);
    m.vlak(donker, [-2, 3, z * 4], [-13, 11, z * 7], [-9, 3, z * 4]);
  }
  for (const [x, h] of [[4, 7], [-2, 10], [-8, 8]]) m.vlak(koper, [x, -4.4, 0], [x - 6.4, -4.4 - h, 0], [x - 5, -4, 0]);
  return m;
})();

// Raampjes op de flanken van een groot schip: rijen lichtjes, met hier en daar een kamer donker.
const ramen = (m, kleur, x0, x1, rijen, straal) => {
  for (const z of [-1, 1]) for (const [r, y] of rijen.entries()) for (let x = x0, i = 0; x > x1; x -= 3.4, i++) {
    if (husselen(i + r * 40, 7 + z) < 0.3) continue;
    const q = z * straal(x, y);
    m.vlak(kleur, [x, y - 0.7, q], [x + 1.9, y - 0.7, q], [x + 1.9, y + 0.7, q], [x, y + 0.7, q]);
  }
};
// Het moederschip van de Komeetjagers: een lange romp met twee wielen eromheen en een glazen brug.
const _moeders = {};
const moederkomeet = () => (_moeders[0] ||= (() => {
  const m = Object.assign(lichaam3d(), { raampjes: true }), wit = [172, 184, 206], teal = [34, 138, 150], donker = [46, 60, 86], oranje = [226, 112, 52], raam = gloeiend(255, 222, 150), n = 20;
  const P = [[104, 1], [98, 5], [88, 9.4], [74, 13.4], [58, 16.6], [40, 18.8], [22, 20], [4, 20.2], [-14, 19.6], [-32, 18.2], [-48, 16], [-62, 13.4], [-74, 12.6], [-84, 10.4]], hoog = (x) => {
    const i = Math.max(1, P.findIndex(([q]) => q < x)), [a, ra] = P[i - 1], [b, rb] = P[i] || P[i - 1];
    return tussen(ra, rb, klem((a - x) / (a - b || 1)));
  };
  const R = m.buis(P.map(([x, r]) => [x, r, 0.72]), n, (i, j) => (i === 2 ? oranje : i === 12 ? teal : i > 12 ? donker : (j + i) % 7 === 0 ? [176, 190, 214] : j === 5 || j === 14 ? teal : wit.map((q) => q * (0.88 + husselen(i, j) * 0.12))));
  m.wand([-1, 0, 0], donker, ...R.at(-1).slice().reverse());
  // Vijf motoren.
  for (const [y, z] of [[0, 0], [-4, -4.6], [-4, 4.6], [4, -4.6], [4, 4.6]]) {
    const r = 2.9, K = Array.from({ length: 8 }, (_, i) => [-85.4, y + Math.cos((i / 8) * TAU) * r, z + Math.sin((i / 8) * TAU) * r]);
    m.vlak(gloeiend(110, 214, 255), ...K);
  }
  // Twee wielen, elk met een rij lampjes op de rand.
  for (const [x, r] of [[30, 36], [-34, 31]]) {
    const k = 34, ring = (X, q) => Array.from({ length: k }, (_, i) => [X, q * Math.cos((i / k) * TAU), q * Math.sin((i / k) * TAU)]), a = ring(x + 5, r), b = ring(x + 4, r - 4.6), c = ring(x - 5, r), d = ring(x - 4, r - 4.6);
    for (let i = 0; i < k; i++) {
      const j = (i + 1) % k, uit = [0, a[i][1] + a[j][1], a[i][2] + a[j][2]];
      m.wand([1, 0, 0], i % 2 ? wit : [180, 194, 216], a[i], a[j], b[j], b[i]);
      m.wand([-1, 0, 0], donker, c[i], d[i], d[j], c[j]);
      m.wand(uit, i % 17 < 2 ? oranje : i % 3 ? wit : teal, a[i], c[i], c[j], a[j]);
      m.wand(uit.map((q) => -q), donker, b[i], b[j], d[j], d[i]);
      if (i % 2) m.vlak(raam, ...[[a, 2], [a, -2]].flatMap(([q, o]) => [[x + o, q[i][1] * 1.012, q[i][2] * 1.012], [x + o, tussen(q[i][1], q[j][1], 0.4) * 1.012, tussen(q[i][2], q[j][2], 0.4) * 1.012]]).map((q, u, L) => L[[0, 1, 3, 2][u]]));
    }
    for (let i = 0; i < 6; i++) {
      const h = (i / 6) * TAU + 0.3, s = [Math.cos(h), Math.sin(h)];
      tak3d(m, [[x, s[0] * 14, s[1] * 16, 1.6], [x, s[0] * (r - 3), s[1] * (r - 3), 1.2]], 5, () => [150, 164, 190]);
    }
  }
  // De brug, en wat geschut op zijn rug.
  const B = Array.from({ length: 5 }, (_, i) => [Math.cos((i / 4) * Math.PI * 0.5), Math.sin((i / 4) * Math.PI * 0.5)]), top = -hoog(66) * 0.72;
  for (let i = 1; i < 5; i++) for (let j = 0; j < 12; j++) {
    const q = ([r, h], k) => [66 + Math.cos((k / 12) * TAU) * r * 9, top + 2 - h * 7, Math.sin((k / 12) * TAU) * r * 6], M = (j + 0.5) / 12 * TAU;
    m.wand([Math.cos(M), -0.6, Math.sin(M)], Object.assign([46, 104, 160], { glas: 1 }), q(B[i - 1], j), q(B[i], j), q(B[i], j + 1), q(B[i - 1], j + 1));
  }
  for (const x of [48, 10, -12, -52]) tak3d(m, [[x, -hoog(x) * 0.72 + 1, 0, 3], [x, -hoog(x) * 0.72 - 3, 0, 2.4]], 6, () => donker), tak3d(m, [[x, -hoog(x) * 0.72 - 2.6, 0, 1.1], [x + 9, -hoog(x) * 0.72 - 4.4, 0, 0.8]], 5, () => [150, 164, 190]);
  ramen(m, raam, 82, -60, [-3.4, 0, 3.4], (x, y) => Math.sqrt(Math.max(0, 1 - (y / (hoog(x) * 0.72)) ** 2)) * hoog(x) + 0.3);
  return m;
})());
// Het moederschip van de boze aliens: een kreeft van staal, met een schaar die veel te groot is.
const moederkreeft = () => (_moeders[1] ||= (() => {
  const m = Object.assign(lichaam3d(), { raampjes: true }), rood = [170, 42, 52], licht = [218, 78, 70], donker = [74, 28, 46], koper = [232, 144, 80], staal = [136, 118, 140], raam = gloeiend(255, 176, 70);
  const P = [[62, 2], [58, 9], [48, 15], [34, 20.4], [18, 23.6], [6, 24.4], [4, 20.6], [-8, 23], [-14, 22.6], [-16, 18.6], [-26, 20.4], [-32, 19.6], [-34, 15.6], [-43, 16.8], [-48, 15.8], [-50, 12], [-58, 12.6], [-64, 10]];
  const R = m.buis(P.map(([x, r]) => [x, r, 0.72]), 20, (i, j) => ([6, 9, 12, 15].includes(i) ? koper : i === 1 ? donker : j > 8 && j < 12 ? licht : (i * 3 + j) % 8 === 0 ? donker : rood.map((q) => q * (0.86 + husselen(i, j) * 0.2))));
  m.wand([-1, 0, 0], donker, ...R.at(-1).slice().reverse());
  // Een staart als een waaier, met motoren tussen de platen.
  for (let i = -2; i <= 2; i++) {
    const h = i * 0.42, y = Math.sin(h), x = Math.cos(h), b = 5;
    m.vlak(i % 2 ? rood : licht, [-61, y * 5 - 3, i * 3 - 3], [-61, y * 5 + 3, i * 3 + 3], [-61 - x * 26, y * 30 + b, i * 6 + 5], [-63 - x * 30, y * 34, i * 6], [-61 - x * 26, y * 30 - b, i * 6 - 5]);
    m.vlak(gloeiend(255, 96, 50), [-66, y * 9 - 1.6, i * 4 - 2], [-66, y * 9 + 1.6, i * 4 - 2], [-66, y * 9 + 1.6, i * 4 + 2], [-66, y * 9 - 1.6, i * 4 + 2]);
  }
  // De scharen: eentje gewoon, en eentje om indruk te maken.
  for (const [z, g] of [[-1, 0.8], [1, 1.35]]) {
    const pols = [80, 6 + g * 2, z * (30 - g * 2)];
    tak3d(m, [[36, 5, z * 17, 5], [50, 10, z * 29, 4.6 * g], [68, 10, z * 34, 4.4 * g], [...pols, 5.4 * g]], 8, (i, j) => (i === 2 ? koper : j % 2 ? rood : licht));
    for (const k of [-1, 1]) tak3d(m, [[pols[0] - 2, pols[1], pols[2], 5.4 * g], [pols[0] + 10 * g, pols[1] + k * 9 * g, pols[2] - z * 2, 5.6 * g], [pols[0] + 25 * g, pols[1] + k * 8.6 * g, pols[2] - z * 7, 3.6 * g], [pols[0] + 36 * g, pols[1] + k * 1.6 * g, pols[2] - z * 10, 0.3]], 8, (i, j) => (i === 3 ? staal : j % 3 ? licht : rood));
  }
  // Sprieten, ogen op steeltjes, stekels op zijn rug en pootjes eronder.
  for (const z of [-1, 1]) {
    tak3d(m, Array.from({ length: 11 }, (_, i) => {
      const u = i / 10;
      return [56 + Math.sin(u * 2.5) * 26 - u * u * 32, -6 - Math.sin(u * 1.5) * 50, z * (5 + u * 13), 1.3 - u];
    }), 5, (i) => (i % 2 ? koper : rood));
    tak3d(m, [[52, -10, z * 6, 1.8], [56, -18, z * 9, 1.6]], 6, () => donker);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 8; j++) {
      const q = (a, b) => [57 + Math.cos(a) * Math.sin(b) * 4.6, -21 - Math.cos(b) * 4.6, z * 9 + Math.sin(a) * Math.sin(b) * 4.6], a = (j / 8) * TAU, b = (i / 6) * Math.PI;
      m.wand([Math.cos(a + 0.39) * Math.sin(b + 0.26), -Math.cos(b + 0.26), Math.sin(a + 0.39) * Math.sin(b + 0.26)], Object.assign([232, 140, 34], { glas: 1 }), q(a, b), q(a, b + Math.PI / 6), q(a + TAU / 8, b + Math.PI / 6), q(a + TAU / 8, b));
    }
    for (let i = 0; i < 4; i++) tak3d(m, [[16 - i * 15, 13, z * 12, 1.8], [14 - i * 15, 24, z * 21, 1.5], [10 - i * 15, 33, z * 20, 0.3]], 5, (q) => (q === 1 ? rood : staal));
  }
  for (const [x, h] of [[26, 7], [12, 10], [-4, 11], [-22, 10], [-40, 8]]) m.vlak(koper, [x + 3, -14, 0], [x - 7, -15 - h, 0], [x - 5, -13, 0]);
  ramen(m, raam, 44, -56, [-4, 0.6], (x, y) => {
    const i = Math.max(1, P.findIndex(([q]) => q < x)), r = tussen(P[i - 1][1], P[i][1], klem((P[i - 1][0] - x) / (P[i - 1][0] - P[i][0] || 1)));
    return Math.sqrt(Math.max(0, 1 - (y / (r * 0.72)) ** 2)) * r + 0.3;
  });
  return m;
})());

function teken3d(c, m, rol, stamp, gier) {
  const [cr, sr, cp, sp, cy, sy] = [rol, stamp, gier].flatMap((h) => [Math.cos(h), Math.sin(h)]);
  const P = m.punten.map(([x, y, z]) => {
    const y1 = y * cr - z * sr, z1 = y * sr + z * cr, x2 = x * cy + z1 * sy, z2 = -x * sy + z1 * cy;
    return [x2, y1 * cp - z2 * sp, y1 * sp + z2 * cp];
  });
  const L = Math.hypot(LICHT.x, LICHT.y, 0.7), lx = LICHT.x / L, ly = LICHT.y / L, lz = 0.7 / L, H = Math.hypot(lx, ly, lz + 1), klaar = [];
  for (const [kl, idx, uit] of m.vlakken) {
    const [a, b, d] = idx.map((i) => P[i]), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (uit && n[2] * uit <= 0) continue;
    // De normaal altijd naar de kijker; op diepte sorteren doet de rest.
    const s = (n[2] < 0 ? -1 : 1) / (Math.hypot(...n) || 1);
    n = n.map((q) => q * s);
    const val = Math.max(0, n[0] * lx + n[1] * ly + n[2] * lz), glans = Math.max(0, (n[0] * lx + n[1] * ly + n[2] * (lz + 1)) / H) ** (kl.glas ? 14 : 26) * (kl.glas ? 1.1 : 0.75), rand = (1 - n[2]) ** 3 * 0.16;
    const licht = kl.zeil ? 0.3 + val * 0.6 : 0.1 + val * 1.05;
    klaar.push([idx.reduce((t, i) => t + P[i][2], 0) / idx.length, kl.gloed ? `rgb(${kl.map((q) => Math.min(255, q + 40)).join()})` : `rgb(${kl.map((q, i) => Math.min(255, Math.round(q * licht + 255 * glans + [60, 84, 140][i] * rand))).join()})`, idx, kl.gloed && n[2] > 0.02 ? kl.gloed : null]);
  }
  klaar.sort((p, q) => p[0] - q[0]);
  c.lineWidth = 0.35;
  c.lineJoin = "round";
  for (const [, kl, idx] of klaar) {
    c.fillStyle = c.strokeStyle = kl;
    c.beginPath();
    idx.forEach((i, k) => c[k ? "lineTo" : "moveTo"](P[i][0], P[i][1]));
    c.closePath();
    c.fill();
    c.stroke();
  }
  const lampen = klaar.filter((q) => q[3]).map(([, , idx, g]) => [idx.reduce((t, i) => t + P[i][0], 0) / idx.length, idx.reduce((t, i) => t + P[i][1], 0) / idx.length, g, idx.length]);
  if (lampen.length) straks(c, (c) => lampen.forEach(([x, y, g, n]) => lichtvlek(c, x, y, n > 4 ? 13 : m.raampjes ? 2.3 : 4.6, g, n > 4 ? 0.9 : m.raampjes ? 0.34 : 0.6)));
}

// Wie er in een oorlog gestempeld wordt: in hoeveel standjes, en hoeveel daarvan per seconde.
const STEMPEL = { jager: [1, 1], stekel: [1, 1], vlinder: [1, 1], moeder0: [1, 1], moeder1: [1, 1], scooter: [6, 9], ufo: [6, 8], wacht: [6, 8], satelliet: [5, 6], robot: [6, 8], inktvis: [14, 11], alien: [6, 9], badeend: [5, 8], kanon: [1, 1], mok: [1, 1] };
// ---- tekeningen: neus naar rechts, midden op (0, 0). FIGUURMAAT: hoe ver iets hooguit uitsteekt, gloed inbegrepen.
const FIGUURMAAT = { satelliet: 34, shuttle: 74, ufo: 44, astronaut: 48, scooter: 50, inktvis: 40, wacht: 56, alien: 42, pakje: 17, vlag: 30, steen: 8, bloem: 14, laars: 15, hart: 18, sterretje: 22, stoel: 28, kanon: 30, wittevlag: 30, robot: 42 };
const alienkop = (c, x, y, kop, ogen) => {
  // Drie ogen op steeltjes. ogen: [dx, dy, r] per oog.
  for (const [dx, dy, r, open, iris, kijk] of ogen) {
    buisje(c, kop, 1.9, [x + dx * 0.78, y - 4], [x + dx * 0.95, y + dy * 0.6], [x + dx, y + dy]);
    bolrond(c, kop, x + dx, y + dy, r + 0.75);
    oog(c, x + dx, y + dy, r, iris, open, kijk);
  }
};
const TEKEN = {
  satelliet(c, t) {
    for (const k of [-1, 1]) {
      c.save();
      c.translate(k * 17.4, 0);
      romp(c, "#23479E", "M-8.4 -5.6 L8.4 -5.6 L8.4 5.6 L-8.4 5.6Z", 9);
      // Een veeg zonlicht die langzaam over de cellen trekt.
      const v = ((t * 0.22 + (k > 0 ? 0.3 : 0)) % 1.6) * 26 - 16, g = c.createLinearGradient(v - 5, -4, v + 5, 4);
      g.addColorStop(0, "rgba(200,226,255,0)");
      g.addColorStop(0.5, "rgba(214,234,255,.6)");
      g.addColorStop(1, "rgba(200,226,255,0)");
      veeg(c, g, "M-8.4 -5.6 L8.4 -5.6 L8.4 5.6 L-8.4 5.6Z");
      c.strokeStyle = "rgba(168,198,246,.55)";
      c.lineWidth = 0.32;
      c.beginPath();
      for (let i = 1; i < 6; i++) c.moveTo(-8.4 + i * 2.8, -5.6), c.lineTo(-8.4 + i * 2.8, 5.6);
      for (const y of [-1.9, 1.9]) c.moveTo(-8.4, y), c.lineTo(8.4, y);
      c.stroke();
      c.strokeStyle = "#C6D3EE";
      c.lineWidth = 0.7;
      c.stroke(pad("M-8.4 -5.6 L8.4 -5.6 L8.4 5.6 L-8.4 5.6Z"));
      c.restore();
    }
    buisje(c, "#AEBAD4", 1.7, [-9, 0], [9, 0]);
    // Het lijf in kreukelig goudfolie.
    romp(c, "#D79B38", "M-5.4 -7.4 L5.4 -7.4 L5.4 7.4 L-5.4 7.4Z", 9);
    for (const [k, ...p] of [["rgba(255,244,206,.7)", [-5, -4], [-2, -5.4], [1, -3.2], [5, -4.8]], ["rgba(88,44,6,.5)", [-5, -1], [-1.6, 0.6], [2, -0.8], [5, 0.8]], ["rgba(255,236,186,.5)", [-5, 3.4], [-1, 2.4], [2.4, 4.2], [5, 3]], ["rgba(70,34,4,.45)", [-3, -7], [-2, -2], [-3.4, 2], [-2, 7]]]) streep(c, k, 0.4, ...p);
    // De schotel, en de antenne met zijn lampje.
    buisje(c, "#8E9AB6", 1, [0, 7], [2, 10]);
    bolrond(c, "#D5DDEE", 3.2, 10.8, 4.6, 2.2, 0.5);
    rond(c, "rgba(20,28,56,.5)", 3.5, 10.9, 3, 1.1, 0.5);
    buisje(c, "#DCE5F6", 0.9, [0, -7.4], [0, -12.4]);
    straks(c, (c) => t % 1.2 < 0.5 && lampje(c, 0, -13, 1.6, "255,80,80"));
  },
  shuttle(c, t) {
    c.save();
    c.scale(0.76, 0.76);
    const q = tinten("#C9D5E8"), hul = (y0, y1, ...k) => {
      const g = c.createLinearGradient(0, y0, 0, y1);
      k.forEach(([o, kl]) => g.addColorStop(o, kl));
      return g;
    };
    // Staartvin, romp, cockpit, oranje bies en de vleugel aan onze kant.
    veeg(c, hul(-26, -6, [0, "#A9B8D2"], [0.6, "#4C5A7C"], [1, "#222B45"]), "M-32 -7 L-46 -26 L-36 -26 L-10 -8Z");
    veeg(c, "#E0693A", "M-43 -22 L-46 -26 L-36 -26 L-32 -22Z");
    veeg(c, hul(-12, 13, [0, "#F7FAFF"], [0.22, "#CBD6E8"], [0.5, "#74839F"], [0.78, "#2B3551"], [1, "#0F1426"]), "M-42 -7 C-25 -12 5 -12 20 -8 C36 -4 47 0 50 3 C36 8 10 11 -20 11 L-42 8Z");
    veeg(c, hul(-14, -2, [0, "#D2F3FF"], [0.3, "#4AA6DC"], [0.7, "#123B66"], [1, "#071529"]), "M4 -10 C12 -16 25 -12 32 -4.5 C22 -3 10 -4 4 -10Z");
    c.strokeStyle = "rgba(255,255,255,.85)";
    c.lineWidth = 0.8;
    c.stroke(pad("M9 -11.4 Q17 -13.2 25 -8.4"));
    c.strokeStyle = "rgba(12,18,38,.45)";
    c.lineWidth = 0.5;
    c.stroke(pad("M-32 -10.4 Q-29 0 -32 10 M-22 -10.6 Q-19 0 -22 10.6 M-10 -10.8 Q-7 0 -10 10.8 M2 -10.6 Q5 0 2 10 M-40 4.6 Q0 6.4 40 4.4"));
    veeg(c, hul(-4, 2, [0, "#FF9A62"], [1, "#B8431E"]), "M-37 -3.2 L27 -1.2 L23 1.2 L-37 .2Z");
    veeg(c, hul(3, 24, [0, "#E6EDF8"], [0.35, "#8C9AB6"], [1, "#202944"]), "M8 4 L-24 21 L-39 22.5 L-26 5Z");
    streep(c, "rgba(255,255,255,.4)", 0.5, [8, 4], [-24, 21]);
    veeg(c, hul(-6, 9, [0, "#6D7B98"], [0.5, "#28314A"], [1, "#0B1020"]), "M-46.5 -6 L-39 -6 L-39 8 L-46.5 8Z");
    c.strokeStyle = q.l;
    c.lineWidth = 0.6;
    c.stroke(pad("M-42 -7.4 C-25 -12.4 5 -12.4 20 -8.4 C36 -4.4 47 -.4 50 2.8"));
    c.restore();
    straks(c, (c) => {
      const f = 1 + 0.1 * Math.sin(t * 47) + 0.07 * Math.sin(t * 83);
      vlam(c, -35, 0.7, 36 * f, 4.2, "80,150,255");
      if (t % 1.3 < 0.16) lampje(c, -29.6, 16.8, 1.6, "255,80,70");
    });
  },
  ufo(c, t, a = {}) {
    // Wie zit erin: de alien, de astronaut of allebei.
    const wie = a.wie || "alien", opzij = wie === "beide" ? 4.2 : 0;
    const g = c.createLinearGradient(0, -14, 0, 0);
    g.addColorStop(0, "rgba(60,130,160,.35)");
    g.addColorStop(1, "rgba(16,48,74,.8)");
    c.fillStyle = g;
    c.beginPath();
    c.ellipse(0, -2.6, 9.8, 10.4, 0, Math.PI, TAU);
    c.fill();
    if (wie !== "astronaut") {
      bolrond(c, "#57B874", -opzij, -5.4, 3.7, 4.6);
      for (const k of [-1, 1]) rond(c, "#04080E", -opzij + k * 1.45, -6.4, 1, 1.55, k * 0.2), rond(c, "#fff", -opzij + k * 1.45 - 0.3, -7, 0.32);
    }
    if (wie !== "alien") {
      if (a.zwaai) buisje(c, "#E9EDF5", 2, [opzij + 3, -4], [opzij + 5 + Math.sin(t * 9) * 1.4, -10.6]);
      bolrond(c, "#E9EDF5", opzij, -6, 4, 4.2);
      rond(c, "#C88A2C", opzij + 0.8, -6, 2.8, 2.5);
      rond(c, "rgba(255,246,214,.9)", opzij, -7.1, 0.9, 0.6);
    }
    // De koepel van glas, met een spiegeling.
    const k = c.createRadialGradient(-4, -9, 1, 0, -4, 11);
    k.addColorStop(0, "rgba(236,252,255,.5)");
    k.addColorStop(0.35, "rgba(160,226,255,.12)");
    k.addColorStop(0.85, "rgba(120,200,240,.2)");
    k.addColorStop(1, "rgba(210,244,255,.65)");
    c.fillStyle = k;
    c.beginPath();
    c.ellipse(0, -2.6, 9.8, 10.4, 0, Math.PI, TAU);
    c.fill();
    c.strokeStyle = "rgba(255,255,255,.85)";
    c.lineWidth = 0.7;
    c.beginPath();
    c.arc(-0.6, -3.4, 8, Math.PI * 1.1, Math.PI * 1.42);
    c.stroke();
    // De schotel.
    const s = c.createLinearGradient(0, -5, 0, 9);
    for (const [o, kl] of [[0, "#F2F7FD"], [0.3, "#A3B1C8"], [0.52, "#4B5878"], [0.8, "#1A2238"], [1, "#0A0F1E"]]) s.addColorStop(o, kl);
    veeg(c, s, "M-25.4 2 C-14 -5.2 14 -5.2 25.4 2 C14 9 -14 9 -25.4 2Z");
    c.strokeStyle = "rgba(240,250,255,.75)";
    c.lineWidth = 0.5;
    c.stroke(pad("M-24.8 1.8 C-14 -4.8 14 -4.8 24.8 1.8"));
    c.strokeStyle = "rgba(8,14,30,.4)";
    c.lineWidth = 0.4;
    c.stroke(pad("M-9 -3 L-16.4 1.8 M-4.4 -3.3 L-8 1.9 M0 -3.4 L0 2 M4.4 -3.3 L8 1.9 M9 -3 L16.4 1.8"));
    straks(c, (c) => {
      lichtvlek(c, 0, 9.4, 30, "80,255,190", 0.42 + 0.08 * Math.sin(t * 5), 17);
      for (let i = 0; i < 7; i++) lichtvlek(c, -18.4 + i * 6.1, 3.8 - Math.abs(i - 3) * 0.5, 4.6, "120,255,205", 0.25 + 0.75 * Math.max(0, Math.sin(t * 6 - i * 0.9)) ** 2);
      if (!a.straal) return;
      const b = c.createLinearGradient(0, 6, 0, a.straal);
      b.addColorStop(0, "rgba(170,255,214,.42)");
      b.addColorStop(1, "rgba(120,255,200,0)");
      c.fillStyle = b;
      for (const q of [1, 0.72, 0.4]) {
        c.beginPath();
        c.moveTo(-8 * q, 6);
        c.lineTo(8 * q, 6);
        c.lineTo(27 * q, a.straal);
        c.lineTo(-27 * q, a.straal);
        c.fill();
      }
      for (let i = 0; i < 4; i++) {
        const f = (t * 0.6 + i / 4) % 1, y = tussen(a.straal, 8, f), r = tussen(24, 7, f);
        c.strokeStyle = `rgba(190,255,226,${0.45 * Math.sin(f * Math.PI)})`;
        c.lineWidth = 0.8;
        c.beginPath();
        c.ellipse(0, y, r, r * 0.2, 0, 0, TAU);
        c.stroke();
      }
    });
  },
  astronaut(c, t, a = {}) {
    const kabel = a.kabel ?? 30, wit = "#E6EBF4";
    if (kabel) buisje(c, "#E08A34", 1.5, ...Array.from({ length: 13 }, (_, i) => [-7 - (i / 12) * kabel, 3 + Math.sin(i * 0.75 - t * 3) * i * 0.62]));
    // zwaai en nood lopen van 0 tot 1, zodat de armen meebewegen in plaats van te verspringen.
    const zw = +(a.zwaai || 0), nd = +(a.nood || 0), z = tussen(Math.sin(t * 1.3) * 2, Math.sin(t * 9) * 5, zw);
    const been = (x, x2, y) => {
      buisje(c, wit, 5.2, [x, 7], [(x + x2) / 2 - 0.6, (7 + y) / 2], [x2, y]);
      bolrond(c, "#8F9BB4", x2 + 0.9, y + 1.8, 3.4, 2.2);
      streep(c, "#6E7A96", 0.7, [x2 - 2.3, y - 1.4], [x2 + 2.4, y - 1.1]);
    };
    been(-2, -5, 13.6 + Math.sin(t) * 1.5);
    been(3, 6, 13.6 - Math.sin(t) * 1.5);
    romp(c, "#7F8BA6", "M-10 -5.6 Q-10 -7.4 -8.2 -7.4 L-3 -7.4 L-3 9 L-8.2 9 Q-10 9 -10 7.2Z", 9, -6, 1);
    streep(c, "rgba(20,26,50,.55)", 0.6, [-9.4, -1], [-3.4, -1]);
    const arm = (P) => {
      buisje(c, wit, 4.6, ...P);
      bolrond(c, "#5B6886", ...P.at(-1), 2.5);
    };
    const la = [-11 + z * 0.4 * nd, tussen(5, -10, nd)], ra = [tussen(12, 11 + z * 0.4, zw), tussen(3 + z, -10, zw)];
    arm([[-5, -1], [-8.6, tussen(3, -3, nd)], la]);
    bolrond(c, wit, 0, 2, 7.2, 8.8);
    for (const y of [-1.6, 6.6]) streep(c, "rgba(90,104,138,.45)", 0.5, [-5.6, y], [0, y + 1], [5.8, y]);
    romp(c, "#C0453C", "M-2.8 .8 L3.8 .8 L3.8 4.8 L-2.8 4.8Z", 4, 0.5, 2.8);
    for (const [x, k] of [[-1.4, "#FFE2A0"], [0.6, "#BFF3D4"], [2.6, "#DDE8FF"]]) rond(c, k, x, 2.8, 0.55);
    arm([[5, -1], [tussen(9, 9.6, zw), tussen(2.4 + z * 0.4, -3.4, zw)], ra]);
    // De helm: wit, met een goudkleurig vizier waar de hemel in spiegelt.
    streep(c, "#8F9BB4", 2, [-4, -4], [1, -3], [6, -4]);
    bolrond(c, wit, 1, -10, 7.7);
    const v = c.createRadialGradient(3 + LICHT.x * 2.6, -10 + LICHT.y * 2.6, 0.4, 3, -10, 6);
    for (const [o, k] of [[0, "#FFF6D2"], [0.24, "#F0B548"], [0.6, "#8A4A18"], [1, "#1C1030"]]) v.addColorStop(o, k);
    rond(c, v, 3, -10, 5.3, 4.9);
    c.strokeStyle = "rgba(255,255,255,.75)";
    c.lineWidth = 0.7;
    c.beginPath();
    c.arc(3, -10, 4, Math.PI * 1.12, Math.PI * 1.5);
    c.stroke();
    rond(c, "rgba(120,190,255,.55)", 5.2, -8, 1.1, 0.8);
    straks(c, (c) => {
      lampje(c, -8.6, -5.6, 0.7, "120,255,170", 0.5 + 0.5 * Math.sin(t * 3));
      if (nd > 0.5 && t % 0.6 < 0.3) lampje(c, -1, -18.4, 2, "255,60,70", nd);
    });
  },
  scooter(c, t, a = {}) {
    // boos: 0 = vriendelijk groen, 1 = vijandig rood, ertussenin verkleurt hij.
    const b = a.boos || 0, meng = (p, q) => `rgb(${mengrgb(p, q, b).join()})`;
    const lijf = meng([70, 158, 92], [176, 34, 50]), kop = meng([98, 190, 116], [212, 56, 66]), wagen = meng([206, 78, 146], [64, 56, 84]), iris = meng([36, 120, 70], [150, 16, 30]);
    // Een zwevende scooter met twee kussens van licht.
    bolrond(c, "#7E8BA8", -11, 12, 5.4, 2.6);
    bolrond(c, "#7E8BA8", 9, 12, 5.4, 2.6);
    romp(c, wagen, "M-19 4 Q-15 -1 -5 2.4 L9 2.6 Q13.6 -2 16.4 -5.4 Q18.4 -6.4 19.4 -4 Q17 8.4 10.6 11.6 L-14 11.6 Q-20 10 -19 4Z", 12, 0, 4);
    c.strokeStyle = "rgba(255,255,255,.55)";
    c.lineWidth = 0.6;
    c.stroke(pad("M-18.4 4 Q-14.6 -.4 -5 3 L9.2 3.2 Q14 -1.4 16.8 -4.8"));
    romp(c, "#2A2440", "M-14 1.6 Q-8 -1.4 -1 2.2 L-2 4 L-13 4Z", 5, -7, 2, false);
    buisje(c, "#B8C3DC", 1.7, [15, -3], [11.4, -9.6], [8.8, -9.4]);
    bolrond(c, lijf, -3, -3, 5.6, 7.2);
    rond(c, tinten(lijf).d, -4.6, -1.4, 1.1, 0.8), rond(c, tinten(lijf).d, -1.8, 0.8, 0.8, 0.6);
    const hand = a.zwaai ? [6, -15 + Math.sin(t * 9) * 3] : [9.6, -8.6];
    buisje(c, lijf, 2.8, [0, -5], a.zwaai ? [4.4, -8.4] : [5, -4.6], hand);
    bolrond(c, kop, ...hand, 1.9);
    alienkop(c, -2, -14, kop, [-6.4, 0, 6.4].map((x, i) => [x, i === 1 ? -12.6 : -10.2, 2.7, t % 3.1 > 0.14 ? 1 : 0, iris]));
    bolrond(c, kop, -2, -14, 8.7, 6.7);
    rond(c, tinten(kop).d, -7.4, -13, 1, 0.7);
    rond(c, tinten(kop).d, 3.8, -11.4, 0.8, 0.6);
    const mond = tinten(kop).z;
    if (b > 0.5) {
      // Boze wenkbrauwen, en een grijns als hij lacht.
      streep(c, mond, 1.5, [-7, -17.7], [-2.6, -15.5]);
      streep(c, mond, 1.5, [3.4, -17.7], [-1, -15.5]);
      if (a.lacht) {
        veeg(c, "#2A060E", "M-5.8 -13.2 L2.6 -13.2 Q-1.4 -7.4 -5.8 -13.2Z");
        veeg(c, "#F4EFE4", "M-5 -13 L-4 -11.6 L-3 -13 L-2 -11.4 L-1 -13 L0 -11.6 L1 -13 L1.8 -12.2 L2.2 -13Z");
      } else streep(c, mond, 1.1, [-5, -10.6], [-1.5, -12], [2, -10.6]);
    } else streep(c, mond, 1.1, [-5.5, -12.4], [-3.2, -10.7], [-0.6, -10.7], [1.8, -12.4]);
    straks(c, (c) => {
      const kl = b > 0.5 ? "255,110,90" : "120,255,190";
      for (const x of [-11, 9]) lichtvlek(c, x, 15, 9, kl, 0.7 + 0.15 * Math.sin(t * 21 + x), 5);
      for (let i = 0; i < 4; i++) {
        const f = (t * 1.6 + i / 4) % 1;
        lichtvlek(c, -21 - f * 20, 8 + Math.sin(i * 3 + t) * 1.4, 3 + f * 4, kl, 0.55 * (1 - f));
      }
      lampje(c, 18.6, -3.6, 1.1, "255,240,206", 0.8);
    });
  },
  inktvis(c, t) {
    const huid = "#9365DC";
    for (let i = 0; i < 6; i++) {
      const x = -9 + i * 3.6, P = Array.from({ length: 6 }, (_, j) => [x + Math.sin(t * 4 + i + j * 0.7) * j * 0.72 + (i - 2.5) * j * 0.18, 4 + j * 2.5]);
      buisje(c, "#7E4FC8", 3, ...P);
      for (const j of [1, 2, 3]) rond(c, "rgba(236,206,255,.55)", P[j][0] + 0.6, P[j][1], 0.5);
    }
    bolrond(c, huid, 0, -3, 10.2, 10.6);
    for (const [x, y, r] of [[-5.6, -9, 1.5], [3.6, -10.4, 1.1], [7, -5.6, 0.9]]) rond(c, "rgba(84,44,160,.5)", x, y, r, r * 0.8);
    oog(c, -3.2, -2.6, 3.3, "#3A1C78", t % 4.3 > 0.14 ? 1 : 0);
    oog(c, 4.2, -2.6, 3.3, "#3A1C78", t % 4.3 > 0.14 ? 1 : 0);
    streep(c, "#2B1450", 1, [-1.4, 2.8], [0.4, 4.2], [2, 4.2], [3.4, 2.8]);
    // Een duikhelm om hem heen: glas dat aan de rand het licht vangt.
    const g = c.createRadialGradient(LICHT.x * 7, 2 + LICHT.y * 7, 2, 0, 2, 20.4);
    g.addColorStop(0, "rgba(255,255,255,.28)");
    g.addColorStop(0.3, "rgba(180,226,255,.06)");
    g.addColorStop(0.82, "rgba(140,204,255,.1)");
    g.addColorStop(1, "rgba(206,240,255,.62)");
    rond(c, g, 0, 2, 20);
    streep(c, "rgba(255,255,255,.85)", 1.7, [-14, -7.4], [-11, -11.8], [-6.8, -15]);
    streep(c, "rgba(255,255,255,.4)", 0.9, [14.6, 11], [11.6, 14.6]);
    romp(c, "#5F6D90", "M-8 20.4 Q0 23 8 20.4 L7 26 L-7 26Z", 7, 0, 23);
    straks(c, (c) => {
      for (const x of [-4, 4]) vlam(c, x, 26, 9 + Math.sin(t * 25 + x) * 1.6, 1.8, "130,214,255", -Math.PI / 2);
    });
  },
  wacht(c, t, a = {}) {
    const g = a.grijp ?? 10;
    buisje(c, "#76829E", 3.2, [15, 8], [22 + g * 0.4, 14.4], [24 + g, 9]);
    bolrond(c, "#5B6785", 22 + g * 0.4, 14.4, 2.2);
    buisje(c, "#C3CDE2", 2, [24 + g, 9], [28 + g, 4.4], [30 + g, 5.6]);
    buisje(c, "#C3CDE2", 2, [24 + g, 9], [28 + g, 13.6], [30 + g, 12.4]);
    romp(c, "#E2A21E", "M-27 -8 Q-28 -11.4 -23 -11.4 L8 -11.4 Q22 -10.4 25.6 0 Q26.4 10 14 11.4 L-22 11.4 Q-29 10.4 -28 4Z", 14);
    veeg(c, "rgba(74,40,4,.4)", "M-28 5 L25.6 5 Q23 11.4 14 11.4 L-22 11.4 Q-28 10.4 -28 5Z");
    for (let i = 0; i < 5; i++) veeg(c, "#22222C", `M${-23 + i * 7} 11.2 L${-19.5 + i * 7} 11.2 L${-16.5 + i * 7} 5.4 L${-20 + i * 7} 5.4Z`);
    // Het raam, met een spiegeling.
    const r = c.createLinearGradient(8, -9, 18, 3);
    for (const [o, k] of [[0, "#CFF2FF"], [0.35, "#3E8FC4"], [1, "#0A2140"]]) r.addColorStop(o, k);
    veeg(c, r, "M5.6 -8.6 Q18.4 -7.4 20.6 1.2 L5.6 1.2Z");
    streep(c, "rgba(255,255,255,.8)", 0.8, [8, -7.2], [14, -6], [17, -3]);
    c.strokeStyle = "rgba(255,240,196,.7)";
    c.lineWidth = 0.6;
    c.stroke(pad("M-26.6 -7.6 Q-27 -10.8 -22.6 -10.8 L8 -10.8 Q21 -10 24.8 0"));
    c.strokeStyle = "rgba(60,32,4,.5)";
    c.stroke(pad("M-14 -11 L-14 5 M-4 -11 L-4 5"));
    romp(c, "#4A5674", "M-31 -5 L-27 -5.6 L-27 7.4 L-31 6.6Z", 6, -29, 1);
    romp(c, "#3C4662", "M-12.4 -11.2 L-3.6 -11.2 L-4.6 -13.2 L-11.4 -13.2Z", 5, -8, -12);
    straks(c, (c) => {
      vlam(c, -31, 0.8, 19 + Math.sin(t * 30) * 2.4, 4.4, "110,190,255");
      const aan = Math.sin(t * 9) > 0;
      lampje(c, -10, -14.4, 1.9, "80,150,255", aan ? 1 : 0.15);
      lampje(c, -6, -14.4, 1.9, "255,80,80", aan ? 0.15 : 1);
      lampje(c, 22.6, 4, 1.2, "255,244,214", 0.8);
    });
  },
};

// Twee doeken: `achter` ligt achter het sterrenbeeld, `voor` eroverheen (alleen voor de avonturen).
// `beeld()` geeft waar het sterrenbeeld nu staat: { z: zoom, x, y }. Alles zit daaraan vast en zoomt dus mee.
class Ruimteverkeer {
  constructor(vak, voor, camera, hemel) {
    this.vak = vak;
    this.voor = voor;
    this.camera = camera;
    this.hemel = hemel;
    const doek = (in_) => {
      const d = document.createElement("canvas");
      d.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
      in_.replaceChildren(d);
      return d.getContext("2d");
    };
    this.doeken = [doek(vak), doek(voor)];
    this.c = this.doeken[0];
    // Per grootte twee losse doekjes: een voor het figuur, een voor zijn schaduw- en lichtrand.
    this.figuren = {};
  }

  get bezig() {
    return !!this.scene;
  }

  _maat() {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.bw = this.vak.clientWidth;
    this.bh = this.vak.clientHeight;
    for (const c of this.doeken) {
      c.canvas.width = this.bw * this.dpr;
      c.canvas.height = this.bh * this.dpr;
    }
  }

  // Wat er nu te zien is, en welke hemellichamen daarin staan.
  _kijkRond(naam) {
    const k = this.camera(), h = this.hemel();
    const scherm = !!AVONTUREN[naam]?.scherm, avontuur = !!AVONTUREN[naam];
    this.scherm = scherm;
    this.zicht = { x0: -k.x / k.z, y0: -k.y / k.z, x1: (this.vak.clientWidth - k.x) / k.z, y1: (this.vak.clientHeight - k.y) / k.z };
    const z = this.zicht;
    this.W = scherm ? this.vak.clientWidth : z.x1 - z.x0;
    this.H = scherm ? this.vak.clientHeight : z.y1 - z.y0;
    // Bezoekers rekenen vanaf de hoek van het zichtbare stuk, avonturen in de maten van het sterrenbeeld zelf.
    this.ox = scherm || avontuur ? 0 : z.x0;
    this.oy = scherm || avontuur ? 0 : z.y0;
    this.s = 0.75;
    this.lichamen = h.lichamen
      .filter((p) => p.x > z.x0 + 12 && p.x < z.x1 - 12 && p.y > z.y0 + 12 && p.y < z.y1 - 12)
      .map((p) => ({ ...p, sx: p.x * k.z + k.x, sy: p.y * k.z + k.y }));
    const soort = (f) => this.lichamen.filter(f);
    this.planeten = soort((p) => p.soort === "planeet");
    this.sterren = soort((p) => p.soort === "ster");
    this.nevels = soort((p) => p.soort === "nevel");
    this.gaten = soort((p) => p.soort === "satelliet" && p.vorm !== "supernova");
    this.novas = soort((p) => p.vorm === "supernova" && p.soort === "satelliet");
    this.zon = this.lichamen.find((p) => p.soort === "zon");
    this.zonplek = h.lichamen.find((p) => p.soort === "zon");
    const op = new Map(this.lichamen.map((p) => [p.id, p]));
    this.lijnen = h.lijnen.map(([a, b, i]) => [op.get(a), op.get(b), i]).filter(([a, b]) => a && b && a !== b);
    this.lijnEl = h.lijnEl;
    this.trinityEl = h.trinity;
    const t = h.trinity?.getBoundingClientRect(), v = this.vak.getBoundingClientRect();
    this.trinity = t?.width ? { x: t.left + t.width / 2 - v.left, y: t.top + t.height / 2 - v.top } : null;
  }

  // Een willekeurige keten van verbonden hemellichamen in beeld waarvoor `goed` waar is.
  keten(goed) {
    const begin = this.lichamen.filter((p) => !this.lijnen.some(([, b]) => b === p)), uit = [];
    const stapel = (this.zon ? [this.zon, ...begin.filter((p) => p !== this.zon)] : begin).map((p) => [p]).reverse();
    for (let n = 0; stapel.length && n < 600; n++) {
      const P = stapel.pop(), verder = this.lijnen.filter(([a, b]) => a === P.at(-1) && !P.includes(b));
      if (verder.length) stapel.push(...verder.map(([, b]) => [...P, b]));
      else if (P.length > 1 && goed(P)) uit.push(P);
    }
    return uit.length ? een(uit) : null;
  }

  // Kan dit tafereel nu, met wat er in beeld staat?
  kan(naam) {
    this._kijkRond(naam);
    return !AVONTUREN[naam] || !!AVONTUREN[naam].maak(this);
  }

  // Een tafereel beginnen. Dat is een functie (w, t, dt) die alles op tijdstip t tekent.
  begin(naam, schieten = true) {
    this.stop();
    const maak = TAFEREEL[naam];
    if (!maak || !this.vak.clientWidth) return false;
    this._maat();
    this._kijkRond(naam);
    this.naam = naam;
    this.avontuur = !!AVONTUREN[naam];
    this.arcade = !!AVONTUREN[naam]?.arcade;
    this.druk = !!AVONTUREN[naam]?.oorlog;
    this.c = this.doeken[this.avontuur ? 1 : 0];
    this.spiegel = !this.avontuur && Math.random() < 0.5;
    this.schieten = schieten;
    this.t = 0;
    this.dt = 0;
    this.vonken = [];
    this.knallen = [];
    this.klok = {};
    this.traag = {};
    this.duwen = new Map();
    this.geraakt = new Set();
    this.lasten = new Map();
    this.knippen = new Map();
    this.trillers = [];
    this.krom = new Map();
    this.schud = [0, 0];
    this.stempels = new Map();
    this.inkt = 0;
    this.maxVonken = Infinity;
    this.rekt = false;
    this.scene = maak(this);
    if (!this.scene) return false;
    this.voor.parentElement?.classList.toggle("speelt", this.arcade || this.druk);
    let vorig = 0;
    const loop = (nu) => {
      if (!this.scene) return;
      this.raf = requestAnimationFrame(loop);
      // Dertig beelden per seconde is genoeg; een arcadescène mag er zestig. Na een pauze (ander tabblad) niet vooruitspringen.
      if (nu - vorig < (this.scene.snel && !(this.last > 9) ? 14 : 30)) return;
      const dt = Math.min(this.arcade ? 0.5 : 0.1, vorig ? (nu - vorig) / 1000 : 0.033);
      vorig = nu;
      const van = performance.now();
      this.beeld(dt);
      this.last = tussen(this.last || 4, performance.now() - van, 0.06);
    };
    this.raf = requestAnimationFrame(loop);
    return true;
  }

  volg() {
    if (!this.scene) return;
    const h = this.hemel(), k = this.camera(), op = new Map(h.lichamen.map((p) => [p.id, p]));
    // De lijnen zijn net opnieuw getrokken en de lichamen staan misschien in nieuwe elementen.
    this.krom.clear();
    for (const p of [...this.lichamen, ...(this.zonplek ? [this.zonplek] : [])]) {
      const q = op.get(p.id);
      p.el = q?.el || null;
      if (!q) continue;
      Object.assign(p, { x: q.x, y: q.y, sx: q.x * k.z + k.x, sy: q.y * k.z + k.y });
    }
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.scene?.klaar?.();
    this.scene = null;
    this.voor.parentElement?.classList.remove("speelt", "pulsloos", "naamloos", "nacht");
    for (const c of this.doeken) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, c.canvas.width, c.canvas.height);
    }
    // Alles wat even bewoog of oplichtte, weer zoals het was.
    for (const el of this.geraakt || []) {
      el.style.transform = el.style.filter = el.style.opacity = "";
      el.style.removeProperty("--naam");
    }
    for (const i of [...(this.krom?.keys() || [])]) this._recht(i);
    this.geraakt = new Set();
  }

  // Een echte knop boven op het doek. De scène tekent hem zelf; dit is het deel dat je aanklikt.
  knop({ x, y, b, h, tekst, klik }) {
    const el = document.createElement("button"), k = { el, druk: false, over: false, weg: () => el.remove() };
    el.type = "button";
    el.className = "speelknop";
    el.setAttribute("aria-label", tekst);
    el.style.cssText = `left:${x}px;top:${y}px;width:${b}px;height:${h}px`;
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      klik();
    });
    el.addEventListener("pointerenter", () => (k.over = true));
    el.addEventListener("pointerleave", () => (k.over = k.druk = false));
    el.addEventListener("pointerdown", () => (k.druk = true));
    this.voor.append(el);
    return k;
  }

  beeld(dt) {
    this.t += dt;
    this.dt = dt;
    if (this.t > this.scene.duur) return this.stop();
    if (this.vak.clientWidth !== this.bw || this.vak.clientHeight !== this.bh) this._maat();
    const cam = this.camera(), k = this.scherm ? { z: 1, x: 0, y: 0 } : cam, q = this.dpr * k.z;
    this.kz = q;
    // Waar de zon staat, in de maten waarin dit tafereel tekent.
    const z = this.zonplek;
    this.zonhier = !z ? null : this.scherm ? [z.x * cam.z + cam.x, z.y * cam.z + cam.y] : [this.spiegel ? this.ox + this.W - z.x : z.x - this.ox, z.y - this.oy];
    // Bezoekers komen zacht op en gaan zacht weg, voor als je intussen uitzoomt.
    const alfa = this.arcade ? 1 : 0.92 * (this.avontuur ? 1 : fase(this.t, 0, 0.5) * (1 - fase(this.t, this.scene.duur - 0.5, this.scene.duur)));
    for (const c of this.doeken) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, c.canvas.width, c.canvas.height);
      c.setTransform(this.spiegel ? -q : q, 0, 0, q, this.dpr * (k.x + this.schud[0] + (this.ox + (this.spiegel ? this.W : 0)) * k.z), this.dpr * (k.y + this.schud[1] + this.oy * k.z));
      c.globalAlpha = alfa;
    }
    this.scene.teken(this.t, dt);
    if (!this.scene) return;
    this.vonkenTeken(dt);
    this._duwen();
  }

  // Tekenen achter het sterrenbeeld langs.
  achter(doe) {
    const c = this.c;
    this.c = this.doeken[0];
    doe();
    this.c = c;
  }

  // Net buiten beeld, links (-1) of rechts (1).
  buiten(kant) {
    return kant > 0 ? this.zicht.x1 + 70 : this.zicht.x0 - 70;
  }

  // Zacht naar een waarde toe, zodat niets verspringt.
  zacht(sleutel, doel, snel = 9) {
    const nu = this.traag[sleutel];
    return (this.traag[sleutel] = nu == null ? doel : nu + (doel - nu) * (1 - Math.exp(-this.dt * snel)));
  }

  // Welke kant een figuur op kijkt: draait vloeiend om als hij de andere kant op gaat.
  kijk(sleutel, vx) {
    const doel = `${sleutel}>`;
    if (Math.abs(vx) > 6 || this.traag[doel] == null || Math.abs(vx) === 1) this.traag[doel] = vx < 0 ? -1 : 1;
    // Per beeld maar één stap, ook als het vaker gevraagd wordt.
    if (this.traag[`${sleutel}@`] !== this.t) {
      this.traag[`${sleutel}@`] = this.t;
      this.zacht(sleutel, this.traag[doel], 11);
    }
    return this.traag[sleutel];
  }

  // Een hemellichaam even laten schudden, zwellen of oplichten. Meer duwtjes in één beeld tellen op.
  duw(p, { dx = 0, dy = 0, hoek = 0, schaal = 1, sx = 1, sy = 1, licht = 1, weg = 0 }) {
    const d = this.duwen.get(p.id) || { p, dx: 0, dy: 0, hoek: 0, sx: 1, sy: 1, licht: 1, weg: 0 };
    d.weg = Math.max(d.weg, weg);
    d.dx += dx;
    d.dy += dy;
    d.hoek += hoek;
    d.sx *= schaal * sx;
    d.sy *= schaal * sy;
    d.licht *= licht;
    this.duwen.set(p.id, d);
  }

  // Een lijn zakt door waar iets op staat. f: hoe ver op de lijn (0 tot 1), [dx, dy]: hoe ver hij daar wijkt.
  buig(i, f, dx, dy) {
    if (!this.lasten.has(i)) this.lasten.set(i, []);
    this.lasten.get(i).push([klem(f, 0.03, 0.97), dx, dy]);
  }

  // Een lijn trilt na, als een snaar.
  tril(i, kracht = 6) {
    this.trillers.push({ i, k: kracht, t: this.t });
  }

  // Een lijn is geknapt: alleen dit beeld, dus zolang het duurt steeds opnieuw zeggen. e1 en e2: waar de losse einden hangen.
  knip(i, e1, e2) {
    this.knippen.set(i, [e1, e2]);
  }

  // Het licht uit: 0 = gewoon, 1 = pikdonker. De lichamen zelf doven met duw({ licht }).
  donker(k) {
    const el = this.voor.parentElement;
    el?.classList.toggle("nacht", k > 0.01);
    el?.style.setProperty("--donker", k.toFixed(2));
  }

  _recht(i) {
    const q = this.krom.get(i);
    this.krom.delete(i);
    for (const el of q?.els || []) el.setAttribute("d", q.d);
  }

  // Elke lijn die nu niet recht is, opnieuw trekken: van waar het ene lichaam is naar waar het andere is.
  _trekLijnen() {
    this.trillers = this.trillers.filter((q) => this.t - q.t < 1.6);
    const ver = (d) => d && Math.abs(d.dx) + Math.abs(d.dy) > 0.5;
    for (const [a, b, i] of this.lijnen) {
      const da = this.duwen.get(a.id), db = this.duwen.get(b.id), L = this.lasten.get(i) || [], T = this.trillers.filter((q) => q.i === i), los = this.knippen.get(i);
      if (!L.length && !T.length && !los && !ver(da) && !ver(db)) {
        if (this.krom.has(i)) this._recht(i);
        continue;
      }
      let q = this.krom.get(i);
      if (!q) {
        const els = this.lijnEl(a.id, b.id);
        if (!els.length) continue;
        this.krom.set(i, (q = { els, d: els[0].getAttribute("d") }));
      }
      if (los) {
        const stuk = (p, d, [x, y]) => {
          const x0 = p.x + (d?.dx || 0), y0 = p.y + (d?.dy || 0);
          return `M${x0.toFixed(1)} ${y0.toFixed(1)} Q${((x0 + x) / 2).toFixed(1)} ${((y0 + y) / 2 + Math.hypot(x - x0, y - y0) * 0.16).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
        };
        const d = `${stuk(a, da, los[0])} ${stuk(b, db, los[1])}`;
        for (const el of q.els) el.setAttribute("d", d);
        continue;
      }
      const l = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / l, ny = (b.x - a.x) / l;
      const U = [0, 1, ...L.map(([f]) => f), ...(T.length ? [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9] : [])].sort((m, n) => m - n);
      const d = U.map((u, j) => {
        let x = tussen(a.x + (da?.dx || 0), b.x + (db?.dx || 0), u), y = tussen(a.y + (da?.dy || 0), b.y + (db?.dy || 0), u);
        for (const [f, dx, dy] of L) {
          const k = u < f ? u / f : (1 - u) / (1 - f);
          x += dx * k;
          y += dy * k;
        }
        for (const e of T) {
          const v = this.t - e.t, k = e.k * Math.exp(-v * 3.4) * Math.cos(v * 24) * Math.sin(u * Math.PI);
          x += nx * k;
          y += ny * k;
        }
        return `${j ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
      }).join(" ");
      for (const el of q.els) el.setAttribute("d", d);
    }
    this.lasten.clear();
    this.knippen.clear();
  }

  _duwen() {
    if (this.arcade || this.rekt) this._trekLijnen();
    const nu = new Set();
    for (const { p, dx, dy, hoek, sx, sy, licht, weg } of this.duwen.values()) {
      if (!p.el) continue;
      nu.add(p.el);
      this.geraakt.add(p.el);
      p.el.style.transform = `translate(-50%,-50%) translate(${dx.toFixed(2)}px,${dy.toFixed(2)}px) rotate(${hoek.toFixed(3)}rad) scale(${sx.toFixed(3)},${sy.toFixed(3)})`;
      p.el.style.filter = Math.abs(licht - 1) > 0.01 ? `brightness(${licht.toFixed(2)})` : "";
      p.el.style.opacity = weg ? (1 - weg).toFixed(2) : "";
      // Zwelt een hemellichaam op, dan blijft zijn naam gewoon leesbaar klein.
      const groot = Math.max(Math.abs(sx), Math.abs(sy));
      if (groot > 1.2) p.el.style.setProperty("--naam", (1.2 / groot).toFixed(2));
      else if (p.el.style.getPropertyValue("--naam")) p.el.style.removeProperty("--naam");
    }
    if (this.arcade) for (const el of this.geduwd || []) if (!nu.has(el)) {
      el.style.transform = el.style.filter = el.style.opacity = "";
      el.style.removeProperty("--naam");
    }
    this.geduwd = nu;
    this.duwen.clear();
  }

  eigen(el, filter) {
    if (!el) return;
    this.geraakt.add(el);
    el.style.filter = filter;
  }

  // Een kring van licht.
  boog(x, y, r, kleur, dik) {
    const c = this.c, a = +(kleur.match(/[\d.]+\)$/)?.[0].slice(0, -1) ?? 1), kl = rgbVan(kleur).join();
    optellen(c, () => {
      for (const [b, f] of [[dik * 5, 0.1], [dik * 2.4, 0.25], [dik, 0.7], [dik * 0.35, 1]]) {
        c.strokeStyle = `rgba(${kl},${klem(a * f)})`;
        c.lineWidth = b;
        c.beginPath();
        c.arc(x, y, Math.max(0, r), 0, TAU);
        c.stroke();
      }
    });
  }

  // Een schild: een bol van licht die aan de rand het helderst is.
  schild(x, y, r, a) {
    const c = this.c, g = c.createRadialGradient(x, y, r * 0.5, x, y, r);
    g.addColorStop(0, "rgba(90,190,255,0)");
    g.addColorStop(0.75, `rgba(110,206,255,${0.16 * a})`);
    g.addColorStop(0.97, `rgba(190,240,255,${0.8 * a})`);
    g.addColorStop(1, "rgba(150,220,255,0)");
    optellen(c, () => {
      rond(c, g, x, y, r);
      lichtvlek(c, x, y, r * 1.7, "90,180,255", 0.35 * a);
    });
  }

  // De gouden golf van Trinity, met een spoor van glinsters.
  goudgolf(T, r, f, t) {
    const c = this.c;
    optellen(c, () => {
      for (const [b, a, k] of [[60, 0.07, "255,150,50"], [30, 0.14, "255,184,80"], [11, 0.36, "255,214,136"], [2.6, 1, "255,250,230"]]) {
        c.strokeStyle = `rgba(${k},${a * f})`;
        c.lineWidth = b;
        c.beginPath();
        c.arc(T.x, T.y, r, 0, TAU);
        c.stroke();
      }
      const n = this.W < 560 ? 36 : 70;
      for (let i = 0; i < n; i++) {
        const h = Math.PI * (0.94 + husselen(i, 81) * 0.7) + (husselen(i, 82) - 0.5) * t * 0.1, q = r - husselen(i, 83) ** 2 * 120;
        if (q > 4) lichtvlek(c, T.x + Math.cos(h) * q, T.y + Math.sin(h) * q, 3 + husselen(i, 84) * 8, "255,222,150", f * (0.35 + 0.65 * Math.abs(Math.sin(t * 7 + i))));
      }
    });
  }

  // Welke kant het licht op komt voor iets op (x, y): [x, y] naar de zon.
  naarZon(x, y) {
    if (!this.zonhier) return [-0.6, -0.8];
    const dx = this.zonhier[0] - x, dy = this.zonhier[1] - y, d = Math.hypot(dx, dy);
    return d < 4 ? [-0.6, -0.8] : [dx / d, dy / d];
  }

  // Iets tekenen op een plek, met draaiing en grootte. kant: 1 = naar rechts, -1 = naar links.
  // Het komt eerst op een los doekje. Daar krijgt het schaduw en een lichtrand uit de richting van de zon.
  zet(x, y, wat, { hoek = 0, schaal = 1, kant = 1, maat, ...rest } = {}) {
    const c = this.c;
    if (wat === "astronaut") {
      // Overgangen tussen kantelen, zwaaien en nood altijd vloeiend.
      const was = this.traag["a-hoek"];
      hoek = this.zacht("a-hoek", was == null ? hoek : was + rechtom(hoek - was));
      rest.zwaai = this.zacht("a-zwaai", rest.zwaai ? 1 : 0);
      rest.nood = this.zacht("a-nood", rest.nood ? 1 : 0);
    }
    // Een ufo en een satelliet zijn van beide kanten gelijk: die hoeven niet om te draaien.
    if (wat === "ufo" || wat === "satelliet") kant = 1;
    const S = schaal * this.s, z = this.kz;
    if (this.druk && STEMPEL[wat] && !rest.straal) return this._stempel(x, y, wat, hoek, S, kant, rest);
    const [k, d] = this._figuur(wat, S, hoek, kant, this.naarZon(x, y), maat, rest) || [];
    if (k) c.drawImage(k, 0, 0, d, d, x - d / 2 / z, y - d / 2 / z, d / z, d / z);
  }

  // In een oorlog vliegen er veel dezelfde figuren rond. Elk standje tekenen we één keer, daarna is het stempelen.
  _stempel(x, y, wat, hoek, S, kant, rest) {
    const z = this.kz, c = this.c, [n, tempo] = STEMPEL[wat], px = S * z;
    if (!(px * FIGUURMAAT[wat] > 2)) return;
    // De grootte gaat in stappen, het licht komt uit een van tien richtingen (gezien vanuit het figuur), en de beweging loopt heen en weer.
    const trap = Math.ceil(Math.log(px) / 0.2), echt = Math.exp(trap * 0.2), i = Math.floor((rest.t ?? this.t) * tempo) % Math.max(1, 2 * n - 2), beeld = i < n ? i : 2 * n - 2 - i;
    const [lx, ly] = this.naarZon(x, y), ch = Math.cos(hoek), sh = Math.sin(hoek), L = (Math.round((Math.atan2(ly * ch - lx * sh, (lx * ch + ly * sh) * (kant < 0 ? -1 : 1)) / TAU) * 10) + 10) % 10;
    const o = { t: beeld / tempo };
    let sleutel = `${wat}|${trap}|${beeld}|${L}`;
    for (const [q, w] of Object.entries(rest)) if (q !== "t" && w) (o[q] = typeof w === "number" ? Math.round(w * 4) / 4 : w), (sleutel += `|${q}${o[q]}`);
    let q = this.stempels.get(sleutel);
    if (!q) {
      const h = (L / 10) * TAU, [b, d] = this._figuur(wat, echt / z, 0, 1, [Math.cos(h), Math.sin(h)], undefined, o) || [];
      if (!b) return;
      const [k, g] = doekje(d, d);
      g.drawImage(b, 0, 0, d, d, 0, 0, d, d);
      this.stempels.set(sleutel, (q = { k, d, t: this.t }));
      this.inkt += d * d;
      // Te veel standjes: wat het langst niet gebruikt is, gaat weg.
      if (this.inkt > 12e6) for (const [s, e] of [...this.stempels].sort((a, b2) => a[1].t - b2[1].t)) {
        if (this.inkt < 9e6 || e === q) break;
        this.stempels.delete(s);
        this.inkt -= e.d * e.d;
      }
    }
    q.t = this.t;
    const r = ((q.d / 2 / z) * px) / echt;
    c.save();
    c.translate(x, y);
    c.rotate(hoek);
    c.scale(kant, 1);
    c.drawImage(q.k, -r, -r, r * 2, r * 2);
    c.restore();
  }

  // Een figuur op een los doekje, met zijn schaduwrand en lichtrand. Geeft het doekje en hoe groot het figuur daarop is.
  _figuur(wat, S, hoek, kant, [lx, ly], maat, rest) {
    const z = this.kz, straal = Math.max((maat && typeof wat !== "string" ? maat : FIGUURMAAT[wat] || 58) * (wat === "sterretje" ? maat || 1 : 1), rest.straal ? rest.straal + 12 : 0), d = Math.min(1600, Math.ceil(straal * S * z * 2) + 4);
    if (!(S > 0) || d < 6) return null;
    if (wat === "sterretje") rest.maat = maat;
    // Een klein figuur krijgt een klein doekje: het hele doekje wordt steeds gekopieerd, ook wat er leeg is.
    const vak = [128, 256, 512].find((q) => q >= d + 8) || 0, [[k, f], [k2, f2]] = (this.figuren[vak] ||= [doekje(vak || 1, vak || 1), doekje(vak || 1, vak || 1)]);
    if (k.width < d + 6) for (const q of [k, k2]) q.width = q.height = Math.ceil((d + 8) / 128) * 128;
    const schoon = (q) => {
      q.setTransform(1, 0, 0, 1, 0, 0);
      q.globalAlpha = 1;
      q.globalCompositeOperation = "source-over";
      q.clearRect(0, 0, d + 6, d + 6);
    };
    schoon(f);
    const ch = Math.cos(hoek), sh = Math.sin(hoek);
    LICHT.x = (lx * ch + ly * sh) * (kant < 0 ? -1 : 1);
    LICHT.y = -lx * sh + ly * ch;
    f.translate(d / 2, d / 2);
    f.scale(z, z);
    f.rotate(hoek);
    f.scale(S * kant, S);
    NAGLOED.length = 0;
    f.save();
    if (typeof wat === "string") TEKEN[wat](f, rest.t ?? this.t, rest);
    else wat(f);
    f.restore();
    const na = NAGLOED.splice(0), u = S * z, rand = (o, kleur, hoe) => {
      schoon(f2);
      f2.drawImage(k, 0, 0, d, d, 0, 0, d, d);
      f2.globalCompositeOperation = "destination-out";
      f2.drawImage(k, 0, 0, d, d, lx * o, ly * o, d, d);
      f2.globalCompositeOperation = "source-in";
      f2.fillStyle = kleur;
      f2.fillRect(0, 0, d, d);
      f.globalCompositeOperation = hoe;
      f.drawImage(k2, 0, 0, d, d, 0, 0, d, d);
    };
    f.setTransform(1, 0, 0, 1, 0, 0);
    f.globalAlpha = 1;
    // In een oorlog is het zo druk dat één schaduwrand genoeg is.
    if (!this.druk) rand(3.4 * u, "rgba(3,5,20,.34)", "source-atop");
    rand((this.druk ? 2.1 : 1.5) * u, "rgba(3,5,20,.5)", "source-atop");
    rand(-1.05 * u, "rgba(255,240,212,.62)", "source-atop");
    // Over het geheel: warm aan de zonkant, koel en donker eraf.
    const m = d / 2, R = Math.min(m, 24 * u), g = f.createLinearGradient(m + lx * R, m + ly * R, m - lx * R, m - ly * R);
    g.addColorStop(0, "rgba(255,238,206,.14)");
    g.addColorStop(0.45, "rgba(20,24,60,.08)");
    g.addColorStop(1, "rgba(4,7,28,.46)");
    f.globalCompositeOperation = "source-atop";
    f.fillStyle = g;
    f.fillRect(0, 0, d, d);
    f.globalCompositeOperation = "lighter";
    for (const [stand, a, doe] of na) {
      f.setTransform(stand);
      f.globalAlpha = a;
      doe(f);
    }
    return [k, d];
  }

  jager(x, y, nr, rol = 0, hoek = 0, kant = 1) {
    // De staart van sterrenstof.
    if (this.om(`staart${nr}`, 0.05)) this.vonk(x - 14 * this.s * kant, y, { n: 1, kleur: ["#9FF3EA", "#FFC27A", "#FFFFFF"], kracht: 14, leven: 0.9, maat: 1.8 });
    this.zet(x, y, (c) => {
      teken3d(c, KOMEETJAGER, rol, 0.2, -0.62);
      if (Math.cos(rol) > 0.6) {
        c.scale(this.spiegel || kant < 0 ? -1 : 1, 1);
        c.fillStyle = "rgba(11,40,56,.85)";
        c.font = "700 5.6px system-ui,sans-serif";
        c.textAlign = "center";
        c.fillText(nr, -1, 3.4);
      }
    }, { hoek, kant, maat: 32 });
  }

  vlinder(x, y, open, hoek = 0) {
    if (this.om("spoor", 0.07)) this.vonk(x - 38 * this.s, y, { n: 1, kleur: ["#8CDCFF", "#C9A6FF", "#fff"], kracht: 8, leven: 1.3, maat: 2 });
    this.zet(x, y, (c) => teken3d(c, nachtvlinder(open), Math.sin(this.t * 0.7) * 0.2, 0.28, 0.42), { hoek, schaal: 1.15, maat: 74 });
  }

  // Letters, ook leesbaar als het tafereel gespiegeld is. Met een zachte gloed in hun eigen kleur.
  letters(tekst, x, y, maat, kleur, aan = true) {
    if (!aan) return;
    const c = this.c;
    c.save();
    c.translate(x, y);
    if (this.spiegel) c.scale(-1, 1);
    c.font = `600 ${maat}px Inter,system-ui,sans-serif`;
    c.letterSpacing = `${(maat * 0.09).toFixed(1)}px`;
    c.textAlign = "center";
    c.lineJoin = "round";
    c.strokeStyle = "rgba(3,5,16,.55)";
    c.lineWidth = maat * 0.2;
    c.strokeText(tekst, 0, 0);
    c.shadowColor = kleur;
    c.shadowBlur = maat * 0.6 * this.kz;
    c.fillStyle = kleur;
    c.fillText(tekst, 0, 0);
    c.restore();
  }

  // Een woordje dat opstijgt en vervaagt. Een langer zinnetje blijft wat langer staan.
  // Het past altijd in beeld, en het hangt niet over een ander woordje heen.
  tekst(tekst, x, y, maat, kleur) {
    tekst = V(tekst);
    maat *= this.s;
    const c = this.c, k = this.camera(), los = this.scherm || !this.avontuur, z = this.zicht, [x0, y0, x1] = los ? [0, 0, this.W] : [z.x0, z.y0, z.x1], rand = 8 / (los ? 1 : k.z);
    c.save();
    c.font = `600 ${maat}px Inter,system-ui,sans-serif`;
    c.letterSpacing = `${(maat * 0.09).toFixed(1)}px`;
    let b = c.measureText(tekst).width;
    c.restore();
    const past = Math.min(1, (x1 - x0 - rand * 2) / (b || 1)), leven = 1.4 + Math.max(0, tekst.length - 12) * 0.04;
    maat *= past;
    b *= past;
    x = klem(x, x0 + b / 2 + rand, x1 - b / 2 - rand);
    y = Math.max(y, y0 + maat + 26);
    for (let i = 0; i < 5; i++) {
      const q = this.vonken.find((v) => v.tekst && v.t < v.leven - 0.3 && Math.abs(v.x - x) < (v.b + b) * 0.5 && y > v.y - v.maat && y - maat < v.y);
      if (!q) break;
      // Erboven, en als daar geen plek is eronder.
      y = q.y - q.maat * 1.15 - maat > y0 && i < 3 ? q.y - q.maat * 1.15 : q.y + maat * 1.15;
    }
    this.vonken.push({ x, y, vx: 0, vy: -28 / leven, t: 0, leven, tekst, maat, b, kleur });
  }

  // De astronaut in nood: vanaf `sos` seconden zwaait hij wild, met een knipperlicht en een SOS-wolkje.
  noodgeval(x, y, t, sos, kabel = 34) {
    const nood = t > sos;
    const hoek = nood ? Math.sin(t * 5) * 0.16 : Math.sin(t * 0.9) * 0.25;
    this.zet(x, y, "astronaut", { zwaai: true, nood, hoek, kabel });
    if (!nood) return;
    // SOS, geprojecteerd in rood licht boven zijn helm.
    const c = this.c, s = this.s, by = y - 36 * s + Math.sin(t * 2) * 2, g = glad(fase(t, sos, sos + 0.4)), aan = 0.55 + 0.45 * Math.cos(t * 7.8);
    c.save();
    c.globalAlpha *= g;
    optellen(c, () => {
      lichtvlek(c, x, by - 3 * s, 36 * s, "255,60,70", 0.5 * aan, 20 * s);
      const v = c.createLinearGradient(0, y - 18 * s, 0, by + 4 * s);
      v.addColorStop(0, "rgba(255,80,90,.35)");
      v.addColorStop(1, "rgba(255,80,90,.04)");
      veeg(c, v, `M${x - 1} ${y - 18 * s} L${x + 1} ${y - 18 * s} L${x + 17 * s} ${by + 4 * s} L${x - 17 * s} ${by + 4 * s}Z`);
    });
    c.globalAlpha *= 0.4 + 0.6 * aan;
    this.letters("SOS", x, by + 1 * s, 14 * s, "#FFC2C6", g > 0.05);
    c.restore();
  }

  // Waar als er weer `elke` seconden voorbij zijn.
  om(sleutel, elke) {
    if (this.t < (this.klok[sleutel] ?? 0)) return false;
    this.klok[sleutel] = this.t + elke;
    return true;
  }

  // Eén keer waar, vanaf tijdstip t.
  eens(sleutel, t) {
    if (this.t < t || this.klok[sleutel]) return false;
    return (this.klok[sleutel] = true);
  }

  vonk(x, y, { n = 12, kleur = ["#fff"], kracht = 60, leven = 1, maat = 3, rook = false, hoekig = false } = {}) {
    if (this.vonken.length > this.maxVonken) return;
    for (let i = 0; i < n; i++) {
      const h = Math.random() * 6.28, v = kracht * this.s * (0.3 + Math.random());
      this.vonken.push({ x, y, vx: Math.cos(h) * v, vy: Math.sin(h) * v, t: 0, leven: leven * (0.6 + Math.random() * 0.6), maat: maat * (0.6 + Math.random() * 0.8), kleur: kleur[Math.floor(Math.random() * kleur.length)], rook, hoekig, r: h });
    }
  }

  // Een explosie: vuur dat kolkt, rook die blijft hangen, een schokgolf en vonken. S is de grootte.
  knal(x, y, S = 1) {
    this.knallen.push({ x, y, S, t: 0, zaad: Math.floor(Math.random() * 1000) });
  }

  // Een schot: een schicht licht met vaste snelheid en een einde (raak of voorbij).
  schot(x, y, doelX, doelY, kleur = "#FFA63D") {
    if (!this.schieten) return;
    const d = Math.hypot(doelX - x, doelY - y) || 1, v = 420 * this.s;
    this.vonken.push({ x, y, vx: ((doelX - x) / d) * v, vy: ((doelY - y) / d) * v, t: 0, leven: d / v, maat: 4, kleur, schot: true });
  }

  schicht(x, y, hoek, S, kleur) {
    const c = this.c, kl = rgbVan(kleur).join();
    c.save();
    c.translate(x, y);
    c.rotate(hoek);
    optellen(c, () => {
      lichtvlek(c, -3 * S, 0, 19 * S, kl, 0.85, 8 * S);
      lichtvlek(c, -4 * S, 0, 11 * S, "255,240,220", 0.95, 1.9 * S);
    });
    c.restore();
  }

  _knal(q) {
    const c = this.c, { x, y, t: u, zaad: z } = q, M = q.S * this.s * 1.3, was = c.globalAlpha, H = (i, j) => husselen(z + i, j), n = q.S > 0.6 ? 14 : 8;
    const wolk = (soort, i, X, Y, d, draai, a) => {
      if (a <= 0.01) return;
      c.save();
      c.translate(X, Y);
      c.rotate(draai);
      c.globalAlpha = was * a;
      c.drawImage(pluk(soort, i), -d, -d, d * 2, d * 2);
      c.restore();
    };
    for (let i = 0; i < n; i++) {
      const l = u / (1.3 + H(i, 1) * 1.1);
      if (l >= 1) continue;
      const uit = 1 - (1 - l) ** 3, h = H(i, 2) * TAU, g = H(i, 3) ** 0.7;
      wolk("rook", i, x + Math.cos(h) * g * 74 * uit * M, y + Math.sin(h) * g * 62 * uit * M - l * 12 * M, (20 + uit * 58 * (0.5 + H(i, 4))) * M, h + (H(i, 5) - 0.5) * 1.6 * l, klem(u * 7) * (1 - l) ** 1.35 * 0.7);
    }
    optellen(c, () => {
      lichtvlek(c, x, y, 230 * M, "255,160,80", 0.7 * Math.max(0, 1 - u * 1.3));
      for (let i = 0; i < n; i++) {
        const l = u / (0.5 + H(i, 6) * 0.6);
        if (l >= 1) continue;
        const uit = 1 - (1 - l) ** 2.6, h = H(i, 2) * TAU, g = H(i, 3) ** 0.7, X = x + Math.cos(h) * g * 52 * uit * M, Y = y + Math.sin(h) * g * 44 * uit * M, d = (14 + uit * 42 * (0.55 + H(i, 4) * 0.7)) * M, heet = klem(1.1 - l * 3.6), dr = h + (H(i, 5) - 0.5) * 2 * l;
        wolk("vuur", i, X, Y, d, dr, klem((1 - l) * 1.4) * (0.85 - heet * 0.35));
        wolk("heet", i, X, Y, d, dr, heet * 0.62);
      }
      const f = klem(1 - u * 3.4);
      if (f) {
        lichtvlek(c, x, y, 104 * M * (1 + u * 3), "255,248,232", f);
        lichtvlek(c, x, y, 400 * M, "150,190,255", f * 0.7, 5 * M);
      }
      if (u < 0.9) {
        const v = 1 - u / 0.9, r = (1 - v ** 2.2) * 190 * M;
        for (const [b, a] of [[12, 0.1], [4.6, 0.22], [1.3, 0.6]]) {
          c.strokeStyle = `rgba(190,220,255,${a * v ** 1.5})`;
          c.lineWidth = b * M * (0.4 + v * 0.6);
          c.beginPath();
          c.ellipse(x, y, r, r * 0.3, -0.28 + H(0, 9), 0, TAU);
          c.stroke();
        }
      }
      c.lineCap = "round";
      for (let i = 0; i < n * 2; i++) {
        const l = u / (0.5 + H(i, 11) * 1.2);
        if (l >= 1) continue;
        const h = H(i, 12) * TAU, op = (e) => (1 - (1 - klem(e)) ** 2.6) * 200 * (0.2 + H(i, 13) ** 1.4) * M, a1 = op(l), a0 = op(l - 0.06), val = l * l * 14 * M;
        c.globalAlpha = was * (1 - l) ** 1.1;
        c.strokeStyle = l < 0.25 ? "#FFF4D6" : H(i, 14) > 0.5 ? "#FFB45E" : "#FF7E36";
        c.lineWidth = (0.7 + H(i, 15) * 1.1) * M;
        c.beginPath();
        c.moveTo(x + Math.cos(h) * a0, y + Math.sin(h) * a0 * 0.85 + val);
        c.lineTo(x + Math.cos(h) * a1, y + Math.sin(h) * a1 * 0.85 + val);
        c.stroke();
      }
      c.globalAlpha = was;
    });
  }

  vonkenTeken(dt) {
    const c = this.c, was = c.globalAlpha;
    for (const q of this.knallen) {
      if (!q.vast) q.t += dt;
      this._knal(q);
    }
    this.knallen = this.knallen.filter((q) => q.t < 2.4);
    const gloei = [];
    for (const v of this.vonken) {
      if (!v.vast) {
        v.t += dt;
        v.x += v.vx * dt;
        v.y += v.vy * dt;
      }
      const f = v.t / v.leven;
      if (f >= 1) continue;
      if (v.tekst || (!v.rook && !v.hoekig)) {
        gloei.push([v, f]);
        continue;
      }
      c.save();
      c.translate(v.x, v.y);
      const [r, g, b] = rgbVan(v.kleur);
      if (v.rook) {
        // Welke rook het is, zegt de kleur: vuur, inkt, donkere rook of stoom.
        const licht = r * 0.3 + g * 0.6 + b * 0.1, soort = r > 230 && b < 130 ? "vuur" : licht < 60 && b > r ? "inkt" : licht < 168 ? "rook" : "stoom", d = v.maat * this.s * (2.2 + f * 3.4);
        c.rotate(v.r + v.t * 0.5);
        c.globalAlpha = was * (soort === "vuur" ? 0.9 : 0.5) * (1 - f) * Math.min(1, v.t * 8);
        if (soort === "vuur") c.globalCompositeOperation = "lighter";
        c.drawImage(pluk(soort, Math.floor(v.r * 3)), -d, -d, d * 2, d * 2);
      } else {
        // Een scherf die tuimelt en af en toe het licht vangt.
        const q = v.maat * this.s * (1 - f * 0.35) * 1.15, h = v.r + v.t * 5, l = 0.5 + 0.5 * Math.sin(h * 1.7);
        c.rotate(h);
        c.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(v.t * 6 + v.r)));
        c.globalAlpha = was * Math.min(1, (1 - f) * 2);
        c.fillStyle = `rgb(${mengrgb(mengrgb([r, g, b], [8, 10, 30], 0.5), [255, 252, 244], l * l * 0.9).join()})`;
        c.beginPath();
        c.moveTo(q, 0);
        c.lineTo(-q * 0.7, q * 0.8);
        c.lineTo(-q * 0.6, -q * 0.9);
        c.fill();
      }
      c.restore();
    }
    optellen(c, () => {
      for (const [v, f] of gloei) {
        if (v.tekst) continue;
        if (v.schot) {
          this.schicht(v.x, v.y, Math.atan2(v.vy, v.vx), this.s, v.kleur);
          continue;
        }
        const r = v.maat * this.s * (1 - f * 0.4), a = (1 - f) * 0.95;
        lichtvlek(c, v.x, v.y, r * 3.1, rgbVan(v.kleur).join(), a);
        lichtvlek(c, v.x, v.y, r * 1.05, "255,255,255", a * 0.9);
      }
    });
    for (const [v, f] of gloei) if (v.tekst) {
      c.globalAlpha = was * (1 - f ** 3);
      this.letters(v.tekst, v.x, v.y, v.maat, v.kleur);
    }
    c.globalAlpha = was;
    this.vonken = this.vonken.filter((v) => v.t < v.leven);
  }
}

// Eén bezoeker die oversteekt.
const oversteek = (duur, teken) => (w) => {
  const T = duur * (0.85 + Math.random() * 0.35);
  const y1 = w.H * (0.12 + Math.random() * 0.62), y2 = klem(y1 + (Math.random() - 0.5) * w.H * 0.35, 50, w.H - 60);
  const hoek = Math.atan2(y2 - y1, w.W) * 0.6;
  return { duur: T, teken: (t) => teken(w, tussen(-110, w.W + 110, t / T), tussen(y1, y2, t / T), t, hoek) };
};
const BOTS = ["#FF8AC8", "#FFD27A", "#7FE0C4", "#8FD3FF", "#C9B8FF", "#FFFFFF"];

const BEZOEKERS = {
  satelliet: oversteek(27, (w, x, y, t) => w.zet(x, y, "satelliet", { hoek: t * 0.05 - 0.3 })),
  shuttle: oversteek(13, (w, x, y, t, h) => w.zet(x, y, "shuttle", { hoek: h - 0.05 })),
  ufo: oversteek(17, (w, x, y, t) => w.zet(x, y + Math.sin(t * 1.4) * 14, "ufo", { hoek: Math.sin(t * 1.4) * 0.1 })),
  astronaut: oversteek(34, (w, x, y, t) => w.zet(x, y, "astronaut", { hoek: tussen(Math.sin(t * 0.35) * 0.8, 0.15, glad(fase(t % 14, 8.6, 10)) * (1 - glad(fase(t % 14, 12.6, 14)))), zwaai: t % 14 > 10 && t % 14 < 12.8 })),
  scooter: oversteek(15, (w, x, y, t) => w.zet(x, y + Math.sin(t * 2.4) * 9, "scooter", { hoek: Math.cos(t * 2.4) * 0.1 })),
  inktvis: oversteek(26, (w, x, y, t) => w.zet(x, y + Math.sin(t * 0.9) * 16, "inktvis", { hoek: Math.sin(t * 0.7) * 0.12 })),
  wacht: oversteek(18, (w, x, y, t, h) => w.zet(x, y, "wacht", { hoek: h })),
  vlinder: oversteek(24, (w, x, y, t, h) => w.vlinder(x, y + Math.sin(t * 0.8) * 5, glad(fase(t, 2, 7)), h)),
  roodjes: oversteek(13, (w, x, y, t) => [[0, 0], [-62, -30], [-70, 34]].forEach(([dx, dy], i) => w.zet(x + dx * w.s, y + dy * w.s + Math.sin(t * 3 + i * 2) * 8, "scooter", { boos: 1, lacht: i === 0, hoek: Math.cos(t * 3 + i * 2) * 0.12 }))),
  jagers: oversteek(11, (w, x, y, t) => {
    const s = w.s;
    // Driehoek; de derde is altijd net te laat met rollen.
    [[30, 0, 0], [-22, -36, 0.15], [-34, 38, 0.75]].forEach(([dx, dy, laat], i) => {
      const r = glad(fase(t, 4 + laat, 5.2 + laat)) * Math.PI * 2;
      const px = x + dx * s, py = y + dy * s + Math.sin(t * 1.6 - laat * 2) * 8;
      w.jager(px, py, i + 1, r + Math.sin(t * 1.6 - laat * 2) * 0.3);
      if (t > 2.4 && t < 4 && w.om(`s${i}`, 0.42 + i * 0.07)) w.schot(px + 14 * s, py + (Math.floor(t * 4) % 2 ? 9 : -9) * s, px + w.W * 0.6, py);
    });
  }),
};

const ONTMOETINGEN = {
  // De astronaut raakt los van zijn shuttle; de Ruimtewacht pikt hem op.
  redding: (w) => {
    const { W, H, s } = w, y = H * (0.25 + Math.random() * 0.3), L = W * 0.45;
    return {
      duur: 24,
      teken: (t) => {
        const sx = t < 5 ? tussen(-120, L + 80 * s, t / 5) : L + 80 * s + (t - 5) * W * 0.13 + ((t - 5) ** 2) * 8;
        // Aan de kabel, dan los en traag wegdraaiend, dan in de grijper.
        const los = [L + Math.min(t - 5, 11) * 5, y + 38 * s + Math.min(t - 5, 11) * 4];
        const pak = 14.5, wx = t < pak ? tussen(-130, los[0] - 46 * s, glad(fase(t, 8.5, pak))) : los[0] - 46 * s + ((t - pak) ** 2) * W * 0.012;
        const wy = t < pak ? tussen(H * 0.8, los[1] - 9 * s, glad(fase(t, 8.5, pak))) : los[1] - 9 * s - (t - pak) * 3;
        if (t < 5) {
          const ax = sx - 74 * s, ay = y + 38 * s + Math.sin(t * 2) * 4;
          buisje(w.c, "#E08A34", 1.5, ...Array.from({ length: 11 }, (_, i) => ((f) => [(1 - f) ** 2 * (sx - 26 * s) + 2 * f * (1 - f) * (sx - 58 * s) + f * f * ax, (1 - f) ** 2 * (y + 6 * s) + 2 * f * (1 - f) * (y + 40 * s) + f * f * ay])(i / 10)));
          w.zet(ax, ay, "astronaut", { hoek: Math.sin(t * 1.7) * 0.25, kabel: 0 });
        } else if (t < pak) w.noodgeval(...los, t, 6.2);
        else w.zet(wx + 46 * s, wy + 9 * s, "astronaut", { hoek: 0.1, zwaai: true, kabel: 18 });
        if (w.eens("knap", 5)) w.vonk(L, y + 24 * s, { n: 7, kleur: ["#FFB25C", "#fff"], kracht: 40, leven: 0.6, maat: 2 });
        w.zet(sx, y, "shuttle", { hoek: -0.04 });
        if (t > 8.5) w.zet(wx, wy, "wacht", { grijp: t < pak ? 14 : 6, hoek: t < pak ? -0.08 : 0 });
      },
    };
  },
  // De Nachtvlinder, beschermd door de Komeetjagers tegen de rode aliens.
  bescherming: (w) => {
    const { W, H, s } = w, y0 = H * (0.32 + Math.random() * 0.2);
    return {
      duur: 21,
      teken: (t) => {
        const nx = tussen(-150, W + 170, t / 20.5), ny = y0 + Math.sin(t * 0.5) * 12;
        // Twee boze aliens vallen van achteren aan en druipen om de beurt af.
        [[0, 9.2], [1, 13]].forEach(([i, weg]) => {
          const k = i ? 1 : -1, v = Math.max(0, t - weg);
          const ax = nx - 190 * s + glad(fase(t, 3, 7 + i)) * 70 * s - v ** 2 * W * 0.035;
          const ay = ny + k * (85 + Math.sin(t * 2.2 + i) * 16) * s + k * v * 40;
          if (t < 2) return;
          w.zet(ax, ay, "scooter", { boos: 1, hoek: v ? Math.sin(t * 14) * 0.5 : Math.sin(t * 2) * 0.12 });
          if (t > 4 && t < weg && w.om(`a${i}`, 1.05 + i * 0.2)) w.schot(ax + 20 * s, ay, nx + 10 * s, ny + k * 30 * s, "#FF5A6A");
          if (w.eens(`w${i}`, weg)) w.vonk(ax, ay, { n: 16, kleur: ["#FF5A6A", "#FFC27A", "#fff"], kracht: 60, leven: 0.9, hoekig: true });
        });
        w.vlinder(nx, ny, glad(fase(t, 1, 5)));
        [[80, -62, 0, 9.2, -1], [70, 64, 0.3, 13, 1], [118, 4, 0.7, 99, 0]].forEach(([dx, dy, laat, raak, k], i) => {
          // Nummer 1 en 2 duiken naar achteren om te helpen, nummer 3 blijft bij het schip.
          const m = raak < 99 ? glad(fase(t, raak - 3.2, raak - 1.8)) * (1 - glad(fase(t, raak + 0.8, raak + 2.4))) : 0;
          const x = nx + tussen(dx, -10, m) * s, y = ny + tussen(dy, k * 92, m) * s + Math.sin(t * 1.5 - laat * 2) * 6;
          w.jager(x, y, i + 1, Math.sin(t * 1.5 - laat * 2) * 0.35 + m * 3.14, -Math.PI * m * (k || 1));
          if (m > 0.95 && t < raak && w.om(`j${i}`, 0.3)) w.schot(x - 14 * s, y, nx - 130 * s, ny + k * 88 * s);
        });
      },
    };
  },
  // Een boze alien jaagt op een satelliet, tot er een Komeetjager komt.
  satellietjacht: (w) => {
    const { W, H, s } = w, y = H * (0.35 + Math.random() * 0.25);
    return {
      duur: 17,
      teken: (t) => {
        const sx = tussen(-50, W * 0.7, fase(t, 0, 11)) + Math.max(0, t - 11) * W * 0.06;
        const bang = fase(t, 3, 5) * (1 - fase(t, 9.5, 11));
        const sy = y + Math.sin(t * 2.6) * 34 * s * bang;
        const v = Math.max(0, t - 9.4);
        const ax = sx - 150 * s + v ** 2 * W * 0.03, ay = y + Math.sin(t * 2.6 - 0.6) * 30 * s * bang - v * 55;
        w.zet(sx, sy, "satelliet", { hoek: Math.cos(t * 2.6) * 0.3 * bang + 0.1 });
        if (t > 2) w.zet(ax, ay, "scooter", { boos: 1, hoek: v ? -0.4 + Math.sin(t * 20) * 0.1 : Math.cos(t * 2.6) * 0.15 });
        if (t > 4 && t < 9 && w.om("a", 0.8)) w.schot(ax + 20 * s, ay, sx - 20 * s, sy + (Math.random() < 0.5 ? 34 : -34) * s, "#FF5A6A");
        if (t > 6) {
          const jx = tussen(-90, sx - 250 * s, glad(fase(t, 6, 9))) + Math.max(0, t - 10) ** 2 * W * 0.03, jy = y + 46 * s;
          w.jager(jx, jy, 2, glad(fase(t, 10.4, 11.8)) * Math.PI * 2, -0.2 * (1 - fase(t, 9.5, 10)));
          if (t > 8.2 && t < 9.6 && w.om("j", 0.35)) w.schot(jx + 14 * s, jy, ax - 8 * s, ay + 20 * s);
        }
        if (w.eens("schrik", 9.4)) w.vonk(ax - 14 * s, ay + 10 * s, { n: 12, kleur: ["#FF5A6A", "#FFC27A"], kracht: 50, leven: 0.8, hoekig: true });
      },
    };
  },
  // SOS: een vriendelijke alien geeft de astronaut een lift.
  lift: (w) => {
    const { W, H, s } = w, y = H * (0.3 + Math.random() * 0.3), X = W * 0.52;
    return {
      duur: 23,
      teken: (t) => {
        const pak = 13, v = Math.max(0, t - pak - 1.2);
        const ax = tussen(-50, X, fase(t, 0, 11)), ay = y + Math.sin(t * 0.8) * 8;
        const gx = t < pak ? tussen(-120, X - 6 * s, glad(fase(t, 8, pak))) : X - 6 * s + v ** 2 * W * 0.02;
        const gy = t < pak ? tussen(y + 170 * s, y + 24 * s, glad(fase(t, 8, pak))) : y + 24 * s - v * 6 + Math.sin(t * 2) * 3 * fase(t, pak, pak + 1);
        if (t < pak) w.noodgeval(ax, tussen(ay, y, fase(t, 12, 13)), t, 2.5);
        else w.zet(gx - 12 * s, gy - 24 * s, "astronaut", { zwaai: true, kabel: 16, hoek: 0.05 });
        if (t > 8) w.zet(gx, gy, "scooter", { hoek: v ? -0.05 : 0, zwaai: t > pak && t < pak + 1.2 });
        if (w.eens("blij", pak)) w.vonk(X, y - 20 * s, { n: 14, kleur: BOTS, kracht: 45, leven: 1.4, maat: 2.6 });
      },
    };
  },
  // SOS: een boze alien pikt zijn kabel; daarna komt de Ruimtewacht alsnog.
  plagen: (w) => {
    const { W, H, s } = w, y = H * (0.3 + Math.random() * 0.25), X = W * 0.48;
    return {
      duur: 29,
      teken: (t) => {
        const pik = 9.5, pak = 19.5, v = Math.max(0, t - pik - 0.9);
        const ax = tussen(-50, X, fase(t, 0, 8)) + (t < pak ? 0 : (t - pak) ** 2 * W * 0.012);
        if (t < pak) w.noodgeval(ax, y, t, 2.5, t < pik ? 34 : 0);
        else w.zet(ax, y, "astronaut", { zwaai: true, kabel: 0, hoek: 0.1 });
        if (t > 5) {
          const rx = t < pik ? tussen(-90, X - 48 * s, glad(fase(t, 5, pik))) : X - 48 * s - v ** 2 * W * 0.03;
          const ry = y + 8 * s - v * 26 + Math.sin(t * 3) * 3;
          if (t > pik) buisje(w.c, "#E08A34", 1.5, ...Array.from({ length: 9 }, (_, i) => [rx + (12 + i * 4) * s, ry - 8 * s + Math.sin(i - t * 12) * 4]));
          // Wegrijden met de neus vooruit.
          w.zet(rx, ry, (c) => {
            if (v) c.scale(-1, 1);
            TEKEN.scooter(c, t, { boos: 1, lacht: t > pik });
          });
          if (t > pik && t < pik + 4 && w.om("ha", 0.7)) w.tekst("HA", rx + (Math.random() - 0.5) * 20, ry - 38 * s, 13, "#FF8A94");
        }
        if (t > 13) {
          const wx = t < pak ? tussen(-140, X - 46 * s, glad(fase(t, 13, pak))) : ax - 46 * s;
          w.zet(wx, tussen(H * 0.85, y - 9 * s, glad(fase(t, 13, pak))), "wacht", { grijp: t < pak ? 14 : 6 });
        }
      },
    };
  },
  // Een zwaai kan een boze alien vriendelijk maken.
  bijdraaien: (w) => {
    const { W, H, s } = w, y = H * (0.3 + Math.random() * 0.35), X = W * 0.5;
    return {
      duur: 23,
      teken: (t) => {
        const boos = 1 - glad(fase(t, 9.5, 11.5)), weg = Math.max(0, t - 14.5);
        const ax = tussen(-60, X - 38 * s, glad(fase(t, 0, 7))) + weg ** 2 * W * 0.014;
        const rx = tussen(W + 80, X + 42 * s, glad(fase(t, 2, 7))) + weg ** 2 * W * 0.014;
        w.zet(ax, y + 10 * s + Math.sin(t) * 4, "astronaut", { zwaai: t > 6.5 && t < 14.5, kabel: 22, hoek: Math.sin(t * 0.6) * 0.12 });
        w.zet(rx + (boos > 0.9 && t > 6 && t < 9 ? Math.sin(t * 45) * 1.5 : 0), y + Math.sin(t * 2) * 4, (c) => {
          if (!weg) c.scale(-1, 1);
          TEKEN.scooter(c, t, { boos, zwaai: t > 11 && t < 14.5 });
        });
        if (w.eens("grr", 7)) w.tekst("GRR", rx, y - 40 * s, 13, "#FF8A94");
        if (t > 9.5 && t < 13 && w.om("k", 0.35)) w.vonk(rx, y - 20 * s, { n: 3, kleur: ["#7FE08F", "#FFD27A", "#fff"], kracht: 30, leven: 1.1, maat: 2.4 });
      },
    };
  },
  // Een ufo straalt een satelliet omhoog, schrikt en laat hem los.
  ontvoering: (w) => {
    const { W, H, s } = w, y = H * 0.58, X = W * 0.5;
    return {
      duur: 19,
      teken: (t) => {
        const sx = tussen(-60, X, fase(t, 0, 7)) + Math.max(0, t - 12.6) * W * 0.05;
        const op = glad(fase(t, 7.5, 11.5)) * (1 - glad(fase(t, 12.4, 14)));
        const ux = t < 12.6 ? tussen(W + 80, X, glad(fase(t, 3, 7))) : X - ((t - 12.6) ** 2.4) * W * 0.14;
        const uy = y - 130 * s + Math.sin(t * 1.8) * 5 - (t > 12.6 ? (t - 12.6) * 60 : 0);
        w.zet(sx, y - op * 62 * s, "satelliet", { hoek: Math.sin(t * 3) * 0.25 * op + (t > 12.4 ? Math.sin((t - 12.4) * 5) * 0.5 * Math.exp(-(t - 12.4) * 0.6) : 0) });
        const schrik = t > 11.8 && t < 12.9;
        w.zet(ux + (schrik ? Math.sin(t * 60) * 3 : 0), uy, "ufo", { straal: t > 7 && t < 12.2 ? 150 * fase(t, 7, 7.6) : 0, hoek: t > 12.6 ? -0.25 : 0 });
        if (schrik) {
          w.letters("!", ux, uy - 24 * s, 24 * s, "#FFD27A");
        }
      },
    };
  },
  // Een alien en een astronaut komen elkaar tegen en zwaaien.
  zwaaien: (w) => {
    const { W, H, s } = w, y = H * (0.3 + Math.random() * 0.35), X = W * 0.5;
    return {
      duur: 21,
      teken: (t) => {
        const stil = t > 7 && t < 12;
        const ax = t < 7 ? tussen(-60, X - 34 * s, glad(fase(t, 0, 7))) : X - 34 * s + Math.max(0, t - 12) ** 1.7 * W * 0.02;
        const zx = t < 7 ? tussen(W + 70, X + 40 * s, glad(fase(t, 1.5, 7))) : X + 40 * s - Math.max(0, t - 12) ** 2 * W * 0.02;
        w.zet(ax, y + 14 * s + Math.sin(t) * 4 + Math.max(0, t - 12) * 7, "astronaut", { zwaai: stil, hoek: stil ? 0 : Math.sin(t * 0.8) * 0.3, kabel: 26 });
        w.zet(zx, y - Math.max(0, t - 12) * 5 + Math.sin(t * 2) * 4, (c) => {
          c.scale(-1, 1);
          TEKEN.scooter(c, t, { zwaai: stil });
        });
        if (stil && t > 8 && w.om("hart", 0.9)) w.vonk(X, y - 26 * s, { n: 3, kleur: BOTS, kracht: 22, leven: 1.2, maat: 2.4 });
      },
    };
  },
  // Een Komeetjager schiet een vallende ster in gekleurde stukjes.
  vuurwerk: (w) => {
    const { W, H, s } = w, y = H * 0.55, raak = 4.6, rx = W * 0.64, ry = H * 0.34;
    return {
      duur: 11,
      schieten: true,
      teken: (t) => {
        const x = tussen(-80, W * 0.36, glad(fase(t, 0, raak))) + Math.max(0, t - raak - 0.6) ** 2 * W * 0.05;
        const r = glad(fase(t, 5.6, 7)) * Math.PI * 4;
        const hoek = Math.atan2(ry - y, rx - W * 0.36) * fase(t, 2.6, 3.8) * (1 - fase(t, 5, 5.8));
        w.jager(x, y + Math.sin(t * 1.5) * 5, 3, r, hoek);
        const f = fase(t, raak - 1.3, raak);
        if (f > 0 && t < raak) {
          const px = tussen(W * 1.05, rx, f), py = tussen(-20, ry, f);
          w.c.save();
          w.c.translate(px, py);
          w.c.rotate(Math.atan2(80, -90));
          optellen(w.c, () => {
            w.c.drawImage(staartbeeld("150,200,255"), -120 * s, -11 * s, 124 * s, 22 * s);
            lichtvlek(w.c, 0, 0, 16 * s, "200,226,255", 0.95);
            lichtvlek(w.c, 0, 0, 6 * s, "255,255,255", 1);
          });
          w.c.restore();
        }
        // Drie schoten die precies op tijd aankomen.
        const reis = Math.hypot(rx - W * 0.36, ry - y) / (420 * s);
        [0.3, 0.15, 0].forEach((v, i) => w.eens(`s${i}`, raak - reis - v) && w.schot(x + 14 * s, y, rx - (2 - i) * 14, ry - (2 - i) * 10));
        if (w.eens("knal", raak)) {
          w.vonk(rx, ry, { n: 46, kleur: BOTS, kracht: 95, leven: 2.2, maat: 5, hoekig: true });
          w.vonk(rx, ry, { n: 24, kleur: BOTS, kracht: 45, leven: 1.6, maat: 2.2 });
        }
      },
    };
  },
};
// Easter egg: Sterrenveger, een zelfbedacht ouderwets speelhalspel dat zichzelf even afspeelt.
// Een Komeetjager draait rond een baken en veegt puin en rode aliens naar buiten toe weg.
const ALIENTJE = ["#.#.#.#.", ".#####..", "#######.", "#o#o#o#.", "#######.", ".##.##..", "#.....#."];
const EASTEREGG = {
  sterrenveger: (w) => {
    const { W, H, s } = w, cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.2;
    const d = R * 0.62, reis = d / (420 * s);
    let phi = -1.2;
    const golf = Array.from({ length: 15 }, (_, i) => {
      phi += (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random());
      return { th: 3.2 + i * 0.95, phi, dir: i % 2 ? 1 : -1, soort: i % 5 === 4 ? "ster" : i % 3 ? "alien" : "puin", p: 50 + (i % 3) * 25 };
    });
    const eind = golf.at(-1).th + 1;
    const hoekOp = (t) => {
      const i = golf.findIndex((g) => g.th > t);
      if (i < 0) return golf.at(-1).phi + (t - golf.at(-1).th) * 1.2;
      const a = i ? golf[i - 1] : { th: 0.5, phi: -1.2 };
      return tussen(a.phi, golf[i].phi, glad(fase(t, a.th + 0.05, golf[i].th - reis - 0.05)));
    };
    return {
      duur: eind + 3,
      teken: (t) => {
        const c = w.c, zicht = fase(t, 0, 0.8) * (1 - fase(t, eind + 2.2, eind + 3));
        c.globalAlpha = 0.92 * zicht;
        // De baan is een krans van blokjes; in het midden een kloppend baken.
        for (let i = 0; i < 40; i++) {
          const h = (i / 40) * Math.PI * 2;
          c.fillStyle = i % 5 ? "#24406F" : "#5E8FD6";
          c.fillRect(Math.round(cx + Math.cos(h) * R) - 1, Math.round(cy + Math.sin(h) * R) - 1, 3, 3);
        }
        const b = Math.floor(t * 3) % 2 ? 7 : 5;
        for (const [k, r] of [["#7A4FD0", b + 4], ["#C9A6FF", b], ["#FFFFFF", 2]]) {
          c.fillStyle = k;
          c.fillRect(cx - r, cy - r / 2, r * 2, r);
          c.fillRect(cx - r / 2, cy - r, r, r * 2);
        }
        let punten = 0;
        golf.forEach((g, i) => {
          const rest = g.th - t;
          if (rest <= 0) {
            punten += g.soort === "ster" ? 200 : g.p;
            if (w.eens(`r${i}`, g.th)) {
              const r = g.soort === "ster" ? R : R + d, x = cx + Math.cos(g.phi) * r, y = cy + Math.sin(g.phi) * r;
              w.vonk(x, y, { n: g.soort === "ster" ? 10 : 18, kleur: g.soort === "ster" ? ["#FFD27A", "#fff"] : g.soort === "alien" ? ["#FF5A6A", "#FFB0B8", "#FFD27A"] : ["#8D99B5", "#C9D2E3", "#FFB25C"], kracht: 70, leven: 0.9, maat: 3.4, hoekig: true });
              w.tekst(`+${g.soort === "ster" ? 200 : g.p}`, x, y - 10, 11, g.soort === "ster" ? "#FFD27A" : "#CFE3FF", true);
            }
            return;
          }
          if (g.soort !== "ster") w.eens(`s${i}`, g.th - reis) && w.schot(cx + Math.cos(g.phi) * R, cy + Math.sin(g.phi) * R, cx + Math.cos(g.phi) * (R + d), cy + Math.sin(g.phi) * (R + d));
          if (rest > 2.8) return;
          const h = g.phi + rest * 0.75 * g.dir, r = (g.soort === "ster" ? R : R + d) + rest * R * 0.42;
          c.save();
          c.globalAlpha = 0.92 * zicht * fase(rest, 2.8, 2.3);
          c.translate(Math.round(cx + Math.cos(h) * r), Math.round(cy + Math.sin(h) * r));
          if (g.soort === "alien") {
            const p = 2.4 * s, wip = Math.floor(t * 4) % 2;
            ALIENTJE.forEach((rij, y) => [...rij].forEach((q, x) => {
              if (q === "." || (y === 6 && wip)) return;
              c.fillStyle = q === "o" ? "#fff" : y < 2 ? "#FF97A2" : "#F0465A";
              c.fillRect((x - 3.5) * p, (y - 3.5) * p, p + 0.4, p + 0.4);
            }));
          } else if (g.soort === "ster") {
            c.rotate(Math.floor(t * 6) * 0.4);
            const q = 9 * s;
            veeg(c, "#FFD27A", `M0 ${-q} L${q * 0.3} ${-q * 0.3} L${q} 0 L${q * 0.3} ${q * 0.3} L0 ${q} L${-q * 0.3} ${q * 0.3} L${-q} 0 L${-q * 0.3} ${-q * 0.3}Z`);
          } else {
            c.rotate(Math.floor(t * 8) * 0.3 * g.dir);
            const q = 9 * s;
            veeg(c, "#8D99B5", `M${-q} ${-q * 0.4} L${-q * 0.2} ${-q} L${q} ${-q * 0.5} L${q * 0.7} ${q * 0.8} L${-q * 0.5} ${q}Z`);
            veeg(c, "#C9D2E3", `M${-q} ${-q * 0.4} L${-q * 0.2} ${-q} L${q * 0.1} ${q * 0.1}Z`);
          }
          c.restore();
        });
        const h = hoekOp(t);
        w.jager(cx + Math.cos(h) * R, cy + Math.sin(h) * R, 3, t * 1.5, h);
        const boven = cy - R * 2.15;
        if (t < 2.4) w.letters(V("STERRENVEGER"), cx, cy + 4 + R * 0.55, 17 * s, "#FFD27A", Math.floor(t * 4) % 4 !== 3);
        w.letters(String(punten).padStart(5, "0"), cx, Math.max(24, boven), 14 * s, "#8FD3FF", true);
        if (t > eind) w.letters(V("SCHOONGEVEEGD!"), cx, cy + 4 + R * 0.55, 15 * s, "#7FE0C4", Math.floor(t * 4) % 4 !== 3);
        c.globalAlpha = 0.92;
      },
    };
  },
};
// ---- avonturen: figuren die iets beleven met de hemellichamen van het sterrenbeeld dat in beeld staat.
// Alleen animatie: een hemellichaam mag schudden of oplichten, maar het sterrenbeeld zelf verandert nooit.

// Een vloeiende vlucht langs [tijd, x, y]: stil waar een punt herhaald wordt, nergens doorschieten.
function vlucht(t, P) {
  const n = P.length;
  if (t <= P[0][0]) return [P[0][1], P[0][2], 0, 0];
  if (t >= P[n - 1][0]) return [P[n - 1][1], P[n - 1][2], 0, 0];
  const i = P.findIndex((p) => p[0] > t) - 1, d = P[i + 1][0] - P[i][0], f = (t - P[i][0]) / d;
  const as = (k) => {
    const helling = (j) => (P[j + 1][k] - P[j][k]) / (P[j + 1][0] - P[j][0]);
    const raak = (j) => {
      if (!j) return helling(0);
      if (j === n - 1) return helling(n - 2);
      const a = helling(j - 1), b = helling(j);
      return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
    };
    const m0 = raak(i) * d, m1 = raak(i + 1) * d, p0 = P[i][k], p1 = P[i + 1][k];
    const a = 2 * p0 - 2 * p1 + m0 + m1, b = -3 * p0 + 3 * p1 - 2 * m0 - m1;
    return [((a * f + b) * f + m0) * f + p0, ((3 * a * f + 2 * b) * f + m0) / d];
  };
  const [x, vx] = as(1), [y, vy] = as(2);
  return [x, y, vx, vy];
}
// Een punt langs een gebroken lijn, met vaste snelheid; f van 0 tot 1. Ook per punt wanneer je er bent.
function langs(P) {
  const L = [0];
  for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y));
  const som = L.at(-1) || 1;
  return {
    som,
    bij: L.map((l) => l / som),
    op: (f) => {
      const l = klem(f) * som, i = Math.max(1, L.findIndex((q) => q >= l)), k = (l - L[i - 1]) / (L[i] - L[i - 1] || 1);
      return [tussen(P[i - 1].x, P[i].x, k), tussen(P[i - 1].y, P[i].y, k), P[i].x - P[i - 1].x, P[i].y - P[i - 1].y];
    },
  };
}
const een = (l) => l[Math.floor(Math.random() * l.length)];
const zijkant = () => (Math.random() < 0.5 ? -1 : 1);
const ROOK = ["#5B6070", "#8A8F9E", "#3E4250"], VUUR = ["#FFD27A", "#FF9A3D", "#FF5A3C"], GOUD = ["#FFE9A8", "#FFD27A", "#FFFFFF"];

// Een alien te voet. (0, 0) is zijn zitvlak. armen: 0 = omlaag, 1 = omhoog. buig: voorover.
TEKEN.alien = (c, t, a = {}) => {
  const b = a.boos || 0, r = a.rood || 0, meng = (p, q) => `rgb(${mengrgb(mengrgb(p, q, b), [236, 84, 62], r).join()})`;
  const lijf = meng([70, 158, 92], [176, 34, 50]), kop = meng([98, 190, 116], [212, 56, 66]), iris = meng([36, 120, 70], [150, 16, 30]);
  const z = Math.sin(t * 5) * 1.5;
  for (const x of [-3, 3]) {
    const P = a.zit ? [[x, -1], [x + 2, 4], [x + 2 + (x > 0 ? z : -z), 9.6]] : [[x, -1], [x * 1.1, 3], [x, 5.4]];
    buisje(c, lijf, 3, ...P);
    bolrond(c, lijf, P.at(-1)[0] + 1.3, P.at(-1)[1] + 0.5, 2.6, 1.5);
  }
  c.save();
  c.rotate(a.buig || 0);
  bolrond(c, lijf, 0, -7, 5.6, 7.7);
  rond(c, tinten(lijf).l, 0.6, -5, 2.8, 4.2), rond(c, tinten(lijf).b, 0.8, -4.8, 2.9, 4.2);
  const op = a.armen || 0;
  for (const k of [-1, 1]) {
    const tril = a.zwaai && k > 0 ? Math.sin(t * 9) * 4 : a.vuist && k > 0 ? Math.sin(t * 22) * 2.5 : 0;
    const h = a.zwaai || a.vuist ? (k > 0 ? 1 : op) : op, hand = [k * tussen(9, 10, h) + (a.zwaai ? tril : 0), tussen(-3, -21, h) + (a.vuist ? tril : 0)];
    buisje(c, lijf, 2.7, [k * 4, -10], [k * tussen(8.4, 9.4, h), tussen(-7.4, -14, h)], hand);
    bolrond(c, kop, ...hand, a.vuist && k > 0 ? 2.7 : 1.8);
  }
  const ogen = [-6.2, 0, 6.2].map((x, i) => [x, i === 1 ? -12 : -10, 2.6, t % 3.1 > 0.14 ? 1 : 0, iris]);
  alienkop(c, 0, -18, kop, ogen);
  bolrond(c, kop, 0, -18, 8.6, 6.6);
  rond(c, tinten(kop).d, -5.4, -17, 1, 0.7);
  rond(c, tinten(kop).d, 5.8, -15.6, 0.8, 0.6);
  if (a.bril) {
    // Een zonnebril met drie glazen.
    for (const [x, y] of ogen) {
      const g = c.createLinearGradient(x - 2, -18 + y - 3, x + 2, -18 + y + 3);
      g.addColorStop(0, "#5A6EA6");
      g.addColorStop(0.4, "#141A34");
      g.addColorStop(1, "#05070F");
      rond(c, g, x, -18 + y, 3.3, 2.8);
      streep(c, "rgba(255,255,255,.75)", 0.6, [x - 1.6, -18 + y - 1.2], [x - 0.4, -18 + y - 1.8]);
    }
    streep(c, "#10142A", 1.1, [-6, -28], [0, -30], [6, -28]);
  }
  const mond = tinten(kop).z;
  if (b > 0.5) {
    streep(c, mond, 1.5, [-5, -21.7], [-0.8, -19.5]);
    streep(c, mond, 1.5, [5.6, -21.7], [1.4, -19.5]);
    streep(c, mond, 1.1, [-3, -14.4], [0.4, -15.8], [3.8, -14.4]);
  } else streep(c, mond, 1.1, [-3.4, -16.4], [-1, -14.7], [1.6, -14.7], [4, -16.4]);
  c.restore();
};
TEKEN.pakje = (c) => {
  // Een doos met drie zichtbare kanten.
  romp(c, "#C98A48", "M-7 -4 L5 -4 L5 7 L-7 7Z", 9, -1, 1.5, false);
  veeg(c, tinten("#E9B878").l, "M-7 -4 L-4 -7.4 L8 -7.4 L5 -4Z");
  veeg(c, tinten("#C98A48").d, "M5 -4 L8 -7.4 L8 3.4 L5 7Z");
  veeg(c, "#C4372F", "M-2.4 -4 L0.4 -4 L0.4 7 L-2.4 7Z M-2.4 -4 L0.6 -7.4 L3.4 -7.4 L0.4 -4Z M-7 .4 L5 .4 L5 2.8 L-7 2.8Z");
  veeg(c, "#8E211F", "M5 .4 L8 -3 L8 -.6 L5 2.8Z");
  buisje(c, "#D8463C", 1.7, [0.5, -5.8], [-4, -9.6], [-4.6, -6.4], [0.5, -5.8]);
  buisje(c, "#D8463C", 1.7, [0.5, -5.8], [5, -9.8], [5.6, -6.6], [0.5, -5.8]);
};
TEKEN.vlag = (c, t, a = {}) => {
  buisje(c, "#D5DDEE", 1.4, [0, 0], [0, -22]);
  bolrond(c, "#E8C46A", 0, -22.6, 1.2);
  const n = 12, golf = (i) => Math.sin(t * 5 - i * 0.62) * i * 0.16, B = a.finish ? 18 : 15, H = a.finish ? 12 : 9;
  // Een doek dat golft: smalle banen, elk met zijn eigen licht.
  for (let i = 0; i < n; i++) {
    const x = (i / n) * B, b = B / n + 0.25, y = -21.6 + golf(i), l = 0.5 + 0.5 * Math.cos(t * 5 - i * 0.62);
    if (a.finish) for (let j = 0; j < 3; j++) (c.fillStyle = `rgb(${mengrgb((Math.floor(i / 3) + j) % 2 ? [22, 26, 40] : [250, 250, 252], [120, 130, 160], 0.34 * (1 - l)).join()})`), c.fillRect(x, y + (j * H) / 3, b, H / 3 + 0.2);
    else (c.fillStyle = `rgb(${mengrgb([168, 104, 24], [255, 224, 140], l).join()})`), c.fillRect(x, y, b, H);
  }
};
TEKEN.steen = (c) => {
  romp(c, "#8E95A8", "M-4 -2 L-1 -4.4 L4 -2.6 L3.4 3 L-2 4.2Z", 5, 0, 0, false);
  veeg(c, "rgba(255,250,236,.35)", "M-4 -2 L-1 -4.4 L1 -1 L-1.6 .4Z");
  veeg(c, "rgba(6,8,24,.35)", "M3.4 3 L-2 4.2 L0 1.4 L1 -1Z");
};
TEKEN.bloem = (c) => {
  buisje(c, "#3F9A58", 1.4, [0, 0], [0.8, 5], [0, 9]);
  veeg(c, "#4DB068", "M.6 5 Q4 3 5 5.4 Q2.6 7 .6 5.6Z");
  for (let i = 0; i < 6; i++) bolrond(c, "#F277B4", Math.cos(i * 1.047) * 3.3, Math.sin(i * 1.047) * 3.3, 2.5, 1.8, i * 1.047);
  bolrond(c, "#F6C343", 0, 0, 2.1);
};
TEKEN.laars = (c) => {
  romp(c, "#7C4E2E", "M-5 -9 L2 -9 L2.4 -1 Q9.4 0 9.4 6 L-5 6Z", 9, 1, -1, false);
  streep(c, "#2A180E", 1.8, [-5, 6.6], [9.2, 6.6]);
  streep(c, "rgba(255,226,186,.6)", 0.7, [-4, -8], [-4, 2]);
  streep(c, "#3E2718", 1.4, [-5, -8.6], [2, -8.6]);
};
TEKEN.hart = (c) => {
  romp(c, "#F0579A", "M0 8 C-13 -1 -9 -10 -3.6 -8.4 C-1.4 -7.6 -.4 -5.6 0 -4 C.4 -5.6 1.4 -7.6 3.6 -8.4 C9 -10 13 -1 0 8Z", 10, 0, 0, false);
  rond(c, "rgba(255,255,255,.75)", -4, -4.6, 1.6, 1, -0.6);
  straks(c, (c) => lichtvlek(c, 0, -1, 16, "255,110,180", 0.35));
};
TEKEN.sterretje = (c, t, a = {}) => {
  const q = 6 * (a.maat || 1);
  straks(c, (c) => {
    lichtvlek(c, 0, 0, q * 1.7, "255,206,110", 0.8);
    sprankel(c, 0, 0, q * 1.7, "255,226,160", 0.95, q * 0.13);
    lichtvlek(c, 0, 0, q * 0.55, "255,255,246", 1);
  });
};
TEKEN.stoel = (c) => {
  buisje(c, "#D5DDEE", 1.7, [-15, 9], [-9, -1], [9, 1], [13, 9]);
  buisje(c, "#D5DDEE", 1.3, [-4, 9], [2, 0]);
  buisje(c, "#E0679E", 3.6, [-18, -13], [-9, 0], [12, 2]);
  for (let i = 0; i < 5; i++) streep(c, "rgba(255,255,255,.55)", 0.8, [-6 + i * 4, -0.9 + i * 0.4], [-6.2 + i * 4, 2 + i * 0.4]);
};

// Duizelige sterretjes rond een hoofd.
const duizel = (w, x, y, t) => {
  for (let i = 0; i < 4; i++) {
    const h = t * 6 + (i * Math.PI) / 2;
    w.zet(x + Math.cos(h) * 17 * w.s, y + Math.sin(h) * 5 * w.s, "sterretje", { maat: 0.6 });
  }
};
// Uitkomst van een klap: hard schudden dat uitdooft.
const naschok = (t, t0, kracht, snel = 22) => (t < t0 ? 0 : Math.sin((t - t0) * snel) * kracht * Math.exp(-(t - t0) * 2.2));

// Gouden stralen vanuit Trinity over de hele hemel; een paar lagen over elkaar geeft zachte randen.
function goudstralen(w, T, t, gloed) {
  const a = w.c, R = Math.hypot(w.W, w.H);
  optellen(a, () => {
    lichtvlek(a, T.x, T.y, R * 0.8, "255,170,70", 0.3 * gloed);
    for (let i = 0; i < 16; i++) {
      const h = (i / 16) * TAU + t * 0.05 + husselen(i, 71) * 0.3, b = 0.035 + husselen(i, 72) * 0.05 + 0.015 * Math.sin(t * 0.9 + i * 2.1), L = R * (0.6 + husselen(i, 73) * 0.45);
      const g = a.createRadialGradient(T.x, T.y, 12, T.x, T.y, L), k = (0.07 + husselen(i, 74) * 0.08) * gloed;
      g.addColorStop(0, `rgba(255,226,160,${k})`);
      g.addColorStop(0.5, `rgba(255,190,100,${k * 0.5})`);
      g.addColorStop(1, "rgba(255,170,70,0)");
      a.fillStyle = g;
      for (const q of [1, 0.66, 0.33]) {
        a.beginPath();
        a.moveTo(T.x, T.y);
        a.arc(T.x, T.y, L, h - b * q, h + b * q);
        a.fill();
      }
    }
  });
}

// Elk avontuur: naam, wat er in beeld moet staan, en `maak`, die niets teruggeeft als dat er niet is.
const AVONTUREN = {
  aanval: {
    naam: "Aanval op een planeet",
    nodig: "een planeet",
    schieten: true,
    maak: (w) => {
      const p = een(w.planeten);
      if (!p) return null;
      const { s } = w, k = zijkant(), in_ = w.buiten(-k), uit = w.buiten(k), klappen = [];
      return {
        duur: 19,
        teken: (t) => {
          const schild = fase(t, 3, 3.4) * (1 - fase(t, 7.4, 7.6)), kapot = t > 7.5 && t < 11;
          [0, 1].forEach((i) => {
            const weg = 11 + i * 0.7, h = t * 0.9 + i * Math.PI, R = 92 * s + p.r;
            const kring = [p.x + Math.cos(h) * R, p.y + Math.sin(h) * R * 0.62];
            const f = glad(fase(t, i * 0.5, 3.4 + i * 0.4)), v = Math.max(0, t - weg);
            const x = tussen(in_, kring[0], f) - k * v ** 2 * 130, y = tussen(p.y - 80 + i * 160, kring[1], f) - (i ? -1 : 1) * v * 40;
            w.zet(x, y, "scooter", { boos: 1, lacht: t < 10, kant: w.kijk(`r${i}`, v ? -k : p.x - x), hoek: v ? Math.sin(t * 18) * 0.25 : Math.sin(t * 3 + i) * 0.1 });
            if (t > 4 && t < 10.4 && w.om(`a${i}`, 0.62 + i * 0.13)) {
              const d = Math.hypot(p.x - x, p.y - y), rand = schild ? p.r + 13 : p.r * 0.6;
              const rx = p.x - ((p.x - x) / d) * rand, ry = p.y - ((p.y - y) / d) * rand;
              w.schot(x, y, rx, ry, "#FF5A6A");
              klappen.push([t + (d - rand) / (420 * s), rx, ry]);
            }
            if (w.eens(`w${i}`, weg)) w.vonk(x, y, { n: 14, kleur: ["#FF5A6A", "#FFC27A"], kracht: 60, leven: 0.8, hoekig: true });
          });
          let schok = 0;
          klappen.forEach(([wanneer, x, y], i) => {
            if (!w.eens(`k${i}`, wanneer)) return void (schok += naschok(t, wanneer, 2.4, 40));
            if (t < 7.5) w.vonk(x, y, { n: 5, kleur: ["#8FE4FF", "#fff"], kracht: 40, leven: 0.5, maat: 2 });
            else w.knal(x, y, 0.34);
          });
          if (w.eens("breuk", 7.5)) w.vonk(p.x, p.y, { n: 30, kleur: ["#8FE4FF", "#D8F6FF"], kracht: 110, leven: 0.9, hoekig: true });
          const heel = fase(t, 14, 15) * (1 - fase(t, 15.4, 17));
          w.duw(p, { dx: schok, dy: schok * 0.5, licht: 1 - 0.35 * fase(t, 7.6, 9) * (1 - fase(t, 13, 14.6)) + heel * 0.6 });
          if (kapot && w.om("rook", 0.12)) w.vonk(p.x + (Math.random() - 0.5) * p.r, p.y - p.r * 0.5, { n: 1, kleur: ROOK, kracht: 14, leven: 1.6, maat: 5, rook: true });
          if (schild) w.schild(p.x, p.y, p.r + 13, schild * (klappen.some(([q]) => t > q && t < q + 0.18) ? 1 : 0.5 + 0.08 * Math.sin(t * 8)));
          [0, 1].forEach((i) => {
            const y = p.y + (i ? 74 : -74) * s, stop = p.x + k * 150 * s;
            const [x, , vx] = vlucht(t, [[8.4 + i * 0.3, uit, y], [10.4 + i * 0.3, stop, y], [12.6, stop, y], [18.4, in_ - k * 90, y]]);
            if (t < 8.4) return;
            const rol = glad(fase(t, 13.4 + i * 0.3, 14.8 + i * 0.3)) * Math.PI * 2;
            w.jager(x, y + Math.sin(t * 2 + i) * 4, i + 1, rol, 0, w.kijk(`j${i}`, vx || -k));
            if (t > 9.8 && t < 11.6 && w.om(`s${i}`, 0.24)) w.schot(x - k * 14 * s, y, p.x - k * 150 * s, y + (Math.random() - 0.5) * 60);
          });
          if (w.eens("heel", 14)) w.vonk(p.x, p.y, { n: 26, kleur: ["#7FE0C4", "#fff", "#FFD27A"], kracht: 50, leven: 1.4, maat: 2.4 });
        },
      };
    },
  },
  zwartgat: {
    naam: "Opgezogen door het zwarte gat",
    nodig: "een zwart gat",
    maak: (w) => {
      const g = een(w.gaten);
      if (!g) return null;
      const { s } = w, k = zijkant(), wat = een(["ufo", "satelliet", "scooter"]), R = 105, y0 = g.y - 70;
      const h0 = Math.atan2(-70, -k * 78);
      return {
        duur: 21,
        teken: (t) => {
          const v = glad(fase(t, 5, 11)), zuig = fase(t, 4, 6) * (1 - fase(t, 11, 11.4));
          if (zuig && w.om("sliert", 0.05)) {
            const h = Math.random() * 6.28, x = g.x + Math.cos(h) * 70, y = g.y + Math.sin(h) * 46;
            w.vonken.push({ x, y, vx: (g.x - x) * 1.1, vy: (g.y - y) * 1.1, t: 0, leven: 0.85, maat: 2, kleur: een(["#FFB27A", "#C9A6FF", "#fff"]) });
          }
          w.duw(g, { schaal: 1 + 0.12 * zuig * Math.sin(t * 7) + 0.3 * Math.sin(fase(t, 11, 11.8) * Math.PI) + naschok(t, 14, 0.35, 14), licht: 1 + zuig * 0.5 });
          if (t < 5) {
            const x = tussen(w.buiten(-k), g.x - k * 78, 1 - (1 - t / 5) ** 1.6);
            w.zet(x, y0, wat, { kant: k, hoek: naschok(t, 3.6, 0.3, 16) + Math.sin(t * 2) * 0.05 });
            if (w.eens("oei", 3.8)) w.tekst("!", x, y0 - 34 * s, 22, "#FFD27A");
          } else if (t < 11) {
            // Steeds sneller rond, steeds dichterbij, en uitgerekt naar het gat toe.
            const h = h0 + k * (v * 7 + v ** 3 * 9), r = R * (1 - v);
            w.zet(g.x + Math.cos(h) * r, g.y + Math.sin(h) * r * 0.7, (c) => {
              c.rotate(h);
              c.scale(1 + v * 1.7, 1 - v * 0.6);
              c.rotate(-h + v * 5);
              TEKEN[wat](c, t, {});
            }, { schaal: 1 - v * 0.75 });
          }
          if (w.eens("weg", 11)) w.vonk(g.x, g.y, { n: 16, kleur: ["#FFB27A", "#fff"], kracht: 40, leven: 0.6, maat: 2 });
          if (t > 14) {
            if (w.eens("plop", 14)) {
              w.vonk(g.x, g.y, { n: 34, kleur: ["#FFB27A", "#C9A6FF", "#fff"], kracht: 110, leven: 1 });
              w.tekst("PLOP", g.x, g.y - 34, 15, "#FFD9A0");
            }
            const f = t - 14, uit = 1 - Math.exp(-f * 2.2), weg = Math.max(0, t - 17.2);
            const x = g.x - k * (uit * 130 + weg ** 2 * 60), y = g.y - uit * 60 - weg * 12;
            const tol = (1 - fase(t, 14, 17)) ** 2 * 14;
            w.zet(x, y, wat, { kant: -k, schaal: Math.min(1, 0.2 + f * 1.4), hoek: tol + Math.sin(t * 3) * 0.12 });
            if (t > 15 && t < 18.4) duizel(w, x, y - 26 * s, t);
          }
        },
      };
    },
  },
  botsing: {
    naam: "Botsing met een ster",
    nodig: "een ster",
    maak: (w) => {
      const p = een(w.sterren);
      if (!p) return null;
      const { s } = w, k = zijkant(), raak = 5;
      return {
        duur: 17,
        teken: (t) => {
          const P = [[0, w.buiten(-k), p.y + 6], [raak, p.x - k * 24 * s, p.y + 4], [6.6, p.x - k * 100 * s, p.y + 74 * s], [10.4, p.x - k * 110 * s, p.y + 78 * s], [16.6, w.buiten(k), p.y + 96 * s]];
          const [x, y] = vlucht(t, P), na = t > raak;
          w.duw(p, { hoek: naschok(t, raak, 0.9, 13), dx: naschok(t, raak, 9 * k, 13), licht: 1 + 1.4 * Math.exp(-Math.max(0, t - raak) * 1.5) * (na ? 1 : 0) });
          const tol = na ? glad(fase(t, raak, 7.2)) * Math.PI * 4 * -k : 0;
          w.zet(x, y + (t < raak ? Math.sin(t * 5) * 5 : Math.sin(t * 2) * 3), "scooter", { kant: k, zwaai: t < 4.4, hoek: tol + (na && t < 10 ? Math.sin(t * 5) * 0.14 : 0) });
          if (t > 0.8 && t < 4 && w.om("la", 0.75)) w.tekst(een(["LA", "LALA", "TRA"]), x, y - 34 * s, 12, "#9FF3AE");
          if (w.eens("boem", raak)) {
            w.vonk(p.x, p.y, { n: 34, kleur: GOUD, kracht: 95, leven: 1.1, hoekig: true });
            w.tekst("BOINK", p.x, p.y - 24, 17, "#FFD27A");
          }
          if (t > 7 && t < 10.6) duizel(w, x, y - 24 * s, t);
          if (w.eens("sorry", 11)) w.tekst("SORRY!", x, y - 36 * s, 12, "#9FF3AE");
        },
      };
    },
  },
  zonnebrand: {
    naam: "Te dicht bij de zon",
    nodig: "de zon",
    maak: (w) => {
      const z = w.zon;
      if (!z) return null;
      const { s } = w, uit = w.buiten(1), hx = z.x + 190, hy = z.y + 80;
      return {
        duur: 21,
        teken: (t) => {
          const [x, y, vx] = vlucht(t, [[0, uit, z.y - 90], [3.8, z.x + 60, z.y - 62], [4.8, z.x + 34, z.y - 34], [5.6, z.x + 44, z.y - 44], [8.2, hx, hy], [15.6, hx, hy], [20.6, uit, hy - 60]]);
          const brand = fase(t, 5, 5.5) * (1 - fase(t, 11.4, 12.8)), kant = w.kijk("a", vx || 1);
          w.duw(z, { schaal: 1 + 0.1 * Math.sin(fase(t, 4.4, 5.8) * Math.PI), licht: 1 + 0.4 * Math.sin(fase(t, 4.4, 5.8) * Math.PI) });
          if (t > 2.8 && t < 5 && w.om("zweet", 0.22)) w.vonk(x, y - 22 * s, { n: 1, kleur: ["#8FD3FF"], kracht: 24, leven: 0.6, maat: 2.2 });
          w.zet(x + (brand ? Math.sin(t * 40) * 1.2 : 0), y, "scooter", { kant, zwaai: brand > 0 || t > 14.4, hoek: brand * Math.sin(t * 11) * 0.16 });
          if (brand && w.om("vuur", 0.045)) {
            w.vonk(x - kant * 10 * s, y - 4 * s, { n: 2, kleur: VUUR, kracht: 26, leven: 0.55, maat: 5 * brand });
            w.vonk(x - kant * 14 * s, y - 8 * s, { n: 1, kleur: ROOK, kracht: 12, leven: 1.7, maat: 5, rook: true });
          }
          if (w.eens("au", 5.2)) w.tekst("AU! AU!", x, y - 38 * s, 14, "#FF9A3D");
          if (t > 7) {
            const wx = hx + 104 * s, [bx, by, bvx] = vlucht(t, [[7, uit, hy + 90], [10, wx, hy], [15.4, wx, hy], [20.6, uit, hy + 60]]);
            w.zet(bx, by, "wacht", { kant: w.kijk("w", bvx || -1), grijp: 6 });
            if (t > 10.2 && t < 12.8 && w.om("spuit", 0.03)) w.vonken.push({ x: bx - 26 * s, y: by, vx: -150 + Math.random() * 20, vy: -34 + Math.random() * 40, t: 0, leven: 0.45, maat: 3, kleur: een(["#8FD3FF", "#CDEBFF", "#fff"]) });
            if (t > 11 && t < 13.6 && w.om("stoom", 0.1)) w.vonk(x, y - 12 * s, { n: 1, kleur: ["#DCE6F5"], kracht: 16, leven: 1.3, maat: 5, rook: true });
          }
          if (w.eens("dank", 14.4)) w.tekst("DANK JE!", x, y - 38 * s, 12, "#9FF3AE");
        },
      };
    },
  },
  landing: {
    naam: "Landing op een planeet",
    nodig: "een planeet",
    maak: (w) => {
      const p = een(w.planeten);
      if (!p) return null;
      const { s } = w, k = zijkant(), top = p.y - p.r - 15 * s;
      return {
        duur: 22,
        teken: (t) => {
          const [x, y] = vlucht(t, [[0, w.buiten(-k), p.y - 150], [5, p.x - k * 8, top - 34], [6.4, p.x - k * 4, top], [14, p.x - k * 4, top], [15, p.x, top - 30], [21.6, w.buiten(k), p.y - 190]]);
          // Kleine sprongetjes van blijdschap, en een duwtje bij landen en afzetten.
          const spring = t > 9.4 && t < 13 ? Math.abs(Math.sin((t - 9.4) * 2.6)) * 14 * s : 0;
          w.duw(p, { dy: naschok(t, 6.4, 3, 12) + naschok(t, 14.2, 3, 12) });
          const vlag = fase(t, 7.6, 8) * (1 - fase(t, 20.4, 21.6));
          if (vlag) {
            w.c.globalAlpha = 0.92 * vlag;
            w.zet(p.x + k * 13 * s, p.y - p.r + 2, "vlag", {});
            w.c.globalAlpha = 0.92;
          }
          w.zet(x, y - spring, "astronaut", { kant: k, kabel: 0, zwaai: t > 9 && t < 17, hoek: t < 6 ? -0.15 : t > 14.6 ? 0.25 : 0 });
          if (w.eens("stof", 6.3)) w.vonk(p.x, p.y - p.r, { n: 12, kleur: ["#C9D2E3", "#8D99B5"], kracht: 26, leven: 0.9, maat: 3, rook: true });
          if (w.eens("plant", 7.8)) w.vonk(p.x + k * 13 * s, p.y - p.r, { n: 8, kleur: GOUD, kracht: 30, leven: 0.7, maat: 2 });
          if (w.eens("hoera", 9.6)) w.tekst("HOERA!", p.x, top - 34 * s, 13, "#FFD27A");
        },
      };
    },
  },
  slinger: {
    naam: "Slinger om een planeet",
    nodig: "een planeet",
    maak: (w) => {
      const p = een(w.planeten);
      if (!p) return null;
      const { s } = w, k = zijkant(), R = p.r + 32 * s;
      return {
        duur: 12.5,
        teken: (t) => {
          // Aanvliegen onderlangs, anderhalf rondje steeds sneller, dan eruit.
          const rond_ = fase(t, 4, 8), f = rond_ ** 1.35, h = Math.PI / 2 - k * f * Math.PI * 4;
          let x, y, hoek;
          if (t < 4) [x, y, hoek] = [tussen(w.buiten(-k), p.x, t / 4), p.y + R, 0];
          else if (t < 8) [x, y, hoek] = [p.x + Math.cos(h) * R, p.y + Math.sin(h) * R, -k * f * Math.PI * 4];
          else [x, y, hoek] = [p.x + k * (t - 8) * (260 + (t - 8) * 330), p.y + R, 0];
          w.duw(p, { hoek: -k * glad(rond_) * 0.5 * (1 - fase(t, 8, 9.5)), licht: 1 + rond_ * 0.4 * (1 - fase(t, 8, 10)) });
          if (t > 5 && w.om("spoor", 0.025)) w.vonk(x, y, { n: 1, kleur: ["#8FE4FF", "#FFD27A", "#fff"], kracht: 8, leven: 0.8, maat: 3 });
          w.zet(x, y, "shuttle", { kant: k, hoek });
          if (w.eens("joe", 8.1)) w.tekst("JOEHOE!", p.x + k * 60, p.y + R - 26, 15, "#FFD27A");
        },
      };
    },
  },
  verdwaald: {
    naam: "Verdwaald in de nevel",
    nodig: "een nevel",
    maak: (w) => {
      const n = een(w.nevels);
      if (!n) return null;
      const { s } = w, k = zijkant();
      return {
        duur: 22,
        teken: (t) => {
          const in1 = w.buiten(-k), hier = n.x - k * 118;
          const [x, y, vx] = vlucht(t, [[0, in1, n.y], [4.6, n.x, n.y], [9, n.x, n.y + 4], [10.8, hier, n.y + 10], [15, hier, n.y + 10], [17.4, n.x, n.y - 88], [21.6, w.buiten(k), n.y - 60]]);
          const zicht = klem((Math.abs(x - n.x) - 22) / 46 + (t > 15 ? 1 : 0));
          w.duw(n, { schaal: 1 + (t > 5 && t < 9 ? Math.sin(t * 9) * 0.035 : 0), licht: 1 + (t > 4.8 && t < 9.2 ? 0.5 * Math.max(0, Math.sin(t * 7.3) * Math.sin(t * 3.1)) : 0) });
          if (t > 4.8 && t < 9 && w.om("flits", 0.3)) w.vonk(n.x + (Math.random() - 0.5) * 70, n.y + (Math.random() - 0.5) * 36, { n: 5, kleur: ["#fff", "#AEE9FF", "#FFD27A"], kracht: 34, leven: 0.4, maat: 2.6 });
          w.c.globalAlpha = 0.92 * zicht;
          w.zet(x, y + Math.sin(t * 2) * 4, "ufo", { hoek: t > 11 && t < 14.6 ? Math.sin(t * 4) * 0.16 : klem(vx / 900, -0.2, 0.2) });
          w.c.globalAlpha = 0.92;
          if (w.eens("au", 6)) w.tekst("OEPS", n.x, n.y - 40, 13, "#C9B8FF");
          for (const [i, u] of [[0, 11.4], [1, 12.6]]) if (w.eens(`v${i}`, u)) w.tekst(i ? "HUH?" : "?", x, y - 28 * s, i ? 14 : 22, "#FFD27A");
        },
      };
    },
  },
  poetsen: {
    naam: "Ster poetsen",
    nodig: "een ster",
    maak: (w) => {
      const p = een(w.sterren);
      if (!p) return null;
      const { s } = w, k = zijkant();
      return {
        duur: 20,
        teken: (t) => {
          const hx = p.x - k * 32 * s, [x, y] = vlucht(t, [[0, w.buiten(-k), p.y + 60], [4, hx, p.y + 9 * s], [13.4, hx, p.y + 9 * s], [19.6, w.buiten(k), p.y - 110]]);
          const poets = t > 4.6 && t < 10.6, glans = fase(t, 4.8, 10.6) * (1 - fase(t, 14.5, 19.6)), dof = fase(t, 1, 4) * (1 - fase(t, 4.6, 7));
          const wrijf = [Math.cos(t * 11) * 7, Math.sin(t * 11) * 6];
          w.duw(p, { schaal: 1 + glans * 0.35, licht: 1 - dof * 0.5 + glans * 0.9, hoek: poets ? Math.sin(t * 11) * 0.12 : 0 });
          w.zet(x, y, "scooter", { kant: k, zwaai: t > 11.6 && t < 13.6 });
          if (poets) {
            buisje(w.c, "rgb(70,158,92)", 2.8 * s, [x + k * 3 * s, y - 5 * s], [p.x + wrijf[0], p.y + wrijf[1]]);
            w.c.save();
            w.c.translate(p.x + wrijf[0], p.y + wrijf[1]);
            romp(w.c, "#E9D9A6", "M-5 -4 Q0 -6 4.4 -4.8 L6 2 Q1 4.6 -4 4Z", 7, 0, 0, false);
            w.c.restore();
            if (w.om("sop", 0.16)) w.vonk(p.x + wrijf[0], p.y + wrijf[1], { n: 1, kleur: ["#fff", "#CDEBFF", "#FFE9A8"], kracht: 26, leven: 0.9, maat: 2.6 });
          }
          if (w.eens("ting", 10.8)) {
            w.tekst("TING!", p.x, p.y - 24, 15, "#FFE9A8");
            w.vonk(p.x, p.y, { n: 22, kleur: GOUD, kracht: 70, leven: 1.1, maat: 2.4 });
          }
          if (glans > 0.6 && w.om("fonkel", 0.35)) w.vonk(p.x + (Math.random() - 0.5) * 30, p.y + (Math.random() - 0.5) * 30, { n: 1, kleur: GOUD, kracht: 5, leven: 0.7, maat: 2.2 });
        },
      };
    },
  },
  koorddansen: {
    naam: "Koorddansen op een lijn",
    nodig: "een lijn die niet te steil loopt",
    maak: (w) => {
      const l = een(w.lijnen.filter(([a, b]) => Math.abs(b.x - a.x) > 70 && Math.abs(b.y - a.y) < Math.abs(b.x - a.x) * 0.7));
      if (!l) return null;
      const [a, b] = [...l].sort((p, q) => p.x - q.x), { s } = w;
      const marge = 26, len = b.x - a.x, helling = (b.y - a.y) / len, x0 = a.x + marge, x1 = b.x - Math.min(marge, len * 0.3), voet = 17 * s;
      const T = Math.min(18, 7 + len / 28), op = (x) => a.y + (x - a.x) * helling - voet;
      return {
        duur: T + 10.5,
        teken: (t) => {
          const f = t - 3, wankel = fase(f, T * 0.52, T * 0.58) * (1 - fase(f, T * 0.74, T * 0.8));
          // Bij het wankelen staat hij even stil.
          const stap = klem(f < T * 0.55 ? f / (T * 0.55) * 0.6 : f < T * 0.78 ? 0.6 : 0.6 + ((f - T * 0.78) / (T * 0.22)) * 0.4);
          const x = tussen(x0, x1, stap), eind = Math.max(0, f - T - 2.2);
          let px = x, py = op(x) - Math.abs(Math.sin(stap * len * 0.16)) * 1.6;
          if (t < 3) [px, py] = vlucht(t, [[0, w.buiten(-1), op(x0) - 70], [2.4, x0, op(x0) - 26], [3, x0, op(x0)]]);
          if (eind) [px, py] = [x1 + eind ** 2 * 45, op(x1) - eind * 34];
          const hoek = f < 0 || eind ? 0.05 : Math.sin(f * 2.1) * 0.07 + wankel * Math.sin(f * 6.5) * 0.42;
          w.zet(px, py + voet, (c) => {
            c.translate(0, -17);
            if (t > 2 && !eind) buisje(c, "#D5DDEE", 1.9, [-32, 6 + Math.sin(f * 2) * 2], [32, 6 - Math.sin(f * 2) * 2]);
            TEKEN.astronaut(c, t, { kabel: 0, zwaai: f > T ? 1 : 0, nood: wankel > 0.5 ? 1 : 0 });
          }, { hoek });
          if (w.eens("wow", 3 + T * 0.56)) w.tekst("WOOOH!", px, py - 34 * s, 14, "#FFB27A");
          if (wankel > 0.5 && w.om("zweet", 0.2)) w.vonk(px, py - 14 * s, { n: 1, kleur: ["#8FD3FF"], kracht: 34, leven: 0.6, maat: 2.2 });
          if (w.eens("tada", 3 + T)) {
            w.tekst("TADAAA!", px, py - 34 * s, 15, "#FFD27A");
            w.vonk(px, py - 10 * s, { n: 30, kleur: BOTS, kracht: 75, leven: 1.6, maat: 3, hoekig: true });
          }
        },
      };
    },
  },
  supernova: {
    naam: "De supernova op springen",
    nodig: "een supernova",
    maak: (w) => {
      const n = een(w.novas);
      if (!n) return null;
      const { s } = w, knal = 9.5;
      return {
        duur: 21,
        teken: (t) => {
          const vol = fase(t, 3.5, knal) ** 1.6 * (t < knal ? 1 : 0), na = Math.max(0, t - knal);
          w.duw(n, { schaal: t < knal ? 1 + vol * 1.1 : 0.4 + 0.6 * glad(fase(t, knal, knal + 2.4)), dx: Math.sin(t * 47) * vol * 3, dy: Math.cos(t * 53) * vol * 3, licht: 1 + vol * 1.2 + 2 * Math.exp(-na * 2) * (na ? 1 : 0) });
          [["scooter", -1, -44], ["ufo", 1, -30], ["astronaut", -1, 52]].forEach(([wat, k, dy], i) => {
            const dicht = 78 + i * 8, ver = 215 + i * 12, u = 5.6 + i * 0.35;
            const [x, y, vx] = vlucht(t, [[0, w.buiten(k), n.y + dy * 2], [3 + i * 0.4, n.x + k * dicht, n.y + dy], [u, n.x + k * dicht, n.y + dy], [u + 1.6, n.x + k * ver, n.y + dy * 1.5], [knal + 1.4, n.x + k * ver, n.y + dy * 1.5], [knal + 3.6, n.x + k * (dicht + 10), n.y + dy], [17.4, n.x + k * (dicht + 10), n.y + dy], [20.8, w.buiten(k), n.y + dy * 2]]);
            const feest = t > knal + 3.4 && t < 17.4;
            w.zet(x, y - (feest ? Math.abs(Math.sin(t * 5 + i)) * 12 * s : 0), wat, { kabel: 0, zwaai: feest || (t > u && t < u + 1.6), kant: w.kijk(wat, Math.abs(vx) > 8 ? vx : -k), hoek: feest ? Math.sin(t * 5 + i) * 0.25 : t > u && t < u + 1.6 ? k * 0.15 : 0 });
            if (w.eens(`o${i}`, u - 0.5)) w.tekst(["!", "WEG!", "!!"][i], x, y - 32 * s, 16, "#FFD27A");
          });
          if (vol > 0.5 && w.om("sis", 0.06)) w.vonk(n.x, n.y, { n: 1, kleur: VUUR, kracht: 70, leven: 0.6, maat: 2.4 });
          if (w.eens("knal", knal)) {
            for (const [m, kr] of [[70, 170], [50, 110], [40, 60]]) w.vonk(n.x, n.y, { n: m, kleur: BOTS, kracht: kr, leven: 2.8, maat: 4, hoekig: true });
            w.tekst("POEF!", n.x, n.y - 30, 22, "#FFE9A8");
          }
          if (na && na < 1.1) w.boog(n.x, n.y, 20 + na * 210, `rgba(255,233,168,${0.7 * (1 - na / 1.1)})`, 4 * (1 - na / 1.1) + 0.5);
        },
      };
    },
  },
  knuffel: {
    naam: "Inktvis knuffelt een planeet",
    nodig: "een planeet",
    maak: (w) => {
      const p = een(w.planeten);
      if (!p) return null;
      const { s } = w, k = zijkant(), hx = p.x - k * (p.r + 13 * s);
      return {
        duur: 19,
        teken: (t) => {
          const [x, y] = vlucht(t, [[0, w.buiten(-k), p.y - 50], [5, hx, p.y], [13, hx, p.y], [18.6, w.buiten(-k), p.y - 90]]);
          const om = glad(fase(t, 5, 6.6)) * (1 - glad(fase(t, 12, 13))), knijp = om * (0.5 + 0.5 * Math.sin(t * 2.6));
          w.duw(p, { sx: 1 - knijp * 0.12, sy: 1 + knijp * 0.1, licht: 1 + om * 0.25 });
          w.zet(x, y + Math.sin(t * 2) * 2 * (1 - om), "inktvis", { kant: k });
          // Vier armen om de planeet heen.
          if (om) for (const [i, kr] of [[0, 0.35], [1, 0.8], [2, -0.35], [3, -0.8]]) {
            const P = Array.from({ length: 9 }, (_, j) => {
              const h = (k > 0 ? Math.PI : 0) + kr * 0.6 + Math.sign(kr) * (j / 8) * om * (1.5 + Math.abs(kr) * 0.6);
              return [p.x + Math.cos(h) * (p.r + 1.5 - knijp), p.y + Math.sin(h) * (p.r + 1.5) * (i % 2 ? 1 : 0.62)];
            });
            buisje(w.c, "#7E4FC8", 3.6 * s, ...P);
          }
          if (t > 6.4 && t < 12.4 && w.om("hart", 0.5)) w.tekst("♥", p.x + (Math.random() - 0.5) * 40, p.y - p.r - 6, 15, een(["#FF8AC8", "#FF6B8A", "#C9A6FF"]));
        },
      };
    },
  },
  opgebeamd: {
    naam: "Astronaut opgebeamd",
    nodig: "",
    maak: (w) => {
      const { s } = w, z = w.zicht, k = zijkant(), p = een(w.planeten.filter((q) => q.y - 150 > z.y0 - 40));
      const X = tussen(z.x0, z.x1, 0.35 + Math.random() * 0.3), Y = Math.max(z.y0 + 175, tussen(z.y0, z.y1, 0.6)), U = Y - 118 * s, slot = een(p ? ["raam", "planeet", "stuur"] : ["raam", "stuur"]);
      return {
        duur: slot === "raam" ? 21 : 27,
        teken: (t) => {
          const op = glad(fase(t, 7.4, 11)), binnen = t > 11;
          const ax = tussen(w.buiten(-k), X, 1 - (1 - fase(t, 0, 6)) ** 1.5);
          let wie = "alien", straal = t > 6.8 && t < 11 ? 135 * fase(t, 6.8, 7.4) : 0, los = null;
          let pad = [[2.5, w.buiten(k), U - 40], [6.4, X, U], [12.6, X, U]];
          if (slot === "raam") {
            pad.push([20.6, w.buiten(-k), U - 60]);
            if (binnen) wie = "beide";
          } else if (slot === "planeet") {
            const hoog = p.y - p.r - 118 * s;
            pad.push([15.6, p.x, hoog], [19.6, p.x, hoog], [24, w.buiten(k), hoog - 40]);
            wie = binnen && t < 16.6 ? "beide" : "alien";
            straal = straal || (t > 15.8 && t < 19.2 ? 135 * fase(t, 15.8, 16.3) : 0);
            if (t > 16.6) {
              const neer = glad(fase(t, 16.6, 19)), weg = Math.max(0, t - 23);
              los = () => w.zet(p.x + k * weg ** 2 * 26, tussen(hoog + 14 * s, p.y - p.r - 15 * s, neer) - weg * 40, "astronaut", { kabel: 0, kant: k, schaal: 0.5 + neer * 0.5, zwaai: t > 19, hoek: (1 - neer) * Math.sin(t * 6) * 0.3 });
              w.duw(p, { dy: naschok(t, 19, 2.4, 12) });
            }
          } else {
            pad = [...pad, [14.6, X, U], [16, X + k * 90, U - 30], [17.4, X - k * 110, U + 34], [18.8, X + k * 40, U - 50], [20, X + k * 150, U + 10], [23.6, w.buiten(k), U - 60]];
            wie = binnen ? (t < 13.4 ? "beide" : "astronaut") : "alien";
            if (t > 13.4) {
              const val = 1 - Math.exp(-(t - 13.4) * 1.4), weg = Math.max(0, t - 21.4);
              los = () => w.zet(X - k * weg ** 2 * 45 - k * val * 26, U + 30 * s + val * 78 * s + Math.sin(t * 1.5) * 4, "alien", { vuist: t < 21.4, boos: 0, armen: 0.7, kant: w.kijk("al", weg ? -k : k), hoek: Math.sin(t * 1.3) * 0.25 });
              if (w.eens("he", 14.6)) w.tekst("HÉ! MIJN UFO!", X, U + 84 * s, 13, "#9FF3AE");
              if (w.eens("joe", 16.4)) w.tekst("JIPPIE!", X + k * 80, U - 60 * s, 15, "#FFD27A");
            }
          }
          const [ux, uy, vx] = vlucht(t, pad);
          if (t > 2.5) w.zet(ux, uy + Math.sin(t * 1.8) * 3, "ufo", { straal, wie, zwaai: wie === "beide" || wie === "astronaut", hoek: klem(vx / 700, -0.3, 0.3) });
          if (!binnen) {
            const spartel = op > 0 ? 1 : 0;
            w.zet(tussen(ax, X, op) + Math.sin(t * 7) * 3 * spartel, tussen(Y + Math.sin(t) * 5, U + 12 * s, op), "astronaut", { kant: k, kabel: op ? 0 : 26, zwaai: t > 5.5, nood: t > 6.9, schaal: 1 - op * 0.55, hoek: spartel * Math.sin(t * 6) * 0.35 });
            if (straal && w.om("stof", 0.07)) w.vonken.push({ x: X + (Math.random() - 0.5) * 34 * s, y: Y + 10, vx: 0, vy: -70, t: 0, leven: 1.2, maat: 2, kleur: een(["#B8FFD0", "#fff"]) });
          }
          los?.();
          if (w.eens("zoef", 11)) w.vonk(X, U + 8 * s, { n: 18, kleur: ["#B8FFD0", "#fff"], kracht: 55, leven: 0.7, maat: 2.2 });
        },
      };
    },
  },
  verstoppertje: {
    naam: "Verstoppertje",
    nodig: "twee planeten",
    maak: (w) => {
      if (w.planeten.length < 2) return null;
      const a = een(w.planeten), b = een(w.planeten.filter((q) => q !== a)), { s } = w, k = zijkant();
      return {
        duur: 27,
        teken: (t) => {
          // Gluren: een stukje omhoog achter de planeet vandaan.
          const gluur = (t0, t1) => glad(fase(t, t0, t0 + 0.7)) * (1 - glad(fase(t, t1, t1 + 0.18)));
          const achter = (p, h) => h && w.achter(() => w.zet(p.x, p.y - p.r + 20 * s - h * 21 * s, "alien", { hoek: Math.sin(t * 2) * 0.05 }));
          achter(a, gluur(1, 4.4) + gluur(6, 7.4));
          // Snel naar de volgende, laag langs.
          const ren = fase(t, 9.4, 11.6);
          if (ren > 0 && ren < 1) w.achter(() => w.zet(tussen(a.x, b.x, glad(ren)), tussen(a.y, b.y, glad(ren)) + 8 * s - Math.abs(Math.sin(t * 13)) * 5, "alien", { kant: Math.sign(b.x - a.x) || 1, armen: 0.6 }));
          achter(b, gluur(12.6, 15) + gluur(17, 18.6));
          const [x, y, vx] = vlucht(t, [[2.6, w.buiten(-k), a.y - 100], [5, a.x - k * 70 * s, a.y - 36 * s], [6.6, a.x + k * 10, a.y - 62 * s], [10.2, a.x + k * 60 * s, a.y - 30 * s], [15.6, b.x - k * 74 * s, b.y - 40 * s], [21, b.x - k * 74 * s, b.y - 14 * s], [23, b.x - k * 74 * s, b.y - 14 * s], [26.8, w.buiten(-k), b.y - 100]]);
          if (t > 2.6) w.zet(x, y + Math.sin(t * 3) * 3, "scooter", { kant: w.kijk("z", Math.abs(vx) > 8 ? vx : k), zwaai: t > 20.6 && t < 23 });
          for (const [i, u, q] of [[0, 5.2, "?"], [1, 9, "WAAR?"], [2, 16.2, "?"]]) if (w.eens(`v${i}`, u)) w.tekst(q, x, y - 34 * s, i === 1 ? 13 : 20, "#FFD27A");
          if (w.eens("sst", 2)) w.tekst("HIHI", a.x, a.y - a.r - 26 * s, 11, "#9FF3AE");
          // Gevonden: hij springt tevoorschijn.
          if (t > 20) {
            const op = glad(fase(t, 20, 20.5)) * (1 - glad(fase(t, 25.6, 26.4)));
            const doe = () => w.zet(b.x, b.y - b.r - 2 + (1 - op) * 24 * s - (t > 20.6 && t < 25 ? Math.abs(Math.sin(t * 6)) * 9 * s : 0), "alien", { armen: 1, zwaai: t > 22 });
            t > 20.5 && t < 25.6 ? doe() : w.achter(doe);
            w.duw(b, { dy: naschok(t, 20.2, 2, 14) });
          }
          if (w.eens("boe", 20.3)) {
            w.tekst("KIEKEBOE!", b.x, b.y - b.r - 40 * s, 15, "#FFD27A");
            w.vonk(b.x, b.y - b.r, { n: 18, kleur: BOTS, kracht: 55, leven: 1, maat: 2.4 });
          }
        },
      };
    },
  },
  buren: {
    naam: "Buren op twee planeten",
    nodig: "twee planeten bij elkaar",
    maak: (w) => {
      const paren = w.planeten.flatMap((a) => w.planeten.filter((b) => b.x > a.x + 60 && Math.hypot(b.x - a.x, b.y - a.y) < 560).map((b) => [a, b]));
      if (!paren.length) return null;
      const [a, b] = een(paren), { s } = w, soort = een(["zwaaien", "ruzie", "goedmaken"]), boog = Math.min(120, 40 + (b.x - a.x) * 0.2);
      const zit = (p) => [p.x, p.y - p.r + 1], A = zit(a), B = zit(b);
      const worp = (t, t0, van, naar, wat, opt = {}) => {
        const f = (t - t0) / 1.5;
        if (f > 0 && f < 1) w.zet(tussen(van[0], naar[0], f), tussen(van[1], naar[1], f) - 16 * s - Math.sin(f * Math.PI) * boog, wat, { hoek: wat === "bloem" ? Math.sin(t * 6) * 0.4 : t * 7, ...opt });
        return f >= 1;
      };
      const klaar = 21;
      return {
        duur: 25,
        teken: (t) => {
          const vrede = soort === "zwaaien" ? 1 : soort === "goedmaken" ? fase(t, 13.6, 14.6) : 0, bozig = fase(t, 3, 4) * (1 - vrede), sat = soort === "ruzie";
          const M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2 - 16 * s - boog];
          const betrapt = sat && t > 13.4 && t < 19;
          [[a, A, 1, 0], [b, B, -1, 1]].forEach(([p, q, kant, i]) => {
            const op = glad(fase(t, 0.3 + i * 0.4, 1.4 + i * 0.4)) * (1 - glad(fase(t, klaar + 1.6, klaar + 2.6)));
            const doe = () => w.zet(q[0], q[1] + (1 - op) * 32 * s, "alien", {
              zit: true, boos: bozig, kant: w.kijk(`k${i}`, betrapt ? -kant : kant),
              vuist: bozig > 0.5 && !betrapt && Math.sin(t * 1.7 + i * 3) > -0.4,
              zwaai: vrede > 0.5 && t > 3 && t < klaar, armen: vrede > 0.5 && t > 3 ? 0.4 : 0.1,
            });
            op > 0.97 ? doe() : w.achter(doe);
          });
          if (soort === "zwaaien") {
            for (const [i, u] of [[0, 3.2], [1, 4.4]]) if (w.eens(`h${i}`, u)) w.tekst(i ? "HOI BUUR!" : "HALLO!", i ? B[0] : A[0], (i ? B[1] : A[1]) - 40 * s, 12, "#9FF3AE");
            for (let i = 0; i < 7; i++) worp(t, 5.5 + i * 2, i % 2 ? B : A, i % 2 ? A : B, "hart", { hoek: 0 });
          } else {
            const eindRuzie = soort === "ruzie" ? 12.4 : 11;
            if (t > 4 && t < eindRuzie && w.om("roep", 1.15)) {
              const i = Math.floor(t) % 2;
              w.tekst(een(["GRR", "HÉ!", "GA WEG!", "MIJN PLEK!"]), i ? B[0] : A[0], (i ? B[1] : A[1]) - 40 * s, 12, "#FF8A94");
            }
            for (let i = 0; i < 4; i++) {
              const u = 5 + i * 1.7;
              if (u + 1.5 > eindRuzie) continue;
              const [van, naar, q] = i % 2 ? [B, A, a] : [A, B, b];
              if (worp(t, u, van, naar, "steen") && w.eens(`t${i}`, u + 1.5)) w.vonk(naar[0], naar[1] - 8 * s, { n: 9, kleur: ["#9AA5BD", "#FFD27A"], kracht: 45, leven: 0.6, maat: 2.4 });
              w.duw(q, { dy: naschok(t, u + 1.5, 2.2, 16) });
            }
          }
          if (sat) {
            // De laatste steen treft een satelliet die net langskomt.
            const raak = 13.2, v = t - raak, sx = M[0] + v * 62, sy = M[1] + Math.max(0, v) ** 2 * 3;
            if (t > 7) w.zet(sx, sy, "satelliet", { hoek: 0.05 + (v > 0 ? v * 2.4 * Math.exp(-v * 0.12) : 0) });
            const f = (t - raak + 0.75) / 1.5;
            if (f > 0 && f < 0.5) w.zet(tussen(A[0], B[0], f), tussen(A[1], B[1], f) - 16 * s - Math.sin(f * Math.PI) * boog, "steen", { hoek: t * 7 });
            if (w.eens("tik", raak)) {
              w.vonk(M[0], M[1], { n: 22, kleur: ["#FFD27A", "#fff", "#8FD3FF"], kracht: 80, leven: 0.8, hoekig: true });
              w.tekst("TOINK", M[0], M[1] - 20, 15, "#FFD27A");
            }
            if (betrapt && t > 14.4 && w.om("fluit", 0.8)) ((q) => w.tekst("♪", q[0], q[1] - 36 * s, 15, "#DCEBFF"))(een([A, B]));
          }
          if (soort === "goedmaken") {
            worp(t, 12, A, B, "bloem");
            if (t > 13.5 && t < klaar) w.zet(B[0] - 9 * s, B[1] - 14 * s, "bloem", {});
            if (w.eens("o", 13.8)) w.tekst("OOOH", B[0], B[1] - 40 * s, 13, "#FF8AC8");
            if (t > 14.6 && t < klaar && w.om("hart", 0.6)) ((q) => w.tekst("♥", q[0], q[1] - 36 * s, 15, "#FF8AC8"))(een([A, B]));
          }
        },
      };
    },
  },
  aansteken: {
    naam: "Sterren aansteken",
    nodig: "een lijn met twee sterren",
    maak: (w) => {
      const keten = w.keten((P) => P.filter((p) => p.soort === "ster").length >= 2);
      if (!keten) return null;
      const { s } = w, pad = langs(keten), T = klem(pad.som / 70, 8, 24), sterren = keten.map((p, i) => [p, pad.bij[i]]).filter(([p]) => p.soort === "ster");
      return {
        duur: T + 9,
        teken: (t) => {
          const f = fase(t, 2.5, 2.5 + T), [x, y, vx] = pad.op(f), eind = Math.max(0, t - 2.5 - T);
          const px = t < 2.5 ? tussen(w.buiten(-1), x, glad(t / 2.5)) : x + eind ** 2 * 26, py = y - 34 * s - eind * 14 + Math.sin(t * 3) * 3;
          w.zet(px, py, "scooter", { kant: w.kijk("a", vx) });
          // De lantaarn aan een stok, voor hem uit.
          const k = w.kijk("a", vx), lx = px + k * 25 * s, ly = py + 9 * s;
          buisje(w.c, "#A9743A", 1.8 * s, [px + k * 8 * s, py - 8 * s], [lx, py - 14 * s], [lx, ly - 6 * s]);
          optellen(w.c, () => {
            lichtvlek(w.c, lx, ly, 46 * s, "255,190,90", 0.5 + 0.06 * Math.sin(t * 13));
            lichtvlek(w.c, lx, ly, 13 * s, "255,226,160", 1);
            lichtvlek(w.c, lx, ly, 6 * s, "255,255,240", 1);
          });
          sterren.forEach(([p, bij], i) => {
            const aan = 2.5 + bij * T, brand = fase(t, aan, aan + 0.5), rust = fase(t, T + 6, T + 8.6);
            w.duw(p, { licht: tussen(tussen(1, 0.35, fase(t, 0.3, 2)), 1.7 - rust * 0.7, brand), schaal: 1 + 0.45 * Math.sin(fase(t, aan, aan + 0.9) * Math.PI) + 0.12 * brand * (1 - rust) });
            if (w.eens(`p${i}`, aan)) w.vonk(p.x, p.y, { n: 16, kleur: GOUD, kracht: 55, leven: 0.9, maat: 2.4 });
          });
          if (w.eens("klaar", 2.7 + T)) w.tekst("MOOI!", px, py - 34 * s, 13, "#FFE9A8");
        },
      };
    },
  },
  slalom: {
    naam: "Slalomrace",
    nodig: "een lijn met drie hemellichamen",
    maak: (w) => {
      const keten = w.keten((P) => P.length >= 3);
      if (!keten) return null;
      const P = keten, { s } = w, eind = P.at(-1), wint = een([0, 1]);
      // Elk een eigen kant: de ene begint boven, de andere onder, en ze wisselen steeds.
      const baan = (kant) => [{ x: w.buiten(-1), y: P[0].y + kant * 26 }, ...P.map((p, i) => ({ x: p.x, y: p.y + (i === P.length - 1 ? kant * 16 : (i % 2 ? -1 : 1) * kant * (p.r + 16 * s)) }))];
      const banen = [baan(-1), baan(1)], T = klem(langs(P).som / 95, 6, 17);
      const tijden = banen.map((b, n) => {
        const m = langs(b), traag = n === wint ? 1 : 1.07;
        return b.map((p, i) => [1.6 + m.bij[i] * T * traag, p.x, p.y]);
      });
      const finish = tijden[wint].at(-1)[0];
      return {
        duur: finish + 7,
        teken: (t) => {
          w.zet(eind.x + 24 * s, eind.y - 12 * s, "vlag", { finish: true, schaal: 1.3 * fase(t, 0, 0.6) * (1 - fase(t, finish + 5.6, finish + 6.6)) });
          tijden.forEach((b, n) => {
            const na = b.at(-1), v = Math.max(0, t - na[0]);
            let [x, y, vx, vy] = vlucht(t, b);
            if (v) {
              const h = v * 1.9;
              [x, y, vx, vy] = v < 3.3 && n === wint ? [na[1] + Math.sin(h) * 46, na[2] - (1 - Math.cos(h)) * 34, Math.cos(h), -Math.sin(h)] : [na[1] + (n === wint ? (v - 3.3) ** 2 * 120 : v ** 2 * 26), na[2] + (n === wint ? -6 : 34), 1, 0];
            }
            const k = w.kijk(`k${n}`, vx);
            w.jager(x, y, n + 1, klem(vy / 90, -1, 1) * 0.9 + (v && n === wint ? v * 2 : 0), klem(Math.atan2(vy, Math.abs(vx) + 60), -0.7, 0.7) * Math.sign(k || 1), k);
          });
          P.slice(0, -1).forEach((p, i) => {
            const u = tijden[wint][i + 1][0];
            w.duw(p, { hoek: naschok(t, u, 0.14, 14), dy: naschok(t, u, 2, 14) });
          });
          if (w.eens("start", 0.7)) w.tekst("GO!", P[0].x, P[0].y - 44, 18, "#7FE0C4");
          if (w.eens("fin", finish)) {
            w.vonk(eind.x, eind.y - 20, { n: 40, kleur: BOTS, kracht: 100, leven: 1.8, maat: 3.4, hoekig: true });
            w.tekst(`NR ${wint + 1} WINT!`, eind.x, eind.y - 52 * s, 16, "#FFD27A");
          }
        },
      };
    },
  },
  pakketje: {
    naam: "Pakketje bezorgen",
    nodig: "een hele lijn van de zon tot een einde",
    maak: (w) => {
      const P = w.keten((q) => q[0].soort === "zon" && q.at(-1).soort === "satelliet");
      if (!P) return null;
      const { s } = w, e = P.at(-1), gat = e.vorm !== "supernova";
      // Net voor het einde stoppen.
      const v = P.at(-2), d = Math.hypot(e.x - v.x, e.y - v.y), stop = { x: e.x - ((e.x - v.x) / d) * Math.min(50, d * 0.6), y: e.y - ((e.y - v.y) / d) * Math.min(50, d * 0.6) };
      const pad = langs([...P.slice(0, -1), stop]), T = klem(pad.som / 75, 7, 22), aan = 3 + T;
      return {
        duur: aan + 9.5,
        teken: (t) => {
          const f = fase(t, 3, aan), [x, y, vx] = pad.op(glad(f) * 0.3 + f * 0.7), weg = Math.max(0, t - aan - 5.4);
          const px = (t < 2.4 ? tussen(w.buiten(-1), x, glad(t / 2.4)) : x) - weg ** 2 * 60, py = y - 24 * s - Math.abs(Math.sin(t * 4)) * 3 - weg * 16;
          const k = w.kijk("k", weg ? -1 : vx);
          w.zet(px, py, "scooter", { kant: k, zwaai: t > aan + 1.6 && t < aan + 3.4 });
          if (w.eens("pak", 2.6)) w.vonk(P[0].x, P[0].y, { n: 14, kleur: GOUD, kracht: 50, leven: 0.8 });
          const gooi = fase(t, aan + 0.6, aan + 1.7);
          if (t > 2.6 && gooi < 1) w.zet(tussen(px + k * 15 * s, e.x, gooi), tussen(py - 4 * s, e.y, gooi) - Math.sin(gooi * Math.PI) * 30, "pakje", { hoek: gooi * 7, schaal: 1 - gooi * (gat ? 0.8 : 0.2) });
          P.slice(0, -1).forEach((p, i) => {
            const u = 3 + pad.bij[i] * T;
            w.duw(p, { licht: 1 + 0.5 * Math.max(0, 1 - Math.abs(t - u) / 0.7) });
          });
          const erin = aan + 1.7;
          w.duw(e, { schaal: 1 + naschok(t, erin, 0.3, 12) + (gat ? naschok(t, erin + 1.6, 0.35, 16) : 0), licht: 1 + Math.exp(-Math.max(0, t - erin) * 1.6) * (t > erin ? 1 : 0) });
          if (w.eens("erin", erin)) w.vonk(e.x, e.y, gat ? { n: 14, kleur: ["#FFB27A", "#C9A6FF"], kracht: 40, leven: 0.7 } : { n: 50, kleur: BOTS, kracht: 100, leven: 1.8, maat: 3.4, hoekig: true });
          if (w.eens("roep", erin + (gat ? 1.6 : 0.3))) w.tekst(gat ? "HÉ!" : "DANK JE!", e.x, e.y - 32, gat ? 22 : 15, gat ? "#FF8A94" : "#FFD27A");
          if (gat && w.eens("oeps", erin + 2.3)) w.tekst("OEPS", px, py - 34 * s, 12, "#9FF3AE");
        },
      };
    },
  },
  vissen: {
    naam: "Vissen in de nevel",
    nodig: "een ster met een nevel in de buurt",
    maak: (w) => {
      const paren = w.nevels.flatMap((n) => w.sterren.filter((p) => Math.hypot(p.x - n.x, p.y - n.y) < 420 && Math.abs(p.x - n.x) > 50).map((p) => [p, n]));
      if (!paren.length) return null;
      const [p, n] = een(paren), { s } = w, k = Math.sign(n.x - p.x), Z = [p.x, p.y - 7], top = [p.x + k * 34 * s, p.y - 42 * s], haak = [n.x - k * 18, n.y + 6];
      return {
        duur: 27,
        teken: (t) => {
          const er = glad(fase(t, 0.4, 1.4)) * (1 - glad(fase(t, 25.6, 26.6)));
          // Inwerpen, wachten, beet, ophalen; twee keer.
          const worp = (t0) => glad(fase(t, t0, t0 + 1.3)) * (1 - glad(fase(t, t0 + 7.4, t0 + 9.2)));
          const f = Math.max(worp(2.4), worp(13)), ronde = t > 12.4 ? 1 : 0, t0 = ronde ? 13 : 2.4, beet = t > t0 + 5 && t < t0 + 7.4, vangst = t > t0 + 7.4 && t < t0 + 11.4;
          const los = [top[0] + k * 3, top[1] + 26 * s], h = [tussen(los[0], haak[0], f), tussen(los[1], haak[1], f) - Math.sin(f * Math.PI) * 30 + (beet ? Math.sin(t * 25) * 4 : 0)];
          const buig = beet ? 7 + Math.sin(t * 20) * 3 : 0, T = [top[0], top[1] + buig];
          w.c.globalAlpha = 0.92 * er;
          w.zet(...Z, "alien", { zit: true, kant: k, armen: 0.35, zwaai: ronde && vangst && f < 0.1 });
          buisje(w.c, "#A9743A", 2.2 * s, [p.x + k * 7 * s, p.y - 14 * s], [(p.x + T[0]) / 2 + k * 5, (p.y + T[1]) / 2 - 12 * s], T);
          w.c.strokeStyle = "rgba(230,240,255,.8)";
          w.c.lineWidth = 0.8;
          w.c.beginPath();
          w.c.moveTo(...T);
          w.c.quadraticCurveTo((T[0] + h[0]) / 2, Math.max(T[1], h[1]) + (beet ? 0 : 18 * f), ...h);
          w.c.stroke();
          if (vangst) w.zet(h[0], h[1] + 8 * s, ronde ? "sterretje" : "laars", { hoek: Math.sin(t * 5) * 0.3, maat: 1.6 });
          else bolrond(w.c, "#D8463C", h[0], h[1], 2.8 * s);
          w.c.globalAlpha = 0.92;
          w.duw(n, { licht: beet ? 1.25 : 1 });
          w.duw(p, { dy: beet ? Math.sin(t * 20) : 0 });
          if (beet && w.om("spat", 0.14)) w.vonk(...haak, { n: 2, kleur: ["#C9B8FF", "#fff"], kracht: 40, leven: 0.5, maat: 2.2 });
          for (const [u, q, kl] of [[7.6, "BEET!", "#FFD27A"], [11.8, "BAH, EEN LAARS", "#FF8A94"], [18.2, "BEET!", "#FFD27A"], [22.4, "JAAA!", "#FFE9A8"]]) if (w.eens(`q${u}`, u)) w.tekst(q, p.x, p.y - 58 * s, 13, kl);
          if (w.eens("ster", 22.4)) w.vonk(...h, { n: 24, kleur: GOUD, kracht: 65, leven: 1.2, maat: 2.4 });
        },
      };
    },
  },
  zonnebaden: {
    naam: "Zonnebaden",
    nodig: "de zon",
    maak: (w) => {
      const z = w.zon;
      if (!z) return null;
      const { s } = w, X = z.x + 52, Y = z.y + 62;
      return {
        duur: 23,
        teken: (t) => {
          const rood = fase(t, 6, 14.5), au = 15.2, weg = Math.max(0, t - au - 1), er = glad(fase(t, 0.4, 1.4)), stoel = er * (1 - fase(t, 20.4, 22.4));
          w.duw(z, { licht: 1 + 0.25 * fase(t, 3, 12) * (1 - fase(t, 17, 20)), schaal: 1 + 0.05 * Math.sin(t * 2) });
          w.c.globalAlpha = 0.92 * stoel;
          w.zet(X, Y, "stoel", {});
          w.c.globalAlpha = 0.92 * er;
          if (t < au) w.zet(X - 1 * s, Y - 1 * s, "alien", { zit: true, bril: true, rood, hoek: -0.55, armen: t > 8 ? 0.1 : 0.25 });
          else {
            const spring = Math.sin(fase(t, au, au + 1) * Math.PI) * 34 * s;
            w.zet(X + weg ** 2 * 70 + weg * 30, Y - 6 * s - spring - Math.abs(Math.sin(t * 12)) * (weg ? 7 : 0), "alien", { bril: true, rood: 1 - fase(t, 19, 22) * 0.4, armen: 1, hoek: weg ? 0.15 : 0 });
            if (w.om("stoom", 0.09)) w.vonk(X + weg ** 2 * 70 + weg * 30, Y - 24 * s, { n: 1, kleur: ["#DCE6F5"], kracht: 14, leven: 1.1, maat: 4, rook: true });
          }
          w.c.globalAlpha = 0.92;
          if (w.eens("ah", 3.2)) w.tekst("AAAH…", X, Y - 38 * s, 12, "#9FF3AE");
          if (rood > 0.5 && t < au && w.om("sis", 0.3)) w.vonk(X, Y - 18 * s, { n: 1, kleur: ["#DCE6F5"], kracht: 10, leven: 1.2, maat: 4, rook: true });
          if (w.eens("au", au)) w.tekst("AU! HEET!", X, Y - 50 * s, 16, "#FF9A3D");
        },
      };
    },
  },
  trinity: {
    naam: "Vrede: iedereen aanbidt haar",
    nodig: "",
    zeldzaam: true,
    // Trinity staat vast in de hoek van het scherm, dus dit tafereel ook.
    scherm: true,
    maak: (w) => {
      const { W, H } = w, s = w.s, T = w.trinity;
      if (!T) return null;
      const naar = (h, r) => [T.x + Math.cos(h) * r, T.y + Math.sin(h) * r];
      const ruim = Math.min(W * 0.5, H * 0.5, 230), n = W < 560 ? 5 : 8;
      // Een halve kring, aan de kant waar plek is.
      const kring = Array.from({ length: n }, (_, i) => {
        const h = tussen(Math.PI * 0.97, Math.PI * 1.56, i / (n - 1)), r = Math.max(105, ruim * (i % 2 ? 1 : 0.68)), [x, y] = naar(h, r);
        return { x: klem(x, 22, W - 22), y: klem(y, 40, H - 26), h, boos: i % 3 === 1 ? 1 : 0, laat: i === 2 ? 0.75 : 0, wie: i === n - 1 ? "astronaut" : "alien", van: [-60 - i * 26, H * (0.15 + 0.09 * i)] };
      });
      const zegen = 15;
      return {
        duur: 28,
        teken: (t) => {
          const gloed = glad(fase(t, 0, 3)) * (1 - glad(fase(t, 23, 27))), c = w.c;
          w.eigen(w.trinityEl, `brightness(${1 + gloed * 1.3}) sepia(${gloed * 0.6}) saturate(${1 + gloed})`);
          // Gouden stralen achter het sterrenbeeld, en een gloed om haar heen.
          w.achter(() => goudstralen(w, T, t, gloed));
          optellen(c, () => lichtvlek(c, T.x, T.y, 210, "255,206,120", 0.75 * gloed));
          if (gloed > 0.3 && w.om("stof", 0.08)) {
            const [x, y] = naar(Math.random() * 6.28, 30 + Math.random() * 60);
            w.vonk(x, y, { n: 1, kleur: GOUD, kracht: 14, leven: 1.6, maat: 2 });
          }
          // De erewacht: drie jagers met de Nachtvlinder erachter, hoog over iedereen heen.
          if (t > 8 && t < 22) {
            const f = (t - 8) / 13, y = Math.max(46, T.y - ruim - 70);
            w.vlinder(tussen(-190, W + 140, f), y + Math.sin(t) * 5, glad(fase(t, 10.5, 13)));
            [[84, 0], [60, -34], [60, 34]].forEach(([dx, dy], i) => w.jager(tussen(-190, W + 140, f) + dx * s, y + dy * s, i + 1, glad(fase(t, 13 + i * 0.25, 14.6 + i * 0.25)) * Math.PI * 2));
          }
          kring.forEach((q, i) => {
            const [x, y] = vlucht(t, [[1 + i * 0.25, ...q.van], [6 + i * 0.2, q.x, q.y], [21.5, q.x, q.y], [27 - i * 0.1, -80, q.van[1] - 40]]);
            // Samen buigen; nummer drie is steeds te laat.
            const ritme = Math.max(0, Math.sin(((t - 7.6 - q.laat) * Math.PI) / 1.9)), diep = t > 7.6 && t < zegen + 0.4 ? ritme : 0;
            const blij = t > zegen + 1 && t < 21.5, op = blij ? Math.abs(Math.sin(t * 5 + i)) * 10 * s : 0, kant = w.kijk(`k${i}`, t > 21.7 ? -1 : 1);
            if (q.wie === "astronaut") w.zet(x, y - op, "astronaut", { kabel: 0, kant, zwaai: blij || (t > 7 && t < zegen), hoek: diep * 0.9 });
            else w.zet(x, y - op, "alien", { kant, boos: q.boos * (1 - fase(t, zegen, zegen + 1.5)), armen: t > 6.6 && t < 22 ? 1 : 0.2, buig: diep * 1.25, zwaai: blij });
          });
          for (const [i, u] of [[0, 8.6], [1, 10.5], [2, 12.4]]) if (w.eens(`o${i}`, u)) w.tekst("OOOH TRINITY", kring[i].x + 30, kring[i].y - 44 * s, 12, "#FFE9A8");
          // Haar zegen: een gouden golf over de hele hemel, die elk hemellichaam even laat oplichten.
          const golf = (t - zegen) * 330;
          if (golf > 0 && golf < Math.hypot(W, H) + 200) w.goudgolf(T, golf, 1 - golf / (Math.hypot(W, H) + 200), t);
          if (w.eens("zegen", zegen)) w.vonk(T.x, T.y, { n: 80, kleur: GOUD, kracht: 190, leven: 2.6, maat: 3 });
          if (golf > 0) for (const p of w.lichamen) {
            const v = (golf - Math.hypot(p.sx - T.x, p.sy - T.y)) / 330;
            const l = v > 0 ? Math.min(1, v * 5) * Math.exp(-v * 0.9) : 0;
            w.duw(p, { licht: 1 + l * 1.1, schaal: 1 + l * 0.18 });
            if (w.eens(`l${p.id}`, zegen + Math.hypot(p.sx - T.x, p.sy - T.y) / 330)) w.vonk(p.sx, p.sy, { n: 5, kleur: GOUD, kracht: 34, leven: 1.2, maat: 2.2 });
          }
        },
      };
    },
  },
};
// ---- Oorlog. Zes aanleidingen, één motor: ruzie, escalatie, chaos, stilte, en dan een golf van energie die opruimt.
// Hoe dat afloopt, is elke keer anders. Het beeld flitst nergens snel, voor wie daar niet tegen kan.

TEKEN.kanon = (c, t, a = {}) => {
  c.save();
  c.translate(0, -5);
  c.rotate(a.richt ?? -0.8);
  romp(c, "#8794B2", "M-4 -3.8 L15 -2.7 L15 2.7 L-4 3.8Z", 6, 5, 0);
  romp(c, "#B7C3DA", "M12 -3.9 L18.4 -3.9 L18.4 3.9 L12 3.9Z", 5, 15, 0);
  rond(c, "#0A0E1C", 18.4, 0, 0.9, 2.5);
  for (const x of [2, 7]) streep(c, "rgba(10,14,34,.5)", 0.7, [x, -3.2], [x, 3.2]);
  c.restore();
  bolrond(c, "#56627F", 0, 0, 9.4, 8);
  romp(c, "#3A4562", "M-10 3.4 L-9 1 L9 1 L10 3.4Z", 6, 0, 2);
  straks(c, (c) => lampje(c, 0, -3, 1.4, "255,80,90", 0.6 + 0.4 * Math.sin(t * 4)));
};
TEKEN.wittevlag = (c, t) => {
  buisje(c, "#A9743A", 1.7, [0, 6], [0, -20]);
  for (let i = 0; i < 12; i++) {
    const g = Math.sin(t * 6 - i * 0.62) * i * 0.2, l = 0.5 + 0.5 * Math.cos(t * 6 - i * 0.62);
    c.fillStyle = `rgb(${mengrgb([150, 162, 196], [255, 255, 255], l).join()})`;
    c.fillRect(i * 1.35, -20 + g, 1.6, 10);
  }
};
TEKEN.robot = (c, t, a = {}) => {
  TEKEN.satelliet(c, t);
  const b = a.boos || 0;
  if (b < 0.05) return;
  // Een rood oog en twee tangen: de satelliet doet niet meer wat hij moet.
  for (const k of [-1, 1]) {
    const h = [k * (8.6 + Math.sin(t * 7) * 1.6), 14 * b + 2];
    buisje(c, "#AEBAD4", 1.9, [k * 4, 7], h);
    buisje(c, "#D5DDEE", 1.3, h, [k * 9.6, 17.4 * b + 2]);
    buisje(c, "#D5DDEE", 1.3, h, [k * 5, 16.6 * b + 2]);
  }
  bolrond(c, "#3A4562", 0, 0, 5.6 * b);
  rond(c, "#12060C", 0, 0, 4.2 * b);
  straks(c, (c) => {
    const x = Math.sin(t * 2.2) * 1.8;
    lichtvlek(c, x, 0, 15, "255,50,60", 0.75 * b);
    lampje(c, x, 0, 1.9 * b, "255,60,66", b);
  });
};
const OORLOGKREET = ["AANVAL!", "VUUR!", "HELP!", "WIE SCHOOT ER?", "MIJN SCHIP!", "NIET OP MIJ!", "VERKEERDE PLANEET!", "MAMA!", "NOG EEN KEER!", "WEGWEZEN!"];
// Wanneer alles stilvalt, en wanneer de golf komt. Dat hangt af van hoe de oorlog verloopt.
const OT = { stil: 44, golf: 47.4 };
// Hoe een oorlog verloopt. chaos: iedereen tegen iedereen. kampen: na een tijdje kiest iedereen een kant. slag: twee kampen,
// elk met een moederschip. fasen: vanaf wanneer de eskaders wat doen. De rest zijn tijden van wat er onderweg gebeurt.
const OORLOGSTIJL = {
  chaos: { stil: 44, koffie: 25.5 },
  kampen: { stil: 60, kies: 10.5, koffie: 32, duel: 24, fasen: [[10.5, "opstellen"], [19, "aanval"], [22.2, "gevecht"], [43, "opstellen"], [47.6, "aanval"], [50.8, "gevecht"]] },
  slag: { stil: 72.4, kies: 10.5, moeders: 13.6, eten: 37, bel: 54, duwen: 65, fasen: [[10.5, "opstellen"], [23.6, "aanval"], [26.8, "gevecht"], [37, "eten"], [47, "opstellen"], [50.6, "aanval"], [53.8, "gevecht"]] },
};
const KOFFIE = 6.6;
const KAMPKLEUR = [{ kl: "#7CD8FF", rgb: "96,190,255" }, { kl: "#FF6A4E", rgb: "255,92,60" }];
const KAMPTROEP = [["jager", "jager", "vlinder", "jager", "wacht", "jager", "astronaut"], ["stekel", "stekel", "scooter", "stekel", "ufo", "stekel", "scooter"]];
const KAMPKREET = ["ACHTER JE!", "IK DEK JE!", "HOU FORMATIE!", "WIE HEEFT DE KAART?", "WELK TEAM WAS IK?", "MAG IK RUILEN?", "IK HOOR BIJ JOU!", "BLIJF BIJ ELKAAR!", "WAAR IS IEDEREEN?", "DE ANDERE KANT OP!"];

const vert = (x) => V(x);
// ---- hoe een oorlog afloopt. Niemand knielt: de energie van Trinity ruimt op, en elke keer anders.

TEKEN.popcorn = (c, t, a = {}) => {
  // Een ontplofte korrel: witte bollen, met boterkleurige kiertjes en het bruine velletje er nog aan.
  const z = a.zaad || 0, n = 6;
  bolrond(c, "#C98A3C", 0, 2, 7, 6);
  for (let i = 0; i < n; i++) {
    const h = (i / n) * TAU + husselen(z, i) * 0.7, r = 7 + husselen(z, i + 9) * 3.4;
    bolrond(c, i % 3 ? "#FFF4D2" : "#FFE6A6", Math.cos(h) * r, Math.sin(h) * r * 0.92, 6.6 + husselen(z, i + 20) * 2.6);
  }
  bolrond(c, "#FFF9E6", 0, -1, 8.2);
  for (const [x, y] of [[-4, 4], [5, 1], [0, -7]]) rond(c, "rgba(214,150,60,.45)", x, y, 1.7, 1.1, x);
};
TEKEN.badeend = (c, t, a = {}) => {
  const kl = a.kleur || "#FFD02E", dob = Math.sin(t * 4) * 0.06;
  c.rotate(dob);
  romp(c, kl, "M-17 3 Q-20 -6 -14 -6 Q-9 -2 2 -3 Q14 -4 15 4 Q15 13 0 13.4 Q-14 13.6 -17 3Z", 16, -1, 4, false);
  bolrond(c, kl, 9, -9, 8.6, 8.2);
  romp(c, "#FF8A1E", "M16 -10 Q24 -10.6 24.4 -7.4 Q22 -4.6 15.6 -5.4Z", 5, 19, -8, false);
  streep(c, "rgba(120,50,0,.6)", 0.7, [16.4, -7.6], [23.4, -7.4]);
  oog(c, 11.4, -11, 2.3, "#1C1C2A", t % 3.3 > 0.12 ? 1 : 0);
  romp(c, tinten(kl).b, "M-9 1 Q-2 -2.4 5 2 Q3 9.6 -4 9 Q-9.4 7.6 -9 1Z", 8, -2, 4, false);
  rond(c, "rgba(255,255,255,.7)", 5.6, -14, 2.2, 1.3, -0.5);
  rond(c, "rgba(255,255,255,.45)", -12, -1.4, 3, 1.2, 0.5);
};
// De achterkant van een decorstuk: karton, een lat en een sticker.
TEKEN.karton = (c) => {
  romp(c, "#B98852", "M-20 -17 L18 -19 L21 13 L-18 16Z", 24, 0, 0, false);
  for (let i = 0; i < 9; i++) streep(c, "rgba(90,56,24,.22)", 0.7, [-19 + i * 4.6, -17], [-17.4 + i * 4.6, 15]);
  streep(c, "rgba(70,40,14,.55)", 0.9, [-20, -17], [18, -19], [21, 13], [-18, 16], [-20, -17]);
  buisje(c, "#D9B078", 3, [2, -17], [1, 22]);
  buisje(c, "#D9B078", 2.4, [1, 2], [13, 21]);
  veeg(c, "rgba(236,228,206,.85)", "M-17 -12 L-5 -13 L-4.6 -8.6 L-16.6 -7.6Z");
  for (const [x, y, k] of [[-11, 4, 1], [-6, 4, 1]]) streep(c, "#4A2E14", 1.3, [x, y + 6], [x, y - 2]), streep(c, "#4A2E14", 1.3, [x - 2.2, y + 0.6], [x, y - 2.2], [x + 2.2 * k, y + 0.6]);
};
TEKEN.ijspegel = (c) => {
  const g = c.createLinearGradient(-14, -3, 12, 4);
  for (const [o, k] of [[0, "rgba(150,205,255,.5)"], [0.5, "rgba(226,246,255,.92)"], [1, "#FFFFFF"]]) g.addColorStop(o, k);
  veeg(c, g, "M15 0 L-8 -3.6 L-13 -1 L-10 3.4Z");
  streep(c, "rgba(255,255,255,.95)", 0.7, [-9, -2], [12, -0.3]);
};
// Een blok ijs om iets heen, met barstjes en ijspegels eronder. dooi: 0 = keihard, 1 = gesmolten.
function ijsblok(c, r, z, dooi = 0) {
  const n = 9, P = Array.from({ length: n }, (_, i) => {
    const h = (i / n) * TAU + (husselen(z, i) - 0.5) * 0.4, q = r * (1.02 + husselen(z, i + 30) * 0.26) * (1 - dooi * 0.25);
    return [Math.cos(h) * q * 1.12, Math.sin(h) * q];
  }), pad2 = () => {
    c.beginPath();
    P.forEach(([x, y], i) => c[i ? "lineTo" : "moveTo"](x, y));
    c.closePath();
  };
  c.save();
  c.globalAlpha *= 1 - dooi;
  // De pegels.
  for (let i = 0; i < 6; i++) {
    const x = tussen(-r * 0.8, r * 0.8, (i + 0.5) / 6), y = r * (0.94 - Math.abs(x / r) ** 2 * 0.36), l = r * (0.25 + husselen(z, i + 50) * 0.42), g = c.createLinearGradient(0, y, 0, y + l);
    g.addColorStop(0, "rgba(190,230,255,.85)");
    g.addColorStop(1, "rgba(255,255,255,.95)");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(x - r * 0.1, y - r * 0.1);
    c.lineTo(x + r * 0.1, y - r * 0.1);
    c.lineTo(x + r * 0.01, y + l);
    c.fill();
  }
  const g = c.createRadialGradient(LICHT.x * r * 0.5, LICHT.y * r * 0.5, r * 0.1, 0, 0, r * 1.3);
  for (const [o, k] of [[0, "rgba(255,255,255,.5)"], [0.35, "rgba(170,220,255,.26)"], [0.8, "rgba(110,180,245,.4)"], [1, "rgba(214,240,255,.8)"]]) g.addColorStop(o, k);
  pad2();
  c.fillStyle = g;
  c.fill();
  // Vlakken en barstjes.
  const M = [(husselen(z, 1) - 0.5) * r * 0.5, (husselen(z, 2) - 0.5) * r * 0.5];
  c.lineJoin = "round";
  for (let i = 0; i < n; i += 2) {
    c.beginPath();
    c.moveTo(...P[i]);
    c.lineTo(...P[(i + 1) % n]);
    c.lineTo(...M);
    c.fillStyle = `rgba(255,255,255,${0.05 + husselen(z, i + 70) * 0.16})`;
    c.fill();
  }
  c.strokeStyle = "rgba(240,250,255,.85)";
  c.lineWidth = r * 0.045;
  pad2();
  c.stroke();
  c.strokeStyle = "rgba(255,255,255,.4)";
  c.lineWidth = r * 0.02;
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    c.moveTo(...M);
    c.lineTo(M[0] + Math.cos(i * 1.9 + z) * r * 0.42, M[1] + Math.sin(i * 1.9 + z) * r * 0.4);
    c.lineTo(M[0] + Math.cos(i * 1.9 + z + 0.35) * r * 0.75, M[1] + Math.sin(i * 1.9 + z + 0.35) * r * 0.72);
    c.stroke();
  }
  streep(c, "rgba(255,255,255,.95)", r * 0.09, [-r * 0.62, -r * 0.34], [-r * 0.4, -r * 0.62], [-r * 0.12, -r * 0.76]);
  c.restore();
}
// De schepen uit de oorlogen. rol: hoe schuin ze in de bocht hangen.
TEKEN.jager = (c, t, a = {}) => teken3d(c, KOMEETJAGER, a.rol || 0, 0.2, -0.62);
TEKEN.stekel = (c, t, a = {}) => teken3d(c, STEKELAAR, a.rol || 0, 0.2, -0.62);
TEKEN.vlinder = (c) => teken3d(c, nachtvlinder(0.3), 0, 0.28, 0.42);
TEKEN.moeder0 = (c) => teken3d(c, moederkomeet(), 0, 0.2, -0.5);
TEKEN.moeder1 = (c) => teken3d(c, moederkreeft(), 0, 0.2, -0.5);
Object.assign(FIGUURMAAT, { jager: 32, stekel: 36, vlinder: 74, moeder0: 116, moeder1: 122, badeend: 34 });
// Een beker koffie, met een oor.
TEKEN.mok = (c) => {
  c.strokeStyle = "#DCE5F4";
  c.lineWidth = 1.5;
  c.beginPath();
  c.arc(4.6, 0.4, 2.5, -1.3, 1.5);
  c.stroke();
  romp(c, "#F2F6FC", "M-4.4 -4.4 L4.4 -4.4 L3.8 4.4 Q0 5.6 -3.8 4.4Z", 5, 0, 0, false);
  rond(c, "#4A2A16", 0, -4.3, 3.8, 1.1);
};
FIGUURMAAT.mok = 10;
// Hoe groot een figuur ongeveer is, voor het ijs en de ballon eromheen.
const DIKTE = { scooter: 24, alien: 24, jager: 26, stekel: 26, ufo: 30, vlinder: 48, wacht: 32, satelliet: 28, robot: 28, inktvis: 24, astronaut: 24, moeder0: 62, moeder1: 66 };
let _laatsteEinde = null;
// Iets wat niet meer beweegt, hoeft maar één keer getekend te worden. Daarna is het een plaatje dat meedrijft.
function invriezen(w, x, y, r, doe) {
  const z = Math.min(2, w.dpr), n = Math.min(900, Math.ceil(r * 2 * z)), [k, c] = doekje(n, n), was = w.c;
  c.setTransform(n / (r * 2), 0, 0, n / (r * 2), n / 2 - (x * n) / (r * 2), n / 2 - (y * n) / (r * 2));
  w.c = c;
  doe(c);
  w.c = was;
  return (X, Y, hoek = 0) => {
    const d = w.c;
    d.save();
    d.translate(X, Y);
    d.rotate(hoek);
    d.drawImage(k, -r, -r, r * 2, r * 2);
    d.restore();
  };
}

// Elk einde: { woord, golf: hoe lang de golf erover doet, kleur, tot: hoe lang het duurt, raak, schip, kogel, ... }.
const OORLOGSEINDE = {
  // Alles wordt weggeblazen. Eentje klapt tegen het glas.
  supernova: (O) => {
    const { w, W, H, s, T } = O;
    let glas = null, schoen = null;
    const hoek = (x, y) => Math.atan2(y - T.y, x - T.x);
    return {
      woord: "GENOEG.", golf: 1.25, kleur: ["150,200,255", "190,225,255", "255,236,190", "255,255,255"], tot: 12.5, flits: 0.9, adem: true,
      raak(a) {
        a.e = { h: hoek(a.x, a.y) + (Math.random() - 0.5) * 0.5, v: 420 + Math.random() * 420, w: (Math.random() < 0.5 ? -1 : 1) * (5 + Math.random() * 8), z: Math.random() < 0.3 ? 1 : -1 };
        if (!glas && ["scooter", "alien"].includes(a.wat) && !a.maat) glas = a;
        // De een vliegt in de lucht, de ander vliegt weg.
        else if (["jager", "stekel", "ufo", "satelliet", "robot", "wacht"].includes(a.wat) && a.u < 0.55) (a.op = true), O.knal(a.x, a.y, 42), w.vonk(a.x, a.y, { n: 16, kleur: ["#AEBAD4", "#5B6785", "#FFD27A"], kracht: 260, leven: 1.4, maat: 4, hoekig: true });
        else if (a.u < 0.8) O.roep(een(["AAAAAH!", "WOOOOO!", "MIJN HOEDJE!", "TOT ZIENS!"]), a.x, a.y - 20, 14, "#FFE9A8");
      },
      schip(a, t, u) {
        const { h, v, w: tol, z } = a.e;
        if (a === glas) {
          // Recht op je af. En dan zit er glas tussen.
          const P = [W * 0.4, H * 0.4], f = Math.min(1, u / 0.8), nat = u - 0.8, m = Math.min(W, H) / 210 / s;
          if (f < 1) return w.zet(tussen(a.van[0], P[0], f), tussen(a.van[1], P[1], f), "alien", { boos: 0, armen: 1, hoek: u * 9, schaal: tussen(1, m, f ** 3) });
          if (w.eens("plets", 0)) O.roep("PLETS!", P[0], P[1] - 90 * m * s * 0.4, 34, "#FFFFFF");
          if (w.eens("piep", OT.golf + 3.4)) O.roep("PIEEEEEP", P[0] + 40, P[1] - 30, 20, "#BDE9FF");
          const y = P[1] + Math.max(0, nat - 1) ** 1.7 * 34 + Math.max(0, nat - 4.4) ** 2 * 260, c = w.c;
          if (y > H + 40 * m * s) return void (a.op = true);
          // Een veeg op het glas.
          const g = c.createLinearGradient(0, P[1] - 20, 0, y);
          g.addColorStop(0, "rgba(180,240,200,0)");
          g.addColorStop(1, "rgba(180,240,200,.16)");
          c.fillStyle = g;
          c.fillRect(P[0] - 11 * m * s, P[1] - 20, 22 * m * s, y - P[1] + 20);
          return w.zet(P[0] + Math.sin(nat * 26) * 5 * Math.exp(-nat * 5), y, "alien", { boos: 0, armen: 0.55, t: 0.06, hoek: 0.12 + Math.max(0, nat - 1) * 0.03, schaal: m * (1 + 0.16 * Math.exp(-nat * 7)) });
        }
        const d = 60 * u + v * u ** 1.8, x = a.van[0] + Math.cos(h) * d, y = a.van[1] + Math.sin(h) * d, k = z > 0 ? 1 + u * 1.5 : Math.max(0.04, 1 - u * 0.4);
        if (k < 0.06 || x < -160 * k || x > W + 160 * k || y < -160 * k || y > H + 160 * k) return void (a.op = true);
        if (w.om(`s${a.id}`, 0.05)) w.vonk(x, y, { n: 1, kleur: ["#BDE9FF", "#FFE9A8", "#FFFFFF"], kracht: 16, leven: 0.7, maat: 2 });
        O.teken(a, x, y, { hoek: a.rol0 + tol * u, schaal: (a.maat ?? 1) * k, armen: 1, t });
      },
      kogel: (k, u) => ((k.x += Math.cos(hoek(k.x, k.y)) * O.dt * 900 * u), (k.y += Math.sin(hoek(k.x, k.y)) * O.dt * 900 * u), u < 2),
      lijf(l, u) {
        const h = hoek(l.p.sx, l.p.sy), a = 58 * Math.exp(-u * 2.3) * Math.cos(u * 7.5);
        return { dx: Math.cos(h) * a, dy: Math.sin(h) * a, sx: 1 + 0.28 * Math.exp(-u * 3) };
      },
      slot(t, u) {
        // Stilte. Er tolt nog een schoen voorbij.
        if (u < 5.6 || u > 12.4) return;
        const r = H * 0.27, x = W * 0.5, sx = tussen(-40, x, glad(fase(u, 5.6, 8.4))), sy = r + Math.sin(u * 1.4) * 6, weg = u > 10.4 ? (u - 10.4) ** 2 * 900 : 0;
        const ax = tussen(-90, x - 26 * s, glad(fase(u, 7, 9))), op = u < 9 ? Math.abs(Math.sin(u * 9)) * 9 * s : 0;
        schoen = u > 9 ? [ax + 15 * s, r - 6 * s] : [sx, sy];
        w.zet(schoen[0] - weg, schoen[1] - weg * 0.3, "laars", { hoek: u > 9 ? 0 : u * 2.2 });
        if (u > 6.9) w.zet(ax - weg, r + 14 * s - op - weg * 0.3, "alien", { armen: u > 8.8 ? 0.4 : 0.2, kant: 1, hoek: weg ? -(u - 10.4) * 14 : 0 });
        if (w.eens("schoen", OT.golf + 7.4)) O.roep("O! MIJN SCHOEN.", ax + 60, r - 40 * s, 14, "#9FF3AE");
        if (w.eens("fijn", OT.golf + 9.2)) O.roep("DANK U WEL HO—", ax + 10, r - 44 * s, 14, "#9FF3AE");
        if (w.eens("nog", OT.golf + 10.4)) O.roep("NIET WEEEEER", ax - 30, r - 30, 18, "#FFE9A8");
      },
      golven: (u) => [[u, 1.25, 1], [u - 9.75, 0.9, 0.5]],
    };
  },
  // Alles bevriest: schepen, kogels, en ook de explosies. En dan drijft het langzaam weg.
  ijs: (O) => {
    const { w, W, H, s, T } = O, zon = O.lijven.find((l) => l.p.soort === "zon" && !l.p.maan);
    let dooier = null, gekozen = false, pegel = null;
    const brokken = [];
    const drijf = (a, x, y) => {
      const h = Math.atan2(y - H * 0.42, x - W * 0.5) + (Math.random() - 0.5) * 0.5;
      return { h, w: (Math.random() - 0.5) * 0.6, z: Math.floor(Math.random() * 900) };
    };
    const ver = (u) => 7 * u + Math.max(0, u - 2.2) ** 2 * 13;
    return {
      woord: "EVEN AFKOELEN.", golf: 2.4, kleur: ["70,150,255", "130,205,255", "200,236,255", "255,255,255"], tot: 12, houd: true,
      raak(a) {
        a.e = drijf(a, a.x, a.y);
        w.vonk(a.x, a.y, { n: 14, kleur: ["#FFFFFF", "#BDE9FF", "#8FD3FF"], kracht: 70, leven: 0.9, maat: 2.6, hoekig: true });
        if (a.u < 0.3) O.roep(een(["KRAK", "KRRRK", "TSJAK"]), a.x, a.y - 26, 13, "#D8F2FF");
      },
      schip(a, t, u) {
        const d = ver(u), e = a.e, r = (DIKTE[a.wat] || 24) * (a.maat ?? 1);
        if (!gekozen && zon && u > 1.5) {
          // Wie het dichtst bij de zon hangt, ontdooit. De zon is heet.
          gekozen = true;
          dooier = O.schepen.filter((q) => q.e && ["scooter", "alien", "astronaut"].includes(q.wat) && !q.maat).sort((p, q) => Math.hypot(p.x - zon.p.sx, p.y - zon.p.sy) - Math.hypot(q.x - zon.p.sx, q.y - zon.p.sy))[0] || null;
        }
        const los = a === dooier ? fase(u, 3, 4.4) : 0, nies = a === dooier ? Math.max(0, u - 6.3) : 0;
        const x = a.van[0] + Math.cos(e.h) * d * (los ? 0.25 : 1) - nies ** 1.6 * 700, y = a.van[1] + Math.sin(e.h) * d * (los ? 0.25 : 1) - nies * 60;
        if (Math.hypot(x - W / 2, y - H / 2) > Math.hypot(W, H) * 0.5 + 130 * (a.maat ?? 1)) return void (a.op = true);
        const hoek = e.w * u - nies * 11, ijs = (c, X, Y, h) => {
          c.save();
          c.translate(X, Y);
          c.rotate(h);
          c.scale(s, s);
          ijsblok(c, r, e.z, los);
          c.restore();
        };
        if (!los) {
          e.stil ||= invriezen(w, x, y, r * s * 1.9, (c) => (O.teken(a, x, y, { hoek: a.rol0, schaal: a.maat ?? 1, t: OT.stil }), ijs(c, x, y, a.rol0)));
          e.stil(x, y, hoek);
        } else {
          O.teken(a, x, y, { hoek: a.rol0 + hoek, schaal: a.maat ?? 1, t, zwaai: los === 1 && u < 6 });
          if (los < 1) ijs(w.c, x, y, a.rol0 + hoek);
        }
        if (los && los < 1 && w.om("drup", 0.08)) w.vonk(x + (Math.random() - 0.5) * r, y + r * 0.7, { n: 1, kleur: ["#8FD3FF", "#D8F2FF"], kracht: 14, leven: 0.8, maat: 2.4 });
        if (a === dooier) for (const [q, tekst, m] of [[4.5, "HÈ HÈ. VRIJ!", 15], [5.5, "HA… HAA…", 14], [6.3, "TSJOEEEE!", 26]]) if (w.eens(`d${q}`, a.heel + q)) O.roep(tekst, x, y - 38 * s, m, "#9FF3AE");
      },
      kogel(k, u) {
        k.e ||= drijf(k, k.x, k.y);
        k.x += Math.cos(k.e.h) * O.dt * (7 + Math.max(0, u - 2.2) * 26), k.y += Math.sin(k.e.h) * O.dt * (7 + Math.max(0, u - 2.2) * 26);
        pegel ||= invriezen(w, 0, 0, 18 * s, (c) => (c.scale(s, s), TEKEN.ijspegel(c)));
        pegel(k.x, k.y, Math.atan2(k.vy, k.vx) + k.e.w * u);
        return u < 11;
      },
      // Een explosie van ijs: het vuur staat stil in een grote brok.
      knal(v, t) {
        const e = { ...drijf(v, v.x, v.y), t, x: v.x, y: v.y }, r = (30 + v.S * 40) * s;
        e.beeld = invriezen(w, v.x, v.y, r * 1.9, (c) => {
          w._knal(v);
          c.translate(v.x, v.y);
          ijsblok(c, r, e.z);
        });
        brokken.push(e);
        return false;
      },
      lijf(l, u) {
        const bibber = u < 7.4 ? Math.sin(u * 60 + l.p.sx) * 1.1 * fase(u, 0, 0.5) * (1 - fase(u, 6.6, 7.4)) : 0;
        return { dx: bibber, licht: 1 + 0.25 * fase(u, 0, 0.4) * (1 - fase(u, 6.6, 7.4)) };
      },
      // Sneeuw op je planeten. Na een tijdje schudden ze die eraf.
      over(l, u, x, y, r) {
        if (l.p.soort !== "planeet") return;
        const f = fase(u, 0.1, 0.9) * (1 - fase(u, 7.3, 7.5)), c = w.c;
        if (u > 7.4 && w.eens(`af${l.p.id}`, 0)) w.vonk(x, y - r, { n: 22, kleur: ["#FFFFFF", "#DCEBFF"], kracht: 90, leven: 1.1, maat: 3 });
        if (!f) return;
        c.save();
        c.beginPath();
        c.arc(x, y, r * 1.03, 0, TAU);
        c.clip();
        for (let i = 0; i < 9; i++) {
          const k = (i / 8 - 0.5) * 2;
          bolrond(c, "#EAF3FF", x + k * r * 0.95, y - r * (1.5 - f * 0.66) + k * k * r * 0.62, r * (0.36 + husselen(i, 5) * 0.12), r * 0.3);
        }
        c.restore();
      },
      slot(t, u) {
        for (const e of brokken) {
          const q = t - e.t, d = ver(q);
          if (q < 11) e.beeld(e.x + Math.cos(e.h) * d, e.y + Math.sin(e.h) * d, e.w * q * 0.6);
        }
        const L = O.schepen.filter((a) => a.heel != null && !a.op && a !== dooier && ["scooter", "alien", "astronaut", "inktvis"].includes(a.wat) && a.x > 40 && a.x < W - 40);
        for (const [q, i, tekst] of [[2.6, 0, "KOUD HÈ?"], [3.8, 1, "MMMPF."], [5, 2, "MIJN NEUS JEUKT."]]) if (L[i] && w.eens(`k${q}`, OT.golf + q)) O.roep(tekst, L[i].van[0], L[i].van[1] - 40 * s, 13, "#D8F2FF");
        // Langzaam dwarrelt er wat sneeuw.
        if (u < 8 && w.om("sneeuw", 0.05)) w.vonken.push({ x: Math.random() * W, y: -6, vx: (Math.random() - 0.5) * 20, vy: 34 + Math.random() * 40, t: 0, leven: 6, maat: 1.4 + Math.random() * 1.8, kleur: "#FFFFFF" });
        if (u > 9.4 && w.eens("brr", 0) && O.planeten[0]) O.roep("BRRR.", ...O.plek(O.planeten[0]), 15, "#D8F2FF");
      },
      T,
    };
  },
  // Ze zwellen op, trillen, en ontploffen een voor een. Tot popcorn.
  popcorn: (O) => {
    const { w, W, H, s } = O;
    return {
      woord: "WIE HEEFT ER TREK?", golf: 1.9, kleur: ["255,110,30", "255,160,60", "255,214,130", "255,250,220"], tot: 12.5,
      raak(a) {
        a.e = { pop: 0.7 + a.u * 3.4, vx: (Math.random() - 0.5) * 190, vy: -230 - Math.random() * 150, w: (Math.random() - 0.5) * 9, z: Math.floor(a.u * 900) };
      },
      schip(a, t, u) {
        const e = a.e, m = a.maat ?? 1, f = u / e.pop;
        if (f < 1) {
          const j = f ** 2 * 3.4;
          O.teken(a, a.van[0] + (Math.random() - 0.5) * j, a.van[1] + (Math.random() - 0.5) * j, { hoek: a.rol0 * (1 - f), schaal: m * (1 + f ** 2 * 0.6), t });
          return optellen(w.c, () => lichtvlek(w.c, ...a.van, 46 * s * m, "255,120,40", 0.55 * f ** 2));
        }
        const v = u - e.pop, x = a.van[0] + e.vx * v, y = a.van[1] + e.vy * v + 190 * v * v;
        if (w.eens(`pop${a.id}`, 0)) {
          O.roep(een(["POP!", "PLOP!", "PAF!", "POP."]), x, y - 18, 17 + m * 4, "#FFF4D2");
          w.vonk(x, y, { n: 14, kleur: ["#FFF4D2", "#FFD27A", "#C98A3C"], kracht: 150, leven: 0.7, maat: 2.4 });
        }
        if (y > H + 60 * m) return void (a.op = true);
        w.zet(x, y, "popcorn", { zaad: e.z, hoek: e.w * v, schaal: m * 1.25 * (1 + 0.6 * Math.exp(-v * 9)), maat: 24 });
      },
      kogel(k, u) {
        k.e ||= { n: 0.3 + Math.random() * 3, vx: (Math.random() - 0.5) * 120, vy: -120 - Math.random() * 90 };
        if (u < k.e.n) return w.schicht(k.x, k.y, Math.atan2(k.vy, k.vx), 1 + u * 0.3, k.kleur), true;
        const v = u - k.e.n;
        w.zet(k.x + k.e.vx * v, k.y + k.e.vy * v + 170 * v * v, "popcorn", { hoek: v * 7, schaal: 0.42, maat: 24, zaad: Math.floor(k.vx) & 255 });
        return k.y + k.e.vy * v + 170 * v * v < H + 20;
      },
      slot(t, u) {
        // Er zit iemand te kijken. Al de hele tijd.
        if (u < 4.2 || u > 12.3) return;
        const x = tussen(W + 80, W * (O.klein ? 0.5 : 0.36), glad(fase(u, 4.2, 5.8))) - Math.max(0, u - 10.6) ** 2 * 260, y = H * 0.56 + Math.sin(u * 2) * 3, m = 1.35, hap = Math.max(0, Math.sin(u * 5.2));
        w.zet(x, y + 9 * s * m, "stoel", { schaal: m });
        w.zet(x - 1, y, "alien", { zit: true, bril: true, armen: 0.3 + hap * 0.35, schaal: m, kant: 1 });
        for (let i = 0; i < 5; i++) w.zet(x + (15 + (i % 3) * 5) * s, y + (6 - Math.floor(i / 3) * 5) * s, "popcorn", { schaal: 0.3, maat: 24, zaad: i });
        for (const [q, tekst] of [[6.4, "LEKKERE FILM."], [8.2, "DEEL ÉÉN WAS BETER."], [10, "EN ER MIST ZOUT."]]) if (w.eens(`f${q}`, OT.golf + q)) O.roep(tekst, x + 10, y - 50 * s, 14, "#9FF3AE");
      },
    };
  },
  // Opgeblazen tot ballonnen. En dan loopt er een leeg.
  ballon: (O) => {
    const { w, W, H, s } = O;
    let laatste = null;
    const bol = (x, y, r, a = 1) => {
      const c = w.c, g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r);
      for (const [o, k] of [[0, `rgba(255,255,255,${0.75 * a})`], [0.22, `rgba(255,200,235,${0.2 * a})`], [0.8, `rgba(255,140,210,${0.2 * a})`], [1, `rgba(255,214,240,${0.8 * a})`]]) g.addColorStop(o, k);
      rond(c, g, x, y, r);
      romp(c, "#FF8AC8", `M${x - r * 0.1} ${y + r * 1.12} L${x} ${y + r * 0.98} L${x + r * 0.1} ${y + r * 1.12}Z`, r * 0.1, x, y + r, false);
    };
    return {
      woord: "HIER KAN NOG LUCHT BIJ.", golf: 1.9, kleur: ["255,90,190", "255,150,220", "255,210,240", "255,255,255"], tot: 13,
      raak(a) {
        a.e = { los: 1.5 + a.u * 3.2, h: Math.random() * TAU, k: Math.random() < 0.5 ? -1 : 1, z: Math.random() * 9 };
        if (!laatste && ["scooter", "alien", "inktvis"].includes(a.wat) && !a.maat) (laatste = a), (a.e.los = 9.1);
      },
      schip(a, t, u) {
        const e = a.e, m = a.maat ?? 1, vol = glad(fase(u, 0, 1.1)), groot = a === laatste ? tussen(1.7, 3.6, glad(fase(u, 2, 6))) : 1.7, r = (DIKTE[a.wat] || 24) * s * m;
        if (u < e.los) {
          const naar = a === laatste ? glad(fase(u, 1.5, 5)) : 0, x = tussen(a.van[0], W * 0.44, naar) + Math.sin(t * 2 + e.z) * 4, y = tussen(a.van[1], H * 0.36, naar) + Math.sin(t * 1.6 + e.z) * 6, k = tussen(1, groot, vol) + Math.sin(u * 13) * 0.07 * Math.exp(-u * 1.6);
          (a.x = x), (a.y = y), (a.k = k);
          O.teken(a, x, y, { hoek: a.rol0 * (1 - vol), schaal: m * k * 0.82, armen: 1, t });
          return bol(x, y, r * k * 1.02, vol);
        }
        // Pfffrrrt.
        const v = u - e.los, f = Math.min(1, v / (a === laatste ? 3.4 : 2.2));
        if (w.eens(`pf${a.id}`, 0)) O.roep(een(["PFFFRRRT!", "PRRRRT!", "FFFFFT!"]), a.x, a.y - 24, a === laatste ? 28 : 15, "#FFC2E4");
        e.h += (Math.sin(v * 9 + e.z) * 7 + e.k * (a === laatste ? 4.4 : 3)) * O.dt * (1 - f * 0.5);
        const snel = (a === laatste ? 760 : 560) * (1 - f * 0.2);
        a.x += Math.cos(e.h) * snel * O.dt;
        a.y += Math.sin(e.h) * snel * O.dt;
        // Een beetje binnenboord blijven, anders mis je het mooiste.
        if (f < 0.75) (a.x < 40 || a.x > W - 40) && (e.h = Math.PI - e.h), (a.y < 40 || a.y > H - 40) && (e.h = -e.h), (a.x = klem(a.x, 38, W - 38)), (a.y = klem(a.y, 38, H - 38));
        if (w.om(`pu${a.id}`, 0.03)) w.vonk(a.x, a.y, { n: 1, kleur: ["#FFFFFF", "#FFD6EC"], kracht: 24, leven: 0.6, maat: 4, rook: true });
        if (f === 1 && (a.x < -60 || a.x > W + 60 || a.y < -60 || a.y > H + 60 || v > 5)) return void (a.op = true);
        O.teken(a, a.x, a.y, { hoek: e.h + Math.PI / 2, schaal: m * tussen(a.k || 1.7, 0.42, f), armen: 1, t });
      },
      kogel(k, u) {
        // De kogels zijn feestballonnetjes.
        k.y -= (20 + (k.vx & 31)) * O.dt;
        const c = w.c, r = 7 * glad(fase(u, 0, 0.5)), g = c.createRadialGradient(k.x - 2, k.y - 3, 0.5, k.x, k.y, r + 0.1), kl = rgbVan(BOTS[(k.vx & 255) % 5]);
        g.addColorStop(0, "#FFFFFF"), g.addColorStop(0.4, `rgb(${kl.join()})`), g.addColorStop(1, `rgb(${kl.map((q) => q >> 1).join()})`);
        streep(c, "rgba(255,255,255,.5)", 0.6, [k.x, k.y + r], [k.x + Math.sin(u * 3) * 2, k.y + r + 11]);
        rond(c, g, k.x, k.y, r * 0.88, r);
        return k.y > -30 && u < 12;
      },
      slot(t, u) {
        if (!laatste || u < 5.4 || u > 12.8) return;
        // Iemand met een speld.
        const doel = [laatste.van && u < 10.3 ? W * 0.44 : W * 0.44, H * 0.36], r = 24 * s * 3.6, x = tussen(-70, doel[0] - r - 30 * s, glad(fase(u, 5.6, 8.6))) + (u > 8.8 && u < 9.2 ? (u - 8.8) * 60 * s : u >= 9.2 ? 24 * s * Math.exp(-(u - 9.2) * 3) : 0) - Math.max(0, u - 11.4) ** 2 * 300, y = doel[1] + 10 * s;
        w.zet(x, y, "astronaut", { kabel: 0, kant: 1, zwaai: u > 10.6 });
        w.zet(x + 24 * s, y - 2 * s, (c) => (streep(c, "#E8EEF8", 1.2, [-12, 0], [14, 0]), bolrond(c, "#E0457E", -13, 0, 2.6)), { maat: 20 });
        for (const [q, tekst, X, kl] of [[6.6, "NIET DOEN.", doel[0], "#9FF3AE"], [7.8, "ECHT. NIET. DOEN.", doel[0], "#9FF3AE"], [9, "PRIK.", x + 10, "#D8E6FF"], [11, "SORRY.", x, "#D8E6FF"]]) if (w.eens(`p${q}`, OT.golf + q)) O.roep(tekst, X, (X === doel[0] ? doel[1] - r * 1.1 : y - 34 * s), 15, kl);
      },
    };
  },
  // De hele vloot verandert in badeendjes, en zwemt netjes in een rij weg.
  eend: (O) => {
    const { w, W, H, s } = O;
    let rij = [];
    const KL = ["#FFD02E", "#FFD02E", "#FFE27A", "#FF9AC4", "#8FD3FF", "#FFD02E", "#9FF3AE"];
    return {
      woord: "TIJD VOOR HET BAD.", golf: 2, kleur: ["60,200,220", "130,226,240", "255,236,150", "255,255,255"], tot: 15.5,
      raak(a) {
        a.e = { kl: KL[Math.floor(a.u * KL.length)], z: Math.random() * 9 };
        w.vonk(a.x, a.y, { n: 16, kleur: ["#FFFFFF", "#FFE27A", "#BDE9FF"], kracht: 90, leven: 0.8, maat: 4, rook: true });
      },
      schip(a, t, u) {
        // Wie voorop zwemt, is de grootste.
        const g = t - OT.golf;
        if (g > 3.4 && !rij.length) rij = O.schepen.filter((q) => q.e).sort((p, q) => (q.maat ?? 1) - (p.maat ?? 1) || q.x - p.x);
        const i = rij.indexOf(a), n = rij.length, pas = klem((W * 0.9) / Math.max(1, n), 40, 66) * (O.klein ? 0.85 : 1), v = Math.max(170, W * 0.26), wacht = i === n - 1 ? klem(g - 4.4 - (W * 0.5 + i * pas) / v, 0, 3) : 0, s2 = (g - 4.4 - wacht) * v - i * pas, x1 = -W * 0.06 + s2, y1 = H * 0.6 + Math.sin(x1 * 0.016 + t * 2) * 12;
        const f = i < 0 ? 0 : glad(fase(g, 3.4, 5)), x = tussen(a.van[0], x1, f), y = tussen(a.van[1] + Math.sin(t * 2 + a.e.z) * 5, y1, f), m = (a.maat ?? 1) * 1.15;
        if (x > W + 70 * m) return void (a.op = true);
        const spin = Math.max(0, 1 - u * 1.4), stil = i === n - 1 && wacht > 0 && wacht < 3;
        if (u < 3 && w.eens(`kw${a.id}`, a.heel + 0.5 + a.u * 2)) O.roep(een(["KWAK", "KWAK?", "KWAAK!", "…KWAK"]), a.van[0], a.van[1] - 26 * s, 13, "#FFE27A");
        w.zet(x, y, "badeend", { kleur: a.e.kl, kant: u < 1 || f < 0.05 ? (a.u < 0.5 ? -1 : 1) : 1, hoek: spin * 5 + (f ? Math.sin(t * 3 + i) * 0.07 : 0), schaal: m * (0.3 + 0.7 * glad(fase(u, 0, 0.35))), maat: 34, t: t + a.e.z });
        if (f > 0.5 && w.om(`g${a.id}`, 0.18)) w.vonk(x - 14 * s * m, y + 11 * s * m, { n: 1, kleur: ["#BDE9FF", "#FFFFFF"], kracht: 9, leven: 0.8, maat: 2 });
        if (stil) for (const [q, tekst] of [[0.5, "DIT VERTELLEN WE NIEMAND."], [2.4, "KWAK."]]) if (wacht > q && w.eens(`n${q}`, 0)) O.roep(tekst, x, y - 34 * s, 15, "#FFE27A");
      },
      kogel(k, u) {
        // Zeepbellen.
        const c = w.c, r = 6 + (Math.abs(k.vx) & 7), y = k.y - u * 24, x = k.x + Math.sin(u * 2 + k.vx) * 8, g = c.createRadialGradient(x - r * 0.3, y - r * 0.3, 0.5, x, y, r);
        for (const [o, q] of [[0, "rgba(255,255,255,.5)"], [0.7, "rgba(180,230,255,.08)"], [0.9, "rgba(255,170,230,.35)"], [1, "rgba(190,250,255,.8)"]]) g.addColorStop(o, q);
        rond(c, g, x, y, r);
        rond(c, "rgba(255,255,255,.9)", x - r * 0.4, y - r * 0.45, r * 0.16);
        return y > -20 && u < 9;
      },
    };
  },
  // Het was allemaal decor.
  karton: (O) => {
    const { w, W, H, s } = O;
    return {
      woord: "EN… STOP!", golf: 1.5, kleur: ["255,240,200", "255,248,226", "255,255,255", "255,255,255"], tot: 12,
      raak(a) {
        a.e = { val: 1.1 + a.u * 3, k: a.u < 0.5 ? -1 : 1 };
      },
      schip(a, t, u) {
        const e = a.e, m = a.maat ?? 1, draai = u < e.val ? glad(fase(u, 0.1, 0.8)) * Math.PI : Math.PI, kx = Math.cos(draai), v = Math.max(0, u - e.val), om = v ? Math.min(1, v / 0.5) ** 2 * 1.5 * e.k : 0, y = a.van[1] + Math.max(0, v - 0.35) ** 2 * 640, x = a.van[0] + e.k * v * 26;
        if (y > H + 70 * m) return void (a.op = true);
        if (kx > 0.03) O.teken(a, x, y, { hoek: a.rol0 * (1 - fase(u, 0, 0.3)), schaal: m, plat: kx, t: OT.stil });
        // Om zijn onderkant kantelen.
        else w.zet(x + Math.sin(om) * 20 * s * m, y + (1 - Math.cos(om)) * 20 * s * m, (c) => (c.scale(Math.max(0.05, -kx), 1), TEKEN.karton(c)), { hoek: om, schaal: m, maat: 40 });
        if (v && w.eens(`kl${a.id}`, 0)) O.roep(een(["KLAP", "FLAP", "PLOF"]), x, y - 26 * s, 13, "#FFE9C8");
      },
      kogel(k, u) {
        k.e ||= Math.random() * 0.8;
        const v = Math.max(0, u - k.e);
        w.zet(k.x, k.y + v * v * 420, (c) => (streep(c, "#B98852", 3.4, [-9, 0], [9, 0]), streep(c, k.kleur, 2.2, [-8, -0.4], [8, -0.4])), { hoek: Math.atan2(k.vy, k.vx) + v * 3, maat: 14 });
        return k.y + v * v * 420 < H + 20;
      },
      slot(t, u) {
        // De regisseur.
        if (u < 3.6 || u > 11.8) return;
        const x = tussen(-90, W * (O.klein ? 0.42 : 0.3), glad(fase(u, 3.6, 5.2))) - Math.max(0, u - 10.2) ** 2 * 260, y = H * 0.55 + Math.sin(u * 2) * 3, m = 1.35, roept = [5.4, 7.4, 9.2].some((q) => u > q && u < q + 1);
        w.zet(x, y + 9 * s * m, "stoel", { schaal: m });
        w.zet(x - 1, y, "alien", { zit: true, bril: true, armen: 0.5, schaal: m });
        // Zijn roeptoeter.
        w.zet(x + 19 * s, y - 17 * s + (roept ? Math.sin(u * 40) : 0), (c) => (romp(c, "#E8EEF8", "M-7 -2 L9 -8 L9 8 L-7 2Z", 9), rond(c, "#C4372F", 9, 0, 1.8, 8), rond(c, "#3A0E14", 9.4, 0, 1, 6)), { maat: 18, schaal: m });
        for (const [q, tekst] of [[5.4, "HEEL MOOI, JONGENS."], [7.4, "KAN HET MORGEN IETS BOZER?"], [9.2, "ZELFDE TIJD, ZELFDE PLANEET."]]) if (w.eens(`r${q}`, OT.golf + q)) O.roep(tekst, Math.max(x + 60, W * 0.3), y - 52 * s, 15, "#FFE9A8");
      },
    };
  },
};
function oorlog(w, V) {
  const { W, H, s } = w, T = w.trinity;
  if (!T) return null;
  const klein = W < 560 || H < 460, staand = H > W * 1.2, hoogstens = klein ? 8 : 16;
  const stijl = OORLOGSTIJL[w.stijl] ? w.stijl : een(V.stijlen || ["chaos"]), P = OORLOGSTIJL[stijl];
  OT.stil = P.stil;
  OT.golf = P.stil + 3.4;
  w.maxVonken = klein ? 200 : 480;
  w.rekt = !!V.rekt;
  const lijven = w.lichamen.map((p) => ({ p, schade: 0, schok: 0, kanon: 0, richt: -1.2, klaar: 6 + Math.random() * 4, uit: 9 + Math.random() * 18, heel: null, trek: [0, 0] }));
  const O = {
    w, W, H, s, T, klein, staand, lijven, stijl, t: 0, dt: 0,
    planeten: lijven.filter((l) => l.p.soort === "planeet"),
    gat: lijven.find((l) => l.p.soort === "satelliet" && l.p.vorm !== "supernova"),
    nova: lijven.find((l) => l.p.soort === "satelliet" && l.p.vorm === "supernova"),
    schepen: [], kogels: [], later: [], id: 0, prooi: null, snel: 1,
    // Zijn er kampen, wat doen ze nu, en is het even pauze?
    kampen: false, fase: "chaos", rust: false, moeders: [],
    // Een plek op het scherm van een hemellichaam, ook als je intussen zoomt.
    plek: (l) => [l.p.sx + l.trek[0], l.p.sy + l.trek[1]],
    zoom: () => w.camera().z,
    midden: [W * 0.5, H * 0.38],
  };
  const boos = (a) => ["scooter", "alien", "stekel", "robot"].includes(a.wat), vliegt = (a) => ["jager", "stekel", "vlinder"].includes(a.wat);
  O.erbij = (wat, extra = {}) => {
    const k = zijkant(), a = {
      id: `s${O.id++}`, wat, x: k > 0 ? W + 50 : -50, y: H * (0.08 + Math.random() * 0.6), vx: -k * 90, vy: 0,
      boos: wat === "scooter" ? 1 : 0, tol: 0, brand: 0, klaar: Math.random() * 1.5, doel: null, tot: 0, rol: 0, heel: null, slot: null, kamp: null, esk: 0, nr: 0, n: 1, spoor: [], ...(P.kies && ["jager", "stekel"].includes(wat) ? { maat: 1.2 } : {}), ...extra,
    };
    O.schepen.push(a);
    return a;
  };
  O.knal = (x, y, n = 12, kleur = VUUR) => {
    // Vuur wordt een echte explosie, zolang er niet te veel tegelijk zijn.
    if (kleur.includes(VUUR[1]) && w.knallen.length < (klein ? 7 : 14)) w.knal(x, y, 0.2 + n * 0.018);
    w.vonk(x, y, { n: klein ? Math.ceil(n / 2) : n, kleur, kracht: 75, leven: 0.8 });
  };
  O.roep = (tekst, x, y, maat = 12, kleur = "#FF8A94") => w.tekst(tekst, klem(x, 50, W - 50), Math.max(24, y), maat, kleur);
  // Een schot. Zonder doel vliegt het gewoon rechtdoor, de ruimte in.
  O.schiet = (x, y, doel, kleur = "#FF5A6A", snel = 340, dik = 1) => {
    if (O.kogels.length > (klein ? 30 : O.kampen ? 84 : 60)) return;
    const [px, py] = doel.p ? O.plek(doel) : [doel.x, doel.y], ver = Math.hypot(px - x, py - y) / snel, [dx, dy] = doel.vx && !doel.vast ? [px + doel.vx * ver * 0.8, py + doel.vy * ver * 0.8] : [px, py], d = Math.hypot(dx - x, dy - y) || 1, mis = (Math.random() - 0.5) * 30;
    O.kogels.push({ x, y, vx: ((dx - x) / d) * snel, vy: ((dy - y) / d) * snel, over: (d + mis) / snel, doel, kleur, dik });
  };
  O.los = (x, y, h, kleur, snel = 420, dik = 1) => O.kogels.push({ x, y, vx: Math.cos(h) * snel, vy: Math.sin(h) * snel, over: 1.5, doel: null, kleur, dik });
  O.raak = (doel, x, y, dik = 1) => {
    if (doel.held) return;
    if (doel.p) {
      doel.schade = Math.min(1, doel.schade + 0.05);
      doel.schok = 1;
      doel.geraakt = O.t;
      O.knal(x, y, doel.schade < 0.35 ? 5 : 9, doel.schade < 0.35 ? ["#8FE4FF", "#fff"] : VUUR);
    } else if (doel.moeder) {
      // Een moederschip voelt daar bijna niets van.
      if (dik > 1.5) doel.geraakt = O.t;
      O.knal(x, y, 8, Math.random() < 0.4 ? VUUR : ["#FFFFFF", KAMPKLEUR[doel.kamp].kl]);
    } else if (!doel.vast) {
      doel.tol = 1.4;
      if (Math.random() < 0.3) doel.brand = 4;
      O.knal(x, y, 9);
      if (Math.random() < 0.25) O.roep(een(["AU!", "HÉ!", "OEI!"]), x, y - 24, 13, "#FFD27A");
    }
  };
  // Iets wat over u tellen gebeurt.
  O.straks = (u, doe) => O.later.push([O.t + u, doe]);

  // ---- twee kampen: welke kant ze op kijken, waar ze zich opstellen, en wie bij wie hoort
  const kijkt = (k) => (staand ? (k ? 1 : -1) * Math.PI * 0.5 : k ? Math.PI : 0), thuis = (k) => (staand ? [W * 0.5, H * (k ? 0.2 : 0.6)] : [W * (k ? 0.87 : 0.13), H * 0.42]);
  const leger = (k) => O.schepen.filter((a) => a.kamp === k && !a.vast && !a.held);
  // Een eskader vliegt in een V, met de leider voorop.
  const inrij = (a, x, y, h) => {
    const r = Math.ceil(a.nr / 2), z = a.nr % 2 ? 1 : -1, m = klein ? 25 : 34, c = Math.cos(h), q = Math.sin(h);
    return [x - c * r * m * 0.95 - q * z * r * m, y - q * r * m * 0.95 + c * z * r * m];
  };
  const stelling = (a) => {
    const [x, y] = thuis(a.kamp), u = (a.esk - (a.n - 1) / 2) * (staand ? W * 0.44 : H * 0.36);
    return staand ? inrij(a, x + u, y, kijkt(a.kamp)) : inrij(a, x, y + u, kijkt(a.kamp));
  };
  const indelen = () => {
    for (const k of [0, 1]) {
      const L = leger(k).sort((a, b) => vliegt(b) - vliegt(a) || (a.wat === "vlinder") - (b.wat === "vlinder")), n = klein || L.length < 6 ? 1 : 2;
      L.forEach((a, i) => Object.assign(a, { esk: i % n, nr: Math.floor(i / n), n }));
    }
  };
  const vijand = (a) => {
    if (V.samen) return O.reus;
    const L = O.schepen.filter((q) => q.kamp != null && q.kamp !== a.kamp && !q.binnen && !q.op && !q.vast && !q.held), r = Math.random(), lijf = O.planeten.filter((l) => l.kamp !== a.kamp), m = O.moeders[1 - a.kamp];
    if (m && r < 0.16) return m;
    if (lijf.length && r > 0.74) return een(lijf);
    return L.length ? L.map((q) => [Math.hypot(q.x - a.x, q.y - a.y) * (0.6 + Math.random()), q]).sort((p, q) => p[0] - q[0])[0][1] : m || een(lijf) || null;
  };
  const kleurVan = (a) => (a.kamp != null ? KAMPKLEUR[a.kamp].kl : a.wat === "inktvis" ? "#3A2A66" : boos(a) ? "#FF5A6A" : a.wat === "vlinder" ? "#C9A6FF" : "#FFA63D");

  // ---- vliegen: ergens heen en daar blijven hangen, of als een vliegtuig, altijd vooruit en met een bocht
  const zweef = (a, [x, y], dt, v = 250) => {
    const dx = x - a.x, dy = y - a.y, d = Math.hypot(dx, dy) || 1, wil = Math.min(v, d * 2.4), f = Math.min(1, dt * 4);
    a.vx = tussen(a.vx, (dx / d) * wil, f);
    a.vy = tussen(a.vy, (dy / d) * wil, f);
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.kop = d > 34 ? Math.atan2(a.vy, a.vx) : a.kamp != null ? kijkt(a.kamp) : a.kop;
    a.bocht = tussen(a.bocht || 0, 0, f);
  };
  const stuur = (a, x, y, v, dt, draai = 3) => {
    const h = Math.atan2(a.vy, a.vx), d = rechtom(Math.atan2(y - a.y, x - a.x) - h), n = tussen(Math.hypot(a.vx, a.vy), v, Math.min(1, dt * 2.2));
    a.kop = h + klem(d, -draai * dt, draai * dt);
    a.vx = Math.cos(a.kop) * n;
    a.vy = Math.sin(a.kop) * n;
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.bocht = tussen(a.bocht || 0, klem(d * 1.3, -1, 1), Math.min(1, dt * 5));
  };
  // Eén tegen één: achter elkaar aan, en wie er een achter zich heeft, slingert.
  const gevecht = (a, t, dt) => {
    if (!a.doel || a.doel.op || a.doel.binnen || t > a.tot) {
      a.tot = t + 2.4 + Math.random() * 2.6;
      a.doel = vijand(a);
    }
    const q = a.doel, achter = O.schepen.some((b) => b.doel === a && b !== a && !b.vast && Math.hypot(b.x - a.x, b.y - a.y) < 160), [qx, qy] = !q ? O.midden : q.p ? O.plek(q) : [q.x - (q.vast ? 0 : q.vx * 0.2), q.y - (q.vast ? 0 : q.vy * 0.2)];
    let x = qx, y = qy;
    if (q?.vast || q?.p) {
      // Een groot doel: aanvliegen, schieten, en er in een boog omheen.
      const r = q.moeder ? 96 : q === O.reus ? 120 : 60, h = Math.atan2(a.y - qy, a.x - qx) + (a.nr % 2 ? 0.9 : -0.9);
      if (Math.hypot(a.x - qx, a.y - qy) < r * 1.7) (x = qx + Math.cos(h) * r * 2.1), (y = qy + Math.sin(h) * r * 2.1);
    }
    if (achter && !q?.p) {
      const z = Math.sin(t * 3.6 + a.id.length + a.nr * 1.7) * 150;
      (x = a.x + Math.cos(a.kop || 0) * 130 - Math.sin(a.kop || 0) * z), (y = a.y + Math.sin(a.kop || 0) * 130 + Math.cos(a.kop || 0) * z);
    }
    // De zon is heet, het zwarte gat trekt, en een planeet is hard: daar met een boog omheen.
    for (const l of lijven) {
      if (!["planeet", "zon", "satelliet"].includes(l.p.soort)) continue;
      const [px, py] = O.plek(l), r = l.p.r * O.zoom() + (l.p.soort === "planeet" ? 34 : 62), d = Math.hypot(a.x - px, a.y - py) || 1;
      if (d < r) (x += ((a.x - px) / d) * (r - d) * 7), (y += ((a.y - py) / d) * (r - d) * 7);
    }
    const rand = klein ? 26 : 46;
    if (a.x < rand || a.x > W - rand || a.y < 46 || a.y > H - 66) (x = tussen(x, W * 0.5, 0.85)), (y = tussen(y, H * 0.42, 0.85));
    stuur(a, x, y, (klein ? 150 : 215) * (vliegt(a) ? 1 : 0.8) * (a.wat === "vlinder" ? 0.8 : 1), dt, a.wat === "vlinder" ? 2 : 3.2);
    // Schieten in korte salvo's, en alleen op wat voor je neus vliegt.
    if (!q || t < a.klaar || a.tol || a.wat === "astronaut") return;
    const d = Math.hypot(qx - a.x, qy - a.y), h = Math.abs(rechtom(Math.atan2(qy - a.y, qx - a.x) - a.kop));
    if (d > 420 || h > (q.vast || q.p ? 0.7 : 0.42)) return;
    O.schiet(a.x + Math.cos(a.kop) * 16, a.y + Math.sin(a.kop) * 16, q, kleurVan(a), 460);
    a.salvo = (a.salvo || 0) + 1;
    a.klaar = t + (a.salvo % 3 ? 0.1 : 0.7 + Math.random() * 0.9);
  };
  // In formatie op de vijand af. De leider vliegt, de rest houdt zijn plek.
  const aanval = (a, t, dt) => {
    const L = a.nr ? O.schepen.find((q) => q.kamp === a.kamp && q.esk === a.esk && !q.nr && !q.vast && !q.held && !q.op) : null, h = kijkt(a.kamp), v = klein ? 210 : 330;
    if (!L) stuur(a, a.x + Math.cos(h) * 400, a.y + Math.sin(h) * 400 + Math.sin(t * 2 + a.esk) * 60, v, dt, 2);
    else {
      const [x, y] = inrij(a, L.x, L.y, L.kop ?? h), f = Math.min(1, dt * 7);
      (a.vx = L.vx), (a.vy = L.vy), (a.x += L.vx * dt), (a.y += L.vy * dt), (a.x = tussen(a.x, x, f)), (a.y = tussen(a.y, y, f)), (a.kop = L.kop ?? h), (a.bocht = L.bocht);
    }
    if (t < a.klaar || a.wat === "astronaut") return;
    a.klaar = t + 0.24 + Math.random() * 0.24;
    const q = V.samen ? O.reus : O.schepen.filter((b) => b.kamp === 1 - a.kamp && !b.vast && !b.binnen && Math.abs(rechtom(Math.atan2(b.y - a.y, b.x - a.x) - a.kop)) < 0.6).sort((b, e) => Math.hypot(b.x - a.x, b.y - a.y) - Math.hypot(e.x - a.x, e.y - a.y))[0];
    if (q) O.schiet(a.x + Math.cos(a.kop) * 16, a.y + Math.sin(a.kop) * 16, q, kleurVan(a), 520);
    else O.los(a.x + Math.cos(a.kop) * 16, a.y + Math.sin(a.kop) * 16, a.kop, kleurVan(a), 520);
  };

  // ---- een moederschip: springt met een flits binnen, en blijft dan hangen
  const maatM = klem((staand ? W * 0.29 : W * 0.165) / (100 * s), 1.1, 3.4), plekM = (k) => (staand ? [W * (k ? 0.6 : 0.4), H * (k ? 0.13 : 0.7)] : [W * (k ? 0.86 : 0.14), H * (k ? 0.25 : 0.2)]);
  O.moeder = (k, extra = {}) => (O.moeders[k] = O.erbij(`moeder${k}`, { vast: true, moeder: true, kamp: k, maat: maatM, kant: k ? -1 : 1, t0: O.t, naar: plekM(k), x: plekM(k)[0], y: plekM(k)[1], ...extra }));
  // Een plek op de romp, in de maten van het model.
  O.opschip = (m, x, y) => [m.x + m.kant * x * m.maat * s, m.y + y * m.maat * s];
  const loopM = (m, t, dt) => {
    const f = Math.min(1, dt * 0.9), [x, y] = m.naar;
    if (m.sprong) {
      // Uit het niets, en dan hard op de rem.
      const u = (t - m.t0) / 0.5, k = 1 - Math.min(1, u);
      m.x = x - m.kant * W * 1.3 * k ** 4;
      m.y = y;
      if (u >= 1) m.sprong = false;
      return;
    }
    m.x += (x + Math.sin(t * 0.5 + m.kamp * 2) * 9 - m.x) * f;
    m.y += (y + Math.sin(t * 0.7 + m.kamp) * 6 - m.y) * f;
  };

  // ---- wie zegt wat, en wanneer: [tijd, wie, tekst, maat]. wie: een schip, of een plek.
  const zeg = (L) => {
    for (const [i, [u, wie, tekst, maat = 14, kleur]] of L.entries()) {
      if (O.t < u || !w.eens(`zeg${tekst}${u}`, u)) continue;
      const q = typeof wie === "function" ? wie() : wie;
      if (q) O.roep(tekst, q.x ?? q[0], (q.y ?? q[1]) - (q.moeder ? 44 * q.maat * s : 32) - (i % 2) * 4, maat * (klein ? 1.1 : 1.3), kleur || (q.kamp != null ? ["#BDEBFF", "#FFC2AE"][q.kamp] : "#FFE9C8"));
    }
  };
  const leider = (k, i = 0) => () => leger(k)[i] || leger(k)[0];
  // Even pauze: iedereen stopt waar hij is, en drinkt koffie. Ook met de vijand.
  const koffie = (t, dt) => {
    const u = t - P.koffie;
    O.rust = !!P.koffie && !V.geenkoffie && u > 0 && u < KOFFIE;
    if (!O.rust) {
      if (u >= KOFFIE && w.eens("verder", P.koffie + KOFFIE) && !V.geenkoffie) O.roep("TUUT! VERDER!", W * 0.5, H * 0.3, 26, "#FFFFFF");
      return false;
    }
    if (w.eens("pauze", P.koffie)) {
      O.roep("TUUUUT!", W * 0.5, H * 0.24, 30, "#FFFFFF");
      for (const q of O.kogels) w.vonk(q.x, q.y, { n: 3, kleur: [q.kleur, "#fff"], kracht: 30, leven: 0.5, maat: 2 });
      O.kogels = [];
      // Wie met wie een praatje maakt: twee die toch al bij elkaar in de buurt zijn.
      const L = O.schepen.filter((a) => !a.vast && !a.reis), D = [];
      for (const a of L) for (const b of L) if (a !== b && (a.kamp == null || a.kamp !== b.kamp)) D.push([Math.hypot(a.x - b.x, a.y - b.y), a, b]);
      O.praters = D.sort((p, q) => p[0] - q[0])[0]?.slice(1) || [];
    }
    const [a, b] = O.praters || [], reus = O.reus;
    zeg([[P.koffie + 0.7, [W * 0.5, H * 0.36], "KOFFIEPAUZE!", 24, "#FFE9A8"], ...(reus ? [[P.koffie + 2, a, "JIJ OOK EEN BAKKIE?"], [P.koffie + 3, reus, "ACHT GRAAG.", 26, "#C9A6FF"], [P.koffie + 4.6, a, "…MELK?"]] : [[P.koffie + 1.9, a, "SUIKER?"], [P.koffie + 2.8, b, "TWEE SCHEPJES."], [P.koffie + 3.9, a, "LEKKER RUSTIG HIER."], [P.koffie + 5, b, "JA, HÈ?"]])]);
    for (const q of O.schepen) {
      if (q.vast) continue;
      const rem = Math.exp(-dt * 2.6);
      (q.vx *= rem), (q.vy *= rem), (q.x += q.vx * dt), (q.y += (q.vy + Math.sin(t * 2.2 + q.nr) * 3) * dt), (q.tol = 0), (q.rol = rechtom(q.rol) * (1 - Math.min(1, dt * 6))), (q.bocht = (q.bocht || 0) * rem);
      q.kop = Math.cos(q.kop ?? 0) < 0 ? Math.PI : 0;
      if (q === a && b) q.kop = b.x < q.x ? Math.PI : 0;
      if (q === b && a) q.kop = a.x < q.x ? Math.PI : 0;
      if (a && b && (q === a || q === b)) (q.x += ((q === a ? b.x + (a.x < b.x ? -46 : 46) : a.x + (b.x < a.x ? -46 : 46)) - q.x) * Math.min(1, dt * 0.9)), (q.y += ((q === a ? b.y : a.y) - q.y) * Math.min(1, dt * 0.9));
    }
    return true;
  };

  // ---- eskaders: opstellen, aanvallen, ieder voor zich, en weer verzamelen
  const kampvecht = (t, dt) => {
    const [t0, fase] = P.fasen.filter(([q]) => t >= q).at(-1), A = P.fasen.filter(([, q]) => q === "aanval").map(([q]) => q);
    if (O.fase !== fase || O.sinds !== t0) (O.fase = fase), (O.sinds = t0), (fase === "opstellen" || fase === "aanval") && indelen();
    // Elk kamp vult zichzelf aan. Uit het moederschip, als dat er is.
    for (const k of V.samen ? [0] : [0, 1]) {
      const n = klein ? 4 : V.samen ? 9 : 7, m = O.moeders[k];
      if (leger(k).length < n && !["eten", "aanval"].includes(fase) && !(P.moeders && !m) && w.om(`erbij${k}`, 0.34)) {
        const tr = V.troep?.[k] || KAMPTROEP[k], [x, y] = m ? [m.x, m.y] : thuis(k), h = kijkt(k);
        O.erbij(tr[(O[`tel${k}`] = (O[`tel${k}`] ?? -1) + 1) % tr.length], { kamp: k, x: m ? x : x - Math.cos(h) * W * 0.24, y: m ? y : y - Math.sin(h) * H * 0.24 + (staand ? 0 : (Math.random() - 0.5) * H * 0.4), vx: Math.cos(h) * 120, vy: Math.sin(h) * 120, kop: h, krimp: m ? 0.15 : 1 });
        indelen();
      }
    }
    for (const a of O.schepen) {
      if (a.vast || a.held || a.reis) continue;
      if (a.krimp < 1 && !a.binnen && fase !== "eten") a.krimp = Math.min(1, a.krimp + dt * 1.6);
      if (a.tol) {
        // Geraakt: even tollen, en dan weer verder.
        (a.x = klem(a.x + a.vx * dt * 0.6, 30, W - 30)), (a.y = klem(a.y + a.vy * dt * 0.6, 40, H - 60));
      } else if (fase === "opstellen") {
        if (a.binnen) {
          const m = O.moeders[a.kamp];
          if (t > t0 + a.nr * 0.24 + a.esk * 0.12) Object.assign(a, { binnen: false, x: m.x, y: m.y, vx: 0, vy: 0, krimp: 0.15 });
        } else zweef(a, stelling(a), dt);
      } else if (fase === "eten") {
        const m = O.moeders[a.kamp], d = Math.hypot(m.x - a.x, m.y - a.y);
        if (!a.binnen) zweef(a, [m.x, m.y], dt, 330), (a.krimp = klem(d / 130, 0.12, 1)), d < 26 && (a.binnen = true);
      } else if (fase === "aanval") aanval(a, t, dt);
      else gevecht(a, t, dt);
    }
    if (["aanval", "gevecht"].includes(fase)) for (const m of O.moeders) if (m && !O.duwt && w.om(`salvo${m.kamp}`, klein ? 2.2 : 1.5)) {
      // Het grote geschut: trage, dikke schoten van romp naar romp.
      const doel = Math.random() < 0.6 ? O.moeders[1 - m.kamp] : een(O.planeten.filter((l) => l.kamp !== m.kamp)) || O.moeders[1 - m.kamp];
      for (let i = 0; i < 3; i++) O.straks(i * 0.16, () => doel && O.schiet(...O.opschip(m, 48 - i * 30, -13), doel, KAMPKLEUR[m.kamp].kl, 330, 2.1));
    }
    // Wat er gezegd wordt, van het kiezen tot de eerste klap.
    const a0 = A[0], moe = O.moeders;
    zeg(V.samen ? [
      [P.kies, leider(0), "HO! ZO WORDT DAT NIKS!", 16], [P.kies + 1.6, leider(0, 1), "WAT DAN?"], [P.kies + 2.7, leider(0), "SAMENWERKEN."], [P.kies + 4.2, leider(0, 2), "…WAT IS DAT?"], [a0 - 2.4, leider(0), "DRIE, TWEE…", 16], [a0 - 0.7, leider(0, 1), "OP EEN OF NA EEN?"],
      [A[1] - 2, leider(0), "NOG EEN KEER. NU TEGELIJK."],
    ] : [
      [P.kies, () => een(O.schepen.filter((a) => !a.vast)), "HO! WIE HOORT BIJ WIE?", 17, "#FFFFFF"], [a0 - 5, leider(0), "OP MIJN TEKEN!", 16], [a0 - 3.7, leider(0, 1), "WELK TEKEN?"], [a0 - 2.5, leider(1), "WIJ HADDEN DAT TEKEN EERST!"], [a0 - 1, leider(0), "DIT TEKEN!", 18],
      ...(P.eten ? [
        [P.eten, moe[0], "ETEN IS KLAAR!", 24], [P.eten + 1.1, moe[1], "JULLIE OOK! HANDEN WASSEN!", 17], [P.eten + 4.2, moe[0], "SMAK SMAK"], [P.eten + 4.9, moe[1], "SMAK SMAK SMAK"], [P.eten + 6.2, moe[1], "MAG IK VAN TAFEL?"], [P.eten + 7.5, moe[1], "JA. MAAR NIET VECHTEN.", 17], [P.eten + 9, moe[0], "EN OM ACHT UUR THUIS!", 17],
      ] : [[A[1] - 3, leider(1), "WAAR WAREN WE?"], [A[1] - 1.8, leider(0), "BIJ: AANVAL!", 16]]),
    ]);
    for (const q of A) if (w.eens(`val${q}`, q)) {
      for (const k of V.samen ? [0] : [0, 1]) O.roep("AANVAL!", thuis(k)[0] + (staand ? 0 : (k ? -1 : 1) * 40), thuis(k)[1] - 60, klein ? 22 : 30, KAMPKLEUR[k].kl);
    }
  };
  // Iedereen kiest een kant.
  const kiezen = () => {
    O.kampen = true;
    for (const a of O.schepen) if (!a.moeder && a.kamp == null && a !== O.reus) a.kamp = V.samen ? 0 : V.kampvan?.(O, a) ?? (boos(a) || ["ufo", "inktvis"].includes(a.wat) ? 1 : 0);
    // Ongeveer eerlijk verdelen: soms belandt er iemand bij de verkeerde club.
    for (let i = 0; i < 6 && !V.samen && !V.kampvan; i++) {
      const [a, b] = [leger(0), leger(1)], L = a.length > b.length + 1 ? a : b.length > a.length + 1 ? b : null;
      if (L) L.at(-1).kamp = L === a ? 1 : 0;
    }
    for (const l of O.planeten) l.kamp = V.samen ? 0 : staand ? (l.p.sy < H * 0.38 ? 1 : 0) : l.p.sx > W * 0.5 ? 1 : 0;
    indelen();
  };

  // ---- belletje trekken: iemand vliegt vlak over de rug van het moederschip, dwars door het afweergeschut, tot bij de voordeur
  const rug = (x) => -(14 + Math.sqrt(Math.max(0, 1 - (x / 74) ** 2)) * 13);
  const belletje = (t, dt) => {
    const u = t - P.bel, m = O.moeders[1];
    if (!m || u < 0 || u > 10.4) return;
    if (!O.held) {
      O.held = leger(0).find((a) => a.wat === "jager") || leger(0)[0];
      if (!O.held) return;
      Object.assign(O.held, { held: true, tol: 0, brand: 0, reis: null, krimp: 1 });
    }
    const a = O.held, S = m.maat * s, langs = klem((u - 2) / 4.4), x0 = tussen(-66, 50, langs), hier = O.opschip(m, x0 * 0.9, rug(x0) - 9 / S - (langs < 1 ? 5 + Math.sin(u * 5) * 3 : 7));
    if (a.op) return;
    if (u < 2) stuur(a, hier[0] - m.kant * 40, hier[1] - 20, 320, dt, 4.4);
    else if (u < 7.5) {
      const f = Math.min(1, dt * (4 + u * 2)), [ox, oy] = [a.x, a.y];
      (a.x = tussen(a.x, hier[0], f)), (a.y = tussen(a.y, hier[1], f)), (a.vx = (a.x - ox) / (dt || 0.02)), (a.vy = (a.y - oy) / (dt || 0.02)), (a.kop = m.kant > 0 ? 0 : Math.PI), (a.bocht = langs < 1 ? Math.sin(u * 5) * 0.5 : 0);
      // Links en rechts klapt er geschut uit de romp. Allemaal net ernaast.
      if (langs > 0 && langs < 1 && w.om("afweer", 0.13)) {
        const x = x0 + 14 + Math.random() * 26, [px, py] = O.opschip(m, x * 0.9, rug(x) + 3);
        O.los(px, py, Math.atan2(a.y - 10 - Math.random() * 24 - py, a.x + m.kant * (20 - Math.random() * 60) - px), KAMPKLEUR[1].kl, 380, 1.2), w.vonk(px, py, { n: 3, kleur: ["#FFD27A", "#fff"], kracht: 40, leven: 0.3, maat: 2 });
      }
    } else {
      stuur(a, a.x - m.kant * 200, a.y - 120, 460, dt, 5);
      if (u > 9.4) Object.assign(a, { held: false, tot: 0, doel: null });
    }
    const deur = () => O.opschip(m, 47, rug(47) - 6), bij = () => a;
    if (w.eens("ding", P.bel + 6.9)) O.roep("DING DONG", ...deur(), 30, "#FFFFFF"), (O.gebeld = t);
    zeg([[P.bel + 0.5, bij, "IK GA ERLANGS!"], [P.bel + 2.6, leider(0, 1), "BLIJF LAAG!"], [P.bel + 4, bij, "BIJNA…"], [P.bel + 5.4, bij, "BIJNA…"], [P.bel + 7.5, bij, "RENNEN!", 17], [P.bel + 8.1, m, "JA?", 24], [P.bel + 9.2, m, "NIEMAND.", 18], [P.bel + 10.1, m, "ALWEER DIE JEUGD.", 18]]);
  };
  // ---- en dan is het grote moederschip boos. Twee stralen, die elkaar in het midden tegenhouden.
  const duwen = (t) => {
    if (!P.duwen || t < P.duwen || !O.moeders[1] || !O.moeders[0]) return;
    const u = t - P.duwen;
    O.duwt = true;
    zeg([[P.duwen, O.moeders[1], "WIE BELDE ER AAN?!", 24], [P.duwen + 1.5, O.moeders[0], "NIET MIJN KINDEREN!", 20], [P.duwen + 3.4, leider(0), "DUWEN!", 17], [P.duwen + 4.2, leider(1), "TERUGDUWEN!", 17], [P.duwen + 5.4, leider(0, 1), "WIE IS WIE?"]]);
    if (u > 1.9 && w.om("straalvonk", 0.05)) w.vonk(...O.botspunt(t), { n: 3, kleur: ["#FFFFFF", "#7CD8FF", "#FF9A6A"], kracht: 190, leven: 0.6, maat: 2.4 });
  };
  O.monden = () => [O.opschip(O.moeders[0], 88, -10), O.opschip(O.moeders[1], 92, -2)];
  O.botspunt = (t) => {
    const [a, b] = O.monden(), u = t - P.duwen, f = 0.5 + 0.13 * Math.sin(u * 1.3) + 0.03 * Math.sin(u * 6.1);
    return [tussen(a[0], b[0], f), tussen(a[1], b[1], f)];
  };
  const stralen = (t, straal) => {
    if (!O.duwt || O.duwOp) return;
    const c = w.c, tt = Math.min(t, OT.stil), u = tt - P.duwen, [m0, m1] = O.monden(), X = O.botspunt(tt);
    if (straal > 0 && Math.hypot(X[0] - T.x, X[1] - T.y) < straal) {
      O.duwOp = true;
      w.knal(...X, 1.2);
      return void w.vonk(...X, { n: 40, kleur: ["#FFFFFF", "#7CD8FF", "#FF9A6A"], kracht: 260, leven: 1.2, maat: 3 });
    }
    const laad = fase(u, 0, 1.9), aan = fase(u, 1.9, 2.15);
    c.globalAlpha = 1;
    optellen(c, () => {
      for (const [k, m] of [[0, m0], [1, m1]]) {
        const kl = KAMPKLEUR[k].rgb;
        lichtvlek(c, ...m, 20 + laad * 46, kl, 0.9 * laad), lichtvlek(c, ...m, 8 + laad * 16, "255,255,255", laad);
        if (!aan) continue;
        const E = [tussen(m[0], X[0], aan), tussen(m[1], X[1], aan)], tr = 1 + Math.sin(tt * 40 + k) * 0.08;
        for (const [a, b] of [[0.12, 46], [0.26, 24], [0.6, 11]]) streep(c, `rgba(${kl},${a})`, b * tr * (klein ? 0.6 : 1), m, E);
        streep(c, "rgba(255,255,255,.95)", 4.4 * tr * (klein ? 0.7 : 1), m, E);
      }
      if (aan === 1) lichtvlek(c, ...X, 120 + Math.sin(tt * 23) * 14, "255,226,190", 0.8), lichtvlek(c, ...X, 44, "255,255,255", 1);
    });
    c.globalAlpha = 0.92;
  };

  // ---- een duel op een planeet, met wat er toevallig in de kast stond: twee tl-buizen
  const duel = (t) => {
    if (!P.duel || t < P.duel || V.samen) return;
    if (!O.vechters) {
      const l = [...O.planeten].sort((a, b) => Math.hypot(a.p.sx - W * 0.5, a.p.sy - H * 0.44) - Math.hypot(b.p.sx - W * 0.5, b.p.sy - H * 0.44))[0];
      if (!l) return;
      O.vechters = [0, 1].map((k) => O.erbij("alien", { vast: true, kamp: k, kant: k ? -1 : 1, boos: k, op1: l, tl: 1, lang: 1 }));
    }
    const u = t - P.duel, [a, b] = O.vechters, l = a.op1, [px, py] = O.plek(l), r = l.p.r * O.zoom();
    for (const q of O.vechters) {
      const k = q.kamp ? 1 : -1, f = klem(u / 1.1), dx = k * (24 + Math.sin(t * 2.2) * 3) * s, y = py - Math.sqrt(Math.max(0, r * r - dx * dx)) - 5 * s;
      q.x = tussen(k > 0 ? W + 60 : -60, px + dx, f);
      q.y = tussen(H * 0.3, y, f) - Math.sin(f * Math.PI) * 90 - (f === 1 && !O.rust ? Math.max(0, Math.sin(t * 5.1 + q.kamp * 1.6)) ** 6 * 12 * s : 0);
      // De tik: allebei tegelijk naar het midden.
      const n = Math.floor(u / 0.62), z = Math.abs(Math.sin((u / 0.62) * Math.PI)), hoog = (n % 3) - 1;
      q.hoek = O.rust || u < 2.6 ? -1.35 : tussen(-1.75, -0.42 + hoog * 0.24, z ** 1.6);
      q.lang = q.kamp && u > 18.4 && u < 21.6 ? 0.24 : 1;
    }
    if (u > 2.9 && !O.rust && u < 18.4 && Math.abs(Math.sin((u / 0.62) * Math.PI)) > 0.97 && w.om("tok", 0.4)) {
      const x = (a.x + b.x) / 2, y = Math.min(a.y, b.y) - 30 * s;
      w.vonk(x, y, { n: 7, kleur: ["#FFFFFF", "#BDE9FF", "#FFE2B0"], kracht: 90, leven: 0.4, maat: 1.8 });
      if (u > 4.8 && Math.random() < 0.4) O.roep("TOK", x, y - 12, 13, "#FFFFFF");
    }
    if (w.eens("plink", P.duel + 18.4)) O.roep("PLINK", b.x - 20, b.y - 44 * s, 20, "#FFFFFF"), w.vonk(b.x - 26 * s, b.y - 34 * s, { n: 18, kleur: ["#FFFFFF", "#DCEBFF"], kracht: 110, leven: 0.8, maat: 2.4, hoekig: true });
    zeg([[P.duel + 1.4, a, "PAK JE TL-BUIS!"], [P.duel + 2.8, b, "WARM WIT OF KOEL WIT?"], [P.duel + 6.6, a, "DIE VAN JOU FLIKKERT."], [P.duel + 19.3, b, "DIE WAS NIEUW!", 16], [P.duel + 20.7, a, "HIER, IK HEB ER NOG EEN."], [P.duel + 22.2, b, "O. DANK JE."]]);
  };
  const buizen = (t) => {
    for (const q of O.vechters || []) {
      if (q.heel != null || q.op || q.hoek == null) continue;
      const c = w.c, x = q.x + q.kant * 10 * s, y = q.y - 21 * s, L = 40 * s * q.lang, h = q.kant > 0 ? q.hoek : Math.PI - q.hoek, E = [x + Math.cos(h) * L, y + Math.sin(h) * L], u = Math.min(t, OT.stil) - P.duel, aan = q.kamp && u > 5.6 && u < 9 && Math.sin(u * 13) > 0.5 ? 0.25 : q.lang < 1 ? 0 : 1, kl = q.kamp ? "255,176,96" : "140,205,255";
      streep(c, "#8E9AB6", 5 * s, [x, y], [x + Math.cos(h) * 4 * s, y + Math.sin(h) * 4 * s]);
      streep(c, `rgba(236,244,255,${0.35 + 0.65 * aan})`, 3 * s, [x + Math.cos(h) * 4 * s, y + Math.sin(h) * 4 * s], E);
      if (aan) optellen(c, () => {
        for (const [k, b] of [[0.14, 20], [0.3, 11], [0.7, 5]]) streep(c, `rgba(${kl},${k * aan})`, b * s, [x, y], E);
        lichtvlek(c, (x + E[0]) / 2, (y + E[1]) / 2, 44 * s, kl, 0.35 * aan);
      });
    }
  };

  V.begin?.(O);

  // ---- vliegen en vechten zolang iedereen nog tegen iedereen is
  const chaos = (t, dt, heftig) => {
    // Steeds meer schepen erbij, elk met een eigen reden om boos te zijn.
    const wil = Math.round(tussen(0, P.kies ? hoogstens * 0.6 : hoogstens, fase(t, 5.5, 17)));
    if (t > 5.5 && O.schepen.filter((a) => !a.vast).length < wil && w.om("erbij", 0.32)) O.erbij(V.troepen[O.id % V.troepen.length]);
    for (const a of O.schepen) {
      if (a.vast) continue;
      if (t > a.tot) {
        a.tot = t + 1.2 + Math.random() * 2;
        const naar = O.prooi && O.prooi !== a ? O.prooi : Math.random() < 0.55 && O.planeten.length ? een(O.planeten) : null;
        const [x, y] = naar ? (naar.p ? O.plek(naar) : [naar.x, naar.y]) : [W * (0.06 + Math.random() * 0.88), H * (0.06 + Math.random() * 0.72)];
        a.naar = [klem(x + (Math.random() - 0.5) * 210, 30, W - 30), klem(y + (Math.random() - 0.5) * 170, 40, H - 60)];
      }
      const dx = a.naar[0] - a.x, dy = a.naar[1] - a.y, d = Math.hypot(dx, dy) || 1, trek = 260 * O.snel;
      a.vx += (dx / d) * trek * dt + (a.duwx || 0) * dt;
      a.vy += (dy / d) * trek * dt + (a.duwy || 0) * dt;
      a.duwx = a.duwy = 0;
      const v = Math.hypot(a.vx, a.vy), top = (110 + heftig * 90) * O.snel;
      if (v > top) {
        a.vx *= top / v;
        a.vy *= top / v;
      }
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.kop = Math.atan2(a.vy, a.vx);
      a.bocht = klem((a.vy || 0) / 120, -1, 1);
      if (t > a.klaar && t > 6.4 && !["astronaut", "wacht"].includes(a.wat) && !a.tol) {
        a.klaar = t + tussen(1.5, 0.55, heftig) * (0.7 + Math.random() * 0.7);
        const doel = O.prooi && Math.random() < 0.7 ? O.prooi : Math.random() < 0.6 && O.planeten.length ? een(O.planeten) : een(O.schepen);
        if (doel && doel !== a) O.schiet(a.x, a.y, doel, kleurVan(a));
      }
    }
  };
  const vecht = (t, dt) => {
    const heftig = fase(t, 6, OT.stil - 6);
    for (const q of O.later.filter(([u]) => t >= u)) q[1]();
    O.later = O.later.filter(([u]) => t < u);
    if (P.kies && !O.kampen && t > P.kies + 0.6) kiezen();
    // De moederschepen komen een voor een binnen. En dan is er altijd wel iemand blij.
    if (P.moeders && O.kampen && !V.moeders) for (const k of [0, 1]) if (w.eens(`moeder${k}`, P.moeders + k * 1.5)) {
      const m = O.moeder(k, { sprong: true });
      O.straks(0.5, () => {
        w.vonk(m.x - m.kant * 60, m.y, { n: 30, kleur: ["#FFFFFF", KAMPKLEUR[k].kl], kracht: 260, leven: 0.8, maat: 2.6 });
        leger(k).slice(0, 3).forEach((a, i) => O.straks(0.3 + i * 0.35, () => O.roep("MAMA!", a.x, a.y - 28, 16, "#FFFFFF")));
      });
      O.straks(2.3, () => O.roep(k ? "WIE HEEFT MIJN KLEINTJE GEPEST?" : "JAS DICHT! HET TOCHT IN DE RUIMTE!", m.x, m.y - 44 * m.maat * s, 15, ["#BDEBFF", "#FFC2AE"][k]));
    }
    for (const m of O.moeders) if (m) loopM(m, t, dt);
    const pauze = koffie(t, dt);
    if (!pauze) O.kampen ? kampvecht(t, dt) : chaos(t, dt, heftig);
    if (P.bel) belletje(t, dt);
    duwen(t);
    duel(t);
    for (const a of O.schepen) {
      if (a.vast) continue;
      a.tol = Math.max(0, a.tol - dt);
      a.rol += dt * (a.tol ? 11 : 0);
      if (!a.tol) a.rol = rechtom(a.rol) * (1 - Math.min(1, dt * 6));
      a.brand = Math.max(0, a.brand - dt);
      if (a.brand && !a.binnen && w.om(`b${a.id}`, 0.09)) {
        w.vonk(a.x, a.y - 4, { n: 1, kleur: VUUR, kracht: 20, leven: 0.5, maat: 5 });
        w.vonk(a.x, a.y - 8, { n: 1, kleur: ROOK, kracht: 12, leven: 1.4, maat: 5, rook: true });
      }
    }
    if (pauze) return V.pauze?.(O, t, dt);
    // De planeten schieten terug.
    const eten = O.fase === "eten";
    for (const l of O.planeten) {
      l.kanon = Math.min(1, l.kanon + dt * (t > 7 + (l.uit - 9) * 0.25 ? 1.2 : 0));
      if (l.kanon < 1 || t < l.klaar || eten) continue;
      l.klaar = t + tussen(2.4, 0.9, heftig) * (0.7 + Math.random() * 0.7) * (O.kampen ? 1.5 : 1);
      const doel = V.samen && O.kampen ? O.reus : O.kampen ? (Math.random() < 0.3 && O.moeders[1 - l.kamp]) || een(O.schepen.filter((a) => a.kamp === 1 - l.kamp && !a.vast && !a.binnen)) : Math.random() < 0.35 && O.planeten.length > 1 ? een(O.planeten.filter((q) => q !== l)) : een(O.schepen);
      if (!doel) continue;
      const [x, y] = O.plek(l), r = l.p.r * O.zoom(), [dx, dy] = doel.p ? O.plek(doel) : [doel.x, doel.y];
      l.richt = Math.atan2(dy - (y - r), dx - x);
      O.schiet(x + Math.cos(l.richt) * 12, y - r - 4 + Math.sin(l.richt) * 12, doel, O.kampen ? KAMPKLEUR[l.kamp].kl : "#FFD27A");
      l.schok = Math.max(l.schok, 0.4);
    }
    // Af en toe slokt het zwarte gat een schip op en spuugt het weer uit.
    if (O.gat && t > 16 && !V.gatBezig && !eten && w.om("slok", 4.4)) {
      const [gx, gy] = O.plek(O.gat), a = O.schepen.filter((q) => !q.vast && !q.reis && !q.held && !q.binnen).sort((p, q) => Math.hypot(p.x - gx, p.y - gy) - Math.hypot(q.x - gx, q.y - gy))[0];
      if (a) a.reis = { t0: t, x: a.x, y: a.y };
    }
    for (const a of O.schepen) {
      if (!a.reis) continue;
      const [gx, gy] = O.plek(O.gat), f = (t - a.reis.t0) / 1.3;
      if (f < 1) {
        a.x = tussen(a.reis.x, gx, f * f);
        a.y = tussen(a.reis.y, gy, f * f);
        a.krimp = 1 - f * 0.85;
        a.rol += dt * 10;
      } else {
        O.knal(gx, gy, 16, ["#FFB27A", "#C9A6FF", "#fff"]);
        O.gat.schok = 1;
        const h = Math.random() * 6.28;
        Object.assign(a, { reis: null, krimp: 1, vx: Math.cos(h) * 320, vy: Math.sin(h) * 320, tol: 1.6, tot: t + 1.6 });
        a.naar = [klem(a.x + a.vx, 30, W - 30), klem(a.y + a.vy, 40, H - 60)];
      }
    }
    if (t > 7 && !eten && O.schepen.length && w.om("roep", klein ? 2.4 : O.kampen ? 1.7 : 1.3)) {
      const L = O.schepen.filter((a) => !a.moeder && !a.binnen && !a.op1), a = een(L);
      if (a) O.roep(een(O.kampen && (!V.kreten || Math.random() < 0.6) ? KAMPKREET : V.kreten || OORLOGKREET), a.x, a.y - 30, 12, a.kamp != null ? KAMPKLEUR[a.kamp].kl : undefined);
    }
    V.vecht?.(O, t, dt);
  };

  // Een figuur zoals het in de oorlog was, op (x, y). plat: om zijn as gedraaid, zoals een kaart.
  O.teken = (a, x, y, { plat, t = O.t, schaal = 1, hoek = 0, armen = 0, zwaai = false, kant = a.kijk || 1 } = {}) => {
    const wat = a.wat === "scooter" && a.heel != null && armen ? "alien" : a.wat, rest = { boos: a.boos, armen, zwaai, zit: false, kabel: 0, grijp: 6, t };
    if (plat != null) return w.zet(x, y, (c) => (c.scale(plat, 1), TEKEN[wat](c, t, rest)), { hoek, schaal, kant, maat: Math.max(FIGUURMAAT[wat] || 58, 60) });
    w.zet(x, y, wat, { ...rest, hoek, schaal, kant });
  };
  const namen = Object.keys(OORLOGSEINDE), keus = w.einde && OORLOGSEINDE[w.einde] ? w.einde : een(namen.filter((n) => n !== _laatsteEinde)), E = OORLOGSEINDE[keus](O), SLOT = OT.golf + E.tot, EIND = SLOT + (V.slot ? 4.2 : 1);
  _laatsteEinde = keus;
  // Een golf van energie: een paar ringen over elkaar, met glinsters erin.
  const energiegolf = (r, f, t) => {
    const c = w.c, dik = 1 + r / 900;
    optellen(c, () => {
      for (const [i, [b, a]] of [[72, 0.1], [34, 0.2], [13, 0.42], [3, 1]].entries()) {
        c.strokeStyle = `rgba(${E.kleur[i]},${a * f})`;
        c.lineWidth = b * dik;
        c.beginPath();
        c.arc(T.x, T.y, r, 0, TAU);
        c.stroke();
      }
      const n = klein ? 34 : 72;
      for (let i = 0; i < n; i++) {
        const h = Math.PI * (0.92 + husselen(i, 81) * 0.76) + (husselen(i, 82) - 0.5) * t * 0.1, q = r - husselen(i, 83) ** 2 * 130;
        if (q > 4) lichtvlek(c, T.x + Math.cos(h) * q, T.y + Math.sin(h) * q, 3 + husselen(i, 84) * 9, E.kleur[2], f * (0.35 + 0.65 * Math.abs(Math.sin(t * 7 + i))));
      }
    });
  };

  const teken = (t) => {
    const c = w.c, dt = Math.min(0.05, O.t ? t - O.t : 0.03);
    O.t = t;
    O.dt = dt;
    const k = w.camera(), g = t - OT.golf;
    for (const l of lijven) [l.p.sx, l.p.sy] = [l.p.x * k.z + k.x, l.p.y * k.z + k.y];
    const ver = Math.hypot(Math.max(T.x, W - T.x), Math.max(T.y, H - T.y)) + 40, straal = g < 0 ? -1 : (g / E.golf) * ver;
    const golf = (x, y) => Math.hypot(x - T.x, y - T.y) < straal;
    const woede = fase(t, 7, OT.stil * 0.7) * (g < 0 ? 1 : 1 - fase(g, 0, E.golf + 0.8)) * (1 - 0.6 * w.zacht("rust", O.rust || O.fase === "eten" ? 1 : 0, 2)), gloed = glad(fase(t, OT.stil - 0.5, OT.stil + 3)) * (1 - glad(fase(g, 1, 4)));

    // De hemel kleurt langzaam rood; het beeld trilt mee.
    w.achter(() => {
      const q = w.c.createRadialGradient(W / 2, H * 0.4, 40, W / 2, H * 0.4, Math.hypot(W, H) * 0.7);
      q.addColorStop(0, `rgba(190,40,30,${0.2 * woede})`);
      q.addColorStop(1, `rgba(90,10,20,${0.34 * woede})`);
      w.c.fillStyle = q;
      w.c.fillRect(0, 0, W, H);
      if (gloed) goudstralen(w, T, t, gloed);
      // Bij welk kamp een planeet hoort, zie je aan de gloed eromheen.
      if (O.kampen && t < OT.stil + 0.6 && !V.samen) optellen(w.c, () => {
        for (const l of O.planeten) lichtvlek(w.c, ...O.plek(l), l.p.r * O.zoom() * 2.1, KAMPKLEUR[l.kamp].rgb, 0.5 * fase(t, P.kies + 0.6, P.kies + 2) * (1 - fase(t, OT.stil, OT.stil + 0.6)));
      });
    });
    const tril = t < OT.stil && !O.rust ? fase(t, 14, OT.stil - 5) * 3.2 * (O.fase === "eten" ? 0.2 : 1) + (O.duwt ? 2.4 * fase(t, P.duwen + 1.9, OT.stil) : 0) : 0;
    w.schud = [Math.sin(t * 33) * tril, Math.cos(t * 29) * tril];

    if (t < OT.stil) {
      V.aanleiding?.(O, t, dt);
      vecht(t, dt);
    }
    if (w.eens("bevries", OT.stil)) {
      for (const v of w.vonken) v.vast = true;
      for (const v of w.knallen) v.vast = true;
      for (const a of O.schepen) a.reis = null;
    }
    // Eerst een diepe teug: alles schuift een stukje naar haar toe.
    const teug = E.adem ? glad(fase(t, OT.golf - 1.3, OT.golf)) * (g < 0 ? 1 : 0) : 0;
    // Wat de golf raakt: rook en vonken waaien uit, tenzij dit einde ze zelf wil houden.
    if (straal > 0) {
      w.knallen = w.knallen.filter((v) => {
        if (!v.e && !golf(v.x, v.y)) return true;
        if (E.knal && v.vast) return E.knal(v, t);
        w.vonk(v.x, v.y, { n: 12, kleur: ["#FFE9A8", "#FFFFFF", "#FFD27A"], kracht: 60, leven: 1.2, maat: 2.4 });
        return false;
      });
      for (const v of w.vonken) if (v.vast && golf(v.x, v.y)) {
        const h = Math.atan2(v.y - T.y, v.x - T.x), snel = E.houd ? 14 : 260 + Math.random() * 300;
        Object.assign(v, { vast: false, t: 0, leven: E.houd ? 3 + Math.random() * 4 : 0.6 + Math.random() * 0.7, kleur: een(E.houd ? ["#FFFFFF", "#BDE9FF", "#8FD3FF"] : GOUD), rook: false, vx: Math.cos(h) * snel, vy: Math.sin(h) * snel + (E.houd ? 10 : 0), tekst: null, maat: 2.4 });
      }
    }
    for (const l of lijven) {
      if (l.heel == null && straal > 0 && golf(l.p.sx, l.p.sy)) {
        l.heel = t;
        w.vonk(l.p.sx, l.p.sy, { n: 9, kleur: GOUD, kracht: 46, leven: 1.2, maat: 2.4 });
      }
      const na = l.heel == null ? 0 : t - l.heel, z = k.z || 1, X = l.heel == null ? null : E.lijf?.(l, na);
      if (l.heel != null) {
        l.schade = Math.max(0, l.schade - dt * 1.6);
        l.kanon = Math.max(0, l.kanon - dt * 2);
        l.trek = l.trek.map((q) => q * Math.exp(-dt * 3.5));
      }
      l.schok = Math.max(0, l.schok - dt * 2.4);
      const eerst = l.heel == null ? 1 : Math.max(0, 1 - na * 1.4), oplicht = l.heel != null ? Math.min(1, na * 5) * Math.exp(-na * 0.8) : 0;
      let licht = 1, schaal = 1 + oplicht * 0.18;
      if (l.p.soort === "planeet") licht = 1 - 0.55 * l.schade;
      else if (l.p.soort === "ster") licht = 1 - 0.75 * fase(t, (l.uit * OT.stil) / 32, (l.uit * OT.stil) / 32 + 1.2) * eerst;
      else if (l.p.soort === "zon") licht = 1 - 0.45 * fase(t, OT.stil * 0.4, OT.stil * 0.85) * eerst;
      else if (l === O.nova) {
        const vol = fase(t, OT.stil * 0.5, OT.stil - 1) * eerst;
        schaal *= 1 + vol * 0.9;
        licht = 1 + vol * 0.5;
      } else if (l === O.gat) schaal *= 1 + 0.35 * fase(t, OT.stil * 0.5, OT.stil * 0.85) * eerst + l.schok * 0.2;
      const j = t < OT.stil ? l.schok * 4 : 0;
      w.duw(l.p, { dx: (l.trek[0] + w.schud[0] + Math.sin(t * 47) * j + (T.x - l.p.sx) * 0.05 * teug + (X?.dx || 0)) / z, dy: (l.trek[1] + w.schud[1] + Math.cos(t * 41) * j + (T.y - l.p.sy) * 0.05 * teug + (X?.dy || 0)) / z, schaal: schaal * (l.extra || 1), sx: X?.sx ?? 1, hoek: l.draai || 0, licht: Math.round((licht + oplicht * 1.1) * (X?.licht ?? 1) * 20) / 20 });
      const [x, y] = O.plek(l), r = l.p.r * z;
      if (X) E.over?.(l, na, x + (X.dx || 0), y + (X.dy || 0), r);
      if (l.p.soort !== "planeet") continue;
      if (l.kanon) w.zet(x, y - r + 3 + (1 - l.kanon) * 12, "kanon", { richt: l.richt, schaal: l.kanon * klem(z, 0.6, 1.3) });
      const sinds = t - (l.geraakt ?? -9);
      if (l.schade < 0.35 && sinds < 0.5 && t < OT.stil) w.schild(x, y, r + 9, 1 - sinds / 0.5);
      if (t < OT.stil && l.schade > 0.3 && w.om(`r${l.p.id}`, klein ? 0.34 : 0.2)) w.vonk(x + (Math.random() - 0.5) * r, y - r * 0.4, { n: 1, kleur: l.schade > 0.7 && Math.random() < 0.5 ? VUUR : ROOK, kracht: 14, leven: 1.9, maat: 5, rook: true });
    }

    // ---- kogels
    for (const q of O.kogels) {
      if (t < OT.stil) {
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        q.over -= dt;
        // Een schip kan intussen zijn weggevlogen: dan vliegt het schot door, de ruimte in.
        if (q.over <= 0 && q.doel) {
          if (q.doel.p || q.doel.vast || Math.hypot(q.doel.x - q.x, q.doel.y - q.y) < 38) O.raak(q.doel, q.x, q.y, q.dik);
          else Object.assign(q, { doel: null, over: 1.4 });
        }
      } else if (q.heel == null && straal > 0 && golf(q.x, q.y)) q.heel = t;
    }
    O.kogels = O.kogels.filter((q) => q.over > 0 && !q.op);
    for (const q of O.kogels) {
      if (q.heel != null && E.kogel) {
        if (!E.kogel(q, t - q.heel)) q.op = true;
        if (keus !== "supernova") continue;
      }
      w.schicht(q.x, q.y, Math.atan2(q.vy, q.vx), q.dik, q.kleur);
    }
    V.onder?.(O, t);
    // Elk kamp zijn eigen spoor van licht.
    if (O.kampen && t < OT.golf) optellen(c, () => {
      for (const a of O.schepen) {
        if (a.vast || a.binnen || a.heel != null || a.kamp == null) continue;
        if (t < OT.stil && w.om(`sp${a.id}`, 0.045)) a.spoor.push([a.x, a.y]), a.spoor.length > 11 && a.spoor.shift();
        const kl = KAMPKLEUR[a.kamp].rgb, L = a.spoor;
        if (L.length > 2 && !O.rust) {
          const v = c.createLinearGradient(...L[0], a.x, a.y);
          v.addColorStop(0, `rgba(${kl},0)`);
          v.addColorStop(1, `rgba(${kl},.6)`);
          streep(c, v, 3.4 * s, ...L, [a.x, a.y]);
        }
        lichtvlek(c, a.x, a.y, 34 * s * (a.krimp ?? 1), kl, 0.42);
      }
    });

    // ---- de schepen
    for (const a of O.schepen) {
      if (a.op) continue;
      if (a.heel == null && straal > 0 && golf(a.x, a.y)) {
        Object.assign(a, { heel: t, van: [a.x, a.y], rol0: rechtom(a.rol), brand: 0, tol: 0, u: Math.random(), krimp: 1 });
        E.raak?.(a, t);
      }
      if (a.heel != null) {
        if (!a.op) E.schip(a, t, t - a.heel);
        continue;
      }
      if (a.binnen) continue;
      // Een jager wijst met zijn neus waar hij heen gaat, de rest helt een beetje mee.
      const kop = a.kop ?? (a.vx < 0 ? Math.PI : 0), stil = t >= OT.stil;
      if (a.zijde == null || Math.abs(Math.cos(kop)) > 0.14) a.zijde = Math.cos(kop) < 0 ? -1 : 1;
      const helt = a.vast ? 0 : rechtom(a.zijde < 0 ? kop - Math.PI : kop) * (vliegt(a) ? (O.kampen ? 1 : 0.6) : 0.3);
      if (!stil) a.helt = a.helt == null ? helt : a.helt + rechtom(helt - a.helt) * Math.min(1, dt * 11);
      const kant = (a.kijk = w.kijk(a.id, a.vast ? a.kant || 1 : stil ? 0 : a.zijde * 100)), basis = { kant, hoek: a.rol + (a.helt || 0), schaal: (a.krimp ?? 1) * (a.maat ?? 1), ...(stil ? { t: OT.stil } : {}) };
      const x = a.x + (T.x - a.x) * 0.06 * teug, y = a.y + (T.y - a.y) * 0.06 * teug;
      if (a.wat === "alien") w.zet(x, y, "alien", { ...basis, boos: a.boos, zit: a.zit, vuist: !stil && !O.rust });
      else if (a.wat === "astronaut") {
        w.zet(x + kant * 12 * s, y - 6 * s, "wittevlag", { ...basis, kant: 1 });
        w.zet(x, y, "astronaut", { ...basis, kabel: 0, nood: true });
      } else w.zet(x, y, a.wat, { ...basis, rol: vliegt(a) ? (a.bocht || 0) * a.zijde : 0, boos: a.moeder ? 0 : a.boos, grijp: 6, straal: a.wat === "ufo" && !O.kampen && !stil && t > 14 && Math.sin(t * 0.9 + a.klaar) > 0.6 ? 80 : 0 });
      if (a.moeder && t - (a.geraakt ?? -9) < 0.5 && !stil) {
        c.save();
        c.translate(x, y);
        c.scale(1.7, 1);
        w.schild(0, 0, 40 * a.maat * s, (1 - (t - a.geraakt) / 0.5) * 0.7);
        c.restore();
      }
      // Koffie.
      if (O.rust && !a.moeder && t > P.koffie + 0.8) {
        const M = a === O.reus ? [[-70, 60], [-46, 84], [-18, 96], [14, 98], [44, 86], [70, 62]] : [[kant * 15, 3]];
        for (const [i, [dx, dy]] of M.entries()) w.zet(x + dx * s, y + (dy - Math.max(0, Math.sin(t * 1.7 + a.klaar + i)) ** 4 * 5) * s, "mok", { schaal: a === O.reus ? 1.5 : 1.05 }), w.om(`damp${a.id}${i}`, 0.5) && w.vonk(x + dx * s, y + (dy - 8) * s, { n: 1, kleur: ["#FFFFFF"], kracht: 4, leven: 1, maat: 2.4, rook: true });
      }
    }
    if (O.moeders[1] && P.bel && t > P.bel - 2 && t < OT.stil) {
      // De deurbel, met een lampje.
      const [x, y] = O.opschip(O.moeders[1], 47, rug(47)), u = t - (O.gebeld ?? -9);
      optellen(c, () => lichtvlek(c, x, y, 9, "255,226,140", 0.9));
      if (u < 1.2) for (const k of [0, 0.3]) u > k && w.boog(x, y, (u - k) * 46, `rgba(255,240,200,${0.8 * (1 - (u - k) / 1.2)})`, 1.6);
    }
    stralen(t, straal);
    buizen(t);
    // Welk kamp waar staat, in grote letters.
    if (P.kies && t > P.kies + 1.4 && t < P.kies + 5.6) {
      const op = fase(t, P.kies + 1.4, P.kies + 2) * (1 - fase(t, P.kies + 4.9, P.kies + 5.6)), N = V.kampen || ["TEAM BLAUW", "TEAM ROOD"];
      c.globalAlpha = op;
      for (const k of [0, 1]) {
        const tekst = vert(N[k]), maat = Math.min(klein ? 24 : 38, ((staand ? W : W * 0.46) * 1.35) / tekst.length);
        w.letters(tekst, staand ? W * 0.5 : W * (k ? 0.75 : 0.25), staand ? H * (k ? 0.1 : 0.78) : H * 0.13, maat, KAMPKLEUR[k].kl, op > 0.02);
      }
      c.globalAlpha = 0.92;
    }
    V.boven?.(O, t, straal);

    // ---- de stilte: alles donker, alleen Trinity licht op
    const donker = 0.74 * glad(fase(t, OT.stil, OT.stil + 1.4)) * (1 - glad(fase(g, 0, 1.2)));
    if (donker) {
      const q = c.createRadialGradient(T.x, T.y, 50, T.x, T.y, 330);
      q.addColorStop(0, "rgba(2,4,12,0)");
      q.addColorStop(1, `rgba(2,4,12,${donker})`);
      c.fillStyle = q;
      c.fillRect(-20, -20, W + 40, H + 40);
      const op = glad(fase(t, OT.stil + 1, OT.stil + 1.6)) * (1 - glad(fase(g, -0.4, 0.2))), tekst = vert(E.woord), maat = Math.min(klein ? 30 : 54, (W * 1.35) / tekst.length);
      c.globalAlpha = op;
      w.letters(tekst, W / 2, H * 0.42, maat, "#FFE9A8", op > 0.02);
      c.globalAlpha = 0.92;
    }
    w.eigen(w.trinityEl, `brightness(${(1 + gloed * 1.3).toFixed(2)}) sepia(${(gloed * 0.6).toFixed(2)}) saturate(${(1 + gloed).toFixed(2)})`);
    if (gloed) {
      optellen(c, () => lichtvlek(c, T.x, T.y, 215, "255,206,120", 0.75 * gloed));
      if (w.om("goudstof", 0.1)) w.vonk(T.x + (Math.random() - 0.5) * 120, T.y + (Math.random() - 0.5) * 90, { n: 1, kleur: GOUD, kracht: 14, leven: 1.6, maat: 2 });
    }
    for (const [u, duur, kracht] of E.golven?.(g) || [[g, E.golf, 1]]) if (u > 0 && u < duur * 1.1) energiegolf((u / duur) * ver, kracht * (0.45 + 0.55 * (1 - u / (duur * 1.1))), t);
    // Eén zachte flits, meer niet: dit mag nergens snel knipperen.
    if (E.flits && g > 0 && g < 1) {
      c.fillStyle = `rgba(235,244,255,${E.flits * (1 - g) ** 2.2})`;
      c.fillRect(-20, -20, W + 40, H + 40);
    }
    E.slot?.(t, g);
    if (t > SLOT) V.slot?.(O, t, t - SLOT);
  };
  return { duur: EIND, teken };
}

// Van wanneer tot wanneer er bij het zwarte gat aan de kabel getrokken wordt.
const SLEEP = [21, 30];
const troepen = ["scooter", "jager", "stekel", "ufo", "jager", "vlinder", "stekel", "wacht", "jager", "astronaut", "inktvis", "scooter", "ufo", "satelliet"];
const OORLOGEN = {
  oorlog_buren: {
    naam: "Oorlog 1 · Burenruzie",
    troepen,
    stijlen: ["kampen", "kampen", "slag"],
    kampen: ["TEAM LINKS", "TEAM RECHTS"],
    // Twee buren gooien steentjes; een steen raakt een Komeetjager, en die schiet terug.
    begin: (O) => {
      const p = [...O.planeten].sort((a, b) => a.p.sx - b.p.sx), A = p[0], B = p.length > 1 ? p.at(-1) : null;
      const zet = (l, k) => {
        const a = O.erbij("alien", { vast: true, zit: !!l, kant: k, boos: 0.2, thuis: l });
        a.houvast = () => {
          if (l) [a.x, a.y] = [O.plek(l)[0], O.plek(l)[1] - l.p.r * O.zoom() + 1];
          else [a.x, a.y] = [O.W * (k > 0 ? 0.3 : 0.6), O.H * 0.3 + Math.sin(O.t * 2) * 4];
        };
        a.houvast();
        return a;
      };
      O.buur = [zet(A, 1), zet(B, -1)];
      O.buur.forEach((a, k) => (a.kamp = O.staand ? null : k));
      O.held = O.erbij("jager", { x: O.W * 0.5, y: -60, vast: true });
    },
    aanleiding: (O, t) => {
      const [a, b] = O.buur, w = O.w;
      O.buur.forEach((q) => {
        q.houvast();
        q.boos = tussen(0.2, 1, fase(t, 0.5, 3));
      });
      const raak = 5, mid = [(a.x + b.x) / 2, Math.min(a.y, b.y) - 74];
      for (const [i, t0] of [[0, 0.8], [1, 2.2], [0, 3.6]]) {
        const van = i ? b : a, naar = i ? a : b, f = (t - t0) / 1.4;
        if (f <= 0 || f >= 1 || (t0 === 3.6 && t > raak - 0.65)) continue;
        w.zet(tussen(van.x, naar.x, f), tussen(van.y, naar.y, f) - 18 - Math.sin(f * Math.PI) * 60, "steen", { hoek: t * 8 });
      }
      for (const [i, u, q] of [[0, 0.7, "MIJN PLEK!"], [1, 2.1, "NEE, DE MIJNE!"], [0, 3.5, "PAK AAN!"]]) if (w.eens(`z${u}`, u)) O.roep(q, (i ? b : a).x, (i ? b : a).y - 42 * O.s);
      if (t < raak) [O.held.x, O.held.y, O.held.vx] = [tussen(-60, mid[0], t / raak), tussen(mid[1] - 60, mid[1], t / raak), 1];
      if (w.eens("tik", raak)) {
        O.held.vast = false;
        O.held.tol = 1;
        O.knal(mid[0], mid[1], 18, ["#FFD27A", "#fff"]);
        O.roep("WIE DEED DAT?!", mid[0], mid[1] - 26, 16, "#FFD27A");
      }
    },
    slot: (O, t, u) => {
      // Buiten beeld gaat het gewoon door.
      for (const [q, x, tekst] of [[0.2, 60, "MIJN PLEK!"], [1.2, O.W - 70, "NEE, DE MIJNE!"], [2.2, 90, "WIL JE KOFFIE?"], [3.1, O.W - 60, "O. JA. LEKKER."]]) if (O.w.eens(`v${q}`, t - u + q)) O.roep(tekst, x, O.H * (x < 200 ? 0.34 : 0.3), 15, x < 200 ? "#9FF3AE" : "#FF8A94");
    },
  },
  oorlog_pakje: {
    naam: "Oorlog 2 · Het gestolen pakje",
    troepen,
    stijlen: ["chaos", "kampen"],
    kampen: ["TEAM TERUGGEVEN", "TEAM HOUDEN"],
    kreten: ["GEEF HIER!", "VAN MIJ!", "PAK HEM!", "IK HEB HET!", "NEE, IK!", "WAT ZIT ERIN?", "NIET SCHUDDEN!", "DIEF!"],
    begin: (O) => {
      O.koerier = O.erbij("scooter", { x: -60, y: O.H * 0.3, boos: 0, vast: true, kant: 1 });
      O.dief = O.erbij("scooter", { x: O.W + 60, y: O.H * 0.22, vast: true, kant: -1 });
      O.houder = O.koerier;
    },
    aanleiding: (O, t) => {
      const { W, H, w } = O, [k, d] = [O.koerier, O.dief];
      if (t < 4.6) {
        k.x = tussen(-60, W * 0.5, glad(t / 3.4));
        k.y = H * 0.3 + Math.sin(t * 3) * 5;
        d.x = t < 3.4 ? tussen(W + 60, W * 0.5 + 34, glad(fase(t, 1, 3.4))) : W * 0.5 + 34 + (t - 3.4) ** 2 * 170;
        d.y = H * 0.27;
        d.kant = t < 3.4 ? -1 : 1;
      }
      if (w.eens("tra", 1)) O.roep("PAKKETJE!", k.x + 40, k.y - 34, 13, "#9FF3AE");
      if (w.eens("jat", 3.4)) {
        O.houder = d;
        O.roep("HA! VAN MIJ!", d.x, d.y - 34, 15);
      }
      if (w.eens("dief", 4.1)) {
        O.roep("HOUD DE DIEF!", k.x, k.y - 36, 17, "#FFD27A");
        k.boos = 1;
      }
      if (w.eens("los", 4.6)) k.vast = d.vast = false;
    },
    vecht: (O, t) => {
      // Iedereen wil het pakje; het gaat van hand tot hand.
      O.prooi = t > 4.6 ? O.houder : null;
      if (t < 7 || !O.w.om("graai", 1.5)) return;
      const h = O.houder, a = O.schepen.filter((q) => q !== h && !q.vast && !q.reis).sort((p, q) => Math.hypot(p.x - h.x, p.y - h.y) - Math.hypot(q.x - h.x, q.y - h.y))[0];
      if (!a) return;
      O.vorige = [h.x, h.y, t];
      O.houder = a;
      h.tol = 0.8;
      O.knal((a.x + h.x) / 2, (a.y + h.y) / 2, 10, ["#FFD27A", "#fff"]);
    },
    boven: (O, t) => {
      const { w, T, s } = O, h = O.houder;
      let x = h.x, y = h.y - 38 * s;
      if (O.vorige && t < OT.stil) {
        const f = glad(fase(t, O.vorige[2], O.vorige[2] + 0.35));
        [x, y] = [tussen(O.vorige[0], x, f), tussen(O.vorige[1] - 38 * s, y, f)];
      }
      if (h.heel != null) O.los ||= [x, y, t];
      if (O.los) {
        // Het pakje blijft over. Eindelijk kan het open.
        const f = glad(fase(t, O.los[2] + 1, O.los[2] + 5));
        [x, y] = [tussen(O.los[0], O.W * 0.5, f), tussen(O.los[1], O.H * 0.4, f) + Math.sin(t * 1.6) * 5];
      }
      const open = O.open || Infinity;
      if (t < open) w.zet(x, y, "pakje", { schaal: 1.25 + (O.los ? 0.5 * glad(fase(t, O.los[2] + 2, O.los[2] + 6)) : 0), hoek: t < OT.stil ? Math.sin(t * 6) * 0.25 : Math.sin(t * 0.9) * 0.2 });
    },
    slot: (O, t, u) => {
      const { w } = O, x = O.W * 0.5, y = O.H * 0.4;
      O.open ||= t + 0.5;
      if (w.eens("open", O.open)) w.vonk(x, y, { n: O.klein ? 40 : 80, kleur: BOTS, kracht: 150, leven: 2.4, maat: 4, hoekig: true });
      if (t < O.open) return;
      // Er zit een briefje in.
      const f = glad(fase(t, O.open, O.open + 0.5)), regels = [vert("NIET THUIS GETROFFEN."), vert("UW PAKJE LIGT BIJ DE BUREN.")];
      w.zet(x, y, (c) => {
        romp(c, "#F6F1E2", "M-46 -16 L46 -18 L47 17 L-45 18Z", 50, 0, 0, false);
        c.fillStyle = "#2A3358";
        c.textAlign = "center";
        c.font = "700 6.4px Inter,system-ui,sans-serif";
        regels.forEach((q, i) => c.fillText(q, 0, -2 + i * 10, 84));
      }, { schaal: 2 * f + 0.01, hoek: Math.sin(t * 1.4) * 0.04, maat: 52 });
    },
  },
  oorlog_inktvis: {
    naam: "Oorlog 3 · De reuzeninktvis",
    rekt: true,
    // Hier vormen ze samen één team. Dat moeten ze nog wel leren. rekt: de lijnen rekken mee met wat er aan de planeten trekt.
    stijlen: ["kampen"],
    samen: true,
    kampen: ["IEDEREEN", "DE INKTVIS"],
    troep: [["jager", "scooter", "jager", "stekel", "wacht", "jager", "ufo", "stekel", "astronaut"]],
    troepen: ["jager", "scooter", "jager", "ufo", "wacht", "vlinder", "scooter", "jager", "astronaut", "scooter", "ufo"],
    kreten: ["WAT IS DAT?!", "SCHIET OP DE ARMEN!", "HIJ HEEFT MIJN PLANEET!", "BAH, INKT!", "TERUGTREKKEN!", "HIJ IS KIETELIG!", "VUUR!"],
    begin: (O) => {
      O.reus = O.erbij("inktvis", { x: O.W * 0.5, y: -160, vast: true, maat: 4.6, kant: 1 });
    },
    aanleiding: (O, t) => {
      const { W, H, w, reus } = O;
      reus.x = W * (0.5 + Math.sin(t * 0.35) * 0.16);
      reus.y = tussen(-160, H * 0.36, glad(fase(t, 1.5, 6))) + Math.sin(t * 1.3) * 10;
      if (w.eens("schaduw", 0.6)) O.roep("HUH, WIE DOET HET LICHT UIT?", W * 0.4, H * 0.5, 13, "#9FF3AE");
      if (w.eens("blub", 5.2)) O.roep("BLUB!!", reus.x, reus.y + 90, 34, "#C9A6FF");
    },
    vecht: (O, t) => {
      const { w, reus } = O;
      O.prooi = t > 6 ? reus : null;
      // Elke arm grijpt een planeet en schudt ermee.
      O.grepen = [...O.planeten].sort((a, b) => Math.hypot(a.p.sx - reus.x, a.p.sy - reus.y) - Math.hypot(b.p.sx - reus.x, b.p.sy - reus.y)).slice(0, O.klein ? 3 : 5);
      O.planeten.forEach((l) => {
        const i = O.grepen.indexOf(l), grip = i < 0 ? 0 : glad(fase(t, 7 + i, 8.4 + i));
        const f = Math.min(1, O.dt * 4), dx = Math.sin(t * 5 + i * 2) * 26 * grip, dy = (Math.cos(t * 4 + i) * 20 - 8) * grip;
        l.trek = [tussen(l.trek[0], dx, f), tussen(l.trek[1], dy, f)];
        l.grip = grip;
        l.schade = Math.min(0.85, l.schade + grip * O.dt * 0.05);
      });
      if (t > 8 && w.om("inkt", 1.1)) {
        const h = Math.random() * 3.14;
        for (let i = 0; i < 7; i++) w.vonken.push({ x: reus.x, y: reus.y + 60, vx: Math.cos(h) * (90 + i * 26), vy: Math.sin(h) * (90 + i * 26), t: 0, leven: 1.5, maat: 9, kleur: een(["#2B1450", "#3A2A66", "#1C0E38"]), rook: true });
        const a = een(O.schepen);
        if (a !== reus) a.tol = 1;
      }
    },
    onder: (O, t) => {
      if (!O.grepen) return;
      const los = O.reus.heel == null ? 1 : 1 - glad(fase(t, O.reus.heel, O.reus.heel + 0.7));
      O.grepen.forEach((l, i) => {
        if (!l.grip || !los) return;
        const [x1, y1] = O.plek(l), x0 = O.reus.x + (i - 2) * 20, y0 = O.reus.y + 40, f = l.grip * los, tt = Math.min(t, OT.stil);
        const P = Array.from({ length: 12 }, (_, j) => {
          const q = (j / 11) * f;
          return [tussen(x0, x1, q) + Math.sin(q * 7 + tt * 3 + i) * 16 * (1 - q), tussen(y0, y1, q) + Math.sin(q * 5 + tt * 2) * 12];
        });
        buisje(O.w.c, "#7443BE", 15, ...P);
        for (const [j, q] of P.entries()) if (j % 2) rond(O.w.c, "rgba(232,200,255,.5)", q[0] + 1.5, q[1] + 2.5, 2.4 * (1 - j / 16));
        const r = (l.p.r * O.zoom() + 4) * f;
        buisje(O.w.c, "#7443BE", 7 * f, ...Array.from({ length: 22 }, (_, j) => [x1 + Math.cos(j * 0.262 + i) * r, y1 + Math.sin(j * 0.262 + i) * r * 0.94]));
      });
    },
    slot: (O, t, u) => {
      for (const [q, tekst, m] of [[0.3, "BLUB.", 26], [1.6, "IK WILDE ALLEEN SPELEN.", 14]]) if (O.w.eens(`v${q}`, t - u + q)) O.roep(tekst, O.W * 0.5, 46, m, "#C9A6FF");
    },
  },
  oorlog_botsing: {
    naam: "Oorlog 4 · De kettingbotsing",
    stijlen: ["chaos", "kampen"],
    kampen: ["RECHTS HEEFT VOORRANG", "LINKS OOK"],
    troepen: ["scooter", "jager", "scooter", "ufo", "scooter", "jager", "satelliet", "scooter", "ufo", "wacht", "scooter", "jager", "astronaut"],
    kreten: ["TOET!", "TUUT TUUT!", "KIJK UIT!", "IK HAD VOORRANG!", "MIJN BUMPER!", "RECHTS VLIEGEN!", "RIJBEWIJS?!", "BOINK!"],
    begin: (O) => {
      O.snel = 1.35;
      O.een = O.erbij("scooter", { x: -60, y: O.H * 0.3, boos: 0, vast: true, kant: 1 });
      O.twee = O.erbij("scooter", { x: O.W + 60, y: O.H * 0.3, boos: 0, vast: true, kant: -1 });
    },
    aanleiding: (O, t) => {
      const { W, H, w, een: a, twee: b } = O, raak = 4;
      if (t < raak) {
        a.x = tussen(-60, W * 0.5 - 18, t / raak);
        b.x = tussen(W + 60, W * 0.5 + 18, t / raak);
        a.y = b.y = H * 0.3 + Math.sin(t * 3) * 5;
      }
      if (w.eens("la", 1)) O.roep("LALALA", a.x + 30, a.y - 34, 12, "#9FF3AE");
      if (w.eens("app", 1.8)) O.roep("EVEN APPEN…", b.x, b.y - 34, 12, "#8FD3FF");
      if (w.eens("boem", raak)) {
        O.knal(W * 0.5, H * 0.3, 40, [...VUUR, "#fff"]);
        O.roep("BOEM!", W * 0.5, H * 0.3 - 34, 30, "#FFD27A");
        Object.assign(a, { vast: false, boos: 1, tol: 1.4, vx: -260, vy: -120 });
        Object.assign(b, { vast: false, boos: 1, tol: 1.4, vx: 260, vy: 90 });
      }
    },
    vecht: (O, t) => {
      // Alles botst: schepen onderling, en op planeten en sterren als in een flipperkast.
      const { w } = O, L = O.schepen.filter((a) => !a.vast && !a.reis);
      if (O.kampen && O.fase !== "gevecht") return;
      const stuiter = (a, x, y, kracht) => {
        const d = Math.hypot(a.x - x, a.y - y) || 1;
        a.vx = ((a.x - x) / d) * kracht;
        a.vy = ((a.y - y) / d) * kracht;
        a.kop = Math.atan2(a.vy, a.vx);
        a.tol = O.kampen ? 0.6 : 0.9;
        a.stoot = t;
        a.tot = t + 0.7;
        a.naar = [klem(a.x + a.vx, 30, O.W - 30), klem(a.y + a.vy, 40, O.H - 60)];
      };
      for (const [i, a] of L.entries()) {
        if (t - (a.stoot ?? -9) < 0.45) continue;
        for (const b of L.slice(i + 1)) {
          if (Math.hypot(a.x - b.x, a.y - b.y) > 32) continue;
          const [x, y] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
          stuiter(a, x, y, 270);
          stuiter(b, x, y, 270);
          O.knal(x, y, 10, [...VUUR, "#fff"]);
          if (Math.random() < 0.3) a.brand = 3;
          if (w.om("boink", 0.5)) O.roep(een(["BOINK!", "KLENG!", "KRAK!"]), x, y - 18, 15, "#FFD27A");
          break;
        }
        for (const l of O.lijven) {
          const [x, y] = O.plek(l), r = l.p.r * O.zoom() + 12;
          if (l.p.soort === "nevel" || Math.hypot(a.x - x, a.y - y) > r) continue;
          stuiter(a, x, y, 300);
          l.schok = 1;
          l.schade = Math.min(1, l.schade + 0.06);
          O.knal(x, y, 6, ["#fff", "#FFD27A"]);
        }
      }
    },
    slot: (O, t, u) => {
      for (const [q, x, tekst] of [[0.2, 90, "SCHADEFORMULIERTJE?"], [1.5, O.W - 90, "IK HEB GEEN PEN."], [2.8, 60, "IK OOK NIET."]]) if (O.w.eens(`v${q}`, t - u + q)) O.roep(tekst, x, O.H * (x < 200 ? 0.34 : 0.3), 14, x < 200 ? "#9FF3AE" : "#8FD3FF");
    },
  },
  oorlog_gat: {
    naam: "Oorlog 5 · Het zwarte gat op hol",
    rekt: true,
    geenkoffie: true,
    nodig: "een zwart gat",
    kan: (w) => w.gaten.length > 0,
    gatBezig: true,
    troepen: ["scooter", "ufo", "jager", "satelliet", "scooter", "wacht", "jager", "vlinder", "scooter", "astronaut", "inktvis", "ufo"],
    kreten: ["HOU JE VAST!", "HET ZUIGT!", "MIJN KOFFIE!", "VOL GAS!", "HET WERKT NIET!", "LAAT LOS!", "IK WORD EEN SLIERT!", "WIE HEEFT HEM GEVOERD?"],
    begin: (O) => {
      O.voer = O.erbij("scooter", { x: -60, y: 0, boos: 0, vast: true, kant: 1 });
    },
    aanleiding: (O, t) => {
      const { w, voer: a } = O, [gx, gy] = O.plek(O.gat), k = gx > O.W / 2 ? 1 : -1;
      if (t < 5) {
        a.kant = k;
        a.x = t < 3 ? tussen(k > 0 ? -60 : O.W + 60, gx - k * 74, glad(t / 3)) : gx - k * 74;
        a.y = gy - 8 + Math.sin(t * 3) * 4;
        const f = fase(t, 3, 3.9);
        if (t > 1 && f < 1) w.zet(tussen(a.x + k * 14, gx, f), tussen(a.y - 6, gy, f) - Math.sin(f * Math.PI) * 26, "pakje", { schaal: 1 - f * 0.6, hoek: f * 6 });
      }
      if (w.eens("ham", 1.6)) O.roep("NIET VOEREN? ACH, ÉÉNTJE…", a.x + 30, a.y - 36, 12, "#9FF3AE");
      if (w.eens("slok", 3.9)) O.gat.schok = 1;
      if (w.eens("grom", 4.4)) O.roep("GROMMM…", gx, gy - 40, 24, "#FFB27A");
      if (w.eens("los", 5)) Object.assign(a, { vast: false, boos: 0 });
    },
    vecht: (O, t, dt) => {
      const { w } = O, [gx, gy] = O.plek(O.gat), macht = fase(t, 5, OT.stil - 6) * (1 - 0.35 * fase(t, SLEEP[0] + 1, SLEEP[0] + 4) * (1 - fase(t, SLEEP[1], SLEEP[1] + 0.4)));
      O.gat.extra = 1 + macht * 1.5;
      if (w.om("sliert", 0.05)) {
        const h = Math.random() * 6.28, r = 120 + Math.random() * 120, x = gx + Math.cos(h) * r, y = gy + Math.sin(h) * r;
        w.vonken.push({ x, y, vx: (gx - x) * 1.1 - (gy - y) * 0.6, vy: (gy - y) * 1.1 + (gx - x) * 0.6, t: 0, leven: 0.8, maat: 2.4, kleur: een(["#FFB27A", "#C9A6FF", "#fff"]) });
      }
      // Planeten en sterren rekken naar het gat toe; de schepen draaien er in een kolk omheen.
      for (const l of O.lijven) {
        if (l === O.gat) continue;
        const dx = gx - l.p.sx, dy = gy - l.p.sy, d = Math.hypot(dx, dy) || 1, ver = Math.min(d * 0.45, 95) * macht ** 1.5, f = Math.min(1, dt * 3);
        l.trek = [tussen(l.trek[0], (dx / d) * ver - (dy / d) * ver * 0.35 * Math.sin(t * 1.4), f), tussen(l.trek[1], (dy / d) * ver + (dx / d) * ver * 0.35 * Math.sin(t * 1.4), f)];
        l.draai = Math.sin(t * 2 + d) * 0.25 * macht;
        l.schade = Math.min(0.8, l.schade + macht * dt * 0.03);
      }
      // Halverwege wordt er zowaar samengewerkt: met zijn allen aan een kabel, om een planeet terug te trekken.
      const ploeg = t > SLEEP[0] && t < SLEEP[1] ? (O.ploeg ||= (() => {
        const l = [...O.planeten].sort((p, q) => Math.hypot(p.p.sx - gx, p.p.sy - gy) - Math.hypot(q.p.sx - gx, q.p.sy - gy))[0];
        return l ? { l, wie: O.schepen.filter((a) => !a.vast && !a.reis).slice(0, O.klein ? 4 : 7) } : null;
      })()) : null;
      if (ploeg) {
        const { l, wie } = ploeg, [lx, ly] = O.plek(l), h = Math.atan2(ly - gy, lx - gx), ruk = Math.sin(t * 5.2), sleur = (90 + ruk * 14) * fase(t, SLEEP[0] + 1.5, SLEEP[0] + 5);
        l.trek = [l.trek[0] + Math.cos(h) * sleur * dt * 3, l.trek[1] + Math.sin(h) * sleur * dt * 3];
        wie.forEach((a, i) => {
          const u = (i - (wie.length - 1) / 2) * 0.3, r = 118 + (i % 2) * 34 + ruk * 6, x = klem(lx + Math.cos(h + u) * r, 34, O.W - 34), y = klem(ly + Math.sin(h + u) * r, 44, O.H - 60), f = Math.min(1, dt * 3);
          Object.assign(a, { x: tussen(a.x, x, f), y: tussen(a.y, y, f), vx: Math.cos(h) * 40, vy: Math.sin(h) * 40, kop: h, tol: 0, rol: 0, naar: [x, y], tot: t + 1, klaar: t + 1, aan: true });
        });
        for (const [u, i, q] of [[0.2, 0, "SAMEN! AAN DE KABEL!"], [1.8, 1, "TREKKEN!"], [3.4, 2, "WIE TREKT ER NIET?"], [4.8, 3, "IK DUW!"], [6.4, 0, "HIJ KOMT! HIJ KOMT!"]]) if (wie[i] && w.eens(`tr${u}`, SLEEP[0] + u)) O.roep(q, wie[i].x, wie[i].y - 30, 15, "#FFE9A8");
      } else if (O.ploeg && w.eens("knap", SLEEP[1])) {
        O.roep("KNAP!", ...O.plek(O.ploeg.l), 30, "#FFFFFF");
        for (const a of O.ploeg.wie) {
          const h = Math.random() * TAU;
          Object.assign(a, { vx: Math.cos(h) * 330, vy: Math.sin(h) * 330, tol: 1.6, aan: false });
        }
      }
      for (const a of O.schepen) {
        if (a.vast || a.aan) continue;
        const dx = gx - a.x, dy = gy - a.y, d = Math.hypot(dx, dy) || 1, z = 520 * macht;
        a.duwx = (dx / d) * z * 0.5 - (dy / d) * z;
        a.duwy = (dy / d) * z * 0.5 + (dx / d) * z;
        if (d < 46) {
          a.duwx = -(dx / d) * 3000;
          a.duwy = -(dy / d) * 3000;
        }
        if (macht > 0.5) a.rol += dt * 5 * macht;
      }
    },
    onder: (O, t) => {
      // De kabels.
      if (!O.ploeg || t < SLEEP[0] + 0.8 || t > SLEEP[1]) return;
      const [x, y] = O.plek(O.ploeg.l), r = O.ploeg.l.p.r * O.zoom();
      for (const a of O.ploeg.wie) {
        const h = Math.atan2(a.y - y, a.x - x), f = fase(t, SLEEP[0] + 0.8, SLEEP[0] + 1.6), E = [tussen(a.x, x + Math.cos(h) * r, f), tussen(a.y, y + Math.sin(h) * r, f)];
        streep(O.w.c, "rgba(10,14,30,.7)", 3.4, [a.x, a.y], E), streep(O.w.c, "#E9D9B4", 1.7, [a.x, a.y], E);
      }
    },
    boven: (O, t) => {
      if (t < OT.golf) return;
      const f = O.gat.heel == null ? 0 : glad(fase(t, O.gat.heel, O.gat.heel + 2.4));
      O.gat.extra = tussen(2.5, 1, f);
      for (const l of O.lijven) if (l.draai) l.draai *= 1 - Math.min(1, (l.heel == null ? 0 : 1) * O.dt * 4);
    },
    slot: (O, t, u) => {
      const [gx, gy] = O.plek(O.gat);
      if (O.w.eens("boer", t - u + 0.4)) {
        O.gat.schok = 1.4;
        O.roep("BOERP", gx, gy - 34, 24, "#FFB27A");
        O.w.vonk(gx, gy, { n: 26, kleur: ["#FFB27A", "#C9A6FF", "#fff"], kracht: 80, leven: 1.2 });
      }
      if (O.w.eens("pardon", t - u + 2)) O.roep("PARDON", gx, gy - 34, 13, "#C9A6FF");
    },
  },
  oorlog_robots: {
    naam: "Oorlog 6 · Opstand van de satellieten",
    stijlen: ["kampen", "kampen", "slag"],
    kampen: ["TEAM STEKKER ERUIT", "TEAM UPDATE"],
    troep: [["jager", "scooter", "jager", "wacht", "jager", "vlinder", "astronaut"], ["robot", "robot", "ufo", "robot", "robot", "robot", "ufo"]],
    kampvan: (O, a) => (["robot", "ufo", "satelliet"].includes(a.wat) ? 1 : 0),
    troepen: ["robot", "robot", "jager", "robot", "scooter", "robot", "ufo", "robot", "wacht", "robot", "astronaut", "jager", "robot", "scooter"],
    kreten: ["MENSEN GEVONDEN", "UPDATE VERPLICHT", "WEERSTAND IS ONLOGISCH", "WACHTWOORD ONJUIST", "FOUT 404", "TREK DE STEKKER ERUIT!", "HEB JE HEM AL HERSTART?", "PIEP PIEP"],
    begin: (O) => {
      O.eerste = O.erbij("robot", { x: -60, y: O.H * 0.28, vast: true, kant: 1, boos: 0 });
    },
    aanleiding: (O, t) => {
      const { W, H, w, eerste: a } = O;
      if (t < 5.4) {
        a.x = tussen(-60, W * 0.5, glad(fase(t, 0, 2.6)));
        a.y = H * 0.28 + Math.sin(t * 2) * 4;
        a.boos = fase(t, 3, 4.4);
      }
      if (t > 2.6 && t < 3.2) {
        // Een bliksemschicht uit de lucht.
        const P = Array.from({ length: 8 }, (_, i) => [a.x + (i === 7 ? 0 : Math.sin(i * 5.3) * 16), tussen(-10, a.y - 12, i / 7)]);
        w.c.globalAlpha = 0.92 * (1 - fase(t, 2.8, 3.2));
        optellen(w.c, () => {
          for (const [k, b] of [["rgba(90,170,255,.16)", 22], ["rgba(130,200,255,.35)", 9], ["rgba(190,232,255,.8)", 3.4], ["#fff", 1.4]]) streep(w.c, k, b, ...P);
          lichtvlek(w.c, a.x, a.y - 12, 90, "150,210,255", 0.8);
        });
        w.c.globalAlpha = 0.92;
      }
      for (const [u, q, m] of [[2.7, "BZZZT!", 18], [3.6, "SYSTEEM… START…", 12], [4.6, "ALLES OPRUIMEN.", 17]]) if (w.eens(`q${u}`, u)) O.roep(q, a.x, a.y - 32, m, u < 3 ? "#AEE9FF" : "#FF8A94");
      if (w.eens("los", 5.4)) a.vast = false;
    },
    vecht: (O, t) => {
      const { w } = O, R = O.schepen.filter((a) => a.wat === "robot");
      for (const a of R) if (!a.vast) a.boos = 1;
      // Lasers: een rechte, trage straal, geen geflits.
      O.lasers = (O.lasers || []).filter((l) => t < l.t0 + 0.9);
      if (t > 7 && O.lasers.length < 3 && w.om("laser", 0.8)) {
        const a = een(R), doel = Math.random() < 0.6 && O.planeten.length ? een(O.planeten) : een(O.schepen.filter((q) => q.wat !== "robot"));
        if (a && doel) O.lasers.push({ a, doel, t0: t });
      }
      for (const l of O.lasers) if (!l.raak && t > l.t0 + 0.4) {
        l.raak = true;
        const [x, y] = l.doel.p ? O.plek(l.doel) : [l.doel.x, l.doel.y];
        O.raak(l.doel, x, y);
      }
    },
    boven: (O, t) => {
      const { w } = O, c = w.c;
      if (t < OT.golf) for (const l of O.lasers || []) {
        const f = Math.sin(fase(Math.min(t, OT.stil), l.t0, l.t0 + 0.9) * Math.PI), [x, y] = l.doel.p ? O.plek(l.doel) : [l.doel.x, l.doel.y];
        c.globalAlpha = 0.9 * f;
        optellen(c, () => {
          for (const [k, b] of [["rgba(255,40,60,.12)", 20], ["rgba(255,60,76,.3)", 9], ["rgba(255,120,130,.75)", 3.6], ["#FFF0F0", 1.4]]) streep(c, k, b * f + 0.2, [l.a.x, l.a.y], [x, y]);
          lichtvlek(c, x, y, 34, "255,90,80", 0.85);
        });
        c.globalAlpha = 0.92;
      }
    },
    slot: (O, t, u) => {
      for (const [q, tekst] of [[0.3, "OPNIEUW OPSTARTEN… 1%"], [1.7, "OPNIEUW OPSTARTEN… 2%"], [3, "UPDATE MISLUKT."]]) if (O.w.eens(`v${q}`, t - u + q)) O.roep(tekst, O.W * 0.5, 46, 14, "#8FD3FF");
    },
  },
  oorlog_slag: {
    naam: "Oorlog 7 · De grote ruimteslag",
    troepen,
    stijlen: ["slag"],
    // De moederschepen zijn er hier al vanaf het begin.
    moeders: true,
    // Twee moederschepen op een smal ruimtepad. Iemand moet er achteruit.
    begin: (O) => {
      const y = O.H * (O.staand ? 0.42 : 0.38);
      for (const k of [0, 1]) O.moeder(k, { x: k ? O.W * 1.35 : -O.W * 0.35, y: y + (k ? -10 : 10), naar: [k ? O.W * 1.35 : -O.W * 0.35, y] });
    },
    aanleiding: (O, t) => {
      const { W, H, w, s } = O, [a, b] = O.moeders, half = 108 * a.maat * s * 0.9;
      // Neus aan neus. En later netjes allebei achteruit, om beter te kunnen schieten.
      if (t < 9.8) for (const [k, m] of [[0, a], [1, b]]) {
        const f = glad(fase(t, 0, 3.4)), x = W * 0.5 + (k ? 1 : -1) * (half + 16);
        (m.x = tussen(k ? W + half * 1.6 : -half * 1.6, x, f) + (t > 3.4 ? Math.sin(t * 1.4) * 3 : 0)), (m.naar = [m.x, H * (O.staand ? 0.42 : 0.38) + (k ? -10 : 10)]);
      } else if (w.eens("achteruit", 9.8)) for (const [k, m] of [[0, a], [1, b]]) m.naar = O.staand ? [W * (k ? 0.6 : 0.4), H * (k ? 0.13 : 0.7)] : [W * (k ? 0.86 : 0.14), H * (k ? 0.25 : 0.2)];
      const zeg = (k, tekst, maat = 17) => O.roep(tekst, O.moeders[k].x, O.moeders[k].y - 46 * a.maat * s, maat, ["#BDEBFF", "#FFC2AE"][k]);
      for (const [u, k, q, m] of [[2.6, 0, "TOET!", 26], [3.3, 1, "TOET TOET!", 26], [4.2, 1, "JIJ MOET ACHTERUIT."], [5.4, 0, "NEE, JIJ. IK WAS EERST."], [6.7, 1, "IK STA HIER AL SINDS DINSDAG."], [8, 0, "KINDEREN!", 24], [8.7, 1, "KINDEREN!", 24]]) if (w.eens(`m${u}`, u)) zeg(k, q, m);
      if (w.eens("ja", 9.5)) O.straks(0.2, () => O.schepen.filter((q) => !q.vast).slice(0, 3).forEach((q, i) => O.straks(i * 0.3, () => O.roep("JA, MAMA?", q.x, q.y - 28, 15, "#FFFFFF"))));
    },
    slot: (O, t, u) => {
      for (const [q, x, tekst] of [[0.2, O.W - 100, "ZULLEN WE ALLEBEI ACHTERUIT?"], [1.7, 80, "DAT KAN OOK."], [2.9, O.W - 80, "TOET."]]) if (O.w.eens(`v${q}`, t - u + q)) O.roep(tekst, x, O.H * (x < 200 ? 0.34 : 0.3), 15, x < 200 ? "#BDEBFF" : "#FFC2AE");
    },
  },
};
for (const [k, V] of Object.entries(OORLOGEN)) AVONTUREN[k] = { naam: V.naam, nodig: V.nodig || "", zeldzaam: true, scherm: true, schieten: true, oorlog: true, maak: (w) => (V.kan && !V.kan(w) ? null : oorlog(w, V)) };
// ---- arcade: een oud spel, midden in je eigen sterrenbeeld. Ze staan in een eigen bestand, dat pas laadt als er een nodig is.
// Per scène: sleutel, naam, wordt er geschoten, en zet hij je hele sterrenbeeld op zijn kop?
const ARCADE_LIJST = [
  ["arcade_lasser", "De Lasser", true],
  ["arcade_vloot", "De vloot zakt", true],
  ["arcade_baas", "Eindbaas", true],
  ["arcade_held", "Iets in het zwarte gat", true],
  ["arcade_rotsen", "Rotsenveld", true],
  ["arcade_straal", "Straal opladen", true],
  ["arcade_vuur", "Volle vuurkracht", true],
  ["arcade_happer", "Happer"],
  ["arcade_slang", "Lichtslang"],
  ["arcade_race", "Zweefrace"],
  ["arcade_flipper", "Flipperkast"],
  ["arcade_pong", "Planetenpingpong"],
  ["arcade_lander", "Maanlanding"],
  ["arcade_storing", "Kortsluiting", false, true],
  ["arcade_rij", "Volle rij", false, true],
  ["arcade_over", "Game over", false, true],
];
let ARCADE = null, _arcadeLaadt = null;
const arcadeLaden = () => (_arcadeLaadt ||= import(`./arcade.js${new URL(import.meta.url).search}`)
  .then((m) => (ARCADE = m.maakArcade({ TAU, klem, fase, glad, tussen, husselen, doekje, wolkenruis, rgbVan, mengrgb, lichtvlek, optellen, V })))
  .catch((fout) => {
    _arcadeLaadt = null;
    throw fout;
  }));
for (const [k, naam, schieten] of ARCADE_LIJST) AVONTUREN[k] = { naam, nodig: "", arcade: true, schieten: !!schieten, maak: (w) => ARCADE?.[k]?.(w) || null };
const TAFEREEL = { ...BEZOEKERS, ...ONTMOETINGEN, ...EASTEREGG, ...Object.fromEntries(Object.entries(AVONTUREN).map(([k, x]) => [k, x.maak])) };
const BEZOEKNAAM = [["astronaut", "Astronaut"], ["shuttle", "Spaceshuttle"], ["satelliet", "Satelliet"], ["ufo", "Ufo"], ["scooter", "Vriendelijke alien"], ["roodjes", "Boze aliens"], ["inktvis", "Inktvis"], ["wacht", "Ruimtewacht"], ["vlinder", "Nachtvlinder"], ["jagers", "Komeetjagers"]];
const ONTMOETNAAM = [["redding", "Astronaut gered"], ["bescherming", "De Nachtvlinder beschermd"], ["satellietjacht", "Satellietjacht"], ["lift", "SOS: een lift"], ["plagen", "SOS: geplaagd"], ["bijdraaien", "Boze alien draait bij"], ["ontvoering", "Satelliet ontvoerd"], ["zwaaien", "Zwaaien naar elkaar"], ["vuurwerk", "Vuurwerk"]];
const SCHIETGRAAG = ["vuurwerk", "sterrenveger"];

const STIJL = `
:host{display:block;height:100%;--nacht:#050A18;--paneel:#0A1229;--rand:#18264A;--tekst:#E6EEFF;--zacht:#9DB3DA;--ijs:#8FD3FF;--goud:#FFD27A}
*{box-sizing:border-box}
.app{height:100%;min-height:100vh;display:flex;flex-direction:column;gap:14px;padding:16px 20px 20px;background:var(--nacht);color:var(--tekst);font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
button,input,select,textarea{font:inherit;color:inherit}
button{cursor:pointer}
.kop{display:flex;flex-wrap:wrap;align-items:center;gap:12px 20px}
.titel{display:flex;align-items:center;gap:12px}
.titel h1{margin:0;font-size:22px;font-weight:500;letter-spacing:.2px}
.titel .sub{font-size:12px;color:var(--zacht)}
.menu{display:none;width:40px;height:40px;border-radius:12px;border:1px solid #2B3F73;background:transparent}
.narrow .menu{display:block}
.tabs{max-width:100%;overflow-x:auto;scrollbar-width:none;display:flex;gap:4px;padding:4px;border-radius:999px;background:#0C1530;border:1px solid #1C2B52}
.tab{flex:0 0 auto;white-space:nowrap;height:34px;padding:0 14px;border-radius:999px;border:0;background:transparent;color:var(--zacht);font-weight:500;position:relative}
.tab.aan{background:#1E3266;color:#fff}
.tab .punt{position:absolute;top:6px;right:6px;width:6px;height:6px;border-radius:50%;background:var(--goud)}
.ruimte{flex:1 1 20px}
.kop label{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--zacht)}
select,input[type=text],input[type=time],input[type=number],textarea{background:#0F1A38;border:1px solid #22345F;border-radius:10px;padding:8px 10px;min-height:36px}
textarea{width:100%;resize:vertical;line-height:1.5}
textarea.mono{font-family:"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace;font-size:12.5px;background:#050914}
.knop{height:38px;padding:0 16px;border-radius:999px;border:1px solid #2B3F73;background:transparent;font-weight:500;display:inline-flex;align-items:center;gap:8px}
.knop.goud{background:var(--goud);color:#2A1A00;border:0;font-weight:600}
.knop.blauw{background:#1E3266;border-color:#3D5BA8}
.knop.rood{border-color:#7A2E3A;color:#FFB3BF}
.rond{width:38px;padding:0;justify-content:center}
.knop[disabled]{opacity:.45;cursor:default}
.romp{flex:1;display:flex;gap:14px;align-items:stretch;min-height:0}
.lavel{flex:0 0 200px;position:relative;min-width:0}
.zijvel{flex:1 1 280px;max-width:400px;position:relative;min-width:0}
.klap{position:absolute;top:14px;z-index:3;width:20px;height:44px;padding:0;border-radius:10px;border:1px solid #2B3F73;background:#13234A;color:#A9D4FF;font-size:15px;line-height:1}
.klap:hover{background:#1E3266}
.lavel .klap{right:-12px}.zijvel .klap{left:-12px}
.la-dicht .lavel,.zij-dicht .zijvel{flex:0 0 12px}
.la-dicht .la,.zij-dicht .zij{display:none}
.greep,.onder,.meerknop,.telinst,.kiesbalk{display:none}
.meer{display:contents}
.passend{display:none;position:absolute;left:14px;bottom:14px;z-index:3;background:rgba(12,21,48,.9)}
.gezoomd .passend{display:inline-flex}
.kiesbalk.aan{display:flex;position:absolute;left:12px;right:12px;top:12px;z-index:4;align-items:center;justify-content:space-between;gap:10px;padding:10px 14px;border-radius:12px;background:#14110A;border:1px solid #5A4416;color:#FFE2A0;font-size:14px}
.la{padding:14px;border-radius:16px;background:var(--paneel);border:1px solid var(--rand);display:flex;flex-direction:column;gap:12px;overflow:auto;max-height:calc(100vh - 110px)}
.la .kopje{font-size:12px;font-weight:600;margin-bottom:6px}
.la ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:3px}
.la li{display:flex;align-items:center;gap:10px;padding:5px 8px;border-radius:8px;background:#0F1A38;font-size:13px;cursor:grab;user-select:none}
.la li:hover{background:#16244A}
.la .uitleg{font-size:12px;color:var(--zacht);line-height:1.4}
.ik{width:12px;height:12px;border-radius:50%;flex:0 0 12px}
.ik.ster{width:5px;height:5px;margin:0 3.5px;background:#fff;box-shadow:0 0 6px 2px rgba(190,225,255,.9);flex:0 0 5px}
.ik.nevel{width:24px;height:16px;flex:0 0 24px;margin:0 -4px 0 -6px;border-radius:0;background-size:cover;background-position:center}
.ik.sat{border-radius:2px;width:12px;height:6px;background:linear-gradient(90deg,#5E9BEA 30%,#CFE3FF 30% 70%,#5E9BEA 70%)}
.hemel{flex:999 1 300px;min-width:0;position:relative;border-radius:20px;border:1px solid var(--rand);overflow:hidden;background:radial-gradient(120% 90% at 30% 10%,#0A1230,#050815 60%,#03050E);min-height:560px}
.lagen{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.laag{position:absolute;left:0;top:0;height:100%;background-repeat:repeat}
.l1{width:calc(100% + 600px);opacity:.75}.l2{width:calc(100% + 800px);opacity:.85}.l3{width:calc(100% + 1000px)}
@keyframes d1{to{transform:translate3d(-600px,0,0)}}@keyframes d2{to{transform:translate3d(-800px,0,0)}}@keyframes d3{to{transform:translate3d(-1000px,0,0)}}
.drift .l1{animation:d1 720s linear infinite}.drift .l2{animation:d2 750s linear infinite}.drift .l3{animation:d3 750s linear infinite}
.drift.vlug .l1{animation-duration:240s}.drift.vlug .l2{animation-duration:250s}.drift.vlug .l3{animation-duration:250s}
.wolk{position:absolute;inset:-6%;opacity:.8}.wolk canvas{display:block;width:100%;height:100%}
.w2{opacity:.55}
@keyframes adem{0%,100%{opacity:.62;transform:scale(1)}50%{opacity:.95;transform:scale(1.05) translate(-1%,.6%)}}
@keyframes adem2{0%,100%{opacity:.6;transform:scale(1.05)}50%{opacity:.3;transform:scale(1) translate(1.2%,-.8%)}}
.adem .w1{animation:adem 26s ease-in-out infinite}.adem .w2{animation:adem2 21s ease-in-out infinite}
.rand{position:absolute;inset:0;background:radial-gradient(75% 75% at 50% 48%,transparent 55%,rgba(0,0,8,.55))}
.vallend{display:none;position:absolute;right:60px;top:60px;width:150px;height:2px;border-radius:2px;background:radial-gradient(9px 5px at 3px 50%,#fff,rgba(190,225,255,.5) 40%,transparent),linear-gradient(90deg,#fff,rgba(150,200,255,.5) 25%,rgba(120,170,255,0));transform-origin:left center;opacity:0}
@keyframes val{0%{transform:translate3d(0,0,0) rotate(-24deg);opacity:0}1%{opacity:1}6%{transform:translate3d(-300px,135px,0) rotate(-24deg);opacity:0}100%{opacity:0}}
.valt .vallend{display:block;animation:val 60s linear infinite;animation-delay:8s}
.tw{position:absolute;width:30px;height:30px;margin:-15px;background-size:contain;opacity:.6}
@keyframes twinkel{0%,100%{opacity:.18;transform:scale(.7)}50%{opacity:1;transform:scale(1)}}
.twinkel .tw{animation:twinkel 3.2s ease-in-out infinite}
.trinity{position:absolute;right:26px;bottom:6px;width:160px;height:160px;transform:rotate(-18deg) scaleY(.5);pointer-events:none}
.trinity .armen{position:absolute;inset:-18px;width:196px;height:196px;filter:brightness(1.25)}
@keyframes draai{to{transform:rotate(-360deg)}}
.draait .trinity .armen{animation:draai 90s linear infinite}
.trinitynaam{position:absolute;right:46px;bottom:8px;font-size:11px;letter-spacing:3px;color:#8EA3CC;pointer-events:none}
.logboek{display:none;flex:1;flex-direction:column;gap:12px;min-width:0}
.logmodus .lavel,.logmodus .hemel,.logmodus .zijvel,.logmodus .onder,.logmodus .meerknop,.logmodus .kop label,.logmodus [data-actie=proef],.logmodus [data-actie=bewaar],.logmodus [data-actie=inst]{display:none}
.logmodus .logboek{display:flex}
.tabs .vast{display:flex;gap:4px;flex:0 0 auto;margin-left:6px;position:sticky;right:0;background:#0C1530;border-radius:999px;box-shadow:-10px 0 10px #0C1530}
.logbalk{display:flex;flex-wrap:wrap;gap:10px;align-items:center;padding:12px 14px;border-radius:16px;background:var(--paneel);border:1px solid var(--rand)}
.legenda{display:flex;flex-wrap:wrap;gap:12px;font-size:12px;color:var(--zacht)}
.legenda span{display:inline-flex;align-items:center;gap:6px}
.stip{width:9px;height:9px;border-radius:50%;flex:0 0 9px;display:inline-block}
.stip.gebeurtenis{background:#8FB8F0}.stip.wacht{background:#FFD27A}.stip.overgeslagen{background:#7F8BA6}.stip.begroet{background:#5DCAA5}.stip.fout{background:#F07A7A}
.wachtnu{padding:10px 14px;border-radius:12px;background:#14110A;border:1px solid #5A4416;color:#FFE2A0;font-size:13px}
.regels{border-radius:16px;background:var(--paneel);border:1px solid var(--rand);overflow:auto;max-height:calc(100vh - 230px)}
.regel{display:grid;grid-template-columns:64px 12px minmax(0,1fr);gap:4px 10px;align-items:baseline;padding:8px 14px;border-bottom:1px solid #121D3C;font-size:13.5px;line-height:1.45}
.regel:last-child{border-bottom:0}
.regel .tijd{color:var(--zacht);font-variant-numeric:tabular-nums}
.regel .wie{display:inline-block;margin-right:8px;padding:1px 8px;border-radius:999px;background:#13234A;color:#A9D4FF;font-size:12px}
.regel .ent{grid-column:3;font:11.5px ui-monospace,Menlo,Consolas,monospace;color:#7F95C2;word-break:break-all}
.regel.overgeslagen .tekst{color:#C3CCE0}.regel.fout .tekst{color:#FFB3B3}.regel.begroet .tekst{color:#C9F5E4}
.bezoek{display:flex;gap:14px;align-items:flex-start;overflow:auto;max-height:calc(100vh - 100px);padding-bottom:20px}
.bezoek .kolom{flex:1 1 340px;max-width:460px;display:flex;flex-direction:column;gap:14px;min-width:0}
.bezoek .breed{flex:1.4 1 420px;max-width:640px}
.bezoek input[type=date],.bezoek input[type=time]{background:#0F1A38;border:1px solid #22345F;border-radius:10px;padding:8px 10px;min-height:36px;color-scheme:dark}
.gast{display:flex;align-items:center;gap:12px;width:100%;padding:10px 12px;border-radius:12px;background:#0F1A38;border:1px solid #1B2A52;text-align:left}
.gast:hover{background:#16244A}.gast.aan{border-color:#8FD3FF}
.gast .letter{flex:0 0 36px;height:36px;border-radius:50%;display:grid;place-items:center;font-weight:600;color:#2A1A00;background:radial-gradient(circle at 35% 30%,#FFF6D8,#FFC75C 55%,#E07B22)}
.gast .wat{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;font-size:12px;color:var(--zacht)}.gast .wat b{font-size:14.5px;color:var(--tekst);font-weight:500}
.gast .stand{flex:0 0 auto;font-size:11.5px;padding:3px 9px;border-radius:999px;background:#13234A;color:#A9D4FF}
.gast.nu .stand{background:#3A2A08;color:#FFD27A}.gast.goed .stand{background:#0F3328;color:#8BE8C6}
.gast.uit{opacity:.6}.gast.uit .letter{filter:grayscale(1)}
.stappen{margin:0;padding-left:20px;font-size:13px;line-height:1.7;color:#C9D7F2}
.vinkjes{display:flex;flex-direction:column;gap:7px;max-height:200px;overflow:auto}
.tel .bezoek{flex-direction:column;align-items:stretch;max-height:none;overflow:visible}.tel .bezoek .kolom{max-width:none;flex:0 0 auto}
.leeg{padding:24px;color:var(--zacht);font-size:14px}
@media (min-width:900px){.kop{flex-wrap:nowrap}.tabs{flex:0 1 auto;min-width:0}.titel,.kop label,.kop .knop{flex:0 0 auto}.ruimte{flex:1 1 0}}
@media (max-width:1250px){.app{padding:12px 14px 14px}.kop{gap:10px 12px}.titel .sub,.kop .lbl{display:none}.titel h1{font-size:19px}.tab{padding:0 11px}.lavel{flex-basis:170px}.la{padding:12px}.knop{padding:0 13px}}
@media (prefers-reduced-motion:reduce){.rm .laag,.rm .wolk,.rm .vallend,.rm .tw,.rm .armen,.rm .route,.rm .pulsen i,.rm .lichaam *{animation:none!important}}
.scroller{position:absolute;inset:0;overflow:auto;outline:none;touch-action:none;cursor:grab}
.scroller:active{cursor:grabbing}
.gezoomd .scroller{overflow:hidden}
.omhulsel{position:relative}
.podium{position:absolute;left:0;top:0;touch-action:none;transform-origin:0 0}
.sbnaam{position:absolute;left:24px;top:18px;font-size:32px;letter-spacing:10px;color:rgba(214,228,255,.28);pointer-events:none;text-transform:uppercase}
.sbnaam,.sbtijd,.pulsen{transition:opacity .5s}
.speelt .sbnaam,.speelt .sbtijd,.pulsloos .pulsen{opacity:0}
.speelt .lichaam .naam{scale:var(--naam,1);transform-origin:0 0}
.podium .naam,.podium .lichaam b,.als{transition:opacity .4s}
.naamloos .podium .naam,.naamloos .podium .lichaam b,.naamloos .als{opacity:0}
.nacht .lagen{filter:brightness(calc(1 - .94*var(--donker,0)))}
.nacht svg.lijnen,.nacht .pulsen{opacity:calc(1 - var(--donker,0))}
.sbtijd{position:absolute;left:26px;top:58px;font-size:12px;letter-spacing:1px;color:#7F95C2;pointer-events:none}
svg.lijnen{position:absolute;left:0;top:0;overflow:visible}
.lijn{fill:none;stroke:#A9C6FF;stroke-width:1.1;stroke-opacity:.5;pointer-events:none}
.lijngloed{fill:none;stroke:#6E98FF;stroke-width:5;stroke-opacity:.09;pointer-events:none}
.pulsen{position:absolute;left:0;top:0;pointer-events:none;display:none}.lichtjes .pulsen{display:block}.sleept .pulsen,.proefaan .pulsen{display:none}
.pulsen span{position:absolute;width:0;height:0}
.pulsen i{position:absolute;left:-9px;top:-3px;width:18px;height:6px;border-radius:50%;background:radial-gradient(closest-side,#fff,rgba(160,196,255,.55) 35%,transparent);animation:puls 6s linear infinite}
@keyframes puls{0%{transform:translateX(0);opacity:0}25%,70%{opacity:.9}100%{transform:translateX(var(--l));opacity:0}}
.lijn.gekozen{stroke:#FFFFFF;stroke-opacity:.95;stroke-width:2}
.raak{fill:none;stroke:transparent;stroke-width:14;cursor:pointer;pointer-events:stroke}
.als{font-size:11px;fill:#C9B8FF;pointer-events:none}
.proefaan .lijn{stroke-opacity:.18}.proefaan .lijngloed{stroke-opacity:.03}
.route{pointer-events:none;fill:none;stroke:#FFE2A0;stroke-width:2.2;stroke-dasharray:2 9;stroke-linecap:round;stroke-linejoin:round}
.routegloed{pointer-events:none;fill:none;stroke:#FFD27A;stroke-width:7;stroke-opacity:.16;stroke-linejoin:round;stroke-linecap:round}
@keyframes loop{to{stroke-dashoffset:-44}}
.routeloopt .route{animation:loop 1.4s linear infinite}
.tijdelijk{pointer-events:none;fill:none;stroke:#FFFFFF;stroke-width:1.5;stroke-dasharray:4 4}
.lichaam{position:absolute;transform:translate(-50%,-50%);cursor:grab;user-select:none;display:flex;align-items:center;justify-content:center}
.lichaam .naam{position:absolute;top:100%;left:50%;transform:translateX(-50%);margin-top:6px;white-space:nowrap;font-size:12.5px;color:#DCEBFF;pointer-events:none;text-shadow:0 1px 3px #050A18}
.lichaam.gekozen{outline:2px solid var(--ijs);outline-offset:4px;border-radius:50%}
.proefaan .lichaam{opacity:.45}
.proefaan .lichaam.oproute{opacity:1}
.proefaan .lichaam.oproute>.lijf{filter:drop-shadow(0 0 6px rgba(255,214,130,.95)) drop-shadow(0 0 16px rgba(255,190,90,.5))!important}
.haak{position:absolute;right:-12px;top:50%;width:12px;height:12px;margin-top:-6px;border-radius:50%;background:#0F1A38;border:1.5px solid var(--ijs);opacity:0;cursor:crosshair}
.lichaam:hover .haak,.lichaam.gekozen .haak{opacity:1}
.lijf{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);pointer-events:none}
.zon{width:64px;height:64px}.planeet{width:56px;height:56px}.satelliet{width:72px;height:48px}.satelliet.supernova{width:62px;height:62px}
.ster{width:32px;height:32px}.ster.straal,.ster.pulsar{width:46px;height:46px}.ster.komeet{width:56px;height:32px}.ster.hoop{width:36px;height:36px}
.zon .naam{color:#FFE2A0;font-weight:500}
.planeet .naam{font-weight:500}
svg{overflow:visible}
.bezoekers{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.speelknop{position:absolute;margin:0;padding:0;border:0;background:none;pointer-events:auto;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.speelknop:focus-visible{outline:3px solid #fff;outline-offset:5px}
.zoeker{position:relative;flex:1;min-width:160px}
.zoeker input{width:100%}
.treffers{position:absolute;left:0;right:0;top:100%;z-index:5;margin-top:4px;border-radius:10px;background:#0F1A38;border:1px solid #2B3F73;max-height:260px;overflow:auto;display:none}
.treffers.open{display:block}
.treffer{display:flex;flex-direction:column;align-items:flex-start;gap:1px;width:100%;padding:7px 10px;border:0;border-bottom:1px solid #18264A;background:transparent;text-align:left}
.treffer:hover{background:#16244A}
.treffer span{font:11px ui-monospace,Menlo,Consolas,monospace;color:#7F95C2}
.kleuren{display:flex;gap:6px}
.kleur{width:24px;height:24px;border-radius:50%;border:2px solid transparent;padding:0}
.kleur.aan{border-color:#fff}
.entrij{display:flex;gap:6px;align-items:center}
.entrij .zoeker{min-width:0}
.entrij input.woord{width:78px;flex:0 0 78px}
.entrij .knop.rond{flex:0 0 38px}
.la li .weg{margin-left:auto;width:22px;height:22px;border-radius:50%;border:0;background:transparent;color:#7F95C2;font-size:15px;line-height:1}
.la li .weg:hover{background:#26355E;color:#fff}
.nevel{width:170px;height:112px}
.nevel .gas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;will-change:transform,opacity}
.nevel .kerngloed{position:absolute;left:50%;top:50%;width:64px;height:40px;margin:-20px 0 0 -32px;border-radius:50%;pointer-events:none;opacity:.35}
.nevel b{position:relative;font-weight:600;font-size:14px;color:#fff;pointer-events:none;text-shadow:0 0 3px #050A18,0 0 8px #050A18,0 1px 12px #050A18}
.nevel .haak{right:2px}
@keyframes gas1{0%,100%{transform:rotate(-2deg) scale(1)}50%{transform:rotate(2.5deg) scale(1.05)}}
@keyframes gas2{0%,100%{transform:rotate(4deg) scale(1.08);opacity:.65}50%{transform:rotate(-5deg) scale(.98);opacity:1}}
@keyframes kerngloed{0%,100%{opacity:.2}50%{opacity:.6}}
.anim-gas .gas.a{animation:gas1 26s ease-in-out infinite}.anim-gas .gas.b{animation:gas2 19s ease-in-out infinite}.anim-gas .kerngloed{animation:kerngloed 7s ease-in-out infinite}
.tab.plus{padding:0 12px;font-size:18px;color:var(--ijs)}
.fouten{padding:10px 12px;border-radius:10px;background:#3A1520;border:1px solid #7A2E3A;color:#FFB3BF;font-size:13px;line-height:1.45}
.let{padding:9px 11px;border-radius:10px;background:#14110A;border:1px solid #5A4416;color:#FFE2A0;font-size:12.5px;line-height:1.45}
.schuif-in{display:flex;align-items:center;gap:10px}.schuif-in input{flex:1;min-width:0;accent-color:#FFD27A}.schuif-in output{width:44px;text-align:right;color:var(--tekst);font-variant-numeric:tabular-nums}
.satelliet .naam{color:#FFD9A0;font-weight:500}
.zij{display:flex;flex-direction:column;gap:14px;overflow:auto;max-height:calc(100vh - 110px)}
.kaart{padding:16px;border-radius:16px;background:var(--paneel);border:1px solid var(--rand);display:flex;flex-direction:column;gap:12px}
.kaart.goud{background:#14110A;border-color:#5A4416}
.kaart h2{margin:0;font-size:20px;font-weight:500}
.klein{font-size:12px;color:var(--zacht);line-height:1.45}
.veld{display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--zacht)}
.rij{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.wissel{display:flex;padding:3px;border-radius:10px;background:#070D1F;border:1px solid var(--rand)}
.wissel button{flex:1;height:32px;border-radius:8px;border:0;background:transparent;font-weight:500}
.wissel button.aan{background:#1E3266}
.chip{padding:3px 8px;border-radius:999px;background:#13234A;border:1px solid #2B3F73;font:12px ui-monospace,Menlo,Consolas,monospace;color:#A9D4FF}
.dag{display:inline-flex;align-items:center;gap:4px;font-size:12px;color:var(--tekst)}
.stap{display:flex;gap:10px;align-items:baseline;font-size:13px;line-height:1.4;color:#EADBB8}
.stap b{color:#fff;font-weight:500}
.nr{flex:0 0 18px;height:18px;border-radius:50%;background:#3A2C0C;color:#FFE2A0;font-size:11px;display:flex;align-items:center;justify-content:center}
pre{margin:0;padding:12px;border-radius:10px;background:#221A08;white-space:pre-wrap;word-break:break-word;font:13px/1.5 inherit;color:#FFF3D6}
.schakel{display:flex;align-items:center;gap:12px;width:100%;padding:10px 12px;border-radius:12px;border:0;background:#0F1A38;text-align:left}
.schakel .tekst{flex:1;display:flex;flex-direction:column;gap:2px}
.schakel .tekst span{font-size:12px;color:var(--zacht)}
.baan{position:relative;flex:0 0 40px;height:22px;border-radius:999px;background:#26355E}
.baan i{position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:50%;background:#9DB3DA;transition:left .15s}
.schakel.aan .baan{background:#3D7BE0}
.schakel.aan .baan i{left:21px;background:#fff}
.melding{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);padding:10px 16px;border-radius:12px;background:#1E3266;border:1px solid #3D5BA8;font-size:14px;max-width:80vw;z-index:9}
.melding.fout{background:#3A1520;border-color:#7A2E3A}
.tel{--veilig:max(var(--safe-area-inset-bottom,0px),env(safe-area-inset-bottom,0px));height:100vh;height:100dvh;min-height:0;overflow:hidden;gap:0;padding:max(var(--safe-area-inset-top,0px),env(safe-area-inset-top,0px)) 0 0}
.tel .kop{flex:0 0 auto;flex-wrap:nowrap;gap:8px;padding:8px 10px;position:relative;z-index:8}
.tel .titel,.tel .ruimte,.tel .kop>[data-actie=proef],.tel .kop>[data-actie=bewaar],.tel .kop>[data-actie=inst],.tel .klap{display:none}
.tel .menu{display:block;flex:0 0 40px}
.tel .tabs{flex:1 1 auto;min-width:0}
.tel .tab{height:38px;padding:0 14px}
.tel .tabs .vast{position:static;box-shadow:none}
.tel:not(.logmodus) .meerknop{display:inline-flex;flex:0 0 40px;width:40px;height:40px;font-size:20px}
.tel .meer{display:none;position:absolute;right:10px;top:100%;flex-direction:column;gap:12px;padding:14px;border-radius:16px;background:#0F1A38;border:1px solid #2B3F73;box-shadow:0 12px 30px rgba(0,0,0,.5)}
.tel .kop.open .meer{display:flex}
.tel .meer .lbl,.tel .telinst{display:inline-flex}
.tel .meer select{flex:1}
.tel .romp{position:relative;overflow:hidden;gap:0}
.tel .hemel{flex:1 1 auto;min-height:0;border-radius:0;border-width:1px 0}
.tel .scroller{overflow:hidden}
.tel .passend{display:inline-flex}
.tel.greepzicht .passend{bottom:46px}
.tel .haak{display:none}
.tel .lichaam::before{content:"";position:absolute;inset:-14px}
.tel .raak{stroke-width:34}
.tel .lavel,.tel .zijvel{position:absolute;left:0;right:0;bottom:0;z-index:6;max-width:none;display:flex;flex-direction:column;border-radius:20px 20px 0 0;background:var(--paneel);border:1px solid #2B3F73;border-bottom:0;box-shadow:0 -10px 30px rgba(0,0,0,.45);transform:translateY(102%);visibility:hidden;transition:transform .24s ease,height .24s ease,visibility .24s}
.tel .lavel{height:auto;max-height:80%}
.tel .lavel.open,.tel .zijvel.open{transform:none;visibility:visible}
.tel .zijvel{height:52%}
.tel .zijvel.vol{height:96%}
.tel .zijvel.klein-open{height:34px}
.tel .greep{display:flex;flex:0 0 32px;align-items:center;justify-content:center;touch-action:none;cursor:grab}
.tel .greep i{width:44px;height:5px;border-radius:3px;background:#4A5F92}
.tel .la,.tel .zij{display:flex;flex:1 1 auto;min-height:0;max-height:none;overflow:auto;overscroll-behavior:contain;border:0;border-radius:0;background:transparent}
.tel .la{padding:0 14px 18px}
.tel .la .uitleg{display:none}
.tel .la ul{flex-direction:row;flex-wrap:wrap;gap:8px}
.tel .la li{min-height:42px;padding:8px 14px;border-radius:21px;font-size:15px;border:1px solid #22345F}
.tel .la li .weg{width:32px;height:32px;margin:-4px -8px -4px 0}
.tel .la .kopje{font-size:13px;margin-bottom:8px}
.tel .zij{padding:0 0 10px;gap:8px}
.tel .zij .kaart{border:0;background:transparent;padding:4px 16px 14px;flex:0 0 auto}
.tel .zij .kaart.goud{background:#14110A}
.tel .kaart select,.tel .kaart textarea,.tel .kaart input:not([type=checkbox]):not([type=range]){font-size:16px;min-height:44px}
.tel .kaart .knop{height:44px}.tel .kaart .rond{width:44px}
.tel .chip{padding:8px 12px;font-size:13px}
.tel .dag{min-height:36px;font-size:14px}.tel .dag input{width:20px;height:20px}
.tel .kleur{width:34px;height:34px}
.tel .veld,.tel .klein{font-size:13px}
.tel .onder{display:flex;flex:0 0 auto;align-items:center;gap:10px;padding:8px 14px calc(8px + var(--veilig));background:var(--nacht);position:relative;z-index:7}
.tel .onder .knop{height:46px;flex:1 1 0;justify-content:center;white-space:nowrap}
.tel .plusknop{flex:0 0 54px;height:54px;border-radius:50%;border:0;background:#3D7BE0;color:#fff;font-size:30px;line-height:1;transition:transform .2s}
.tel .plusknop.open{transform:rotate(45deg)}
.tel.logmodus .onder,.tel.logmodus .lavel,.tel.logmodus .zijvel{display:none}
.tel .logboek{overflow:auto;padding:10px 10px calc(10px + var(--veilig))}
.tel .regels{max-height:none;overflow:visible;flex:0 0 auto}
.tel .legenda{display:none}
.tel .melding{bottom:calc(84px + var(--veilig));max-width:92vw;width:max-content}
@media (prefers-reduced-motion:reduce){.tel .lavel,.tel .zijvel{transition:none}}
`;

// ------------------------------------------------------------------ taal
// De bron is Nederlands. In het Engels gaat elke tekst die in beeld komt langs deze lijst. Wat iemand zelf invult
// (namen, teksten voor Trinity, entiteiten) blijft zoals het is.
const EN = {
  // Hemellichamen, momenten en keuzes
  Ochtend: "Morning", Middag: "Afternoon", Avond: "Evening", Nacht: "Night", Bezoek: "Visitors", Logboek: "Log", Begroetingen: "Greetings",
  ma: "Mon", di: "Tue", wo: "Wed", do: "Thu", vr: "Fri", za: "Sat", zo: "Sun",
  "Zon · begin van het moment": "Sun · start of the moment", "Nevel · keuze": "Nebula · choice", "Planeet · gegevens": "Planet · data", "Ster · wat Trinity zegt": "Star · what Trinity says", "Ster · Trinity zegt": "Star · Trinity says", "Einde · waar Trinity spreekt": "End · where Trinity speaks",
  "Zwart gat": "Black hole", Supernova: "Supernova", "Zwart gat · één speaker": "Black hole · one speaker", "Supernova · alle speakers": "Supernova · all speakers", "Alle speakers": "All speakers", "alle speakers": "all speakers", Wandtablet: "Wall tablet", wandtablet: "wall tablet",
  Weer: "Weather", "Zon en boiler": "Sun and boiler", Verbruik: "Energy use", Herkomst: "Coming from", Planten: "Plants", Sensoren: "Sensors", Meldingen: "Notifications", "Eigen entiteiten": "Own entities", "Eigen planeet": "Own planet",
  Groet: "Greeting", Weerbericht: "Weather report", "Weer voor een kind": "Weather for a child", Vrolijk: "Cheerful", "Zon-advies": "Solar advice", "Energie vorige week": "Energy last week", "Verbruik vertellen": "Tell energy use", "Meldingen voorlezen": "Read notifications", "Waar vandaan": "Where from", Idee: "Idea", Thee: "Tea", Grapje: "Joke", "Hoe was je dag": "How was your day", "Welkom gast": "Welcome guest", Ster: "Star", Leeg: "Empty", "Zelf geschreven": "Written by you", Einde: "End",
  Opgestaan: "Got up", Thuiskomst: "Coming home", "Naar bed": "Going to bed", Mededeling: "Message", Boodschap: "Message", "Planten vertellen": "Tell about plants", "Sensoren leeg": "Sensors low", "Welterusten": "Good night",
  "Wie?": "Who?", "Welke dag?": "Which day?", "Waar vandaan?": "Where from?", Kans: "Chance", Dag: "Day",
  Wit: "White", Blauw: "Blue", Geel: "Yellow", Rood: "Red", Groen: "Green", Paars: "Purple",
  Fonkelster: "Twinkle star", "Stralende ster": "Radiant star", "Pulsar (stelt een vraag)": "Pulsar (asks a question)", Komeet: "Comet", Sterrenhoop: "Star cluster", Wolkenbanden: "Cloud bands", Ring: "Ring", "Met maantje": "With a moon", "Twee maantjes": "Two moons", "Wolken en land": "Clouds and land", Kraters: "Craters", Stippenring: "Dotted ring", Vlindernevel: "Butterfly nebula", Ringnevel: "Ring nebula", Zuilennevel: "Pillar nebula", Spiraalnevel: "Spiral nebula",
  // Lijst en kop
  Eigen: "Own", "Sleep naar de hemel, of klik. Welke soort het precies is, kies je daarna bovenaan bij de gegevens. Verbind door vanaf het bolletje naast een hemellichaam te slepen.": "Drag to the sky, or click. You then choose the exact kind at the top of the details. Connect by dragging from the dot next to a body.",
  "Een ster of planeet die je bewaart als eigen, staat hier.": "A star or planet you save as your own appears here.", "Uit de lijst halen": "Remove from the list",
  "Trinity · sterrenstelsel": "Trinity · galaxy", TRINITY: "TRINITY", Persoon: "Person", Gast: "Guest", Opslaan: "Save", "Opslaan •": "Save •", Proef: "Test", "Stop proef": "Stop test", Proefbegroeting: "Test greeting", Menu: "Menu", Moment: "Moment", "Nieuw moment": "New moment", "Persoon en instellingen": "Person and settings", "⚙ Instellingen": "⚙ Settings", Instellingen: "Settings", "⤢ Passend": "⤢ Fit", "Hemellichaam toevoegen": "Add a body", Lijst: "List", Details: "Details", "Sleep naar een ander hemellichaam om te verbinden": "Drag to another body to connect", "Tik waar": "Tap where", "naartoe gaat": "should go", Stop: "Stop",
  // Details
  Naam: "Name", Vorm: "Shape", Kleur: "Colour", "Welke gegevens": "Which data", "Kiezen op": "Choose by", "Soort einde": "Kind of end", Voorbeeldtekst: "Example text", "Verbind met…": "Connect to…", Weghalen: "Remove", Lijn: "Line", "Lijn weghalen": "Remove line", Als: "If", Eenvoudig: "Simple", Code: "Code",
  "Wat Trinity zegt": "What Trinity says", "Reservetekst (als Trinity niet antwoordt)": "Fallback text (if Trinity does not answer)", Reservetekst: "Fallback text", "Dagen (leeg = elke dag)": "Days (empty = every day)", Vanaf: "From", Tot: "Until", "Kans %": "Chance %",
  "Stelt een vraag (dan luistert de tablet even)": "Asks a question (the tablet then listens briefly)", "Nooit luisteren na deze ster": "Never listen after this star", "Opties, één per regel (Trinity krijgt er één als {{ keuze }})": "Options, one per line (Trinity gets one as {{ keuze }})", "Bewaar als eigen": "Save as own",
  "Entiteit invoegen (de stand, met eenheid)": "Insert an entity (its state, with unit)", "Alleen als (leeg = altijd)": "Only if (empty = always)", "Voorwaarde weghalen": "Remove condition", "Zoek een entiteit…": "Search an entity…", "+ Entiteit": "+ Entity", "Entiteit weghalen": "Remove entity", "Entiteiten, elk met een kort woord": "Entities, each with a short word", woord: "word",
  "Deze ster gebruikt als-dan; dat zie je beter bij Code.": "This star uses if-then; you see that better under Code.", "Er komen nog geen lijnen uit deze nevel.": "No lines leave this nebula yet.",
  "Je hebt de tekst van deze ster zelf aangepast. Wil je die vervangen door het voorbeeld?": "You changed the text of this star yourself. Replace it with the example?", Vervangen: "Replace", "Laat staan": "Keep it",
  is: "is", "is niet": "is not", "hoger dan": "higher than", "lager dan": "lower than",
  "De naam van een persoon, meerdere met komma's. * = iedereen anders.": "The name of a person, several with commas. * = everyone else.", "Dagen, zoals za,zo. * = de andere dagen.": "Days, like sat,sun. * = the other days.", "Een percentage, zoals 33. * = de andere keer.": "A percentage, like 33. * = the other times.", "Een plek (zoals curium), een label (label:werk) of geen. * = de rest.": "A place (like curium), a label (label:werk) or none. * = the rest.",
  "Klik op een hemellichaam om het aan te passen. Sleep om te verplaatsen. Trek vanaf het bolletje naast een hemellichaam een lijn naar een ander, of kies": "Click a body to change it. Drag to move it. Draw a line from the dot next to a body to another one, or choose",
  "De route begint bij de zon en volgt alle lijnen; wat hoger in de hemel staat, komt eerst. Een nevel kiest: alleen de lijnen met de voorwaarde die past, doen mee. Sterren die meedoen, maken samen de opdracht voor Trinity. Een zwart gat spreekt op één speaker, een supernova op alle. Bij meer eindes spreekt Trinity overal tegelijk.": "The route starts at the sun and follows every line; what is higher in the sky comes first. A nebula chooses: only lines whose condition matches take part. The stars on the route together make the assignment for Trinity. A black hole speaks on one speaker, a supernova on all. With several ends Trinity speaks everywhere at once.",
  "Dit is een eigen moment.": "This is a moment of your own.", "Dit sterrenbeeld is met de hand aangepast.": "This constellation was changed by hand.", "Dit is het basisvoorbeeld; het volgt de personen in de instellingen tot je het aanpast.": "This is the basic example; it follows the persons in the settings until you change it.", "Moment aanpassen": "Change moment",
  "Volume tijdens de begroeting": "Volume during the greeting", "Volume aanpassen": "Set the volume", Volume: "Volume", "Volume daarna": "Volume afterwards", "Uit geheugen (zoals het was)": "From memory (as it was)", "Zelf ingesteld": "Set by you", "Zo laten": "Leave it",
  "Geldt voor alle speakers aan het einde van de lijnen. Een zwart gat zet het volume daarna terug zoals het was. De wandtablet gebruikt zijn eigen volume uit de Trinity-app.": "Applies to all speakers at the end of the lines. A black hole then puts the volume back as it was. The wall tablet uses its own volume from the Trinity app.",
  "Een supernova heeft geen geheugen. Het volume tijdens de begroeting stel je in bij de zon.": "A supernova has no memory. You set the volume during the greeting at the sun.", "Trinity spreekt op": "Trinity speaks on", "Trinity spreekt tegelijk op:": "Trinity speaks at the same time on:", "nog geen enkele speaker": "no speakers yet", "Speakers kiezen": "Choose speakers",
  "Alleen de wandtablet laat de visual zien en kan na een vraag luisteren.": "Only the wall tablet shows the visual and can listen after a question.", "Volume daarna: uit het geheugen, dus zoals deze speaker stond.": "Volume afterwards: from memory, so as this speaker was.", "Wil je op meer speakers tegelijk? Zet er een tweede einde bij en trek daar ook een lijn naartoe.": "Want several speakers at once? Add a second end and draw a line to it as well.",
  // Proef
  "Opdracht voor Trinity": "Assignment for Trinity", "Uitspreken op": "Speak on", "Zoals de eindes van de route": "Like the ends of the route", "Laat horen": "Play it", "Sluit proef": "Close test",
  // Instellingen
  Klaar: "Done", "Wandtablet (waar Trinity op gewekt wordt en de visual toont)": "Wall tablet (where Trinity wakes up and shows the visual)", "Kies een tablet": "Choose a tablet",
  "Hetzelfde als Settings › Devices & services › Trinity Begroeting › Configure › General › Wall tablet. Na een wijziging laadt de integratie even opnieuw.": "The same as Settings › Devices & services › Trinity Begroeting › Configure › General › Wall tablet. After a change the integration reloads briefly.",
  "Geen Trinity-tablet gevonden. Kijk in Settings › Devices & services › Trinity of de tablet daar staat.": "No Trinity tablet found. Check Settings › Devices & services › Trinity for the tablet.",
  "Hierop spreekt Trinity als een lijn eindigt in een supernova. Vink geen speakergroep aan samen met de speakers die erin zitten.": "Trinity speaks on these when a line ends in a supernova. Do not tick a speaker group together with the speakers in it.",
  Taal: "Language", "Taal van dit paneel": "Language of this panel", Nederlands: "Nederlands", English: "English", "Zoals Home Assistant": "Same as Home Assistant", "Geldt voor de menu's, het logboek en de animaties. Trinity zelf blijft Nederlands praten, met jouw teksten.": "Applies to the menus, the log and the animations. Trinity herself keeps speaking Dutch, with your texts.",
  Weergave: "Display", "Wat je hier verandert, zie je meteen in de hemel.": "What you change here shows in the sky right away.", Hemel: "Sky", "Bewegende sterren": "Moving stars", "Drie lagen sterren schuiven langzaam.": "Three layers of stars drift slowly.", "Ademende nevels": "Breathing nebulas", "De nevelwolken worden langzaam helderder en zachter.": "The clouds slowly brighten and soften.", "Vallende sterren": "Shooting stars", "Ongeveer eens per minuut schiet er een ster langs.": "About once a minute a star shoots past.", "Twinkelende sterren": "Twinkling stars", "Losse sterren twinkelen zachtjes.": "Single stars twinkle softly.", "Draaiende Trinity": "Turning Trinity", "Het sterrenstelsel van Trinity draait in de verte.": "Trinity's galaxy turns in the distance.",
  Bezoekers: "Passers-by", "Af en toe komt er iets langs: een astronaut, een alien, de Nachtvlinder, de Komeetjagers…": "Now and then something passes: an astronaut, an alien, the Night Moth, the Comet Hunters…", Ontmoetingen: "Encounters", "Heel soms beleven de bezoekers iets met elkaar: een redding, een aanval, een lift…": "Once in a while they meet: a rescue, an attack, a ride…", Schieten: "Shooting", "De Komeetjagers en de boze aliens mogen schieten.": "The Comet Hunters and the angry aliens may shoot.", "Interactie met je sterrenbeeld": "Interaction with your constellation", "Soms beleven ze iets met je planeten, sterren en lijnen. Je sterrenbeeld zelf verandert daar nooit van.": "Sometimes they do things with your planets, stars and lines. Your constellation itself never changes.",
  "Laat er een zien": "Show one", "Verras me": "Surprise me", "Met je sterrenbeeld": "With your constellation", Afspelen: "Play", Hemellichamen: "Bodies", "Bewegende keuzenevels": "Moving choice nebulas", "Het gas schuift langzaam en de kern gloeit.": "The gas drifts slowly and the core glows.", "Draaiende planeten": "Turning planets", "Wolken schuiven, maantjes draaien rond, ringen kantelen.": "Clouds drift, moons circle, rings tilt.", "Fonkelende sterren": "Sparkling stars", "Sterren fonkelen, pulsars zwaaien, kometen flakkeren.": "Stars sparkle, pulsars sweep, comets flicker.", "Bewegend einde": "Moving end", "Het zwart gat draait, de supernova pulseert.": "The black hole spins, the supernova pulses.", "Lopende proefroute": "Running test route", "De stippellijn loopt mee tijdens een proefbegroeting.": "The dotted line runs along during a test greeting.", Zuinig: "Economical", 'Volg "minder beweging"': 'Follow "reduce motion"', "Staat dat aan op het apparaat, dan staat de hemel stil.": "If the device has it on, the sky stands still.", "Snelheid van de hemel": "Speed of the sky", Rustig: "Calm", Levendig: "Lively", "Alles aan": "Everything on", "Alles stil": "Everything still", "De hemel beweegt alleen als dit paneel open is; het werk doet de grafische kaart.": "The sky only moves while this panel is open; the graphics card does the work.",
  "Terug naar het basisvoorbeeld, gemaakt uit de personen en hun onderwerpen. Je eigen wijzigingen aan dit moment zijn dan weg.": "Back to the basic example, made from the persons and their topics. Your own changes to this moment are lost.", "Herstellen…": "Restore…", "Ja, herstellen": "Yes, restore", "Toch niet": "Never mind",
  // Eigen momenten
  "Eigen moment": "Own moment", "Hoe heet het?": "What is it called?", Lunch: "Lunch", "Begint met": "Starts with", Opstaan: "Getting up", Thuiskomen: "Coming home", "Een entiteit verandert": "An entity changes", "Een vaste tijd": "A fixed time",
  "Telefoon van de lader, dan beweging, en alarm uit als het aan stond. Gaat in deze tijd voor Ochtend.": "Phone off the charger, then motion, and alarm off if it was on. Takes priority over Morning during this time.", "Alarm uit met een eigen code, of thuis via de telefoon, dan een deur, dan beweging. Gaat in deze tijd voor Middag en Avond.": "Alarm off with an own code, or home by phone, then a door, then motion. Takes priority over Afternoon and Evening during this time.", "Het alarm gaat op Thuis terwijl de telefoon aan de lader ligt. Gaat in deze tijd voor Nacht.": "The alarm is set to Home while the phone is charging. Takes priority over Night during this time.", "Bijvoorbeeld de wasmachine wordt klaar, of er gaat een deurbel.": "For example the washing machine is done, or a doorbell rings.", "Trinity vertelt het op deze tijd aan wie er thuis is.": "Trinity tells it at this time to whoever is home.",
  Entiteit: "Entity", "Hoe verandert hij": "How does it change", wordt: "becomes", "is niet meer": "is no longer", "komt boven": "rises above", "zakt onder": "drops below", "verandert (elke keer)": "changes (every time)", Waarde: "Value", klaar: "done", Tijd: "Time", Van: "From", Dagen: "Days", "Voor wie (niets gekozen = wie er thuis is)": "For whom (nothing chosen = whoever is home)", "Hoe vaak": "How often", "Eén keer per dag per persoon": "Once a day per person", "Elke keer": "Every time", "Vervalt als er muziek speelt": "Skipped when music is playing", "Luisteren na een vraag (wandtablet)": "Listen after a question (wall tablet)", "Moment bewaren": "Save moment", "Moment maken": "Create moment", Annuleren: "Cancel", "Moment weggooien…": "Delete moment…", "Ja, weggooien": "Yes, delete",
  // Bezoek
  "+ Bezoek": "+ Visitor", "Verwacht bezoek": "Expected visitors", "Nieuw bezoek": "New visitor", Aan: "On", "Wie komt er?": "Who is coming?", Kim: "Kim", "Wat moet Trinity overbrengen?": "What should Trinity pass on?", "Kim komt Leila uitlaten. Bedank haar en zeg dat de riem in de gang hangt.": "Kim comes to walk Leila. Thank her and say the leash hangs in the hallway.", "+ Nog een boodschap": "+ Another message", "Boodschap weghalen": "Remove message", "Trinity vertelt het in eigen woorden. Bij meer boodschappen wisselt ze af. Zet er geen codes in, of hoe lang jullie weg zijn.": "Trinity tells it in her own words. With several messages she alternates. Do not include codes, or how long you are away.",
  "Wanneer?": "When?", "Eén dag": "One day", "Vaste dagen": "Fixed days", Periode: "Period", "Eerste dag": "First day", "Laatste dag": "Last day", "Alleen op (niets gekozen = elke dag)": "Only on (nothing chosen = every day)", "Op deze dagen": "On these days", "Hele dag": "All day", Tussen: "Between", en: "and", "Hoe vaak?": "How often?", "Eén keer per dag": "Once a day", "Elk bezoek": "Every visit", "Terugkomen binnen anderhalf uur, bijvoorbeeld van een rondje met de hond, telt niet als nieuw bezoek.": "Coming back within an hour and a half, for example after walking the dog, does not count as a new visit.", "Daarna gaat het volume terug zoals het was.": "Afterwards the volume goes back as it was.", "Stuur mij een melding als het bezoek binnen is": "Notify me when the visitor is inside", "Kies bij": "Choose a phone at", "nog een telefoon.": "first.", "Meldingen naar": "Notifications to",
  Bewaren: "Save", Sluiten: "Close", "Weggooien…": "Delete…", "Proef ·": "Test ·", "Als Trinity niet antwoordt": "If Trinity does not answer", "Nog niemand. Verwacht je iemand als jullie er niet zijn, bijvoorbeeld om de hond uit te laten? Dan begroet Trinity die persoonlijk.": "Nobody yet. Expecting someone while you are away, for example to walk the dog? Trinity greets them personally.",
  "Zo herkent Trinity bezoek": "How Trinity recognises visitors", "Het is binnen de tijd die je opgeeft.": "It is within the time you give.", "Niemand van jullie is thuis.": "None of you is home.", "Er gaat een deur open.": "A door opens.", "Het alarm gaat uit met de gastencode.": "The alarm is turned off with the guest code.", "Er is beweging binnen.": "There is motion inside.", "Gastencode (de naam in Alarmo)": "Guest code (its name in Alarmo)", gast: "guest", "Kies een code": "Choose a code", "Beweging in": "Motion in", "Geen bewegingssensoren gevonden.": "No motion sensors found.", "Geen telefoon gekozen": "No phone chosen",
  "Er is geen alarm ingesteld. Kies het in Settings › Devices & services › Trinity Begroeting › Configure › General.": "No alarm is set. Choose it in Settings › Devices & services › Trinity Begroeting › Configure › General.", "Er zijn geen deursensoren ingesteld. Kies ze in Settings › Devices & services › Trinity Begroeting › Configure › Sensors.": "No door sensors are set. Choose them in Settings › Devices & services › Trinity Begroeting › Configure › Sensors.", "Kies hieronder eerst de gastencode, anders herkent Trinity het bezoek niet.": "First choose the guest code below, otherwise Trinity does not recognise the visitor.", "Herstart Home Assistant om Bezoek te gebruiken.": "Restart Home Assistant to use Visitors.",
  "wordt nu verwacht": "expected now", gepland: "planned", voorbij: "past", uit: "off", begroet: "greeted",
  // Logboek
  Vandaag: "Today", "Alle dagen": "All days", Iedereen: "Everyone", Vernieuw: "Refresh", Kopieer: "Copy", wacht: "waiting", overgeslagen: "skipped", fout: "error", gebeurtenis: "event", "Nog niets gebeurd op deze dag.": "Nothing happened on this day yet.",
  // Meldingen en fouten
  "Hierin wordt geschoten. Zet Schieten aan om dit te zien.": "This one has shooting. Turn on Shooting to see it.", "Dit kan nu niet.": "Not possible right now.", 'Dit apparaat vraagt om minder beweging. Zet "Volg minder beweging" uit om bezoekers te zien.': 'This device asks for less motion. Turn off "Follow reduce motion" to see passers-by.', "Moment weggegooid": "Moment deleted", "Moment bewaard": "Moment saved", "Een lijn kan niet naar de zon: daar begint het moment.": "A line cannot go to the sun: the moment starts there.", "Dit is het einde: daar komt geen lijn uit.": "This is the end: no line leaves it.", "De zon blijft: daar begint het moment.": "The sun stays: the moment starts there.", "Wandtablet gekozen. De integratie laadt even opnieuw.": "Wall tablet chosen. The integration reloads briefly.", "Er is niets veranderd.": "Nothing has changed.", Opgeslagen: "Saved", Uitgesproken: "Spoken", "Bezoek weggegooid": "Visitor deleted", "Bezoek bewaard": "Visitor saved", "Trinity bedenkt wat ze zegt…": "Trinity is thinking of what to say…", "Gekopieerd. Plak het in het gesprek met Claude.": "Copied. Paste it into the chat with Claude.", "Kopiëren lukte niet in deze browser.": "Copying failed in this browser.",
  "Vul in wie er komt.": "Enter who is coming.", "Schrijf een boodschap.": "Write a message.", "Vul in tussen welke tijden het bezoek komt.": "Enter between which times the visitor comes.", "De eindtijd moet na de begintijd liggen.": "The end time must be after the start time.", "Kies een dag.": "Choose a day.", "Kies op welke dagen het bezoek komt.": "Choose on which days the visitor comes.", "Kies de eerste en de laatste dag.": "Choose the first and the last day.", "De laatste dag ligt voor de eerste dag.": "The last day is before the first day.", "Die speaker bestaat niet (meer). Kies een andere.": "That speaker does not exist (any more). Choose another one.", "Dit bezoek is al voorbij. Kies een nieuwe dag, of zet het uit.": "This visit is already over. Choose a new day, or turn it off.",
  "Geef het moment een naam.": "Give the moment a name.", "Kies waarmee het moment begint.": "Choose what starts the moment.", "Kies een tijd.": "Choose a time.", "Vul in van hoe laat tot hoe laat het moment geldt.": "Enter from when until when the moment applies.", "Van en tot mogen niet hetzelfde zijn.": "From and until cannot be the same.", "Kies een entiteit.": "Choose an entity.", "Kies hoe de entiteit moet veranderen.": "Choose how the entity should change.", "Bij hoger of lager dan moet de waarde een getal zijn.": "With higher or lower than, the value must be a number.", "Vul de stand van de entiteit in.": "Enter the state of the entity.", "Er moet minstens één einde zijn (zwart gat of supernova).": "There must be at least one end (black hole or supernova).", "Het volume van de zon moet tussen 0 en 100 liggen.": "The volume of the sun must be between 0 and 100.", "Trinity Begroeting is niet geladen.": "Trinity Begroeting is not loaded.",
  // Animaties: namen
  "Oorlog en vrede": "War and peace", "Vrede: iedereen aanbidt haar": "Peace: everyone worships her", "Oorlog 1 · Burenruzie": "War 1 · Feuding neighbours", "Oorlog 2 · Het gestolen pakje": "War 2 · The stolen parcel", "Oorlog 3 · De reuzeninktvis": "War 3 · The giant squid", "Oorlog 4 · De kettingbotsing": "War 4 · The pile-up", "Oorlog 5 · Het zwarte gat op hol": "War 5 · The runaway black hole", "Oorlog 6 · Opstand van de satellieten": "War 6 · Rise of the satellites", "Oorlog 7 · De grote ruimteslag": "War 7 · The great space battle",
  "Aanval op een planeet": "Attack on a planet", "Opgezogen door het zwarte gat": "Sucked into the black hole", "Botsing met een ster": "Collision with a star", "Te dicht bij de zon": "Too close to the sun", "Landing op een planeet": "Landing on a planet", "Slinger om een planeet": "Slingshot around a planet", "Verdwaald in de nevel": "Lost in the nebula", "Ster poetsen": "Polishing a star", "Koorddansen op een lijn": "Tightrope walk on a line", "De supernova op springen": "The supernova about to blow", "Inktvis knuffelt een planeet": "Squid hugs a planet", "Astronaut opgebeamd": "Astronaut beamed up", Verstoppertje: "Hide and seek", "Buren op twee planeten": "Neighbours on two planets", "Sterren aansteken": "Lighting the stars", Slalomrace: "Slalom race", "Pakketje bezorgen": "Parcel delivery", "Vissen in de nevel": "Fishing in the nebula", Zonnebaden: "Sunbathing",
  Astronaut: "Astronaut", Spaceshuttle: "Space shuttle", Satelliet: "Satellite", Ufo: "Ufo", "Vriendelijke alien": "Friendly alien", "Boze aliens": "Angry aliens", Inktvis: "Squid", Ruimtewacht: "Space Patrol", Nachtvlinder: "Night Moth", Komeetjagers: "Comet Hunters", "Astronaut gered": "Astronaut rescued", "De Nachtvlinder beschermd": "The Night Moth protected", Satellietjacht: "Satellite chase", "SOS: een lift": "SOS: a ride", "SOS: geplaagd": "SOS: teased", "Boze alien draait bij": "Angry alien comes round", "Satelliet ontvoerd": "Satellite abducted", "Zwaaien naar elkaar": "Waving at each other", Vuurwerk: "Fireworks",
  // Animaties: kreten
  LA: "LA", LALA: "LALA", LALALA: "LALALA", TRA: "TRA", SOS: "SOS", GRR: "GRR", HA: "HA", OEPS: "OOPS", BOINK: "BOINK", "BOINK!": "BOINK!", TOINK: "TOINK", PLOP: "PLOP", "TING!": "TING!", OOOH: "AWWW", "GO!": "GO!", "HUH?": "HUH?",
  "SORRY!": "SORRY!", "AU! AU!": "OW! OW!", "DANK JE!": "THANK YOU!", "HOERA!": "HOORAY!", "JOEHOE!": "WOOHOO!", "WOOOH!": "WHOOOA!", "TADAAA!": "TADAAA!", "WEG!": "RUN!", "POEF!": "POOF!", "HÉ! MIJN UFO!": "HEY! MY UFO!", "JIPPIE!": "YIPPEE!", "WAAR?": "WHERE?", HIHI: "HEE HEE", "KIEKEBOE!": "PEEKABOO!", "HOI BUUR!": "HI NEIGHBOUR!", "HALLO!": "HELLO!", "HÉ!": "HEY!", "GA WEG!": "GO AWAY!", "MIJN PLEK!": "MY SPOT!", "MOOI!": "LOVELY!", "BEET!": "GOT ONE!", "BAH, EEN LAARS": "UGH, A BOOT", "JAAA!": "YESSS!", "AAAH…": "AAAH…", "AU! HEET!": "OW! HOT!", "OOOH TRINITY": "OOOH TRINITY", STERRENVEGER: "STAR SWEEPER", "SCHOONGEVEEGD!": "ALL SWEPT UP!",
  "GENOEG.": "ENOUGH.", "AANVAL!": "ATTACK!", "VUUR!": "FIRE!", "HELP!": "HELP!", "WIE SCHOOT ER?": "WHO SHOT THAT?", "MIJN SCHIP!": "MY SHIP!", "NIET OP MIJ!": "NOT AT ME!", "VERKEERDE PLANEET!": "WRONG PLANET!", "MAMA!": "MUMMY!", "NOG EEN KEER!": "AGAIN!", "WEGWEZEN!": "LET'S GO!", "AU!": "OW!", "OEI!": "UH-OH!",
  "NEE, DE MIJNE!": "NO, MINE!", "PAK AAN!": "TAKE THAT!", "WIE DEED DAT?!": "WHO DID THAT?!", "SORRY, BUUR": "SORRY, NEIGHBOUR", "GEEF HIER!": "GIVE IT!", "VAN MIJ!": "MINE!", "PAK HEM!": "GET HIM!", "IK HEB HET!": "GOT IT!", "NEE, IK!": "NO, ME!", "WAT ZIT ERIN?": "WHAT'S IN IT?", "NIET SCHUDDEN!": "DON'T SHAKE IT!", "DIEF!": "THIEF!", "PAKKETJE!": "PARCEL!", "HA! VAN MIJ!": "HA! MINE!", "HOUD DE DIEF!": "STOP THIEF!", "HET WAS VOOR TRINITY!": "IT WAS FOR TRINITY!",
  "WAT IS DAT?!": "WHAT IS THAT?!", "SCHIET OP DE ARMEN!": "SHOOT THE ARMS!", "HIJ HEEFT MIJN PLANEET!": "IT'S GOT MY PLANET!", "BAH, INKT!": "UGH, INK!", "TERUGTREKKEN!": "RETREAT!", "HIJ IS KIETELIG!": "IT'S TICKLISH!", "HUH, WIE DOET HET LICHT UIT?": "HUH, WHO TURNED OFF THE LIGHT?", "BLUB!!": "BLUB!!", "IK WILDE ALLEEN SPELEN": "I JUST WANTED TO PLAY",
  "TOET!": "HONK!", "TUUT TUUT!": "BEEP BEEP!", "KIJK UIT!": "LOOK OUT!", "IK HAD VOORRANG!": "I HAD RIGHT OF WAY!", "MIJN BUMPER!": "MY BUMPER!", "RECHTS VLIEGEN!": "KEEP RIGHT!", "RIJBEWIJS?!": "LICENCE?!", "EVEN APPEN…": "JUST TEXTING…", "BOEM!": "BOOM!", "KLENG!": "CLANG!", "KRAK!": "CRACK!", "NA U": "AFTER YOU", "NEE, NA U": "NO, AFTER YOU", "IK STA EROP": "I INSIST", "SAMEN DAN?": "TOGETHER THEN?",
  "HOU JE VAST!": "HOLD ON!", "HET ZUIGT!": "IT SUCKS!", "MIJN KOFFIE!": "MY COFFEE!", "VOL GAS!": "FULL THROTTLE!", "HET WERKT NIET!": "IT'S NOT WORKING!", "LAAT LOS!": "LET GO!", "IK WORD EEN SLIERT!": "I'M SPAGHETTI!", "WIE HEEFT HEM GEVOERD?": "WHO FED IT?", "NIET VOEREN? ACH, ÉÉNTJE…": "DO NOT FEED? OH, JUST ONE…", "GROMMM…": "GRRROWL…", BOERP: "BURP", PARDON: "PARDON",
  "MENSEN GEVONDEN": "HUMANS FOUND", "UPDATE VERPLICHT": "UPDATE REQUIRED", "WEERSTAND IS ONLOGISCH": "RESISTANCE IS ILLOGICAL", "WACHTWOORD ONJUIST": "WRONG PASSWORD", "FOUT 404": "ERROR 404", "TREK DE STEKKER ERUIT!": "PULL THE PLUG!", "HEB JE HEM AL HERSTART?": "DID YOU TRY REBOOTING?", "PIEP PIEP": "BEEP BOOP", "BZZZT!": "BZZZT!", "SYSTEEM… START…": "SYSTEM… START…", "ALLES OPRUIMEN.": "CLEAN UP EVERYTHING.", "OPNIEUW OPGESTART": "REBOOTED", "HALLO WERELD ♥": "HELLO WORLD ♥",
  // Instellingen en namen van de arcadescènes
  Arcade: "Arcade", "Af en toe speelt er een oud spel, midden in je sterrenbeeld. Je kunt gewoon doorwerken; zet je dit uit, dan stopt het meteen.": "Now and then an old game plays right inside your constellation. You can simply keep working; switch this off and it stops at once.", "Lichtjes over de lijnen": "Lights along the lines", "Kleine lichtpunten lopen over de lijnen, in de richting van het verhaal.": "Small points of light run along the lines, in the direction of the story.", "De hemel beweegt alleen als dit paneel open is.": "The sky only moves while this panel is open.", "De arcadescènes konden niet laden. Ververs de pagina met Ctrl+F5.": "The arcade scenes could not load. Refresh the page with Ctrl+F5.", Rotsenveld: "Rock field", "De vloot zakt": "The fleet descends",
  Lichtslang: "Light snake", Planetenpingpong: "Planet ping-pong", Maanlanding: "Moon landing", Eindbaas: "Final boss", "Game over": "Game over",
  "Straal opladen": "Charging the beam", "Volle vuurkracht": "Full firepower", Zweefrace: "Hover race",
  "De Lasser": "The Welder", "Iets in het zwarte gat": "Something in the black hole", Happer: "Muncher", Flipperkast: "Pinball", Kortsluiting: "Short circuit", "Volle rij": "Full row", "Hiervoor staat er te weinig van je sterrenbeeld in beeld. Zoom uit of kies een ander moment.": "Not enough of your constellation is in view for this. Zoom out or choose another moment.",
  // Arcade: wat er in beeld komt
  "!": "!", ROTSENVELD: "ROCK FIELD", "IK WOONDE DAAR!": "I LIVED THERE!", "EH… SORRY?": "UH… SORRY?", LICHTSLANG: "LIGHT SNAKE", LENGTE: "LENGTH", PLANETENPINGPONG: "PLANET PING-PONG", MAANLANDING: "MOON LANDING", HOOGTE: "HEIGHT", BRANDSTOF: "FUEL", "ÉÉN KLEINE STAP…": "ONE SMALL STEP…", "U STAAT HIER FOUT.": "YOU CAN'T PARK HERE.", "DAT WORDT EEN BON.": "THAT'S A TICKET.", "DE VLOOT ZAKT": "THE FLEET DESCENDS",
  "O. MET MELK?": "OH. WITH MILK?", HAPPER: "MUNCHER", HIK: "HIC", "BOERP!": "BURP!", "PARDON.": "PARDON ME.", EINDBAAS: "FINAL BOSS", "HA! TWEEDE BALK!": "HA! SECOND BAR!", "EN EEN DERDE.": "AND A THIRD.", "EN NOG EEN PAAR.": "AND A FEW MORE.", "SERIEUS?": "SERIOUSLY?", "DAT TELT NIET!": "THAT DOESN'T COUNT!", STRAAL: "BEAM", "VOLLE VUURKRACHT": "FULL FIREPOWER", "SPELER 1": "PLAYER 1", SCORE: "SCORE",
  STAND: "SCORE", SLURP: "SLURP", BOING: "BOING", KLANG: "CLANG", "KNAP!": "SNAP!", TSSS: "TSSS", "GAME OVER": "GAME OVER", CONTINUE: "CONTINUE", Continue: "Continue", "DE LASSER": "THE WELDER", "DAT IS MIJN SOK.": "THAT'S MY SOCK.", "64 POTEN, EN ÉÉN KOUDE VOET.": "64 LEGS, AND ONE COLD FOOT.", "AAAH. WARM.": "AAAH. WARM.", "JE LIJN IS STUK, TROUWENS.": "YOUR LINE IS BROKEN, BY THE WAY.", "BRR.": "BRR.",
  "WIJ KOMEN VOOR DE KOFFIE.": "WE CAME FOR THE COFFEE.", "GRAAG!": "YES PLEASE!", "TOT MORGEN!": "SEE YOU TOMORROW!", "HEET! HEET!": "HOT! HOT!", "IETS IN HET ZWARTE GAT": "SOMETHING IN THE BLACK HOLE", HELD: "HERO", "HET BEEST": "THE BEAST", "AU! HEET! HEET!": "OW! HOT! HOT!", "BRR! KOUD! KOUD!": "BRR! COLD! COLD!", "IK!": "ME!", "HO. HO!": "WHOA. WHOA!", "GROOOAR!": "ROOOOAR!", "WOEF.": "WOOF.",
  "O! JIJ WILT SPELEN.": "OH! YOU WANT TO PLAY.", "OEPS.": "OOPS.", "EH… TECKEL?": "UH… SAUSAGE DOG?", "BRAAF!": "GOOD BOY!", "WELTERUSTEN.": "GOOD NIGHT.", "HA HA HA HA!": "HA HA HA HA!", "HAP. WEG.": "GULP. GONE.", "HOU OP, DAT KIETELT!": "STOP IT, THAT TICKLES!", "O NEE.": "OH NO.", "JAWEL.": "YES IT DOES.", "EH… WAAROM SCHUIF IK?": "UH… WHY AM I SLIDING?", "LIFT NAAR HUIS?": "RIDE HOME?",
  "GRAAG! GRAAG!": "YES! YES PLEASE!", "…GRAAG.": "…YES PLEASE.", "O. WEL LEKKER WARM.": "OH. NICE AND WARM, THOUGH.", "O. MOOI UITZICHT.": "OH. NICE VIEW.", "STRAAL OPLADEN": "CHARGING THE BEAM", "GRAAAAAH!": "GRAAAAAH!", "HO! WACHT EVEN!": "HEY! HANG ON!", "HIJ MOET NOG OPLADEN.": "IT'S STILL CHARGING.", "O. TUURLIJK. DOE RUSTIG AAN.": "OH. OF COURSE. TAKE YOUR TIME.", "99 PROCENT…": "99 PERCENT…",
  "ALTIJD DIE LAATSTE.": "ALWAYS THAT LAST ONE.", "JA!": "YES!", "O, MIJN HORLOGE.": "OH, MY WATCH.", FWOESJ: "FWOOSH", "MIS…": "MISSED…", "HA! MIS! JE HEBT…": "HA! MISSED! YOU…", "AU.": "OW.", "BLUB?": "BLUB?", "O, HALLO! WIE BEN JIJ?": "OH, HELLO! WHO ARE YOU?", "IK HEB JE NET OPGEBLAZEN.": "I JUST BLEW YOU UP.", "…LAAT MAAR.": "…NEVER MIND.", "O, HALLO! WIE BEN… NIEMAND.": "OH, HELLO! WHO ARE… NOBODY.",
  LASER: "LASER", RAKETTEN: "MISSILES", BOOR: "DRILL", BOKSHANDSCHOEN: "BOXING GLOVE", SUPERKANON: "SUPER CANNON", "NOG EEN LASER": "ANOTHER LASER", GOOTSTEEN: "KITCHEN SINK", WAARSCHUWING: "WARNING", "ER NADERT EEN ENORME VIJAND": "AN ENORMOUS ENEMY APPROACHES", "DOEL: VLIEG": "TARGET: FLY", "BZZ.": "BZZ.", "EN DE GOOTSTEEN!": "AND THE KITCHEN SINK!", KLOINK: "CLOINK", KLONK: "CLONK", KLENG: "CLANG",
  "GERAAKT?": "DID I GET IT?", "BZZT?": "BZZT?", "O! EEN LAMP!": "OOH! A LAMP!", "DAT TELT.": "THAT COUNTS.", "HEET! HEET! HEET!": "HOT! HOT! HOT!", "BRR! IJS! IJS!": "BRR! ICE! ICE!", HAP: "CHOMP", "KUCHE KUCHE": "COUGH COUGH", "O. HOI MAM.": "OH. HI MUM.", "HEB JE WEER TUSSENDOOR GEGETEN?": "HAVE YOU BEEN SNACKING AGAIN?", "…NEE. HIK.": "…NO. HIC.", "BRR. IJSJE.": "BRR. ICE CREAM.",
  "…DAT WAS IK ZELF.": "…THAT WAS ME.", "WAT WAS DAT LEKKER.": "THAT WAS DELICIOUS.", ZWEEFRACE: "HOVER RACE", FINISH: "FINISH", "WACHT. DAT IS DE FINISH?": "WAIT. THAT'S THE FINISH?", "NA JOU.": "AFTER YOU.", "NEE NEE, NA JOU.": "NO NO, AFTER YOU.", "IK WORD GRAAG TWEEDE.": "I'M HAPPY WITH SECOND.", "MAG IK ER EVEN LANGS?": "MAY I SQUEEZE PAST?", "GEWONNEEEEN!": "I WOOOOON!",
  "HIJ IS WEL WAT UITGEREKT.": "HE DID GET A BIT STRETCHED.", FLIPPERKAST: "PINBALL", "DRIE BALLEN!": "THREE BALLS!", "HEET!": "HOT!", "TILT!": "TILT!", "WIE DUWT ER TEGEN DE KAST?!": "WHO'S SHOVING THE MACHINE?!", "…NOG EEN KEER!": "…AGAIN!", PING: "PING", PONG: "PONG", "HO. STOP.": "WHOA. STOP.", "WETEN JULLIE HOE HARD DAT AANKOMT?": "DO YOU KNOW HOW MUCH THAT HURTS?", "IK GA NAAR HUIS.": "I'M GOING HOME.",
  "WIE WON ER NOU?": "SO WHO WON?", "IK.": "ME.", "NEE, IK.": "NO, ME.", "HEET. HEET. HEET.": "HOT. HOT. HOT.", "HIJ TREKT NAAR LINKS!": "IT'S PULLING LEFT!", "HIJ TREKT NAAR RECHTS!": "IT'S PULLING RIGHT!", "BRANDSTOF OP.": "OUT OF FUEL.", "GELAND… ZO ONGEVEER.": "LANDED… MORE OR LESS.", "O. DIT WAS HET AL.": "OH. THAT WAS ALL OF IT.", "MAAR IK BEN DE EERSTE!": "BUT I'M THE FIRST!",
  "EN JIJ STAAT HIER AL VIER MILJARD JAAR.": "AND YOU'VE BEEN PARKED HERE FOR FOUR BILLION YEARS.", KLIK: "CLICK", "WIELKLEM!": "WHEEL CLAMP!", "…IK BETAAL WEL.": "…FINE, I'LL PAY.", KORTSLUITING: "SHORT CIRCUIT", "JA HOOR, IK KOM ERAAN.": "YES YES, I'M COMING.", "GOEDEMIDDAG. STORING?": "GOOD AFTERNOON. A FAULT?", "KSSSSST!": "KSSSSST!", "BZZZZT!": "BZZZZT!", "AU. 230 VOLT.": "OW. 230 VOLTS.",
  "DEZE HOORT HIER NIET.": "THIS ONE DOESN'T BELONG.", "WIE DEED DAT LICHT UIT?": "WHO TURNED OFF THE LIGHTS?", "IK. NIET BEWEGEN.": "ME. HOLD STILL.", RITS: "ZIP", "TIK TIK": "TAP TAP", KNIP: "SNIP", "O. IK VOEL ME ZO OPGERUIMD.": "OH. I FEEL SO PULLED TOGETHER.", "DAT IS DAN DRIE UUR VOORRIJKOSTEN.": "THAT'S A THREE HOUR CALL-OUT FEE.", "DRIE UUR?!": "THREE HOURS?!", PANG: "BANG", "VOLLE RIJ": "FULL ROW",
  RIJEN: "ROWS", "WAT EEN ROMMELTJE.": "WHAT A MESS.", "ZO. VEEL BETER.": "THERE. MUCH BETTER.", "…WAT KRAAKT DAAR?": "…WHAT'S THAT CREAKING?", "TWANG!": "TWANG!", "MORGEN KOM IK TERUUUUG…": "I'LL BE BAAAACK TOMORROW…", "LALALAA…": "LALALAA…", "GOH. WARM HIER.": "GOSH. WARM IN HERE.", "WAT TREKT DAT ZO?": "WHAT IS THAT PULLING?", "NOU ZEG.": "OH COME ON.",
  "MOET IK OOK ALLES ZELF DOEN.": "DO I HAVE TO DO EVERYTHING MYSELF.", "WAAR WAS IK?": "WHERE WAS I?",
  // Hoe de oorlogen aflopen
  "EVEN AFKOELEN.": "TIME TO COOL OFF.", "WIE HEEFT ER TREK?": "ANYONE HUNGRY?", "HIER KAN NOG LUCHT BIJ.": "ROOM FOR MORE AIR HERE.", "TIJD VOOR HET BAD.": "BATH TIME.", "EN… STOP!": "AND… CUT!", "AAAAAH!": "AAAAAH!", "WOOOOO!": "WOOOOO!", "MIJN HOEDJE!": "MY HAT!", "TOT ZIENS!": "GOODBYE!", "O! MIJN SCHOEN.": "OH! MY SHOE.", "NIET WEEEEER": "NOT AGAAAAIN", KRAK: "CRACK", KRRRK: "KRRRK", TSJAK: "CHAK",
  "HÈ HÈ. VRIJ!": "PHEW. FREE!", "HA… HAA…": "AH… AHH…", "TSJOEEEE!": "CHOOOOO!", "KOUD HÈ?": "COLD, ISN'T IT?", "MMMPF.": "MMMPF.", "MIJN NEUS JEUKT.": "MY NOSE ITCHES.", "BRRR.": "BRRR.", PLOF: "POOF", "PLOP!": "PLOP!", "POP!": "POP!", "POP.": "POP.", "PAF!": "POW!", "LEKKERE FILM.": "NICE FILM.", "DEEL ÉÉN WAS BETER.": "PART ONE WAS BETTER.", "EN ER MIST ZOUT.": "AND IT NEEDS SALT.", "FFFFFT!": "FFFFFT!",
  "PFFFRRRT!": "PFFFRRRT!", "PRRRRT!": "PRRRRT!", PIEEEEEP: "SQUEEEEAK", "NIET DOEN.": "DON'T.", "ECHT. NIET. DOEN.": "REALLY. DO. NOT.", "PRIK.": "POKE.", "SORRY.": "SORRY.", KWAK: "QUACK", "KWAK?": "QUACK?", "KWAAK!": "QUAAACK!", "…KWAK": "…QUACK", "KWAK.": "QUACK.", "DIT VERTELLEN WE NIEMAND.": "WE TELL NO ONE ABOUT THIS.", "PLETS!": "SPLAT!", KLAP: "CLAP", FLAP: "FLAP",
  "HEEL MOOI, JONGENS.": "LOVELY WORK, EVERYONE.", "KAN HET MORGEN IETS BOZER?": "A BIT ANGRIER TOMORROW?", "ZELFDE TIJD, ZELFDE PLANEET.": "SAME TIME, SAME PLANET.", "WIL JE KOFFIE?": "WANT A COFFEE?", "O. JA. LEKKER.": "OH. YES. LOVELY.", "NIET THUIS GETROFFEN.": "SORRY WE MISSED YOU.", "UW PAKJE LIGT BIJ DE BUREN.": "YOUR PARCEL IS AT THE NEIGHBOURS.", "BLUB.": "BLUB.",
  "IK WILDE ALLEEN SPELEN.": "I JUST WANTED TO PLAY.", "SCHADEFORMULIERTJE?": "INSURANCE FORM?", "IK HEB GEEN PEN.": "I DON'T HAVE A PEN.", "IK OOK NIET.": "NEITHER DO I.",
  // Oorlogen met teams, moederschepen en een koffiepauze
  "TEAM BLAUW": "TEAM BLUE", "TEAM ROOD": "TEAM RED", "TEAM LINKS": "TEAM LEFT", "TEAM RECHTS": "TEAM RIGHT", "TEAM TERUGGEVEN": "TEAM GIVE IT BACK", "TEAM HOUDEN": "TEAM KEEP IT", IEDEREEN: "EVERYONE", "DE INKTVIS": "THE SQUID", "RECHTS HEEFT VOORRANG": "RIGHT GOES FIRST", "LINKS OOK": "SO DOES LEFT",
  "TEAM STEKKER ERUIT": "TEAM PULL THE PLUG", "TEAM UPDATE": "TEAM UPDATE", "HO! WIE HOORT BIJ WIE?": "STOP! WHO IS WITH WHO?", "OP MIJN TEKEN!": "ON MY SIGNAL!", "WELK TEKEN?": "WHAT SIGNAL?", "WIJ HADDEN DAT TEKEN EERST!": "WE HAD THAT SIGNAL FIRST!", "DIT TEKEN!": "THIS SIGNAL!", "WAAR WAREN WE?": "WHERE WERE WE?",
  "BIJ: AANVAL!": "AT: ATTACK!", "HO! ZO WORDT DAT NIKS!": "STOP! THIS ISN'T WORKING!", "WAT DAN?": "THEN WHAT?", "SAMENWERKEN.": "TEAMWORK.", "…WAT IS DAT?": "…WHAT'S THAT?", "DRIE, TWEE…": "THREE, TWO…", "OP EEN OF NA EEN?": "ON ONE OR AFTER ONE?", "NOG EEN KEER. NU TEGELIJK.": "ONCE MORE. TOGETHER THIS TIME.",
  "ACHTER JE!": "BEHIND YOU!", "IK DEK JE!": "I'VE GOT YOU COVERED!", "HOU FORMATIE!": "HOLD FORMATION!", "WIE HEEFT DE KAART?": "WHO HAS THE MAP?", "WELK TEAM WAS IK?": "WHICH TEAM AM I ON?", "MAG IK RUILEN?": "CAN I SWAP?", "IK HOOR BIJ JOU!": "I'M WITH YOU!", "BLIJF BIJ ELKAAR!": "STAY TOGETHER!",
  "WAAR IS IEDEREEN?": "WHERE IS EVERYONE?", "DE ANDERE KANT OP!": "THE OTHER WAY!", "TUUUUT!": "TWEEEET!", "KOFFIEPAUZE!": "COFFEE BREAK!", "SUIKER?": "SUGAR?", "TWEE SCHEPJES.": "TWO SPOONS.", "LEKKER RUSTIG HIER.": "NICE AND QUIET HERE.", "JA, HÈ?": "ISN'T IT?", "TUUT! VERDER!": "TWEET! CARRY ON!",
  "JIJ OOK EEN BAKKIE?": "A CUP FOR YOU TOO?", "ACHT GRAAG.": "EIGHT, PLEASE.", "…MELK?": "…MILK?", "PAK JE TL-BUIS!": "GRAB YOUR TUBE LIGHT!", "WARM WIT OF KOEL WIT?": "WARM WHITE OR COOL WHITE?", TOK: "TOK", "DIE VAN JOU FLIKKERT.": "YOURS IS FLICKERING.", PLINK: "TINKLE", "DIE WAS NIEUW!": "THAT ONE WAS NEW!",
  "HIER, IK HEB ER NOG EEN.": "HERE, I HAVE A SPARE.", "O. DANK JE.": "OH. THANK YOU.", "JAS DICHT! HET TOCHT IN DE RUIMTE!": "COAT ON! IT'S DRAUGHTY IN SPACE!", "WIE HEEFT MIJN KLEINTJE GEPEST?": "WHO PICKED ON MY LITTLE ONE?", "ETEN IS KLAAR!": "DINNER IS READY!", "JULLIE OOK! HANDEN WASSEN!": "YOU TOO! WASH YOUR HANDS!",
  "SMAK SMAK": "MUNCH MUNCH", "SMAK SMAK SMAK": "MUNCH MUNCH MUNCH", "MAG IK VAN TAFEL?": "MAY I LEAVE THE TABLE?", "JA. MAAR NIET VECHTEN.": "YES. BUT NO FIGHTING.", "EN OM ACHT UUR THUIS!": "AND HOME BY EIGHT!", "IK GA ERLANGS!": "I'M GOING IN!", "BLIJF LAAG!": "STAY LOW!", "BIJNA…": "ALMOST…", "DING DONG": "DING DONG",
  "RENNEN!": "RUN!", "JA?": "YES?", "NIEMAND.": "NOBODY.", "ALWEER DIE JEUGD.": "THOSE KIDS AGAIN.", "WIE BELDE ER AAN?!": "WHO RANG MY BELL?!", "NIET MIJN KINDEREN!": "NOT MY KIDS!", "DUWEN!": "PUSH!", "TERUGDUWEN!": "PUSH BACK!", "WIE IS WIE?": "WHO IS WHO?", "SAMEN! AAN DE KABEL!": "TOGETHER! ON THE CABLE!",
  "TREKKEN!": "PULL!", "WIE TREKT ER NIET?": "WHO ISN'T PULLING?", "IK DUW!": "I'M PUSHING!", "HIJ KOMT! HIJ KOMT!": "IT'S MOVING! IT'S MOVING!", "OPNIEUW OPSTARTEN… 1%": "RESTARTING… 1%", "OPNIEUW OPSTARTEN… 2%": "RESTARTING… 2%", "UPDATE MISLUKT.": "UPDATE FAILED.", "TOET TOET!": "HONK HONK!",
  "JIJ MOET ACHTERUIT.": "YOU BACK UP.", "NEE, JIJ. IK WAS EERST.": "NO, YOU. I WAS FIRST.", "IK STA HIER AL SINDS DINSDAG.": "I'VE BEEN HERE SINCE TUESDAY.", "KINDEREN!": "KIDS!", "JA, MAMA?": "YES, MUMMY?", "ZULLEN WE ALLEBEI ACHTERUIT?": "SHALL WE BOTH BACK UP?", "DAT KAN OOK.": "THAT WORKS TOO.", "TOET.": "HONK.",
  "DANK U WEL HO—": "THANK YOU VERY MU—",
};
const DAG_EN = { ma: "Mon", di: "Tue", wo: "Wed", do: "Thu", vr: "Fri", za: "Sat", zo: "Sun" };
const dagenEn = (s) => s.replace(/\b(ma|di|wo|do|vr|za|zo)\b/g, (d) => DAG_EN[d]).replace("elke dag", "every day").replace("hele dag", "all day").replace(" t/m ", " to ");
const PLANEETUITLEG_EN = {
  "De plek met een label waar iemand vandaan komt, met de beschrijving van het label.": "The labelled place someone comes from, with the description of the label.",
  "De voorspelling van vandaag en of het glad kan zijn.": "Today's forecast and whether it may be slippery.",
  "Het verbruik van gisteren en vorige week, met het deel eigen zonnestroom.": "Energy use of yesterday and last week, with the share of own solar power.",
  "Meldingen in Home Assistant en storingen die aan staan.": "Notifications in Home Assistant and active faults.",
  "Planten met een probleem of die vandaag water nodig hebben.": "Plants with a problem or that need water today.",
  "Sensoren die niet reageren of een bijna lege batterij hebben.": "Sensors that do not respond or have a low battery.",
  "Zonnevoorspelling, basisverbruik en de boiler: wanneer kunnen apparaten op de zon.": "Solar forecast, base load and the boiler: when appliances can run on solar.",
};
const EN_VORM = [
  [/^(.*) Sterren na deze planeet kunnen de gegevens gebruiken\.$/, (_, a) => `${PLANEETUITLEG_EN[a] || a} Stars after this planet can use the data.`],
  [/^(\d\d:\d\d – \d\d:\d\d) · (.*)$/, (_, a, b) => `${a} · ${dagenEn(b)}`],
  [/^(om \d\d:\d\d)(.*)$/, (_, a, b) => a.replace("om", "at") + dagenEn(b)],
  [/^(.* · )?(\d\d:\d\d–\d\d:\d\d|hele dag)$/, (s) => dagenEn(s)],
  [/^Het moment loopt van (.*) tot (.*)\. Tijden en dagen stel je in via (.*)\.$/, "The moment runs from $1 to $2. Set times and days in $3."],
  [/^De route loopt van (.*) naar (.*)\.$/, "The route runs from $1 to $2."],
  [/^Naar (.*)$/, "To $1"],
  [/^Nu: (.*)\. Gebruik de stand zoals Home Assistant hem schrijft, bijvoorbeeld on of off\.$/, "Now: $1. Use the state as Home Assistant writes it, for example on or off."],
  [/^Nu: (.*)$/, "Now: $1"],
  [/^Nog niet gekozen: (.*) \(eerdere instelling\)$/, "Not chosen yet: $1 (earlier setting)"],
  [/^Eerder ingesteld bij dit moment: (.*)$/, "Set earlier for this moment: $1"],
  [/^Sterren na deze planeet gebruiken de waarden zo: kies eerst een entiteit en een woord\.$/, "Stars after this planet use the values like this: first choose an entity and a word."],
  [/^Sterren na deze planeet gebruiken de waarden zo:$/, "Stars after this planet use the values like this:"],
  [/^Proefroute · (.*)$/, "Test route · $1"],
  [/^(.*) · luistert$/, "$1 · listens"],
  [/^Laatst binnen: (.*)$/, "Last inside: $1"],
  [/^(.*) inklappen$/, (_, a) => `Collapse ${a.toLowerCase().replace("lijst", "list")}`],
  [/^(.*) uitklappen$/, (_, a) => `Expand ${a.toLowerCase().replace("lijst", "list")}`],
  [/^(Ochtend|Middag|Avond|Nacht|.+) herstellen$/, (_, a) => `Restore ${EN[a] || a}`],
  [/^(.*) is hersteld$/, (_, a) => `${EN[a] || a} is restored`],
  [/^(.+) en (.+) worden soms tegelijk verwacht\. .*$/, "$1 and $2 are sometimes expected at the same time. They share the guest code, so Trinity greets the one with the shortest time."],
  [/^Hiervoor moet er (.*) in beeld staan\. .*$/, (_, a) => `This needs ${NODIG_EN[a] || a} in view. Zoom out or choose another moment.`],
  [/^Dat lukte niet: (.*)$/, "That failed: $1"], [/^Bewaren lukte niet: (.*)$/, "Saving failed: $1"], [/^Opslaan lukte niet: (.*)$/, "Saving failed: $1"], [/^Proef lukte niet: (.*)$/, "Test failed: $1"], [/^De speakers zijn niet bewaard: (.*)$/, "The speakers were not saved: $1"], [/^Tablet kiezen lukte niet: (.*)$/, "Choosing the tablet failed: $1"], [/^Herstellen lukte niet: (.*)$/, "Restoring failed: $1"], [/^Weergave bewaren lukte niet: (.*)$/, "Saving the display failed: $1"], [/^Logboek laden lukte niet: (.*)$/, "Loading the log failed: $1"],
  [/^De naam (.*) is al in gebruik\.$/, "The name $1 is already in use."], [/^Er is al een moment (.*)\.$/, "There already is a moment $1."], [/^Dat is de code van (.*)\. .*$/, "That is the code of $1. Choose a separate code for guests."],
  [/^NR (\d) WINT!$/, "NO. $1 WINS!"],
];
const NODIG_EN = { "een planeet": "a planet", "een zwart gat": "a black hole", "een ster": "a star", "de zon": "the sun", "een nevel": "a nebula", "een lijn die niet te steil loopt": "a line that is not too steep", "een supernova": "a supernova", "twee planeten": "two planets", "twee planeten bij elkaar": "two planets close together", "een lijn met twee sterren": "a line with two stars", "een lijn met drie hemellichamen": "a line with three bodies", "een hele lijn van de zon tot een einde": "a whole line from the sun to an end", "een ster met een nevel in de buurt": "a star with a nebula nearby" };
// Zinsdelen van het logboek; lang en precies eerst.
const EN_LOG = [
  ["De begroetingen staan uit (schakelaar Begroetingen).", "Greetings are off (switch Greetings)."], ["begroetingen staan uit (schakelaar Begroetingen)", "greetings are off (switch Greetings)"], ["pauze staat aan", "pause is on"], ["Wacht nu:", "Waiting now:"],
  ["maar er wordt nu niemand verwacht: gewone groet voor een gast", "but nobody is expected now: regular greeting for a guest"], [/maar (\S+) is thuis: gewone groet voor een gast/, "but $1 is home: regular greeting for a guest"], [/maar (\S+) is thuis: dit is geen verwacht bezoek/, "but $1 is home: this is not an expected visitor"], ["maar dit bezoek is al begroet", "but this visitor was already greeted"], ["geen melding gestuurd: kies eerst een telefoon bij Bezoek", "no notification sent: first choose a phone at Visitors"], ["het verwachte bezoek is voorbij en staat nu uit", "the expected visit is over and now off"], ["Het alarm stond niet aan, dus er was geen code nodig", "The alarm was not on, so no code was needed"],
  ["alarm uit met de gastencode", "alarm off with the guest code"], ["deur, gastencode en beweging", "door, guest code and motion"], [/bezoek, verwacht (.*?): wacht op/, (_, a) => `visitor, expected ${dagenEn(a)}: waiting for`],
  ["alarm uit buiten de tijden van opstaan en thuiskomen", "alarm off outside the times for getting up and coming home"], ["alarm uit, maar eerder vanochtend overgeslagen", "alarm off, but skipped earlier this morning"], ["alarm uit zonder code, maar niemand wacht op een ochtendgroet", "alarm off without a code, but nobody is waiting for a morning greeting"], [/alarm uit zonder code, maar niemand kwam de afgelopen (\d+) min thuis \(of die is al begroet\)/, "alarm off without a code, but nobody came home in the last $1 min (or was already greeted)"], [/alarm uit vanuit (\S+): daarbij hoort geen begroeting/, "alarm off from $1: no greeting belongs to that"], ["alarm uit met een andere code", "alarm off with another code"], ["alarm uit met de eigen code", "alarm off with the own code"], ["alarm op Thuis buiten de nacht", "alarm set to Home outside the night"], ["opgestaan, alarm uit", "got up, alarm off"], ["alarm uit, maar", "alarm off, but"], [", zonder code (telefoon of automatisering)", ", without a code (phone or automation)"], [", door ", ", by "],
  [/in huis, maar het alarm staat aan \((.*?)\): wacht tot het uitgaat, uiterlijk/, "inside, but the alarm is on ($1): waiting for it to turn off, at the latest"], [/thuis, het alarm staat aan \((.*?)\): de begroeting komt bij het uitzetten/, "home, the alarm is on ($1): the greeting comes when it is turned off"],
  [/geen ochtendgroet: opgestaan binnen (\d+) min na (.*?) \(die is om (.*?) opgestaan\)/, "no morning greeting: got up within $1 min after $2 (who got up at $3)"], ["eerder vanochtend al overgeslagen (vlak na een ander opgestaan)", "already skipped earlier this morning (got up right after someone else)"], ["al begroet vanochtend", "already greeted this morning"], ["opgestaan: wacht op beweging in woonkamer of keuken tot", "got up: waiting for motion in living room or kitchen until"], ["opgestaan en in huis", "got up and inside"], ["geen ochtendgroet:", "no morning greeting:"], ["geen nachtwens:", "no good-night wish:"], ["vannacht al een nachtwens gehad", "already had a good-night wish tonight"], ["telefoon niet aan de lader", "phone not on the charger"], ["telefoon van de lader", "phone off the charger"], ["geen laadsensor", "no charging sensor"],
  [/samen thuis: kwam binnen (\d+) min na (.*?), alleen (.*?) wordt begroet/, "home together: came within $1 min after $2, only $3 is greeted"], ["weer van huis: geen begroeting meer voor de vorige thuiskomst", "left again: no greeting for the previous arrival"], ["kind: alleen begroet bij alarm uit met de eigen code", "child: only greeted when turning off the alarm with the own code"], ["thuis buiten de tijden voor thuiskomen: geen begroeting", "home outside the times for coming home: no greeting"], ["de tijd voor thuiskomen is voorbij: niet meer wachten op binnenkomst", "the time for coming home is over: no longer waiting"], ["deur open buiten de tijden voor thuiskomen: niet meer wachten", "door open outside the times for coming home: no longer waiting"], ["thuis: wacht tot er een deur opengaat (geen bewegingssensor)", "home: waiting for a door to open (no motion sensor)"], ["thuis: wacht tot er een deur opengaat", "home: waiting for a door to open"], ["thuis (geen deursensoren): op scherp tot", "home (no door sensors): ready until"], ["thuis sinds", "home since"], ["thuis, maar", "home, but"],
  [/maar (\d+) min in (.*?): telt niet als plek \(minimaal (.*?) min\)/, "only $1 min at $2: does not count as a place (minimum $3 min)"], [/plek onthouden: (\d+) min in/, "place remembered: $1 min at"],
  ["beweging, maar sinds de thuiskomst ging er (nog) geen deur open of de scherp-tijd is voorbij", "motion, but no door opened since coming home (yet), or the ready time is over"], [/geen beweging in woonkamer of keuken vóór (.*?): blijft wachten op de volgende deur/, "no motion in living room or kitchen before $1: keeps waiting for the next door"], ["op scherp tot", "ready until"], ["wacht op beweging in woonkamer of keuken", "waiting for motion in living room or kitchen"], [/geen begroeting: niet op tijd (.*?) \(wachtte tot (.*?)\)/, "no greeting: not in time $1 (waited until $2)"], ["geen begroeting: niet op tijd", "no greeting: not in time"], ["beweging in woonkamer of keuken", "motion in living room or kitchen"], ["beweging: begroeting start", "motion: greeting starts"], ["binnen na thuiskomst", "inside after coming home"], ["deur open na thuiskomst", "door open after coming home"], ["buiten de tijden of dagen van dit moment", "outside the times or days of this moment"], ["de vorige keer is nog bezig", "the previous time is still running"], ["entiteit veranderde", "entity changed"], ["er is niemand thuis", "nobody is home"], ["niet thuis:", "not home:"],
  [/wacht (\d+) s tot de vorige begroeting op de tablet klaar is/, "waiting $1 s until the previous greeting on the tablet is done"], [/begroeting \((.*?)\) ging mis:/, "greeting ($1) went wrong:"], [/gast-code (.*?) is al begroet:/, "guest code $1 was already greeted:"], ["al begroet:", "already greeted:"],
  ["wacht op een deur", "waiting for a door"], ["wacht op", "waiting for"], ["doorgegeven aan de wandtablet", "passed to the wall tablet"], ["uitgesproken op", "spoken on"], ["(reservetekst)", "(fallback text)"], ["overgeslagen: er speelt muziek op", "skipped: music is playing on"], ["overgeslagen:", "skipped:"], ["niet gesproken: geen wandtablet ingesteld", "not spoken: no wall tablet set"], ["niet gesproken: geen tekst-naar-spraak gevonden", "not spoken: no text-to-speech found"], ["niet gesproken: er zijn geen speakers aangevinkt bij Alle speakers", "not spoken: no speakers ticked at All speakers"], ["volume niet aangepast: het huidige volume is niet bekend", "volume not changed: the current volume is unknown"], ["terug naar", "back to"], [/fout op (\S+):/, "error on $1:"], ["fout:", "error:"], ["zegt nu niets", "says nothing now"], ["zoals ingesteld bij het moment", "as set for the moment"],
  ["ochtendgroet", "morning greeting"], ["middaggroet", "afternoon greeting"], ["avondgroet", "evening greeting"], ["nachtgroet", "night greeting"], ["route:", "route:"], ["alarm uit", "alarm off"], ["de gastencode", "the guest code"], ["gastencode", "guest code"], ["een deur", "a door"], ["deur open", "door open"], ["beweging", "motion"], ["alle speakers", "all speakers"], ["wandtablet", "wall tablet"], [/^(.* · )?bezoek (\S+)$/, "$1visitor $2"], [/· ochtend$/, "· morning"], [/· middag$/, "· afternoon"], [/· avond$/, "· evening"], [/· nacht$/, "· night"],
];
let ENGELS = false;
const kaal = (s) => s.replace(/\s+/g, " ").trim();
function V(tekst) {
  if (!ENGELS || typeof tekst !== "string") return tekst;
  const k = kaal(tekst);
  if (!k || !/[a-zà-ÿ]/i.test(k)) return tekst;
  let uit = EN[k];
  if (uit == null) for (const [re, naar] of EN_VORM) if (re.test(k)) {
    uit = k.replace(re, naar);
    break;
  }
  if (uit == null) {
    window.__trinityOnvertaald?.add(k);
    return tekst;
  }
  return tekst.match(/^\s*/)[0] + uit + tekst.match(/\s*$/)[0];
}
// Het logboek bestaat uit zinsdelen; die gaan een voor een.
function vLog(tekst) {
  if (!ENGELS) return tekst;
  return EN_LOG.reduce((t, [re, naar]) => t.replace(re, naar), tekst);
}
const EIGEN_TEKST = ".lichaam .naam,.lichaam b,.als,pre,textarea,style,script,.ent,.treffers,.nt,.gast .wat b,.gast .letter,.kiesbalk b";
const LOGTEKST = ".regel .tekst,.regel .wie,.wachtnu,.uitkomst,.bijdrage";
const datumtaal = () => (ENGELS ? "en-GB" : "nl-NL");
function vertaalBoom(wortel) {
  const doe = (n) => {
    const el = n.parentElement;
    if (!el || !n.nodeValue.trim() || el.closest(EIGEN_TEKST)) return;
    const nieuw = el.closest(LOGTEKST) ? vLog(n.nodeValue) : V(n.nodeValue);
    if (nieuw !== n.nodeValue) n.nodeValue = nieuw;
  };
  if (wortel.nodeType === 3) return doe(wortel);
  if (wortel.nodeType !== 1) return;
  for (const el of [wortel, ...wortel.querySelectorAll("[title],[aria-label],[placeholder],optgroup")]) {
    if (el.closest(".treffers")) continue;
    for (const a of ["title", "aria-label", "placeholder", "label"]) if (el.hasAttribute(a)) {
      const nieuw = V(el.getAttribute(a));
      if (nieuw !== el.getAttribute(a)) el.setAttribute(a, nieuw);
    }
  }
  const loper = document.createTreeWalker(wortel, NodeFilter.SHOW_TEXT);
  while (loper.nextNode()) doe(loper.currentNode);
}

class TrinitySterrenhemel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.s = { moment: "ochtend", sel: null, lijn: null, modus: "eenvoudig", inst: false, proef: null, persoon: null, verbind: null };
    this.gewijzigd = new Set();
    this._smal = false;
  }

  set hass(hass) {
    const eerst = !this._hass;
    this._hass = hass;
    if (eerst) this._laad();
  }
  get hass() {
    return this._hass;
  }
  set narrow(waarde) {
    this._smal = waarde;
    this.shadowRoot.querySelector(".app")?.classList.toggle("narrow", !!waarde);
  }
  set panel(_) {}

  async _laad() {
    try {
      this.data = await this._hass.callWS({ type: "trinity_begroeting/lees" });
      this.sb = kloon(this.data.sterrenbeelden);
      this.w = this.data.weergave;
      this._taal();
      this._basisnamen();
      this.s.persoon = this.data.personen[0]?.naam || "Gast";
      this._bouw();
    } catch (fout) {
      this.shadowRoot.innerHTML = `<style>${STIJL}</style><div class="app"><p>Trinity Begroeting kon niet laden: ${esc(fout.message || fout)}</p></div>`;
    }
  }

  // ------------------------------------------------------------------ opbouw

  // De basisvoorbeelden krijgen hun namen in de gekozen taal; wat je zelf aanpaste blijft zoals het is.
  _basisnamen() {
    for (const m of Object.keys(this.sb)) {
      if (this.data.aangepast[m] || this.gewijzigd.has(m) || !this.data.sterrenbeelden[m]) continue;
      this.sb[m] = kloon(this.data.sterrenbeelden[m]);
      for (const l of Object.values(this.sb[m].lichamen)) l.naam = V(l.naam);
    }
  }

  _taal() {
    const wil = this.w?.taal || "nl";
    ENGELS = wil === "en" || (wil === "ha" && !(this._hass?.language || "nl").startsWith("nl"));
    this._vertaler?.disconnect();
    if (!ENGELS) return;
    this._vertaler = new MutationObserver((lijst) => {
      for (const m of lijst) m.type === "childList" ? m.addedNodes.forEach(vertaalBoom) : vertaalBoom(m.target);
    });
    this._vertaler.observe(this.shadowRoot, { subtree: true, childList: true, characterData: true });
  }

  // Een andere taal: het hele paneel opnieuw opbouwen. Wat je aan het doen was, blijft staan.
  async _taalKiezen(taal) {
    this.w.taal = taal;
    this._avontuurStop();
    this._verkeer?.stop();
    this._verkeer = null;
    this.disconnectedCallback();
    this._taal();
    this._basisnamen();
    this._bouw();
    await this._weergaveBewaar();
  }

  _bouw() {
    this._taal();
    const tw = [[12, 22], [44, 70], [70, 30], [86, 58], [30, 84], [58, 48], [22, 52], [92, 16]]
      .map(([x, y], i) => `<span class="tw" style="left:${x}%;top:${y}%;animation-delay:${(i * 0.6).toFixed(1)}s"></span>`)
      .join("");
    this.shadowRoot.innerHTML = `
      <style>${STIJL}</style>
      <div class="app ${this._smal ? "narrow" : ""}">
        <header class="kop">
          <button class="menu" data-actie="menu" aria-label="Menu">☰</button>
          <div class="titel">
            <svg width="32" height="32" viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="15" fill="none" stroke="#8FD3FF" stroke-width="1" opacity=".5"></circle><path d="M17 5 L19 15 L29 17 L19 19 L17 29 L15 19 L5 17 L15 15 Z" fill="#E6F4FF"></path></svg>
            <div><h1>Begroetingen</h1><div class="sub">Trinity · sterrenstelsel</div></div>
          </div>
          <nav class="tabs" aria-label="Moment"></nav>
          <div class="ruimte"></div>
          <button class="knop rond meerknop" data-actie="meer" aria-label="Persoon en instellingen" aria-expanded="false">⋯</button>
          <div class="meer">
            <label><span class="lbl">Persoon</span> <select data-veld="persoon"></select></label>
            <button class="knop telinst" data-actie="inst">⚙ Instellingen</button>
          </div>
          <button class="knop goud" data-actie="proef">✦ <span class="proeflabel">Proefbegroeting</span></button>
          <button class="knop" data-actie="bewaar">Opslaan</button>
          <button class="knop rond" data-actie="inst" aria-label="Instellingen">⚙</button>
        </header>
        <div class="romp">
          <div class="lavel">
            <button class="klap" data-klap="la"></button>
            <div class="greep" data-greep="la"><i></i></div>
            <aside class="la" aria-label="Hemellichamen"></aside>
          </div>
          <main class="hemel">
            <div class="lagen">
              <div class="wolk w1"></div><div class="wolk w2"></div>
              <div class="laag l1"></div><div class="laag l2"></div><div class="laag l3"></div>
              ${tw}
              <div class="vallend"></div>
              <div class="rand"></div>
              <div class="bezoekers"></div>
              <div class="trinity"></div>
              <div class="trinitynaam">TRINITY</div>
            </div>
            <div class="scroller" tabindex="0"><div class="omhulsel"><div class="podium"></div></div></div>
            <div class="bezoekers voor"></div>
            <div class="kiesbalk" role="status"></div>
            <button class="knop passend" data-actie="passend">⤢ Passend</button>
          </main>
          <div class="zijvel">
            <button class="klap" data-klap="zij"></button>
            <div class="greep" data-greep="zij"><i></i></div>
            <section class="zij" aria-label="Details"></section>
          </div>
          <section class="logboek" aria-label="Logboek"></section>
        </div>
        <footer class="onder">
          <button class="knop goud" data-actie="proef">✦ <span class="proeflabel">Proef</span></button>
          <button class="knop" data-actie="bewaar">Opslaan</button>
          <button class="plusknop" data-actie="lijst" aria-label="Hemellichaam toevoegen">+</button>
        </footer>
      </div>`;
    this._zijOpen = !this._onthoud("zij_dicht");
    this._dek();
    this._la();
    this._koppel();
    this._weergaveKlassen();
    this._bezoekerPlan(true);
    this._kop();
    this._teken();
    this._zij();
    this._klapKnoppen();
    this._indeling();
  }

  _la() {
    const ik = (kl) => `<span class="ik" style="background:radial-gradient(circle at 35% 35%,${kl[0]},${kl[1]} 60%,${kl[2]})"></span>`;
    const soorten = [
      ["planeet", "Planeet · gegevens", ik(PLANEETKLEUR.weer)],
      ["ster", "Ster · Trinity zegt", '<span class="ik ster"></span>'],
      ["nevel", "Nevel · keuze", `<span class="ik nevel" style="background-image:url(${nevelBeeld("vlinder", "paars")[0]})"></span>`],
      ["satelliet", "Einde · waar Trinity spreekt", '<span class="ik" style="background:radial-gradient(circle,#000 40%,#FF8A4C 55%,transparent 72%)"></span>'],
    ]
      .map(([k, n, i]) => `<li draggable="true" data-nieuw="${k}">${i}${n}</li>`)
      .join("");
    const eigen = (this.data.eigen || [])
      .map((e, i) => `<li draggable="true" data-nieuw="eigen:${i}">${e.soort === "planeet" ? ik(kleurPlaneet(e)) : `<span class="ik ster" style="background:${kleurSter(e)[0]}"></span>`}${esc(e.naam || "Eigen")}<button class="weg" data-eigenweg="${i}" title="Uit de lijst halen" aria-label="Uit de lijst halen">×</button></li>`)
      .join("");
    this.shadowRoot.querySelector(".la").innerHTML = `
      <div class="uitleg">Sleep naar de hemel, of klik. Welke soort het precies is, kies je daarna bovenaan bij de gegevens. Verbind door vanaf het bolletje naast een hemellichaam te slepen.</div>
      <ul>${soorten}</ul>
      <div><div class="kopje" style="color:#FFD27A">Eigen</div>${eigen ? `<ul>${eigen}</ul>` : '<div class="klein">Een ster of planeet die je bewaart als eigen, staat hier.</div>'}</div>`;
  }

  // De achtergrond: nevels, drie lagen sterren en het stelsel van Trinity. Alles is één keer gerekend.
  _dek() {
    const r = this.shadowRoot;
    r.querySelector(".w1").replaceChildren(nevelhemel(0));
    r.querySelector(".w2").replaceChildren(nevelhemel(1));
    for (const i of [0, 1, 2]) r.querySelector(`.l${i + 1}`).style.backgroundImage = `url(${sterrentegel(i).toDataURL()})`;
    const flonker = `url(${glinster("206,222,255").toDataURL()})`;
    r.querySelectorAll(".tw").forEach((el) => (el.style.backgroundImage = flonker));
    const stelsel = stelselbeeld();
    stelsel.className = "armen";
    r.querySelector(".trinity").replaceChildren(stelsel);
  }

  // ------------------------------------------------------------------ indeling: telefoon en inklappen

  _onthoud(sleutel, waarde) {
    try {
      if (waarde === undefined) return localStorage.getItem(`trinity_begroeting_${sleutel}`) === "1";
      localStorage.setItem(`trinity_begroeting_${sleutel}`, waarde ? "1" : "0");
    } catch (_) {}
    return !!waarde;
  }

  get _tel() {
    return !!this.shadowRoot.querySelector(".app")?.classList.contains("tel");
  }

  // Een telefoon (ook liggend) krijgt een hemel op volledig scherm met schuifvensters van onderen.
  _indeling() {
    const app = this.shadowRoot.querySelector(".app");
    if (!app) return;
    const b = this.clientWidth || window.innerWidth;
    const tel = b < 820 || (window.innerHeight < 500 && !!window.matchMedia?.("(pointer:coarse)").matches);
    if (tel === app.classList.contains("tel")) return;
    app.classList.toggle("tel", tel);
    this._eigenZoom = null;
    this._beginbeeld = tel;
    this._klapKnoppen();
    this._teken();
    this._zij();
  }

  _klapKnoppen() {
    const app = this.shadowRoot.querySelector(".app");
    const laDicht = !this._tel && this._onthoud("la_dicht"), zijDicht = !this._tel && !this._zijOpen;
    app.classList.toggle("la-dicht", laDicht);
    app.classList.toggle("zij-dicht", zijDicht);
    const zet = (welk, dicht, tekens, naam) => {
      const k = app.querySelector(`[data-klap=${welk}]`);
      k.textContent = tekens[dicht ? 1 : 0];
      k.title = `${naam} ${dicht ? "tonen" : "inklappen"}`;
      k.setAttribute("aria-label", k.title);
      k.setAttribute("aria-expanded", String(!dicht));
    };
    zet("la", laDicht, "‹›", "Lijst");
    zet("zij", zijDicht, "›‹", "Details");
  }

  _lijst(open) {
    this.shadowRoot.querySelector(".lavel").classList.toggle("open", open);
    this.shadowRoot.querySelector(".plusknop").classList.toggle("open", open);
  }

  // stand: "dicht", "laag" (alleen de greep), "half" of "vol"
  _vel(stand) {
    this._velStand = stand;
    const vel = this.shadowRoot.querySelector(".zijvel");
    vel.classList.toggle("open", stand !== "dicht");
    vel.classList.toggle("klein-open", stand === "laag");
    vel.classList.toggle("vol", stand === "vol");
    this.shadowRoot.querySelector(".app").classList.toggle("greepzicht", stand === "laag");
    if (stand === "half") this._toonGekozen();
  }

  // Op een telefoon: het gekozen hemellichaam boven het venster houden.
  _toonGekozen() {
    const l = this._huidig.lichamen[this.s.sel];
    if (!this._tel || !l) return;
    const sc = this.shadowRoot.querySelector(".scroller"), z = this._zoom || 1;
    const x = this._rand[0] + l.x * z - sc.scrollLeft, y = this._rand[1] + l.y * z - sc.scrollTop;
    const b = sc.clientWidth, h = sc.clientHeight * 0.46;
    if (x > 50 && x < b - 50 && y > 50 && y < h - 40) return;
    sc.scrollTo({ left: sc.scrollLeft + x - b / 2, top: sc.scrollTop + y - h / 2, behavior: "smooth" });
  }

  _greep(e) {
    const welk = e.currentTarget.dataset.greep, y0 = e.clientY;
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const klaar = (op) => {
      el.removeEventListener("pointerup", klaar);
      el.removeEventListener("pointercancel", klaar);
      const dy = op.type === "pointercancel" ? 0 : op.clientY - y0;
      if (welk === "la") {
        if (dy > 30 || Math.abs(dy) < 6) this._lijst(false);
        return;
      }
      const nu = this._velStand;
      if (dy < -30) this._vel(nu === "laag" ? "half" : "vol");
      else if (Math.abs(dy) < 6) this._vel(nu === "half" ? "vol" : "half");
      else if (dy > 30) {
        if (nu === "vol" && dy < 260) this._vel("half");
        else this._velWeg();
      }
    };
    el.addEventListener("pointerup", klaar);
    el.addEventListener("pointercancel", klaar);
  }

  // Wegvegen. Een proef of een half ingevuld moment gaat niet verloren: daarvan blijft de greep staan.
  _velWeg() {
    this.shadowRoot.activeElement?.blur?.();
    this.s.sel = this.s.lijn = null;
    this.s.inst = false;
    this._kop();
    this._teken();
    this._zij();
    if (this.s.proef || this.s.mf) this._vel("laag");
  }

  _kiesDoel(van) {
    this.s.kies = van || null;
    const balk = this.shadowRoot.querySelector(".kiesbalk");
    balk.classList.toggle("aan", !!van);
    balk.innerHTML = van ? `<span>Tik waar <b>${esc(this._huidig.lichamen[van]?.naam || "dit")}</b> naartoe gaat</span><button class="knop" data-actie="kies-stop">Stop</button>` : "";
  }

  // ------------------------------------------------------------------ bezoekers

  _bezoekerPlan(eerst) {
    clearTimeout(this._bezoekTimer);
    const wacht = (eerst ? 20 + Math.random() * 40 : 45 + Math.random() * 150) * 1000;
    this._bezoekTimer = setTimeout(() => {
      this._bezoeker();
      if (this.isConnected) this._bezoekerPlan(false);
    }, wacht);
  }

  get _stilstand() {
    return !!this.w.rm && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  }

  _bezoeker(soort) {
    if (!this.isConnected || !this.w.bezoekers || this._stilstand || document.visibilityState !== "visible") return;
    if (this.s.logboek || this._verkeer?.bezig) return;
    // Ongeveer één op de acht: een oud spel, midden in je sterrenbeeld. Het bestand daarvoor laadt pas als het nodig is.
    if (!soort && this.w.arcade && Math.random() < 1 / 8) {
      if (!ARCADE) return void arcadeLaden().then(() => this._bezoeker(this._arcadekeus()), () => {});
      soort = this._arcadekeus();
    }
    if (!soort) {
      const avontuur = this.w.avonturen && !this.s.proef && !this._sleep && Math.random() < 0.4 ? this._avonturen(true) : [];
      const samen = this.w.ontmoetingen && Math.random() < 1 / 8;
      // Heel zelden, ongeveer eens in de zes ontmoetingen: de easter egg.
      const uit = avontuur.length ? avontuur : !samen ? Object.keys(BEZOEKERS) : this.w.schieten && Math.random() < 1 / 6 ? Object.keys(EASTEREGG) : this._ontmoetingen();
      const keus = uit.length > 1 ? uit.filter((n) => n !== this._laatsteBezoeker) : uit;
      soort = een(keus);
      // Trinity grijpt in: vanzelf met een oorlog vooraf, elke keer een andere.
      if (soort === "trinity" && this.w.schieten) {
        const o = Object.keys(OORLOGEN).filter((n) => n !== this._laatsteOorlog && this._ruimte().kan(n));
        if (o.length) soort = this._laatsteOorlog = een(o);
      }
    }
    this._laatsteBezoeker = soort;
    this._vliegen(soort);
  }

  _ontmoetingen() {
    return Object.keys(ONTMOETINGEN).filter((n) => this.w.schieten || !SCHIETGRAAG.includes(n));
  }

  // De avonturen die kunnen met wat er nu in beeld staat. Een zeldzame doet vanzelf maar af en toe mee.
  _avonturen(vanzelf) {
    const w = this._ruimte();
    return Object.entries(AVONTUREN)
      .filter(([n, a]) => !a.arcade && !(vanzelf && a.oorlog) && (this.w.schieten || !a.schieten) && !(vanzelf && a.zeldzaam && Math.random() > 0.3) && w.kan(n))
      .map(([n]) => n);
  }

  _ruimte() {
    const r = this.shadowRoot, vak = r.querySelector(".lagen .bezoekers");
    if (this._verkeer?.vak !== vak) {
      const sc = r.querySelector(".scroller");
      const camera = () => ({ z: this._zoom || 1, x: this._rand[0] - sc.scrollLeft, y: this._rand[1] - sc.scrollTop });
      const straal = { planeet: PLANEETSTRAAL, zon: ZONSTRAAL, ster: 11, nevel: 34, satelliet: 20 };
      const hemel = () => ({
        lichamen: Object.entries(this._huidig.lichamen).map(([id, l]) => ({ id, x: l.x || 0, y: l.y || 0, soort: l.soort, vorm: l.soort === "planeet" ? vormPlaneet(l) : l.soort === "ster" ? vormSter(l) : l.vorm, naam: l.naam || "", maan: !!l.maan, tint: lijfkleur(l), r: straal[l.soort], el: r.querySelector(`.lichaam[data-id="${CSS.escape(id)}"]`) })),
        lijnen: this._huidig.lijnen.map((l, i) => [l.van, l.naar, i]),
        // De twee streken waaruit een lijn bestaat: de gloed en de lijn zelf.
        lijnEl: (van, naar) => {
          const i = this._huidig.lijnen.findIndex((l) => l.van === van && l.naar === naar), el = r.querySelector(`.lijnen .raak[data-lijn="${i}"]`)?.previousElementSibling;
          return el ? [el, el.previousElementSibling].filter(Boolean) : [];
        },
        trinity: r.querySelector(".trinity"),
      });
      this._verkeer = new Ruimteverkeer(vak, r.querySelector(".bezoekers.voor"), camera, hemel);
    }
    return this._verkeer;
  }

  _vliegen(soort) {
    return this._ruimte().begin(soort, !!this.w.schieten);
  }

  // Welk spel kan er, met wat er nu in beeld staat? Pas weer hetzelfde als je ze allemaal zag. Wat je hele sterrenbeeld op
  // zijn kop zet, komt alleen vanzelf als je er niet aan werkt.
  _arcadekeus() {
    if (this.s.proef || this._sleep || this.s.verbind) return null;
    const rust = !this.gewijzigd.size && performance.now() - (this._bezigOp || 0) > 20000, w = this._ruimte(), gezien = (this._arcadeGezien ||= new Set());
    const mag = ARCADE_LIJST.filter(([, , schieten, alles]) => (this.w.schieten || !schieten) && (rust || !alles)).map(([k]) => [Math.random(), k]).sort((a, b) => a[0] - b[0]).map(([, k]) => k);
    if (mag.every((k) => gezien.has(k))) gezien.clear();
    const k = mag.sort((a, b) => gezien.has(a) - gezien.has(b)).find((n) => w.kan(n));
    if (k) gezien.add(k);
    return k || null;
  }

  // Wat er met dit sterrenbeeld speelt, houdt op.
  _avontuurStop() {
    if (this._verkeer?.bezig && this._verkeer.avontuur) this._verkeer.stop();
  }

  // Een schakelaar uit haalt ook weg wat er nu speelt.
  _speeltUit(k) {
    const v = this._verkeer, a = AVONTUREN[v?.naam];
    if (!v?.bezig) return;
    const hoort = { bezoekers: true, ontmoetingen: !a && !BEZOEKERS[v.naam], avonturen: !!a && !a.arcade, arcade: !!a?.arcade, schieten: !!a?.schieten || SCHIETGRAAG.includes(v.naam) };
    if (hoort[k]) v.stop();
  }

  // De knop in het tandwiel: wat je in de lijst koos, of steeds een andere tot je alles gezien hebt.
  async _laatZien() {
    if (this._stilstand) return this._melding('Dit apparaat vraagt om minder beweging. Zet "Volg minder beweging" uit om bezoekers te zien.', true);
    const keuze = this.s.tafereel, a = AVONTUREN[keuze];
    if (!this.w.schieten && keuze && (a?.schieten || SCHIETGRAAG.includes(keuze))) return this._melding("Hierin wordt geschoten. Zet Schieten aan om dit te zien.", true);
    if (!ARCADE && (keuze ? a?.arcade : this.w.arcade)) {
      try {
        await arcadeLaden();
      } catch {
        if (keuze) return this._melding("De arcadescènes konden niet laden. Ververs de pagina met Ctrl+F5.", true);
      }
      if (!this.isConnected) return;
    }
    if (this._tel) this._velWeg();
    this._verkeer?.stop();
    if (keuze) {
      if (!this._vliegen(keuze)) this._melding(a?.nodig ? `Hiervoor moet er ${a.nodig} in beeld staan. Zoom uit of kies een ander moment.` : a?.arcade ? "Hiervoor staat er te weinig van je sterrenbeeld in beeld. Zoom uit of kies een ander moment." : "Dit kan nu niet.", true);
      return;
    }
    const arcade = ARCADE && this.w.arcade ? ARCADE_LIJST.filter(([, , schieten]) => this.w.schieten || !schieten).map(([k]) => k) : [];
    const kan = new Set([...this._avonturen(), ...arcade, ...this._ontmoetingen(), ...Object.keys(BEZOEKERS), ...(this.w.schieten ? Object.keys(EASTEREGG) : [])]);
    this._gezien ||= new Set();
    // Kan het gekozen spel niet met dit sterrenbeeld, dan de volgende.
    for (let n = 0; n < 20; n++) {
      let over = [...kan].filter((q) => !this._gezien.has(q));
      if (!over.length) {
        this._gezien.clear();
        over = [...kan];
      }
      // Eerst wat er met het eigen sterrenbeeld gebeurt.
      const eigen = over.filter((q) => AVONTUREN[q] && !AVONTUREN[q].arcade), nu = een(eigen.length && Math.random() < 0.55 ? eigen : over);
      this._gezien.add(nu);
      if (this._vliegen(nu)) return;
    }
  }

  _koppel() {
    const r = this.shadowRoot;
    r.addEventListener("click", (e) => this._klik(e));
    r.addEventListener("input", (e) => this._invoer(e));
    r.addEventListener("change", (e) => this._invoer(e, true));
    r.addEventListener("dragstart", (e) => {
      const li = e.target.closest?.("[data-nieuw]");
      if (li) e.dataTransfer.setData("text/plain", li.dataset.nieuw);
    });
    const hemel = r.querySelector(".scroller");
    hemel.addEventListener("dragover", (e) => e.preventDefault());
    hemel.addEventListener("drop", (e) => {
      e.preventDefault();
      const wat = e.dataTransfer.getData("text/plain");
      if (wat) this._nieuw(wat, this._punt(e));
    });
    hemel.addEventListener("pointerdown", (e) => this._omlaag(e));
    hemel.addEventListener("wheel", (e) => this._wiel(e), { passive: false });
    r.querySelectorAll(".greep").forEach((g) => g.addEventListener("pointerdown", (e) => this._greep(e)));
    // Typen op een telefoon: het venster helemaal open, anders zit het toetsenbord ervoor.
    r.querySelector(".zij").addEventListener("focusin", (e) => {
      if (this._tel && e.target.matches("textarea,input[type=text],input[type=number]")) this._vel("vol");
    });
    // Veel tabbladen: met het muiswiel opzij schuiven.
    r.querySelector(".tabs").addEventListener("wheel", (e) => {
      const t = e.currentTarget;
      if (t.scrollWidth <= t.clientWidth) return;
      e.preventDefault();
      t.scrollLeft += e.deltaY || e.deltaX;
    }, { passive: false });
    this._waarnemer = new ResizeObserver(() => {
      this._indeling();
      this._pas();
    });
    this._waarnemer.observe(hemel);
    this._waarnemer.observe(this);
    window.addEventListener("pointermove", (this._beweegFn = (e) => this._beweeg(e)));
    window.addEventListener("pointerup", (this._omhoogFn = (e) => this._omhoog(e)));
    window.addEventListener("pointercancel", (this._breekFn = (e) => this._breek(e)));
    window.addEventListener("keydown", (this._toetsFn = (e) => this._toets(e)));
  }

  disconnectedCallback() {
    cancelAnimationFrame(this._lijfRaf);
    this._lijfRaf = 0;
    clearInterval(this._logTimer);
    clearTimeout(this._bezoekTimer);
    this._verkeer?.stop();
    this._waarnemer?.disconnect();
    window.removeEventListener("pointermove", this._beweegFn);
    window.removeEventListener("pointerup", this._omhoogFn);
    window.removeEventListener("pointercancel", this._breekFn);
    window.removeEventListener("keydown", this._toetsFn);
  }

  connectedCallback() {
    if (this.data && this._beweegFn) {
      window.addEventListener("pointermove", this._beweegFn);
      window.addEventListener("pointerup", this._omhoogFn);
      window.addEventListener("keydown", this._toetsFn);
      window.addEventListener("pointercancel", this._breekFn);
      this._waarnemer?.observe(this.shadowRoot.querySelector(".scroller"));
      this._waarnemer?.observe(this);
      this._bezoekerPlan(true);
      this._lijvenNu();
    }
  }

  get _huidig() {
    return this.sb[this.s.moment];
  }

  _punt(e) {
    const rect = this.shadowRoot.querySelector(".podium").getBoundingClientRect();
    const z = this._zoom || 1;
    return { x: Math.round((e.clientX - rect.left) / z), y: Math.round((e.clientY - rect.top) / z) };
  }

  // Past het sterrenbeeld niet, dan zoomt de hemel uit (tot 60 %). Met twee vingers kies je zelf een zoom.
  // Op een telefoon ligt er een rand om de hemel, zodat je alles naar het vrije stuk kunt schuiven.
  _pas() {
    const scroller = this.shadowRoot.querySelector(".scroller");
    const podium = this.shadowRoot.querySelector(".podium");
    if (!scroller || !podium || !this._maat || !scroller.clientWidth) return;
    const [W, H] = this._maat;
    const tel = this._tel;
    const past = Math.min(1, (scroller.clientWidth - 4) / W, (scroller.clientHeight - 4) / H);
    const z = this._eigenZoom || Math.max(tel ? 0.7 : 0.6, past);
    this._zoom = z;
    // Zelf gezoomd op een groot scherm: ruim baan om te schuiven, zonder schuifbalken.
    this._rand = tel ? [200, 400] : this._eigenZoom ? [1500, 1000] : [0, 0];
    this.shadowRoot.querySelector(".hemel").classList.toggle("gezoomd", !!this._eigenZoom);
    podium.style.transform = z !== 1 ? `scale(${z})` : "";
    this._scherpte();
    podium.style.left = this._rand[0] + "px";
    podium.style.top = this._rand[1] + "px";
    const omhulsel = this.shadowRoot.querySelector(".omhulsel");
    omhulsel.style.width = Math.ceil(W * z) + 2 * this._rand[0] + "px";
    omhulsel.style.height = Math.ceil(H * z) + 2 * this._rand[1] + "px";
    if (tel && this._beginbeeld) {
      // Beginnen bij de zon, links in beeld.
      this._beginbeeld = false;
      const zon = Object.values(this._huidig.lichamen).find((l) => l.soort === "zon");
      scroller.scrollLeft = this._rand[0] + ((zon?.x ?? 100) - 80) * z;
      scroller.scrollTop = this._rand[1] + (zon?.y ?? H / 2) * z - scroller.clientHeight / 2;
    }
  }

  _passend() {
    const sc = this.shadowRoot.querySelector(".scroller");
    if (!this._tel) {
      this._eigenZoom = null;
      return this._pas();
    }
    const [W, H] = this._maat;
    this._eigenZoom = Math.max(0.2, Math.min(1, (sc.clientWidth - 8) / W, (sc.clientHeight - 60) / H));
    this._pas();
    sc.scrollLeft = this._rand[0] + (W * this._zoom - sc.clientWidth) / 2;
    sc.scrollTop = this._rand[1] + (H * this._zoom - sc.clientHeight) / 2;
  }

  _weergaveKlassen() {
    const h = this.shadowRoot.querySelector(".hemel");
    const w = this.w;
    h.classList.toggle("drift", !!w.drift);
    h.classList.toggle("vlug", w.snelheid === "levendig");
    h.classList.toggle("adem", !!w.adem);
    h.classList.toggle("valt", !!w.vallend);
    h.classList.toggle("twinkel", !!w.twinkel);
    h.classList.toggle("draait", !!w.draai);
    h.classList.toggle("routeloopt", !!w.route);
    h.classList.toggle("rm", !!w.rm);
    h.classList.toggle("lichtjes", !!w.lichtjes);
    h.classList.toggle("anim-gas", !!w.gas);
    for (const q of this._lijven?.values() || []) q.vuil = true;
    this._lijvenNu();
  }

  // ------------------------------------------------------------------ kop

  _kop() {
    const r = this.shadowRoot;
    r.querySelector(".tabs").innerHTML =
      [...MOMENTEN, ...Object.keys(this.data.momenten).filter((m) => !MOMENTNAAM[m])].map(
        (m) => `<button class="tab ${m === this.s.moment && !this.s.logboek ? "aan" : ""}" data-moment="${m}">${esc(this._mn(m))}${this.gewijzigd.has(m) ? '<span class="punt"></span>' : ""}</button>`
      ).join("") + `<button class="tab plus" data-actie="moment-nieuw" aria-label="Nieuw moment" title="Nieuw moment">+</button><span class="vast"><button class="tab ${this.s.bezoek ? "aan" : ""}" data-bezoek="1">Bezoek${Object.values(this.data.bezoek?.bezoeken || {}).some((b) => b.nu && !b.geweest) ? '<span class="punt"></span>' : ""}</button><button class="tab logtab ${this.s.logboek && !this.s.bezoek ? "aan" : ""}" data-logboek="1">Logboek</button></span>`;
    r.querySelector(".app").classList.toggle("logmodus", !!this.s.logboek);
    const namen = [...this.data.personen.map((p) => p.naam), "Gast"];
    if ((this.s.moment === "nacht" || ["bed", "entiteit", "tijd"].includes(this.data.momenten[this.s.moment]?.trigger)) && this.data.personen.filter((p) => !p.kind).length > 1) {
      namen.push(this.data.personen.filter((p) => !p.kind).map((p) => p.naam).join(" en "));
    }
    if (!namen.includes(this.s.persoon)) this.s.persoon = namen[0];
    r.querySelector('[data-veld="persoon"]').innerHTML = namen
      .map((n) => `<option ${n === this.s.persoon ? "selected" : ""}>${esc(n)}</option>`)
      .join("");
    r.querySelectorAll(".proeflabel").forEach((el) => {
      el.textContent = this.s.proef ? "Stop proef" : el.closest(".onder") ? "Proef" : "Proefbegroeting";
    });
    r.querySelectorAll('.kop [data-actie="bewaar"],.onder [data-actie="bewaar"]').forEach((bewaar) => {
      bewaar.classList.toggle("blauw", this.gewijzigd.size > 0);
      bewaar.textContent = this.gewijzigd.size ? "Opslaan •" : "Opslaan";
    });
    r.querySelectorAll('.kop [data-actie="inst"]').forEach((el) => el.classList.toggle("blauw", this.s.inst));
    const aan = `${this.s.logboek}${this.s.bezoek}${this.s.moment}`;
    if (this._tabIn !== aan) {
      this._tabIn = aan;
      const balk = r.querySelector(".tabs"), tab = balk.querySelector(".tab.aan");
      if (tab) balk.scrollLeft = tab.offsetLeft - balk.offsetLeft - (balk.clientWidth - tab.offsetWidth) / 2;
    }
  }

  // ------------------------------------------------------------------ hemel

  _teken() {
    // Een ander moment is een andere hemel, en een proef wil je goed zien: dan houdt op wat er speelt. Verder loopt alles door.
    if (this._speeltIn !== this.s.moment || this.s.proef) this._avontuurStop();
    this._speeltIn = this.s.moment;
    const sb = this._huidig;
    const L = sb.lichamen;
    let W = 700, H = 480;
    for (const l of Object.values(L)) {
      W = Math.max(W, (l.x || 0) + 110);
      H = Math.max(H, (l.y || 0) + 120);
    }
    const podium = this.shadowRoot.querySelector(".podium");
    podium.style.width = W + "px";
    podium.style.height = H + "px";
    this._maat = [W, H];
    this._pas();
    const mo = this.data.momenten[this.s.moment] || {};
    const route = new Set(this.s.proef?.route?.map((r) => r.id) || []);
    let html = `<div class="sbnaam">${esc(this._mn(this.s.moment))}</div>
      <div class="sbtijd">${esc(this._wanneer(mo))}</div>
      <svg class="lijnen" width="${W}" height="${H}"></svg><div class="pulsen"></div>`;
    for (const [id, l] of Object.entries(L)) html += this._lichaam(id, l, route.has(id));
    podium.innerHTML = html;
    podium.classList.toggle("proefaan", !!this.s.proef);
    podium.classList.remove("sleept");
    this._lijnen();
    this._pulsen();
    this._lijvenHang();
    this._verkeer?.volg();
  }

  // Lichtpuntjes die over de lijnen lopen, in de richting van het verhaal.
  _pulsen() {
    const { lichamen: L, lijnen } = this._huidig;
    this.shadowRoot.querySelector(".pulsen").innerHTML = lijnen.map(({ van, naar }, i) => {
      const a = L[van], b = L[naar];
      if (!a || !b) return "";
      const d = Math.hypot(b.x - a.x, b.y - a.y), duur = 3 + d / 34;
      return `<span style="left:${a.x}px;top:${a.y}px;transform:rotate(${Math.atan2(b.y - a.y, b.x - a.x).toFixed(3)}rad)"><i style="--l:${d.toFixed(0)}px;animation-duration:${duur.toFixed(1)}s;animation-delay:-${((i * 1.7) % duur).toFixed(1)}s"></i></span>`;
    }).join("");
  }

  // ------------------------------------------------------------------ hemellichamen tekenen

  // Elk lichaam krijgt zijn doekje. Wat er al was, verhuist mee naar de nieuwe opbouw.
  _lijvenHang() {
    const oud = this._lijven || new Map();
    this._lijven = new Map();
    for (const el of this.shadowRoot.querySelectorAll(".podium .lichaam:not(.nevel)")) {
      const l = this._huidig.lichamen[el.dataset.id], sleutel = `${this.s.moment}|${el.dataset.id}`, q = oud.get(sleutel) || new Lijf(l);
      q.l = l;
      q.vuil = true;
      el.prepend(q.k);
      this._lijven.set(sleutel, q);
    }
    this._lijvenNu();
  }

  // Zo scherp als het scherm en de zoom vragen, in stapjes van een kwart.
  _scherpte(meteen) {
    const u = klem(Math.ceil((this._zoom || 1) * Math.min(2, window.devicePixelRatio || 1) * 4) / 4, 0.75, 3);
    if (u === this._u) return;
    clearTimeout(this._uTimer);
    const doe = () => {
      this._u = u;
      for (const q of this._lijven?.values() || []) q.vuil = true;
      this._lijvenNu();
    };
    if (meteen || !this._u) doe();
    else this._uTimer = setTimeout(doe, 160);
  }

  // De klok van de hemellichamen: twintig beelden per seconde, en alleen als er iets te zien valt.
  _lijvenNu() {
    if (this._lijfRaf || !this.isConnected) return;
    let vorig = 0;
    const doe = (nu) => {
      this._lijfRaf = 0;
      if (!this.isConnected) return;
      let verder = true;
      if (nu - vorig >= 45) {
        vorig = nu;
        verder = this._lijvenTeken(nu / 1000);
      }
      if (verder) this._lijfRaf = requestAnimationFrame(doe);
    };
    this._lijfRaf = requestAnimationFrame(doe);
  }

  // Geeft terug of er nog iets beweegt of klaar moet komen.
  _lijvenTeken(T) {
    const L = this._huidig?.lichamen, sc = this.shadowRoot.querySelector(".scroller");
    if (!L || !sc || this.s.logboek || !this._u) return false;
    const kaart = kaartStap(), w = this.w, stil = this._stilstand, z = this._zoom || 1;
    const zon = Object.values(L).find((l) => l.soort === "zon"), tint = zon?.maan ? [198, 214, 255] : [255, 246, 232];
    const beweegt = { zon: w.planeten, planeet: w.planeten, ster: w.fonkel, satelliet: w.einde };
    let verder = kaart;
    for (const q of this._lijven.values()) {
      const l = q.l, aan = !stil && !!beweegt[l.soort];
      if (kaart && q.bol) q.vuil = true;
      verder ||= aan;
      if (!aan && !q.vuil && q.u === this._u) continue;
      // Buiten beeld hoeft niet; zodra je erheen schuift, tekent hij weer.
      const x = l.x * z + this._rand[0] - sc.scrollLeft, y = l.y * z + this._rand[1] - sc.scrollTop, m = 110 * z;
      if (aan && (x < -m || y < -m || x > sc.clientWidth + m || y > sc.clientHeight + m)) continue;
      const dx = (zon?.x ?? 0) - l.x, dy = (zon?.y ?? 0) - l.y, d = Math.hypot(dx, dy);
      q.opnieuw(this._u);
      q.teken(T, aan, zon && d > 1 ? [dx / d, dy / d, 0.42] : [-0.6, -0.5, 0.45], tint);
    }
    return verder;
  }

  _speakerNaam(l) {
    if (l.vorm === "supernova") return V("Alle speakers");
    const tabletNaam = () => (this.data.tablets || []).find((t) => t.id === this.data.tablet)?.naam || V("Wandtablet");
    const naam = (e) => (this.data.speakers || []).find((s) => s.entity_id === e)?.naam || e;
    if (l.speaker === "tablet") return tabletNaam();
    if (l.speaker) return naam(l.speaker);
    const oud = (this.data.momenten[this.s.moment] || {}).speaker;
    return oud ? naam(oud) : tabletNaam();
  }

  _nevel(l) {
    const kleur = kleurNevel(l), [a, b] = nevelBeeld(vormNevel(l), kleur), k = NEVELPALET[kleur][3].join(",");
    return `<img class="gas a" src="${a}" alt="" draggable="false"><img class="gas b" src="${b}" alt="" draggable="false"><span class="kerngloed" style="background:radial-gradient(ellipse,rgba(${k},.8),rgba(${k},0) 70%)"></span>`;
  }

  // ------------------------------------------------------------------ momenten

  _mn(m) {
    return MOMENTNAAM[m] || this.data.momenten[m]?.naam || m;
  }

  _isEigen(m = this.s.moment) {
    return !MOMENTNAAM[m];
  }

  _wanneer(mo) {
    const dagen = (mo.dagen || DAGEN).join(" ");
    if (mo.trigger === "tijd") return `om ${mo.tijd} · ${dagen}`;
    return `${(mo.van || "").slice(0, 5)} – ${(mo.tot || "").slice(0, 5)} · ${dagen}`;
  }

  _formulierVoor(m) {
    const mo = m ? this.data.momenten[m] : {};
    return {
      sleutel: m || null,
      naam: mo.naam || "",
      trigger: mo.trigger || "thuis",
      van: (mo.van || "08:00").slice(0, 5),
      tot: mo.trigger === "tijd" ? "22:00" : (mo.tot || "22:00").slice(0, 5),
      tijd: mo.tijd || "18:00",
      dagen: [...(mo.dagen || DAGEN)],
      herhaal: mo.herhaal || "dag",
      entity: mo.entity || "",
      op: mo.op || "is",
      waarde: mo.waarde || "",
      wie: [...(mo.wie || [])],
      muziek_annuleren: mo.muziek_annuleren !== false,
      luisteren: mo.luisteren || "bij_vraag",
    };
  }

  _momentkaart() {
    const f = this.s.mf;
    const metWie = f.trigger === "entiteit" || f.trigger === "tijd";
    const st = f.entity && this._hass.states[f.entity];
    return `<div class="kaart"><div class="klein">${f.sleutel ? "Eigen moment" : "Nieuw moment"}</div><h2>${esc(f.naam || "Hoe heet het?")}</h2>
      ${this.s.mfFouten?.length ? `<div class="fouten">${this.s.mfFouten.map(esc).join("<br>")}</div>` : ""}
      <label class="veld">Naam<input type="text" maxlength="40" data-mf="naam" placeholder="Lunch" value="${esc(f.naam)}"></label>
      <label class="veld">Begint met<select data-mf="trigger">${Object.entries(TRIGGERNAAM).map(([k, n]) => `<option value="${k}" ${k === f.trigger ? "selected" : ""}>${n}</option>`).join("")}</select></label>
      <div class="klein">${TRIGGERUITLEG[f.trigger]}</div>
      ${f.trigger === "entiteit" ? `<div class="veld">Entiteit<div class="rij">${this._zoekveld("moment", f.entity)}</div></div>
        <div class="rij"><select data-mf="op" aria-label="Hoe verandert hij">${Object.entries({ is: "wordt", niet: "is niet meer", boven: "komt boven", onder: "zakt onder", verandert: "verandert (elke keer)" }).map(([k, n]) => `<option value="${k}" ${k === f.op ? "selected" : ""}>${n}</option>`).join("")}</select>
        ${f.op !== "verandert" ? `<input type="text" style="width:110px" data-mf="waarde" aria-label="Waarde" placeholder="klaar" value="${esc(f.waarde)}">` : ""}</div>
        ${st ? `<div class="klein">Nu: ${esc(st.state)}. Gebruik de stand zoals Home Assistant hem schrijft, bijvoorbeeld on of off.</div>` : ""}` : ""}
      ${f.trigger === "tijd" ? `<label class="veld">Tijd<input type="time" data-mf="tijd" value="${esc(f.tijd)}"></label>` : `<div class="rij"><label class="veld">Van<input type="time" data-mf="van" value="${esc(f.van)}"></label><label class="veld">Tot<input type="time" data-mf="tot" value="${esc(f.tot)}"></label></div>`}
      <div class="veld">Dagen<div class="rij">${DAGEN.map((d) => `<label class="dag"><input type="checkbox" data-mfdag="${d}" ${f.dagen.includes(d) ? "checked" : ""}>${d}</label>`).join("")}</div></div>
      ${metWie ? `<div class="veld">Voor wie (niets gekozen = wie er thuis is)<div class="rij">${this.data.personen.map((p) => `<label class="dag"><input type="checkbox" data-mfwie="${esc(p.naam)}" ${f.wie.includes(p.naam) ? "checked" : ""}>${esc(p.naam)}</label>`).join("")}</div></div>` : ""}
      <label class="veld">Hoe vaak<select data-mf="herhaal"><option value="dag" ${f.herhaal === "dag" ? "selected" : ""}>Eén keer per dag per persoon</option><option value="elke" ${f.herhaal === "elke" ? "selected" : ""}>Elke keer</option></select></label>
      <label class="dag"><input type="checkbox" data-mf="muziek_annuleren" ${f.muziek_annuleren ? "checked" : ""}> Vervalt als er muziek speelt</label>
      <label class="dag"><input type="checkbox" data-mf="luisteren" ${f.luisteren !== "nooit" ? "checked" : ""}> Luisteren na een vraag (wandtablet)</label>
      <div class="rij"><button class="knop goud" data-actie="moment-bewaar">${f.sleutel ? "Moment bewaren" : "Moment maken"}</button><button class="knop" data-actie="moment-sluit">Annuleren</button></div>
      ${f.sleutel ? `<div class="rij">${this.s.bevestigWeg ? `<button class="knop rood" data-actie="moment-weg-ja">Ja, weggooien</button><button class="knop" data-actie="moment-weg-nee">Toch niet</button>` : `<button class="knop rood" data-actie="moment-weg">Moment weggooien…</button>`}</div>` : ""}
    </div>`;
  }

  async _momentBewaar(weg = false) {
    const { sleutel, ...moment } = this.s.mf;
    try {
      const uit = await this._hass.callWS({ type: "trinity_begroeting/moment", sleutel, moment, weg });
      if (!uit.bewaard) {
        this.s.mfFouten = uit.fouten;
        return this._zij();
      }
      const oud = this.data.momenten[sleutel]?.naam;
      this.data.momenten = uit.momenten;
      this.s.mf = this.s.mfFouten = null;
      this.s.proef = null;
      if (weg) {
        delete this.sb[sleutel];
        this.gewijzigd.delete(sleutel);
        this.s.moment = "ochtend";
      } else {
        if (!this.sb[uit.sleutel]) {
          this.sb[uit.sleutel] = uit.sterrenbeeld;
          this.data.aangepast[uit.sleutel] = false;
        } else {
          // Eigen, nog niet opgeslagen wijzigingen in de hemel blijven staan; alleen de zon krijgt de nieuwe naam.
          for (const l of Object.values(this.sb[uit.sleutel].lichamen)) if (l.soort === "zon" && l.naam === oud) l.naam = moment.naam.trim();
        }
        this.s.moment = uit.sleutel;
      }
      this.s.sel = this.s.lijn = null;
      this._kop();
      this._teken();
      this._zij();
      this._melding(weg ? "Moment weggegooid" : "Moment bewaard");
    } catch (fout) {
      this._melding(`Dat lukte niet: ${fout.message || fout}`, true);
    }
  }

  // Waarschuwen als een einde wil terugvallen op een geheugen dat de zon niet vult.
  // De voorbeelden voor een ster. De groet verschilt per moment.
  _sterVoorbeeld(sleutel) {
    const d = this.data.sjablonen;
    if (!sleutel) return { naam: V("Ster"), tekst: "", reserve: "", vorm: "fonkel", kleur: "wit" };
    if (sleutel === "groet") return { naam: V("Groet"), tekst: d.groet[this.s.moment] || "", reserve: "", vorm: "straal", kleur: "geel" };
    const [vorm, kleur] = (d.uiterlijk || {})[sleutel] || ["fonkel", "wit"];
    return { ...kloon(d.sterren[sleutel]), naam: V(d.sterren[sleutel].naam), vorm: d.sterren[sleutel].vraag ? "pulsar" : vorm, kleur };
  }
  _sterSoort(l) {
    const tekst = (l.tekst || "").trim();
    if (!tekst) return "";
    const d = this.data.sjablonen;
    if (Object.values(d.groet).some((g) => g.trim() === tekst)) return "groet";
    return Object.keys(d.sterren).find((k) => (d.sterren[k].tekst || "").trim() === tekst) || "zelf";
  }
  _soort(l) {
    return { planeet: l.bron, nevel: l.keuze, satelliet: l.vorm || "zwart_gat" }[l.soort] ?? this._sterSoort(l);
  }
  // Naam, vorm en kleur die bij een soort horen.
  _soortUiterlijk(soort, sleutel) {
    const d = this.data.sjablonen;
    if (soort === "planeet") return { naam: V(sleutel === "eigen" ? "Eigen planeet" : d.planeten[sleutel]), vorm: vormPlaneet({ bron: sleutel }), kleur: sleutel === "eigen" ? "paars" : undefined };
    if (soort === "nevel") return { naam: V(d.nevels[sleutel]), vorm: NEVELVORM[sleutel], kleur: NEVELKLEUR[sleutel] };
    const { naam, vorm, kleur } = this._sterVoorbeeld(sleutel === "zelf" ? "" : sleutel);
    return { naam, vorm, kleur };
  }
  _soortVeld(l) {
    const d = this.data.sjablonen;
    const nu = this._soort(l);
    const keuzes = {
      planeet: () => [...Object.entries(d.planeten).filter(([b]) => b !== "eigen"), ["eigen", "Eigen entiteiten"]],
      nevel: () => Object.entries(d.nevels),
      satelliet: () => [["zwart_gat", "Zwart gat · één speaker"], ["supernova", "Supernova · alle speakers"]],
      ster: () => [...(nu === "zelf" ? [["zelf", "Zelf geschreven"]] : []), ["", "Leeg"], ["groet", "Groet"], ...Object.entries(d.sterren).map(([k, x]) => [k, x.naam])],
    }[l.soort]();
    const kop = { planeet: "Welke gegevens", nevel: "Kiezen op", satelliet: "Soort einde", ster: "Voorbeeldtekst" }[l.soort];
    const wil = this.s.wilSoort?.id === this.s.sel ? this.s.wilSoort.soort : null;
    return `<label class="veld">${kop}<select data-soort>${keuzes.map(([k, n]) => `<option value="${esc(k)}" ${k === (wil ?? nu) ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>
      ${wil != null ? '<div class="let">Je hebt de tekst van deze ster zelf aangepast. Wil je die vervangen door het voorbeeld?<div class="rij" style="margin-top:8px"><button class="knop rood" data-actie="soort-ja">Vervangen</button><button class="knop" data-actie="soort-nee">Laat staan</button></div></div>' : ""}`;
  }
  _soortWijzig(l, sleutel, zeker) {
    const was = this._soort(l);
    if (sleutel === was || sleutel === "zelf") {
      this.s.wilSoort = null;
      return this._zij();
    }
    if (l.soort === "ster" && was === "zelf" && !zeker) {
      this.s.wilSoort = { id: this.s.sel, soort: sleutel };
      return this._zij();
    }
    this.s.wilSoort = null;
    if (l.soort === "satelliet") {
      l.vorm = sleutel;
      delete l.volume_na;
      delete l.volume_vast;
      if (sleutel === "supernova") {
        delete l.speaker;
        // Zonder geheugen: heeft de zon een volume, dan daarna naar een vast volume.
        const luid = Object.values(this._huidig.lichamen).some((z) => z.soort === "zon" && z.volume != null);
        l.volume_na = luid ? "vast" : "laten";
        if (luid) l.volume_vast = 30;
      } else l.speaker = "tablet";
    } else {
      // Wat je zelf een naam, vorm of kleur gaf, blijft.
      let van = was;
      if (was === "zelf") van = ["", "groet", ...Object.keys(this.data.sjablonen.sterren)].find((k) => this._sterVoorbeeld(k).naam === l.naam) ?? "";
      const oud = this._soortUiterlijk(l.soort, van), nieuw = this._soortUiterlijk(l.soort, sleutel);
      for (const k of ["naam", "vorm", "kleur"]) {
        if (l[k] && l[k] !== oud[k]) continue;
        if (nieuw[k]) l[k] = nieuw[k];
        else delete l[k];
      }
      if (l.soort === "planeet") {
        l.bron = sleutel;
        if (sleutel === "eigen") l.entiteiten ??= [];
        else delete l.entiteiten;
      } else if (l.soort === "nevel") l.keuze = sleutel;
      else {
        const { naam, vorm, kleur, ...inhoud } = this._sterVoorbeeld(sleutel);
        for (const k of ["vraag", "geen_luisteren", "opties"]) delete l[k];
        Object.assign(l, inhoud);
      }
    }
    this._wijzig();
    this._naOudeProef();
    this._teken();
    this._zij();
  }

  _volumeSchuif(veld, waarde) {
    return `<div class="schuif-in"><input type="range" min="0" max="100" step="1" data-vol="${veld}" aria-label="Volume" value="${waarde}"><output>${waarde}%</output></div>`;
  }

  _lichaam(id, l, opRoute) {
    const kl = `lichaam ${l.soort} ${this.s.sel === id ? "gekozen" : ""} ${opRoute ? "oproute" : ""}`;
    const pos = `left:${l.x || 0}px;top:${l.y || 0}px`;
    const label = l.soort === "satelliet" ? this._speakerNaam(l) : l.naam || "";
    const naam = `<span class="naam">${esc(label)}</span>`;
    const haak = `<span class="haak" data-haak="${esc(id)}" title="Sleep naar een ander hemellichaam om te verbinden"></span>`;
    if (l.soort === "nevel") return `<div class="${kl}" data-id="${esc(id)}" style="${pos}">${this._nevel(l)}<b>${esc(l.naam || "Keuze")}</b>${haak}</div>`;
    // Het plaatje zelf komt er in _lijvenHang bij.
    return `<div class="${kl} ${l.soort === "ster" ? vormSter(l) : l.vorm === "supernova" ? "supernova" : ""}" data-id="${esc(id)}" style="${pos}">${naam}${l.soort === "satelliet" ? "" : haak}</div>`;
  }

  _lijnen(tijdelijk) {
    const sb = this._huidig;
    const L = sb.lichamen;
    let html = "";
    sb.lijnen.forEach((lijn, i) => {
      const a = L[lijn.van], b = L[lijn.naar];
      if (!a || !b) return;
      const d = `M${a.x} ${a.y} L${b.x} ${b.y}`;
      html += `<path class="lijngloed" d="${d}"></path><path class="lijn ${this.s.lijn === i ? "gekozen" : ""}" d="${d}"></path><path class="raak" data-lijn="${i}" d="${d}"></path>`;
      if (a.soort === "nevel" && lijn.als != null) {
        const mx = a.x + (b.x - a.x) * 0.45, my = a.y + (b.y - a.y) * 0.45 - 6;
        html += `<text class="als" x="${mx}" y="${my}" text-anchor="middle">${esc(lijn.als)}</text>`;
      }
    });
    if (this.s.proef?.route) {
      const d = (this.s.proef.lijnen || [])
        .filter(([a, b]) => L[a] && L[b])
        .map(([a, b]) => `M${L[a].x} ${L[a].y} L${L[b].x} ${L[b].y}`)
        .join(" ");
      if (d) html += `<path class="routegloed" d="${d}"></path><path class="route" d="${d}"></path>`;
    }
    if (tijdelijk) html += `<path class="tijdelijk" d="M${tijdelijk.x1} ${tijdelijk.y1} L${tijdelijk.x2} ${tijdelijk.y2}"></path>`;
    this.shadowRoot.querySelector("svg.lijnen").innerHTML = html;
  }

  // ------------------------------------------------------------------ slepen en verbinden

  _omlaag(e) {
    this._bezigOp = performance.now();
    const scroller = this.shadowRoot.querySelector(".scroller");
    scroller.focus({ preventScroll: true });
    this._lijst(false);
    if (e.pointerType === "touch") {
      this._vingers = this._vingers || new Map();
      if (e.isPrimary) this._vingers.clear();
      this._vingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this._vingers.size === 2) return this._knijpBegin();
      if (this._vingers.size > 2) return;
    }
    const haak = e.target.closest(".haak");
    const lichaam = e.target.closest(".lichaam");
    if (haak) {
      e.preventDefault();
      this.s.verbind = { van: haak.dataset.haak };
      return;
    }
    if (lichaam) {
      e.preventDefault();
      const l = this._huidig.lichamen[lichaam.dataset.id];
      const p = this._punt(e);
      this._sleep = { id: lichaam.dataset.id, dx: p.x - l.x, dy: p.y - l.y, cx: e.clientX, cy: e.clientY, marge: e.pointerType === "touch" ? 9 : 4, bewogen: false, el: lichaam };
    } else if (e.pointerType === "touch" || ((e.button === 0 || e.button === 1) && !this._opSchuifbalk(e, scroller))) {
      if (e.button === 1) e.preventDefault();
      this._schuif = { x: e.clientX, y: e.clientY, l: scroller.scrollLeft, t: scroller.scrollTop };
    }
  }

  _opSchuifbalk(e, sc) {
    const vak = sc.getBoundingClientRect();
    return e.clientX > vak.left + sc.clientWidth || e.clientY > vak.top + sc.clientHeight;
  }

  // Zoomen met het muiswiel of een knijpbeweging op het touchpad; het punt onder de muis blijft staan.
  _wiel(e) {
    e.preventDefault();
    if (this._sleep || this._schuif || this.s.verbind) return;
    const sc = this.shadowRoot.querySelector(".scroller"), vak = sc.getBoundingClientRect();
    const mx = e.clientX - vak.left, my = e.clientY - vak.top;
    const px = (sc.scrollLeft + mx - this._rand[0]) / this._zoom, py = (sc.scrollTop + my - this._rand[1]) / this._zoom;
    const d = klem(e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1), -150, 150);
    this._eigenZoom = klem(this._zoom * Math.exp(-d * (e.ctrlKey ? 0.01 : 0.0016)), 0.2, 2);
    this._pas();
    sc.scrollLeft = px * this._zoom + this._rand[0] - mx;
    sc.scrollTop = py * this._zoom + this._rand[1] - my;
  }

  _knijpBegin() {
    // Een tweede vinger: niet meer slepen maar zoomen. Wat al versleept was, blijft liggen.
    if (this._sleep?.bewogen) this._wijzig(true);
    this._sleep = this._schuif = this.s.verbind = null;
    const [a, b] = [...this._vingers.values()];
    const sc = this.shadowRoot.querySelector(".scroller"), vak = sc.getBoundingClientRect();
    const mx = (a.x + b.x) / 2 - vak.left, my = (a.y + b.y) / 2 - vak.top;
    this._knijp = {
      d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)),
      z: this._zoom,
      px: (sc.scrollLeft + mx - this._rand[0]) / this._zoom,
      py: (sc.scrollTop + my - this._rand[1]) / this._zoom,
    };
  }

  _breek(e) {
    this._vingers?.delete(e.pointerId);
    if (this._sleep?.bewogen) this._wijzig(true);
    this._sleep = this._schuif = this._knijp = this.s.verbind = null;
  }

  _beweeg(e) {
    if (this._vingers?.has(e.pointerId)) this._vingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const sc = this.shadowRoot.querySelector(".scroller");
    if (this._knijp) {
      if (this._vingers.size < 2) return;
      const [a, b] = [...this._vingers.values()];
      const vak = sc.getBoundingClientRect(), k = this._knijp;
      this._eigenZoom = Math.max(0.2, Math.min(2, (k.z * Math.hypot(a.x - b.x, a.y - b.y)) / k.d));
      this._pas();
      sc.scrollLeft = k.px * this._zoom + this._rand[0] - ((a.x + b.x) / 2 - vak.left);
      sc.scrollTop = k.py * this._zoom + this._rand[1] - ((a.y + b.y) / 2 - vak.top);
      return;
    }
    if (this._schuif) {
      const dx = e.clientX - this._schuif.x, dy = e.clientY - this._schuif.y;
      if (!this._schuif.bewogen && Math.hypot(dx, dy) < 6) return;
      this._schuif.bewogen = true;
      sc.scrollLeft = this._schuif.l - dx;
      sc.scrollTop = this._schuif.t - dy;
      return;
    }
    if (this.s.verbind) {
      const a = this._huidig.lichamen[this.s.verbind.van];
      const p = this._punt(e);
      this._lijnen({ x1: a.x, y1: a.y, x2: p.x, y2: p.y });
      return;
    }
    if (!this._sleep) return;
    const p = this._punt(e);
    if (!this._sleep.bewogen && Math.hypot(e.clientX - this._sleep.cx, e.clientY - this._sleep.cy) < this._sleep.marge) return;
    this._sleep.bewogen = true;
    const l = this._huidig.lichamen[this._sleep.id];
    l.x = Math.max(20, Math.round(p.x - this._sleep.dx));
    l.y = Math.max(20, Math.round(p.y - this._sleep.dy));
    this._sleep.el.style.left = l.x + "px";
    this._sleep.el.style.top = l.y + "px";
    this.shadowRoot.querySelector(".podium").classList.add("sleept");
    this._lijnen();
    this._verkeer?.volg();
    // Het licht draait mee met waar de zon nu staat.
    for (const q of this._lijven.values()) if (q.l.soort === "planeet") q.vuil = true;
    this._lijvenNu();
  }

  _omhoog(e) {
    this._vingers?.delete(e.pointerId);
    if (this._knijp || this._schuif?.bewogen) this._negeerKlik = performance.now() + 350;
    if (this._knijp) {
      if (!this._vingers.size) this._knijp = null;
      return;
    }
    this._schuif = null;
    if (this.s.verbind) {
      const van = this.s.verbind.van;
      this.s.verbind = null;
      const onder = this.shadowRoot.elementFromPoint(e.clientX, e.clientY)?.closest?.(".lichaam");
      if (onder && onder.dataset.id !== van) this._verbind(van, onder.dataset.id);
      else this._lijnen();
      return;
    }
    if (!this._sleep) return;
    const { id, bewogen } = this._sleep;
    this._sleep = null;
    if (bewogen) {
      this._wijzig(true);
      this._teken();
    } else {
      // De klik die een aanraking nog nastuurt, kan na het verschuiven op iets anders vallen.
      if (e.pointerType === "touch") this._negeerKlik = performance.now() + 350;
      if (this.s.kies) {
        const van = this.s.kies;
        this._kiesDoel(null);
        if (van !== id) this._verbind(van, id);
        return;
      }
      this.s.sel = id;
      this.s.lijn = null;
      this.s.inst = false;
      this.s.mf = null;
      this._kop();
      this._teken();
      this._zij();
    }
  }

  _verbind(van, naar) {
    const sb = this._huidig;
    const doel = sb.lichamen[naar];
    if (doel.soort === "zon") return this._melding("Een lijn kan niet naar de zon: daar begint het moment.", true);
    if (sb.lichamen[van].soort === "satelliet") return this._melding("Dit is het einde: daar komt geen lijn uit.", true);
    if (sb.lijnen.some((l) => l.van === van && l.naar === naar)) return this._lijnen();
    const lijn = { van, naar };
    if (sb.lichamen[van].soort === "nevel") lijn.als = "*";
    sb.lijnen.push(lijn);
    // Op een telefoon alleen openen als er iets in te vullen is (de voorwaarde bij een nevel).
    this.s.lijn = this._tel && lijn.als == null ? null : sb.lijnen.length - 1;
    this.s.sel = null;
    this._wijzig();
    this._teken();
    this._zij();
  }

  _nieuw(wat, punt) {
    const [soort, sleutel] = wat.split(":");
    const sb = this._huidig;
    const scroller = this.shadowRoot.querySelector(".scroller");
    const vak = scroller.getBoundingClientRect();
    const p = punt || this._punt({ clientX: vak.left + Math.min(vak.width / 2, 420), clientY: vak.top + vak.height * (this._tel ? 0.25 : 0.5) });
    p.x = Math.max(40, p.x);
    p.y = Math.max(40, p.y);
    // Niet boven op een ander leggen.
    while (Object.values(sb.lichamen).some((o) => Math.hypot(o.x - p.x, o.y - p.y) < 50)) p.y += 60;
    const d = this.data.sjablonen;
    let l;
    if (soort === "eigen") {
      const e = (this.data.eigen || [])[+sleutel];
      if (!e) return;
      l = kloon(e);
    } else if (soort === "satelliet") l = { soort, naam: "Einde", vorm: "zwart_gat", speaker: "tablet" };
    else if (soort === "ster") l = { soort, ...this._sterVoorbeeld("") };
    else {
      const eerste = soort === "planeet" ? "weer" : "persoon";
      l = { soort, naam: V(d[soort === "planeet" ? "planeten" : "nevels"][eerste]), [soort === "planeet" ? "bron" : "keuze"]: eerste };
    }
    let id;
    do id = `${l.soort}_${Math.random().toString(36).slice(2, 7)}`;
    while (sb.lichamen[id]);
    sb.lichamen[id] = { ...l, x: Math.round(p.x), y: Math.round(p.y) };
    this.s.sel = id;
    this.s.lijn = null;
    this.s.inst = false;
    this.s.mf = null;
    this._wijzig();
    this._teken();
    this._zij();
  }

  _verwijder() {
    const sb = this._huidig;
    if (this.s.lijn != null) {
      sb.lijnen.splice(this.s.lijn, 1);
      this.s.lijn = null;
    } else if (this.s.sel) {
      if (sb.lichamen[this.s.sel]?.soort === "zon") return this._melding("De zon blijft: daar begint het moment.", true);
      delete sb.lichamen[this.s.sel];
      sb.lijnen = sb.lijnen.filter((l) => l.van !== this.s.sel && l.naar !== this.s.sel);
      this.s.sel = null;
    } else return;
    this._wijzig();
    this._teken();
    this._zij();
  }

  _wijzig(verplaatst = false) {
    this.gewijzigd.add(this.s.moment);
    // Een verplaatsing laat de proefroute staan; een andere wijziging maakt hem oud.
    if (!verplaatst && this.s.proef) {
      this.s.proef = null;
      this._oudeProef = true;
    }
    this._kop();
  }

  // ------------------------------------------------------------------ zijpaneel

  _zij() {
    const zij = this.shadowRoot.querySelector(".zij");
    let html = "";
    if (this.s.inst) html += this._instellingen();
    else if (this.s.mf) html += this._momentkaart();
    else {
      if (this.s.proef) html += this._proefkaart();
      html += this._editor();
    }
    zij.innerHTML = html;
    // Een nieuwe keuze opent het venster; dezelfde keuze opnieuw tekenen laat het zoals het stond.
    const wat = this.s.inst ? "inst" : this.s.mf ? "mf" : this.s.sel ? `s${this.s.sel}` : this.s.lijn != null ? `l${this.s.lijn}` : this.s.proef ? "proef" : "";
    if (wat !== this._zijWat) {
      this._zijWat = wat;
      zij.scrollTop = 0;
      this._zijOpen = wat ? true : !this._onthoud("zij_dicht");
      this._vel(wat ? "half" : "dicht");
    }
    this._klapKnoppen();
  }

  _schakel(sleutel, label, uitleg) {
    return `<button class="schakel ${this.w[sleutel] ? "aan" : ""}" data-weergave="${sleutel}" aria-pressed="${!!this.w[sleutel]}"><span class="tekst">${label}<span>${uitleg}</span></span><span class="baan"><i></i></span></button>`;
  }

  _instellingen() {
    const tablets = this.data.tablets || [];
    const tablet = tablets.length
      ? `<label class="veld">Wandtablet (waar Trinity op gewekt wordt en de visual toont)<select data-veld="tablet">${this.data.tablet ? "" : '<option value="">Kies een tablet</option>'}${tablets.map((t) => `<option value="${esc(t.id)}" ${t.id === this.data.tablet ? "selected" : ""}>${esc(t.naam)}</option>`).join("")}</select></label>
         <div class="klein">Hetzelfde als Settings › Devices & services › Trinity Begroeting › Configure › General › Wall tablet. Na een wijziging laadt de integratie even opnieuw.</div>`
      : `<div class="klein">Geen Trinity-tablet gevonden. Kijk in Settings › Devices & services › Trinity of de tablet daar staat.</div>`;
    return `<div class="kaart">
      <div class="rij" style="justify-content:space-between"><div><div class="klein">Instellingen</div><h2>Wandtablet</h2></div><button class="knop" data-actie="inst">Klaar</button></div>
      ${tablet}
    </div>
    <div class="kaart">
      <h2>Alle speakers</h2>
      <div class="klein">Hierop spreekt Trinity als een lijn eindigt in een supernova. Vink geen speakergroep aan samen met de speakers die erin zitten.</div>
      ${[{ entity_id: "tablet", naam: "Wandtablet" }, ...(this.data.speakers || [])].map((sp) => `<label class="dag"><input type="checkbox" data-allespeaker="${esc(sp.entity_id)}" ${(this.data.alle_speakers || []).includes(sp.entity_id) ? "checked" : ""}> ${esc(sp.naam)}</label>`).join("")}
    </div>
    <div class="kaart">
      <h2>Taal</h2>
      <label class="veld">Taal van dit paneel<select data-veld="taal">${[["nl", "Nederlands"], ["en", "English"], ["ha", "Zoals Home Assistant"]].map(([k, n]) => `<option value="${k}" ${(this.w.taal || "nl") === k ? "selected" : ""}>${n}</option>`).join("")}</select></label>
      <div class="klein">Geldt voor de menu's, het logboek en de animaties. Trinity zelf blijft Nederlands praten, met jouw teksten.</div>
    </div>
    <div class="kaart">
      <h2>Weergave</h2>
      <div class="klein">Wat je hier verandert, zie je meteen in de hemel.</div>
      <div class="klein" style="color:#A9D4FF;font-weight:600">Hemel</div>
      ${this._schakel("drift", "Bewegende sterren", "Drie lagen sterren schuiven langzaam.")}
      ${this._schakel("adem", "Ademende nevels", "De nevelwolken worden langzaam helderder en zachter.")}
      ${this._schakel("vallend", "Vallende sterren", "Ongeveer eens per minuut schiet er een ster langs.")}
      ${this._schakel("twinkel", "Twinkelende sterren", "Losse sterren twinkelen zachtjes.")}
      ${this._schakel("lichtjes", "Lichtjes over de lijnen", "Kleine lichtpunten lopen over de lijnen, in de richting van het verhaal.")}
      ${this._schakel("draai", "Draaiende Trinity", "Het sterrenstelsel van Trinity draait in de verte.")}
      ${this._schakel("bezoekers", "Bezoekers", "Af en toe komt er iets langs: een astronaut, een alien, de Nachtvlinder, de Komeetjagers…")}
      ${this._schakel("ontmoetingen", "Ontmoetingen", "Heel soms beleven de bezoekers iets met elkaar: een redding, een aanval, een lift…")}
      ${this._schakel("schieten", "Schieten", "De Komeetjagers en de boze aliens mogen schieten.")}
      ${this._schakel("avonturen", "Interactie met je sterrenbeeld", "Soms beleven ze iets met je planeten, sterren en lijnen. Je sterrenbeeld zelf verandert daar nooit van.")}
      ${this._schakel("arcade", "Arcade", "Af en toe speelt er een oud spel, midden in je sterrenbeeld. Je kunt gewoon doorwerken; zet je dit uit, dan stopt het meteen.")}
      <label class="veld">Laat er een zien<select data-veld="tafereel"><option value="">Verras me</option>${[["Oorlog en vrede", Object.entries(AVONTUREN).filter(([, a]) => a.zeldzaam).map(([k, a]) => [k, a.naam])], ["Arcade", ARCADE_LIJST], ["Met je sterrenbeeld", Object.entries(AVONTUREN).filter(([, a]) => !a.zeldzaam && !a.arcade).map(([k, a]) => [k, a.naam])], ["Ontmoetingen", ONTMOETNAAM], ["Bezoekers", BEZOEKNAAM]].map(([kop, l]) => `<optgroup label="${kop}">${l.map(([k, n]) => `<option value="${k}" ${this.s.tafereel === k ? "selected" : ""}>${esc(n)}</option>`).join("")}</optgroup>`).join("")}</select></label>
      <div class="rij"><button class="knop" data-actie="laat-zien">Afspelen</button></div>
      <div class="klein" style="color:#C9B8FF;font-weight:600">Hemellichamen</div>
      ${this._schakel("gas", "Bewegende keuzenevels", "Het gas schuift langzaam en de kern gloeit.")}
      ${this._schakel("planeten", "Draaiende planeten", "Wolken schuiven, maantjes draaien rond, ringen kantelen.")}
      ${this._schakel("fonkel", "Fonkelende sterren", "Sterren fonkelen, pulsars zwaaien, kometen flakkeren.")}
      ${this._schakel("einde", "Bewegend einde", "Het zwart gat draait, de supernova pulseert.")}
      <div class="klein" style="color:#FFD27A;font-weight:600">Proef</div>
      ${this._schakel("route", "Lopende proefroute", "De stippellijn loopt mee tijdens een proefbegroeting.")}
      <div class="klein" style="color:#7FE0C4;font-weight:600">Zuinig</div>
      ${this._schakel("rm", 'Volg "minder beweging"', "Staat dat aan op het apparaat, dan staat de hemel stil.")}
      <div class="veld">Snelheid van de hemel<div class="wissel"><button class="${this.w.snelheid !== "levendig" ? "aan" : ""}" data-snelheid="rustig">Rustig</button><button class="${this.w.snelheid === "levendig" ? "aan" : ""}" data-snelheid="levendig">Levendig</button></div></div>
      <div class="rij"><button class="knop" data-alles="1">Alles aan</button><button class="knop" data-alles="0">Alles stil</button></div>
      <div class="klein">De hemel beweegt alleen als dit paneel open is.</div>
    </div>
    <div class="kaart">
      <h2>${esc(this._mn(this.s.moment))} herstellen</h2>
      <div class="klein">Terug naar het basisvoorbeeld, gemaakt uit de personen en hun onderwerpen. Je eigen wijzigingen aan dit moment zijn dan weg.</div>
      <div class="rij">${this.s.bevestigHerstel ? `<button class="knop rood" data-actie="herstel-ja">Ja, herstellen</button><button class="knop" data-actie="herstel-nee">Toch niet</button>` : `<button class="knop rood" data-actie="herstel">Herstellen…</button>`}</div>
    </div>`;
  }

  _proefkaart() {
    const p = this.s.proef;
    const stappen = (p.route || [])
      .map((r, i) => `<div class="stap"><span class="nr">${i + 1}</span><span><b class="nt">${esc(r.naam)}</b> · <span class="bijdrage">${esc(r.bijdrage || "")}</span></span></div>`)
      .join("");
    return `<div class="kaart goud">
      <div class="rij" style="justify-content:space-between"><b style="color:#FFE2A0">Proefroute · ${esc(p.persoon)}</b><span class="klein">${esc(String(p.speaker || "").split(" + ").map((e) => (e.startsWith("media_player.") ? this._speakerNaam({ speaker: e }) : e)).join(" + "))}${p.luisteren ? " · luistert" : ""}</span></div>
      ${stappen}
      <div class="klein" style="color:#C9A867">Opdracht voor Trinity</div><pre>${esc(p.opdracht)}</pre>
      <div class="klein" style="color:#C9A867">Reservetekst</div><pre>${esc(p.reserve)}</pre>
      <label class="veld" style="color:#C9A867">Uitspreken op<select data-veld="proefspeaker"><option value="">Zoals de eindes van de route</option><option value="alle" ${this.s.proefSpeaker === "alle" ? "selected" : ""}>Alle speakers</option><option value="tablet" ${this.s.proefSpeaker === "tablet" ? "selected" : ""}>Wandtablet</option>${(this.data.speakers || []).map((sp) => `<option value="${esc(sp.entity_id)}" ${sp.entity_id === this.s.proefSpeaker ? "selected" : ""}>${esc(sp.naam)}</option>`).join("")}</select></label>
      <div class="rij"><button class="knop goud" data-actie="spreek">Laat horen</button><button class="knop" data-actie="proef">Sluit proef</button></div>
      ${p.uitkomst && p.uitkomst !== "niet uitgesproken (proef)" ? `<div class="klein uitkomst">${esc(p.uitkomst)}</div>` : ""}
    </div>`;
  }

  _editor() {
    const sb = this._huidig;
    if (this.s.lijn != null && sb.lijnen[this.s.lijn]) {
      const lijn = sb.lijnen[this.s.lijn];
      const a = sb.lichamen[lijn.van], b = sb.lichamen[lijn.naar];
      const nevel = a?.soort === "nevel";
      return `<div class="kaart"><div class="klein">Lijn</div><h2 class="nt">${esc(a?.naam)} → ${esc(b?.naam)}</h2>
        ${nevel ? `<label class="veld">Als<input type="text" data-lijnals="${this.s.lijn}" value="${esc(lijn.als ?? "*")}"></label><div class="klein">${NEVELHINT[a.keuze] || ""}</div>` : `<div class="klein">De route loopt van ${esc(a?.naam)} naar ${esc(b?.naam)}.</div>`}
        <div class="rij"><button class="knop rood" data-actie="verwijder">Lijn weghalen</button></div></div>`;
    }
    const id = this.s.sel;
    const l = id && sb.lichamen[id];
    if (!l) {
      return `<div class="kaart"><h2>${esc(this._mn(this.s.moment))}</h2>
        <div class="klein">Klik op een hemellichaam om het aan te passen. Sleep om te verplaatsen. Trek vanaf het bolletje naast een hemellichaam een lijn naar een ander, of kies <b>Verbind met…</b>.</div>
        <div class="klein">De route begint bij de zon en volgt alle lijnen; wat hoger in de hemel staat, komt eerst. Een nevel kiest: alleen de lijnen met de voorwaarde die past, doen mee. Sterren die meedoen, maken samen de opdracht voor Trinity. Een zwart gat spreekt op één speaker, een supernova op alle. Bij meer eindes spreekt Trinity overal tegelijk.</div>
        <div class="klein">${this._isEigen() ? "Dit is een eigen moment." : this.data.aangepast[this.s.moment] ? "Dit sterrenbeeld is met de hand aangepast." : "Dit is het basisvoorbeeld; het volgt de personen in de instellingen tot je het aanpast."}</div>
        ${this._isEigen() ? '<div class="rij"><button class="knop blauw" data-actie="moment-wijzig">Moment aanpassen</button></div>' : ""}</div>`;
    }
    let velden = l.soort === "zon" ? "" : this._soortVeld(l);
    velden += `<label class="veld">Naam<input type="text" data-l="naam" value="${esc(l.naam || "")}"></label>`;
    if (l.soort === "zon") {
      const mo = this.data.momenten[this.s.moment] || {};
      velden += this._isEigen()
        ? `<div class="klein">${esc(TRIGGERNAAM[mo.trigger] || "")} · ${esc(this._wanneer(mo))}</div><div class="rij"><button class="knop blauw" data-actie="moment-wijzig">Moment aanpassen</button></div>`
        : `<div class="klein">Het moment loopt van ${esc((mo.van || "").slice(0, 5))} tot ${esc((mo.tot || "").slice(0, 5))}. Tijden en dagen stel je in via Settings › Devices & services › Trinity Begroeting › Configure.</div>`;
      const zet = l.volume != null;
      velden += `<div class="veld">Volume tijdens de begroeting
          <label class="dag"><input type="checkbox" data-volaan="volume" ${zet ? "checked" : ""}> Volume aanpassen</label>
          ${zet ? this._volumeSchuif("volume", l.volume) : ""}</div>
        <div class="klein">Geldt voor alle speakers aan het einde van de lijnen. Een zwart gat zet het volume daarna terug zoals het was. De wandtablet gebruikt zijn eigen volume uit de Trinity-app.</div>`;
    } else if (l.soort === "planeet" && l.bron === "eigen") {
      const ents = l.entiteiten || [];
      const sl = slug(l.naam || "eigen");
      velden += this._uiterlijk(l, VORMNAAM_PLANEET, vormPlaneet(l), l.kleur || "paars");
      velden += `<div class="veld">Entiteiten, elk met een kort woord
        ${ents.map((e, i) => `<div class="entrij">${this._zoekveld(`ent:${i}`, e.entity_id)}<input type="text" class="woord" placeholder="woord" data-entwoord="${i}" value="${esc(e.woord || "")}"><button class="knop rond" data-entweg="${i}" aria-label="Entiteit weghalen">×</button></div>`).join("")}
        <div class="rij"><button class="knop" data-actie="ent-erbij">+ Entiteit</button></div></div>
        <div class="klein">Sterren na deze planeet gebruiken de waarden zo: ${ents.filter((e) => e.woord).map((e) => `<span class="chip">{{ ${esc(sl)}.${esc(slug(e.woord))} }}</span>`).join(" ") || "kies eerst een entiteit en een woord"}.</div>
        <div class="rij"><button class="knop blauw" data-actie="eigen-bewaar">Bewaar als eigen</button></div>`;
    } else if (l.soort === "planeet") {
      velden += `<div class="klein">${PLANEETUITLEG[l.bron] || ""} Sterren na deze planeet kunnen de gegevens gebruiken.</div>`;
      velden += this._uiterlijk(l, VORMNAAM_PLANEET, vormPlaneet(l), l.kleur || "");
    } else if (l.soort === "nevel") {
      velden += this._uiterlijk(l, VORMNAAM_NEVEL, vormNevel(l), kleurNevel(l));
      const uit = sb.lijnen.map((lijn, i) => [lijn, i]).filter(([lijn]) => lijn.van === id);
      velden += uit.length
        ? uit.map(([lijn, i]) => `<label class="veld">Naar ${esc(sb.lichamen[lijn.naar]?.naam)}<input type="text" data-lijnals="${i}" value="${esc(lijn.als ?? "*")}"></label>`).join("")
        : `<div class="klein">Er komen nog geen lijnen uit deze nevel.</div>`;
      velden += `<div class="klein">${NEVELHINT[l.keuze] || ""}</div>`;
    } else if (l.soort === "ster") {
      const code = this.s.modus === "code";
      const heeftCode = /\{%/.test(l.tekst || "");
      const r = l.regels || {};
      const dagen = new Set(r.dagen || []);
      const als = r.als || null;
      const eigenVelden = Object.values(sb.lichamen)
        .filter((p) => p.soort === "planeet" && p.bron === "eigen")
        .flatMap((p) => (p.entiteiten || []).filter((e) => e.woord).map((e) => `${slug(p.naam || "eigen")}.${slug(e.woord)}`));
      velden += this._uiterlijk(l, VORMNAAM_STER, vormSter(l), l.kleur || (vormSter(l) === "straal" ? "geel" : "wit"));
      velden += `<div class="wissel"><button class="${!code ? "aan" : ""}" data-modus="eenvoudig">Eenvoudig</button><button class="${code ? "aan" : ""}" data-modus="code">Code</button></div>
        <label class="veld">Wat Trinity zegt<textarea rows="${code ? 9 : 5}" class="${code ? "mono" : ""}" data-l="tekst">${esc(l.tekst || "")}</textarea></label>
        ${!code ? `${heeftCode ? '<div class="klein">Deze ster gebruikt als-dan; dat zie je beter bij Code.</div>' : ""}<div class="rij">${[...this.data.sjablonen.velden, ...eigenVelden].map((v) => `<button class="chip" data-chip="${esc(v)}">${esc(v)}</button>`).join("")}</div>` : ""}
        <div class="veld">Entiteit invoegen (de stand, met eenheid)<div class="rij">${this._zoekveld("tekst", "")}</div></div>
        <div class="veld">Alleen als (leeg = altijd)<div class="rij">${this._zoekveld("als", als?.entity || "")}${als ? `<select data-als="op">${Object.entries(VERGELIJKING).map(([k, n]) => `<option value="${k}" ${k === als.op ? "selected" : ""}>${n}</option>`).join("")}</select><input type="text" style="width:90px" data-als="waarde" value="${esc(als.waarde ?? "")}"><button class="knop rond" data-actie="als-weg" aria-label="Voorwaarde weghalen">×</button>` : ""}</div>
          ${als ? `<span class="klein">Nu: ${esc(this._hass.states[als.entity]?.state ?? "onbekend")}</span>` : ""}</div>
        <label class="veld">Reservetekst (als Trinity niet antwoordt)<textarea rows="2" class="${code ? "mono" : ""}" data-l="reserve">${esc(l.reserve || "")}</textarea></label>
        <div class="veld">Dagen (leeg = elke dag)<div class="rij">${DAGEN.map((d) => `<label class="dag"><input type="checkbox" data-dag="${d}" ${dagen.has(d) ? "checked" : ""}>${d}</label>`).join("")}</div></div>
        <div class="rij"><label class="veld">Vanaf<input type="time" data-regel="van" value="${esc(r.van || "")}"></label><label class="veld">Tot<input type="time" data-regel="tot" value="${esc(r.tot || "")}"></label><label class="veld">Kans %<input type="number" min="0" max="100" style="width:80px" data-regel="kans" value="${r.kans ?? ""}"></label></div>
        <label class="dag"><input type="checkbox" data-l="vraag" ${l.vraag ? "checked" : ""}> Stelt een vraag (dan luistert de tablet even)</label>
        <label class="dag"><input type="checkbox" data-l="geen_luisteren" ${l.geen_luisteren ? "checked" : ""}> Nooit luisteren na deze ster</label>
        <label class="veld">Opties, één per regel (Trinity krijgt er één als {{ keuze }})<textarea rows="3" data-l="opties">${esc((l.opties || []).join("\n"))}</textarea></label>
        <div class="rij"><button class="knop blauw" data-actie="eigen-bewaar">Bewaar als eigen</button></div>`;
    } else if (l.soort === "satelliet") {
      const na = l.volume_na || (l.vorm === "supernova" ? "laten" : "geheugen");
      const daarna = (keuzes) => `<label class="veld">Volume daarna<select data-l="volume_na">${keuzes.map(([k, n]) => `<option value="${k}" ${k === na ? "selected" : ""}>${n}</option>`).join("")}</select></label>${na === "vast" ? this._volumeSchuif("volume_vast", l.volume_vast ?? 30) : ""}`;
      if (l.vorm === "supernova") {
        const namen = (this.data.alle_speakers || []).map((e) => this._speakerNaam({ speaker: e }));
        velden += `<div class="klein">Trinity spreekt tegelijk op: <b>${esc(namen.join(", ") || "nog geen enkele speaker")}</b>.</div>
          <div class="rij"><button class="knop" data-actie="inst">Speakers kiezen</button></div>
          ${daarna([["vast", "Zelf ingesteld"], ["laten", "Zo laten"]])}
          <div class="klein">Een supernova heeft geen geheugen. Het volume tijdens de begroeting stel je in bij de zon.</div>`;
      } else {
        velden += `<label class="veld">Trinity spreekt op<select data-l="speaker">
          ${l.speaker ? "" : `<option value="" selected>Nog niet gekozen: ${esc(this._speakerNaam(l))} (eerdere instelling)</option>`}
          <option value="tablet" ${l.speaker === "tablet" ? "selected" : ""}>Wandtablet</option>
          ${(this.data.speakers || []).map((sp) => `<option value="${esc(sp.entity_id)}" ${sp.entity_id === l.speaker ? "selected" : ""}>${esc(sp.naam)}</option>`).join("")}
        </select></label>`;
        if (l.speaker === "tablet") velden += '<div class="klein">Alleen de wandtablet laat de visual zien en kan na een vraag luisteren.</div>';
        // Een vast volume bij een zwart gat komt van een eerdere versie en blijft werken.
        else if (na !== "geheugen") velden += daarna([["geheugen", "Uit geheugen (zoals het was)"], ["vast", "Zelf ingesteld"], ["laten", "Zo laten"]]);
        else velden += '<div class="klein">Volume daarna: uit het geheugen, dus zoals deze speaker stond.</div>';
        velden += '<div class="klein">Wil je op meer speakers tegelijk? Zet er een tweede einde bij en trek daar ook een lijn naartoe.</div>';
      }
    }
    const kop = l.soort === "satelliet" ? EINDENAAM[l.vorm || "zwart_gat"] : l.naam || "";
    return `<div class="kaart"><div class="klein">${SOORTNAAM[l.soort] || l.soort}</div><h2 class="${l.soort === "satelliet" ? "" : "nt"}">${esc(kop)}</h2>${velden}
      <div class="rij">${l.soort !== "satelliet" ? '<button class="knop" data-actie="verbind-met">Verbind met…</button>' : ""}${l.soort !== "zon" ? '<button class="knop rood" data-actie="verwijder">Weghalen</button>' : ""}</div></div>`;
  }

  _uiterlijk(l, vormen, vorm, kleur) {
    return `<div class="rij"><label class="veld" style="flex:1">Vorm<select data-l="vorm">${Object.entries(vormen).map(([k, n]) => `<option value="${k}" ${k === vorm ? "selected" : ""}>${n}</option>`).join("")}</select></label>
      <div class="veld">Kleur<div class="kleuren">${Object.entries(STERKLEUR).map(([k, [c, g]]) => `<button class="kleur ${k === kleur ? "aan" : ""}" data-kleur="${k}" title="${KLEURNAAM[k]}" aria-label="${KLEURNAAM[k]}" style="background:radial-gradient(circle at 35% 35%,${c},rgb(${g}))"></button>`).join("")}</div></div></div>`;
  }

  _zoekveld(ctx, waarde) {
    const st = waarde && this._hass.states[waarde];
    const titel = st ? st.attributes.friendly_name || waarde : "";
    return `<div class="zoeker"><input type="text" autocomplete="off" data-zoek="${esc(ctx)}" placeholder="Zoek een entiteit…" value="${esc(waarde || "")}" title="${esc(titel)}"><div class="treffers"></div></div>`;
  }

  _treffers(input) {
    const lijst = input.parentElement.querySelector(".treffers");
    const woorden = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    if (!woorden.length) {
      lijst.classList.remove("open");
      return;
    }
    const treffers = [];
    for (const st of Object.values(this._hass.states)) {
      const tekst = `${st.entity_id} ${st.attributes.friendly_name || ""}`.toLowerCase();
      if (woorden.every((w) => tekst.includes(w))) treffers.push(st);
      if (treffers.length >= 40) break;
    }
    treffers.sort((a, b) => (a.attributes.friendly_name || a.entity_id).localeCompare(b.attributes.friendly_name || b.entity_id));
    lijst.innerHTML = treffers.length
      ? treffers.slice(0, 15).map((st) => `<button class="treffer" data-treffer="${esc(st.entity_id)}" data-ctx="${esc(input.dataset.zoek)}">${esc(st.attributes.friendly_name || st.entity_id)}<span>${esc(st.entity_id)} · ${esc(st.state)}${st.attributes.unit_of_measurement ? " " + esc(st.attributes.unit_of_measurement) : ""}</span></button>`).join("")
      : '<div class="leeg" style="padding:10px">Niets gevonden</div>';
    lijst.classList.add("open");
  }

  _kiesEntiteit(ctx, id) {
    if (ctx === "moment" && this.s.mf) {
      this.s.mf.entity = id;
      return this._zij();
    }
    const l = this._huidig.lichamen[this.s.sel];
    if (!l) return;
    if (ctx === "tekst") {
      this.s.modus = this.s.modus || "eenvoudig";
      this._voegIn(`{{ waarde('${id}') }}`);
      const zoek = this.shadowRoot.querySelector('[data-zoek="tekst"]');
      if (zoek) {
        zoek.value = "";
        zoek.parentElement.querySelector(".treffers").classList.remove("open");
      }
      return;
    }
    if (ctx === "als") {
      const oud = l.regels?.als || {};
      l.regels = { ...(l.regels || {}), als: { entity: id, op: oud.op || "is", waarde: oud.waarde ?? this._hass.states[id]?.state ?? "" } };
    } else if (ctx.startsWith("ent:")) {
      const e = (l.entiteiten || [])[+ctx.slice(4)];
      if (!e) return;
      e.entity_id = id;
      if (!e.woord) {
        const naam = this._hass.states[id]?.attributes.friendly_name || id.split(".")[1];
        e.woord = slug(naam).split("_").slice(-1)[0];
      }
    }
    this._wijzig();
    this._teken();
    this._zij();
  }

  _voegIn(stuk) {
    const ta = this.shadowRoot.querySelector('textarea[data-l="tekst"]');
    if (!ta) return;
    const [a, b] = [ta.selectionStart ?? ta.value.length, ta.selectionEnd ?? ta.value.length];
    ta.value = ta.value.slice(0, a) + stuk + ta.value.slice(b);
    ta.focus();
    ta.selectionStart = ta.selectionEnd = a + stuk.length;
    ta.dispatchEvent(new Event("input", { bubbles: true }));
  }

  async _eigenBewaren(lijst, melding) {
    try {
      const uit = await this._hass.callWS({ type: "trinity_begroeting/eigen", eigen: lijst });
      if (!uit.bewaard) return this._melding(uit.fouten.join(" "), true);
      this.data.eigen = uit.eigen;
      this._la();
      if (melding) this._melding(melding);
    } catch (fout) {
      this._melding(`Bewaren lukte niet: ${fout.message || fout}`, true);
    }
  }

  // ------------------------------------------------------------------ invoer

  _invoer(e, klaar) {
    this._bezigOp = performance.now();
    const t = e.target;
    if (t.dataset.bz || t.dataset.bzset) return this._bezoekInvoer(t, klaar);
    if (t.dataset.logveld) {
      if (!klaar) return;
      this.s[t.dataset.logveld] = t.value;
      this._logboekLaad();
      return;
    }
    if (t.dataset.veld === "persoon") {
      this.s.persoon = t.value;
      return;
    }
    if (t.dataset.veld === "proefspeaker") {
      this.s.proefSpeaker = t.value || null;
      return;
    }
    if (t.dataset.veld === "taal") {
      if (klaar) this._taalKiezen(t.value);
      return;
    }
    if (t.dataset.veld === "tafereel") {
      this.s.tafereel = t.value || null;
      return;
    }
    if (t.dataset.veld === "tablet") {
      if (klaar && t.value) this._tabletKiezen(t.value);
      return;
    }
    if (t.dataset.allespeaker) {
      if (klaar) this._alleSpeakers(t.dataset.allespeaker, t.checked);
      return;
    }
    if (t.dataset.zoek) {
      if (!klaar) return this._treffers(t);
      // Zelf een entity_id getypt en weggeklikt.
      const ctx = t.dataset.zoek;
      if (ctx !== "tekst" && this._hass.states[t.value.trim()]) this._kiesEntiteit(ctx, t.value.trim());
      return;
    }
    if (this.s.mf && (t.dataset.mf || t.dataset.mfdag || t.dataset.mfwie)) {
      const f = this.s.mf;
      const zet = (lijst, w) => (t.checked ? [...new Set([...lijst, w])] : lijst.filter((x) => x !== w));
      if (t.dataset.mfdag) f.dagen = DAGEN.filter((d) => zet(f.dagen, t.dataset.mfdag).includes(d));
      else if (t.dataset.mfwie) f.wie = zet(f.wie, t.dataset.mfwie);
      else if (t.dataset.mf === "luisteren") f.luisteren = t.checked ? "bij_vraag" : "nooit";
      else f[t.dataset.mf] = t.type === "checkbox" ? t.checked : t.value;
      if (klaar && ["trigger", "op"].includes(t.dataset.mf)) this._zij();
      return;
    }
    const sb = this._huidig;
    const l = this.s.sel && sb.lichamen[this.s.sel];
    if (l && (t.dataset.vol || t.dataset.volaan)) {
      if (t.dataset.vol) {
        l[t.dataset.vol] = +t.value;
        t.parentElement.querySelector("output").textContent = `${t.value}%`;
      } else if (t.checked) l.volume = l.volume ?? 40;
      else delete l.volume;
      this._wijzig();
      this._naOudeProef();
      if (klaar && !t.dataset.vol) this._zij();
      return;
    }
    if (t.dataset.lijnals != null) {
      sb.lijnen[+t.dataset.lijnals].als = t.value.trim() || "*";
      this._wijzig();
      this._naOudeProef();
      this._lijnen();
      return;
    }
    if (!l) return;
    if (t.dataset.soort != null) {
      if (klaar) this._soortWijzig(l, t.value);
      return;
    }
    if (t.dataset.als && l.regels?.als) {
      l.regels.als[t.dataset.als] = t.value;
      this._wijzig();
      this._naOudeProef();
      return;
    }
    if (t.dataset.entwoord != null) {
      const e = (l.entiteiten || [])[+t.dataset.entwoord];
      if (e) e.woord = t.value.trim();
      this._wijzig();
      this._naOudeProef();
      if (klaar) this._zij();
      return;
    }
    if (t.dataset.l) {
      const veld = t.dataset.l;
      if (t.type === "checkbox") l[veld] = t.checked;
      else if (veld === "opties") l.opties = t.value.split("\n").map((x) => x.trim()).filter(Boolean);
      else if (veld === "speaker" && !t.value) delete l.speaker;
      else l[veld] = t.value;
      if (veld === "volume_na" && t.value === "vast") l.volume_vast ??= 30;
      this._wijzig();
      this._naOudeProef();
      if (veld === "naam") {
        this.shadowRoot.querySelector(`.lichaam[data-id="${CSS.escape(this.s.sel)}"] .naam`)?.replaceChildren(t.value);
        if (klaar) {
          this._teken();
          this._zij();
        }
      }
      if (["vorm", "speaker", "volume_na"].includes(veld) && klaar) {
        this._teken();
        this._zij();
      }
      return;
    }
    if (t.dataset.dag) {
      const dagen = new Set(l.regels?.dagen || []);
      t.checked ? dagen.add(t.dataset.dag) : dagen.delete(t.dataset.dag);
      l.regels = { ...(l.regels || {}), dagen: DAGEN.filter((d) => dagen.has(d)) };
      this._wijzig();
      this._naOudeProef();
      return;
    }
    if (t.dataset.regel) {
      const regels = { ...(l.regels || {}) };
      const w = t.value;
      if (w === "") delete regels[t.dataset.regel];
      else regels[t.dataset.regel] = t.dataset.regel === "kans" ? Math.max(0, Math.min(100, +w)) : w;
      l.regels = regels;
      this._wijzig();
      this._naOudeProef();
    }
  }

  async _klik(e) {
    this._bezigOp = performance.now();
    if (!e.target.closest?.(".zoeker")) this.shadowRoot.querySelectorAll(".treffers.open").forEach((x) => x.classList.remove("open"));
    if (e.target.closest?.(".scroller") && performance.now() < (this._negeerKlik || 0)) return;
    const kop = this.shadowRoot.querySelector(".kop");
    const meerOpen = kop.classList.contains("open");
    if (meerOpen && !e.target.closest?.(".meer")) kop.classList.remove("open");
    const t = e.target.closest("button, [data-moment], [data-nieuw], .raak");
    if (!t && this.s.kies && e.target.closest?.(".scroller") && !e.target.closest(".lichaam")) return this._kiesDoel(null);
    if (!t) {
      // Klik op de lege hemel: niets meer gekozen.
      if (e.target.closest?.(".scroller") && !e.target.closest(".lichaam") && (this.s.sel || this.s.lijn != null)) {
        this.s.sel = null;
        this.s.lijn = null;
        this._teken();
        this._zij();
      }
      return;
    }
    if (t.classList.contains("raak")) {
      this.s.mf = null;
      this.s.lijn = +t.dataset.lijn;
      this.s.sel = null;
      this.s.inst = false;
      this._lijnen();
      this._teken();
      this._zij();
      return;
    }
    if (t.dataset.eigenweg != null) {
      const lijst = (this.data.eigen || []).filter((_, i) => i !== +t.dataset.eigenweg);
      return this._eigenBewaren(lijst, "Uit de lijst Eigen gehaald");
    }
    if (t.dataset.treffer) return this._kiesEntiteit(t.dataset.ctx, t.dataset.treffer);
    if (t.dataset.nieuw) {
      this._lijst(false);
      return this._nieuw(t.dataset.nieuw);
    }
    if (t.dataset.klap === "la") {
      this._onthoud("la_dicht", !this._onthoud("la_dicht"));
      return this._klapKnoppen();
    }
    if (t.dataset.klap === "zij") {
      this._zijOpen = !this._zijOpen;
      this._onthoud("zij_dicht", !this._zijOpen);
      return this._klapKnoppen();
    }
    const gekozen = this.s.sel && this._huidig.lichamen[this.s.sel];
    if (t.dataset.kleur && gekozen) {
      gekozen.kleur = t.dataset.kleur;
      this._wijzig();
      this._teken();
      this._zij();
      return;
    }
    if (t.dataset.entweg != null && gekozen) {
      gekozen.entiteiten.splice(+t.dataset.entweg, 1);
      this._wijzig();
      this._teken();
      this._zij();
      return;
    }
    if (t.dataset.bezoek) {
      this.s.logboek = this.s.bezoek = true;
      clearInterval(this._logTimer);
      this._kop();
      this._bezoekTeken();
      this._bezoekVraag("bezoek", {});
      return;
    }
    if (t.dataset.bzactie) return this._bezoekKlik(t);
    if (t.dataset.logboek) {
      this.s.logboek = true;
      this.s.bezoek = false;
      this._kop();
      this._logboekLaad();
      clearInterval(this._logTimer);
      this._logTimer = setInterval(() => this.isConnected && this.s.logboek && !this.s.bezoek && this._logboekLaad(true), 20000);
      return;
    }
    if (t.dataset.actie === "log-vernieuw") return this._logboekLaad();
    if (t.dataset.actie === "log-kopieer") return this._kopieer();
    if (t.dataset.moment) {
      this._kiesDoel(null);
      this._lijst(false);
      this._eigenZoom = null;
      this._beginbeeld = this._tel;
      this.s.logboek = this.s.bezoek = false;
      clearInterval(this._logTimer);
      this.s.moment = t.dataset.moment;
      this.s.mf = this.s.mfFouten = null;
      this.s.sel = null;
      this.s.lijn = null;
      this.s.proef = null;
      this._kop();
      this._teken();
      this._zij();
      return;
    }
    if (t.dataset.modus) {
      this.s.modus = t.dataset.modus;
      return this._zij();
    }
    if (t.dataset.chip) return this._chip(t.dataset.chip);
    if (t.dataset.weergave) {
      this.w[t.dataset.weergave] = !this.w[t.dataset.weergave];
      if (!this.w[t.dataset.weergave]) this._speeltUit(t.dataset.weergave);
      return this._weergaveBewaar();
    }
    if (t.dataset.snelheid) {
      this.w.snelheid = t.dataset.snelheid;
      return this._weergaveBewaar();
    }
    if (t.dataset.alles) {
      for (const k of ["drift", "adem", "vallend", "twinkel", "lichtjes", "draai", "route", "bezoekers", "ontmoetingen", "avonturen", "arcade", "planeten", "fonkel", "einde", "gas"]) this.w[k] = t.dataset.alles === "1";
      if (!this.w.bezoekers) this._speeltUit("bezoekers");
      return this._weergaveBewaar();
    }
    switch (t.dataset.actie) {
      case "soort-ja":
        if (gekozen && this.s.wilSoort?.id === this.s.sel) this._soortWijzig(gekozen, this.s.wilSoort.soort, true);
        break;
      case "soort-nee":
        this.s.wilSoort = null;
        this._zij();
        break;
      case "menu":
        this.dispatchEvent(new Event("hass-toggle-menu", { bubbles: true, composed: true }));
        break;
      case "meer":
        kop.classList.toggle("open", !meerOpen);
        t.setAttribute("aria-expanded", String(!meerOpen));
        break;
      case "lijst": {
        const open = !this.shadowRoot.querySelector(".lavel").classList.contains("open");
        if (open && this._velStand !== "dicht") this._velWeg();
        this._lijst(open);
        break;
      }
      case "laat-zien":
        this._laatZien();
        break;
      case "passend":
        this._passend();
        break;
      case "verbind-met": {
        const van = this.s.sel;
        this.s.sel = null;
        this._teken();
        this._zij();
        if (this.s.proef) this._vel("laag");
        this._kiesDoel(van);
        break;
      }
      case "kies-stop":
        this._kiesDoel(null);
        break;
      case "inst":
        kop.classList.remove("open");
        this.s.inst = !this.s.inst;
        this.s.bevestigHerstel = false;
        this._kop();
        this._zij();
        break;
      case "proef":
        if (this.s.proef) {
          this.s.proef = null;
          this._kop();
          this._teken();
          this._zij();
        } else await this._proef(false);
        break;
      case "spreek":
        await this._proef(true);
        break;
      case "bewaar":
        await this._bewaar();
        break;
      case "verwijder":
        this._verwijder();
        break;
      case "herstel":
        this.s.bevestigHerstel = true;
        this._zij();
        break;
      case "herstel-nee":
        this.s.bevestigHerstel = false;
        this._zij();
        break;
      case "herstel-ja":
        await this._herstel();
        break;
      case "moment-nieuw":
      case "moment-wijzig":
        this.s.mf = this._formulierVoor(t.dataset.actie === "moment-wijzig" ? this.s.moment : null);
        this.s.mfFouten = null;
        this.s.bevestigWeg = this.s.inst = this.s.logboek = this.s.bezoek = false;
        clearInterval(this._logTimer);
        this._kop();
        this._zij();
        this.shadowRoot.querySelector('[data-mf="naam"]')?.focus();
        break;
      case "moment-sluit":
        this.s.mf = null;
        this._zij();
        break;
      case "moment-bewaar":
        await this._momentBewaar();
        break;
      case "moment-weg":
      case "moment-weg-nee":
        this.s.bevestigWeg = t.dataset.actie === "moment-weg";
        this._zij();
        break;
      case "moment-weg-ja":
        await this._momentBewaar(true);
        break;
      case "ent-erbij":
        if (gekozen) {
          gekozen.entiteiten = [...(gekozen.entiteiten || []), { entity_id: "", woord: "" }];
          this._wijzig();
          this._zij();
        }
        break;
      case "als-weg":
        if (gekozen?.regels) {
          delete gekozen.regels.als;
          this._wijzig();
          this._zij();
        }
        break;
      case "eigen-bewaar":
        if (gekozen) {
          const kopie = kloon(gekozen);
          delete kopie.x;
          delete kopie.y;
          kopie.eigen_id = kopie.eigen_id || Math.random().toString(36).slice(2, 9);
          gekozen.eigen_id = kopie.eigen_id;
          const lijst = [...(this.data.eigen || [])];
          const plek = lijst.findIndex((e) => e.eigen_id === kopie.eigen_id);
          if (plek >= 0) lijst[plek] = kopie;
          else lijst.push(kopie);
          await this._eigenBewaren(lijst, `${kopie.naam || "Element"} staat in de lijst Eigen`);
        }
        break;
    }
  }

  // Tijdens typen de proefkaart weghalen zonder het invoerveld te vervangen.
  _naOudeProef() {
    if (!this._oudeProef) return;
    this._oudeProef = false;
    this.shadowRoot.querySelector(".kaart.goud")?.remove();
    this.shadowRoot.querySelector(".podium").classList.remove("proefaan");
    this.shadowRoot.querySelectorAll(".oproute").forEach((el) => el.classList.remove("oproute"));
    this._lijnen();
  }

  _chip(veld) {
    const ta = this.shadowRoot.querySelector('textarea[data-l="tekst"]');
    if (!ta) return;
    const stuk = `{{ ${veld} }}`;
    const [a, b] = [ta.selectionStart ?? ta.value.length, ta.selectionEnd ?? ta.value.length];
    ta.value = ta.value.slice(0, a) + stuk + ta.value.slice(b);
    ta.focus();
    ta.selectionStart = ta.selectionEnd = a + stuk.length;
    ta.dispatchEvent(new Event("input", { bubbles: true }));
  }

  _toets(e) {
    const pad = e.composedPath?.() || [];
    if (pad.some((el) => el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT")) return;
    if (!pad.includes(this)) return;
    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      this._verwijder();
    } else if (e.key === "Escape") {
      this.s.sel = null;
      this.s.lijn = null;
      this._teken();
      this._zij();
    }
  }

  // ------------------------------------------------------------------ met Home Assistant praten

  async _proef(spreken) {
    try {
      const uit = await this._hass.callWS({
        type: "trinity_begroeting/proef",
        moment: this.s.moment,
        persoon: this.s.persoon,
        spreken,
        sterrenbeeld: this._huidig,
        speaker: this.s.proefSpeaker || null,
      });
      if (uit.fouten) return this._melding(uit.fouten.join(" "), true);
      this.s.proef = uit;
      this.s.inst = false;
      this.s.mf = null;
      this._kop();
      this._teken();
      this._zij();
      if (spreken) this._melding(uit.uitkomst || "Uitgesproken");
    } catch (fout) {
      this._melding(`Proef lukte niet: ${fout.message || fout}`, true);
    }
  }

  async _alleSpeakers(id, aan) {
    const lijst = (this.data.alle_speakers || []).filter((x) => x !== id);
    if (aan) lijst.push(id);
    this.data.alle_speakers = lijst;
    try {
      await this._hass.callWS({ type: "trinity_begroeting/alle_speakers", speakers: lijst });
    } catch (fout) {
      this._melding(`De speakers zijn niet bewaard: ${fout.message || fout}`, true);
    }
  }
  async _tabletKiezen(id) {
    try {
      await this._hass.callWS({ type: "trinity_begroeting/tablet", tablet: id });
      this.data.tablet = id;
      this._melding("Wandtablet gekozen. De integratie laadt even opnieuw.");
      this._teken();
    } catch (fout) {
      this._melding(`Tablet kiezen lukte niet: ${fout.message || fout}`, true);
    }
  }

  async _bewaar() {
    if (!this.gewijzigd.size) return this._melding("Er is niets veranderd.");
    const nieuw = {};
    for (const m of this.gewijzigd) nieuw[m] = this.sb[m];
    try {
      const uit = await this._hass.callWS({ type: "trinity_begroeting/bewaar", sterrenbeelden: nieuw });
      if (!uit.bewaard) return this._melding(uit.fouten.join(" "), true);
      for (const m of this.gewijzigd) this.data.aangepast[m] = true;
      this.gewijzigd.clear();
      this._kop();
      this._zij();
      this._melding("Opgeslagen");
    } catch (fout) {
      this._melding(`Opslaan lukte niet: ${fout.message || fout}`, true);
    }
  }

  async _herstel() {
    try {
      const uit = await this._hass.callWS({ type: "trinity_begroeting/herstel", moment: this.s.moment });
      this.sb[this.s.moment] = uit.sterrenbeeld;
      this.data.aangepast[this.s.moment] = false;
      this.gewijzigd.delete(this.s.moment);
      this.s.sel = null;
      this.s.lijn = null;
      this.s.bevestigHerstel = false;
      this.s.proef = null;
      this._kop();
      this._teken();
      this._zij();
      this._melding(`${esc(this._mn(this.s.moment))} is hersteld`);
    } catch (fout) {
      this._melding(`Herstellen lukte niet: ${fout.message || fout}`, true);
    }
  }

  async _weergaveBewaar() {
    this._weergaveKlassen();
    this._zij();
    try {
      this.w = await this._hass.callWS({ type: "trinity_begroeting/weergave", weergave: this.w });
    } catch (fout) {
      this._melding(`Weergave bewaren lukte niet: ${fout.message || fout}`, true);
    }
  }

  // ------------------------------------------------------------------ verwacht bezoek

  async _bezoekVraag(soort, bericht) {
    try {
      const uit = await this._hass.callWS({ type: `trinity_begroeting/${soort}`, ...bericht });
      if (uit.bezoek) this.data.bezoek = uit.bezoek;
      if (this.s.bezoek) {
        this._kop();
        // Wie net aan het typen is, houdt zijn plek.
        if (!this.shadowRoot.activeElement?.closest?.(".logboek") || Object.keys(bericht).length) this._bezoekTeken();
      }
      return uit;
    } catch (fout) {
      this._melding(`Dat lukte niet: ${fout.message || fout}`, true);
      return {};
    }
  }

  _bezoekNieuw() {
    const dag = (n) => new Date(Date.now() + n * 864e5).toLocaleDateString("sv-SE");
    return { naam: "", boodschappen: [""], soort: "dag", datum: dag(1), van_datum: dag(1), tot_datum: dag(8), dagen: [], hele_dag: false, van: "12:00", tot: "15:00", speaker: "tablet", volume: null, herhaal: "dag", melding: false, aan: true };
  }

  _datumTekst(d) {
    return d ? new Date(d + "T12:00").toLocaleDateString(datumtaal(), { weekday: "short", day: "numeric", month: "short" }) : "";
  }

  _bezoekWanneer(b) {
    const tijd = b.hele_dag ? "hele dag" : `${b.van}–${b.tot}`, dagen = b.dagen.length && b.dagen.length < 7 ? b.dagen.join(" ") : "elke dag";
    if (b.soort === "dag") return `${this._datumTekst(b.datum)} · ${tijd}`;
    if (b.soort === "week") return `${dagen} · ${tijd}`;
    return `${this._datumTekst(b.van_datum)} t/m ${this._datumTekst(b.tot_datum)} · ${dagen} · ${tijd}`;
  }

  _bezoekTeken() {
    const B = this.data.bezoek, f = this.s.bz, el = this.shadowRoot.querySelector(".logboek");
    if (!B) {
      el.innerHTML = '<div class="leeg">Herstart Home Assistant om Bezoek te gebruiken.</div>';
      return;
    }
    const stand = (b) => (b.voorbij ? ["voorbij", "uit"] : !b.aan ? ["uit", "uit"] : b.geweest ? ["begroet", "goed"] : b.nu ? ["wordt nu verwacht", "nu"] : ["gepland", "plan"]);
    const lijst = Object.entries(B.bezoeken)
      .sort(([, a], [, b]) => a.voorbij - b.voorbij || b.aan - a.aan || (a.datum || a.van_datum || "").localeCompare(b.datum || b.van_datum || ""))
      .map(([k, b]) => {
        const [tekst, kl] = stand(b);
        return `<button class="gast ${f?.sleutel === k ? "aan" : ""} ${kl}" data-bzactie="open" data-k="${esc(k)}"><span class="letter">${esc(b.naam[0]?.toUpperCase())}</span><span class="wat"><b>${esc(b.naam)}</b><span>${esc(this._bezoekWanneer(b))}</span>${b.laatst ? `<span>Laatst binnen: ${esc(new Date(b.laatst).toLocaleString(datumtaal(), { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))}</span>` : ""}</span><span class="stand">${tekst}</span></button>`;
      })
      .join("");
    const codes = [...new Set([...B.codes, ...(B.code ? [B.code] : [])])];
    const let_ = [
      !B.alarm && "Er is geen alarm ingesteld. Kies het in Settings › Devices & services › Trinity Begroeting › Configure › General.",
      !B.deuren && "Er zijn geen deursensoren ingesteld. Kies ze in Settings › Devices & services › Trinity Begroeting › Configure › Sensors.",
      !B.code && "Kies hieronder eerst de gastencode, anders herkent Trinity het bezoek niet.",
      ...B.waarschuwingen,
    ].filter(Boolean);
    el.innerHTML = `<div class="bezoek">
      <div class="kolom">
        <div class="kaart"><div class="rij" style="justify-content:space-between"><h2>Verwacht bezoek</h2><button class="knop goud" data-bzactie="nieuw">+ Bezoek</button></div>
          ${let_.map((x) => `<div class="let">${esc(x)}</div>`).join("")}
          ${lijst || '<div class="klein">Nog niemand. Verwacht je iemand als jullie er niet zijn, bijvoorbeeld om de hond uit te laten? Dan begroet Trinity die persoonlijk.</div>'}
        </div>
        <div class="kaart"><h2>Zo herkent Trinity bezoek</h2>
          <ol class="stappen"><li>Het is binnen de tijd die je opgeeft.</li><li>Niemand van jullie is thuis.</li><li>Er gaat een deur open.</li><li>Het alarm gaat uit met de gastencode.</li><li>Er is beweging binnen.</li></ol>
          <label class="veld">Gastencode (de naam in Alarmo)${codes.length ? `<select data-bzset="code"><option value="">Kies een code</option>${codes.map((c) => `<option ${c === B.code ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>` : `<input type="text" data-bzset="code" placeholder="gast" value="${esc(B.code)}">`}</label>
          <div class="veld">Beweging in<div class="vinkjes">${B.sensoren.map((x) => `<label class="dag"><input type="checkbox" data-bzset="pir" value="${esc(x.entity_id)}" ${B.pir.includes(x.entity_id) ? "checked" : ""}> ${esc(x.naam)}</label>`).join("") || '<span class="klein">Geen bewegingssensoren gevonden.</span>'}</div></div>
          <label class="veld">Meldingen naar<select data-bzset="telefoon"><option value="">Geen telefoon gekozen</option>${B.telefoons.map((x) => `<option value="${esc(x)}" ${x === B.telefoon ? "selected" : ""}>${esc(x.replace("mobile_app_", "").replaceAll("_", " "))}</option>`).join("")}</select></label>
        </div>
      </div>
      <div class="kolom breed">${f ? this._bezoekForm(f) : ""}</div></div>`;
  }

  _bezoekForm(f) {
    const p = this.s.bzProef, kies = (veld, opties) => `<div class="wissel">${opties.map(([k, n]) => `<button class="${f[veld] === k ? "aan" : ""}" data-bzactie="zet" data-veld2="${veld}" data-w="${k}">${n}</button>`).join("")}</div>`;
    const dagen = `<div class="veld">${f.soort === "periode" ? "Alleen op (niets gekozen = elke dag)" : "Op deze dagen"}<div class="rij">${DAGEN.map((d) => `<label class="dag"><input type="checkbox" data-bz="dagen" value="${d}" ${f.dagen.includes(d) ? "checked" : ""}>${d}</label>`).join("")}</div></div>`;
    return `<div class="kaart"><div class="rij" style="justify-content:space-between"><h2>${f.sleutel ? esc(f.naam || "Bezoek") : "Nieuw bezoek"}</h2><label class="dag"><input type="checkbox" data-bz="aan" ${f.aan ? "checked" : ""}> Aan</label></div>
      ${this.s.bzFouten?.length ? `<div class="fouten">${this.s.bzFouten.map(esc).join("<br>")}</div>` : ""}
      <label class="veld">Wie komt er?<input type="text" maxlength="40" data-bz="naam" placeholder="Kim" value="${esc(f.naam)}"></label>
      <div class="veld">Wat moet Trinity overbrengen?
        ${f.boodschappen.map((b, i) => `<div class="rij" style="flex-wrap:nowrap;align-items:flex-start"><textarea rows="3" data-bz="boodschap" data-i="${i}" placeholder="Kim komt Leila uitlaten. Bedank haar en zeg dat de riem in de gang hangt.">${esc(b)}</textarea>${f.boodschappen.length > 1 ? `<button class="knop rond" data-bzactie="tekst-weg" data-i="${i}" aria-label="Boodschap weghalen">×</button>` : ""}</div>`).join("")}
        <div class="rij"><button class="knop" data-bzactie="tekst-erbij">+ Nog een boodschap</button></div>
        <span class="klein">Trinity vertelt het in eigen woorden. Bij meer boodschappen wisselt ze af. Zet er geen codes in, of hoe lang jullie weg zijn.</span></div>
      <div class="veld">Wanneer?${kies("soort", [["dag", "Eén dag"], ["week", "Vaste dagen"], ["periode", "Periode"]])}</div>
      ${f.soort === "dag" ? `<label class="veld">Dag<input type="date" data-bz="datum" value="${esc(f.datum || "")}"></label>` : ""}
      ${f.soort === "periode" ? `<div class="rij"><label class="veld">Eerste dag<input type="date" data-bz="van_datum" value="${esc(f.van_datum || "")}"></label><label class="veld">Laatste dag<input type="date" data-bz="tot_datum" value="${esc(f.tot_datum || "")}"></label></div>` : ""}
      ${f.soort !== "dag" ? dagen : ""}
      <label class="dag"><input type="checkbox" data-bz="hele_dag" ${f.hele_dag ? "checked" : ""}> Hele dag</label>
      ${f.hele_dag ? "" : `<div class="rij"><label class="veld">Tussen<input type="time" data-bz="van" value="${esc(f.van)}"></label><label class="veld">en<input type="time" data-bz="tot" value="${esc(f.tot)}"></label></div>`}
      <div class="veld">Hoe vaak?${kies("herhaal", [["dag", "Eén keer per dag"], ["elke", "Elk bezoek"]])}<span class="klein">${f.herhaal === "elke" ? "Terugkomen binnen anderhalf uur, bijvoorbeeld van een rondje met de hond, telt niet als nieuw bezoek." : ""}</span></div>
      <label class="veld">Trinity spreekt op<select data-bz="speaker"><option value="tablet" ${f.speaker === "tablet" ? "selected" : ""}>Wandtablet</option><option value="alle" ${f.speaker === "alle" ? "selected" : ""}>Alle speakers</option>${(this.data.speakers || []).map((x) => `<option value="${esc(x.entity_id)}" ${x.entity_id === f.speaker ? "selected" : ""}>${esc(x.naam)}</option>`).join("")}</select></label>
      ${f.speaker === "tablet" ? "" : `<div class="veld"><label class="dag"><input type="checkbox" data-bz="volaan" ${f.volume != null ? "checked" : ""}> Volume aanpassen</label>${f.volume != null ? `<div class="schuif-in"><input type="range" min="0" max="100" data-bz="volume" aria-label="Volume" value="${f.volume}"><output>${f.volume}%</output></div><span class="klein">Daarna gaat het volume terug zoals het was.</span>` : ""}</div>`}
      <label class="dag"><input type="checkbox" data-bz="melding" ${f.melding ? "checked" : ""}> Stuur mij een melding als het bezoek binnen is</label>
      ${f.melding && !this.data.bezoek.telefoon ? '<div class="let">Kies bij <b>Meldingen naar</b> nog een telefoon.</div>' : ""}
      <div class="rij"><button class="knop goud" data-bzactie="bewaar">Bewaren</button><button class="knop" data-bzactie="proef">Proef</button><button class="knop" data-bzactie="sluit">Sluiten</button>
        ${f.sleutel ? (this.s.bzWeg ? '<button class="knop rood" data-bzactie="weg-ja">Ja, weggooien</button><button class="knop" data-bzactie="weg-nee">Toch niet</button>' : '<button class="knop rood" data-bzactie="weg">Weggooien…</button>') : ""}</div>
      </div>
      ${p ? `<div class="kaart goud"><b style="color:#FFE2A0">Proef · ${esc(f.naam)}</b><div class="klein" style="color:#C9A867">Opdracht voor Trinity</div><pre>${esc(p.opdracht)}</pre><div class="klein" style="color:#C9A867">Als Trinity niet antwoordt</div><pre>${esc(p.reserve)}</pre><div class="rij"><button class="knop goud" data-bzactie="spreek">Laat horen</button></div>${p.uitkomst.startsWith("niet uitgesproken (proef)") ? "" : `<div class="klein uitkomst">${esc(p.uitkomst)}</div>`}</div>` : ""}`;
  }

  _bezoekInvoer(t, klaar) {
    const f = this.s.bz;
    if (t.dataset.bzset) {
      if (!klaar) return;
      const veld = t.dataset.bzset;
      const w = veld === "pir" ? [...this.shadowRoot.querySelectorAll('[data-bzset="pir"]:checked')].map((x) => x.value) : t.value.trim();
      this._bezoekVraag("bezoek_instellingen", { [veld]: w }).then((uit) => {
        if (uit.fouten) {
          this._melding(uit.fouten[0], true);
          this._bezoekTeken();
        }
      });
      return;
    }
    if (!f) return;
    const veld = t.dataset.bz;
    if (veld === "boodschap") f.boodschappen[+t.dataset.i] = t.value;
    else if (veld === "dagen") f.dagen = DAGEN.filter((d) => (d === t.value ? t.checked : f.dagen.includes(d)));
    else if (veld === "volaan") f.volume = t.checked ? 40 : null;
    else if (veld === "volume") {
      f.volume = +t.value;
      t.parentElement.querySelector("output").textContent = `${t.value}%`;
    } else f[veld] = t.type === "checkbox" ? t.checked : t.value;
    if (klaar && ["hele_dag", "speaker", "volaan", "melding"].includes(veld)) this._bezoekTeken();
  }

  async _bezoekKlik(t) {
    const S = this.s, f = S.bz, wat = t.dataset.bzactie;
    if (wat === "nieuw") S.bz = this._bezoekNieuw();
    else if (wat === "open") S.bz = { ...this._bezoekNieuw(), ...kloon(this.data.bezoek.bezoeken[t.dataset.k]), sleutel: t.dataset.k };
    else if (wat === "zet") f[t.dataset.veld2] = t.dataset.w;
    else if (wat === "tekst-erbij") f.boodschappen.push("");
    else if (wat === "tekst-weg") f.boodschappen.splice(+t.dataset.i, 1);
    else if (wat === "sluit") S.bz = null;
    else if (wat === "weg" || wat === "weg-nee") S.bzWeg = wat === "weg";
    else if (wat === "weg-ja") {
      await this._bezoekVraag("bezoek", { sleutel: f.sleutel, weg: true });
      S.bz = null;
      this._melding("Bezoek weggegooid");
    } else if (wat === "proef" || wat === "spreek") {
      if (wat === "spreek") this._melding("Trinity bedenkt wat ze zegt…");
      const uit = await this._bezoekVraag("bezoek_proef", { bezoek: f, spreken: wat === "spreek" });
      S.bzFouten = uit.fouten || null;
      S.bzProef = uit.opdracht ? uit : null;
      return this._bezoekTeken();
    } else if (wat === "bewaar") {
      const uit = await this._bezoekVraag("bezoek", { sleutel: f.sleutel || null, bezoek: f });
      S.bzFouten = uit.fouten || null;
      if (uit.bewaard) {
        f.sleutel = uit.sleutel;
        this._melding("Bezoek bewaard");
      }
      return this._bezoekTeken();
    }
    if (["nieuw", "open", "sluit", "weg-ja"].includes(wat)) S.bzFouten = S.bzProef = S.bzWeg = null;
    this._bezoekTeken();
    if (this._tel && ["nieuw", "open"].includes(wat)) this.shadowRoot.querySelector(".kolom.breed")?.scrollIntoView({ behavior: "smooth" });
  }

  // ------------------------------------------------------------------ logboek

  async _logboekLaad(stil = false) {
    const vandaag = new Date().toLocaleDateString("sv-SE");
    if (this.s.logDag === undefined) this.s.logDag = vandaag;
    try {
      this.log = await this._hass.callWS({
        type: "trinity_begroeting/logboek",
        dag: this.s.logDag || null,
        persoon: this.s.logPersoon || null,
      });
      if (!this.s.bezoek) this._logboekTeken(vandaag);
    } catch (fout) {
      if (!stil) this._melding(`Logboek laden lukte niet: ${fout.message || fout}`, true);
    }
  }

  _logboekTeken(vandaag) {
    const el = this.shadowRoot.querySelector(".logboek");
    const log = this.log;
    const dagen = [...new Set([vandaag, ...log.dagen])].sort().reverse();
    const dagNaam = (d) => (d === vandaag ? "Vandaag" : new Date(d + "T12:00").toLocaleDateString(datumtaal(), { weekday: "long", day: "numeric", month: "long" }));
    const personen = [...new Set([...this.data.personen.map((p) => p.naam), ...Object.values(this.data.bezoek?.bezoeken || {}).map((b) => b.naam)])];
    const wacht = log.kop.wacht_nu || [];
    const regels = log.regels
      .map((r) => {
        const wie = [r.persoon, r.moment].filter(Boolean).join(" · ");
        const ent = r.entity ? `${r.entity}${"van" in r ? ` ${r.van} → ${r.naar}` : ""}` : "";
        const tijd = this.s.logDag ? r.t.slice(11, 19) : `${r.t.slice(5, 10)} ${r.t.slice(11, 16)}`;
        return `<div class="regel ${esc(r.soort)}"><span class="tijd">${esc(tijd)}</span><span class="stip ${esc(r.soort)}" title="${esc(r.soort)}"></span><span class="tekst">${wie ? `<span class="wie">${esc(wie)}</span>` : ""}${esc(r.tekst)}</span>${ent ? `<span class="ent">${esc(ent)}</span>` : ""}</div>`;
      })
      .join("");
    el.innerHTML = `
      <div class="logbalk">
        <select data-logveld="logDag" aria-label="Dag">${dagen.map((d) => `<option value="${d}" ${d === this.s.logDag ? "selected" : ""}>${esc(dagNaam(d))}</option>`).join("")}<option value="" ${!this.s.logDag ? "selected" : ""}>Alle dagen</option></select>
        <select data-logveld="logPersoon" aria-label="Persoon"><option value="">Iedereen</option>${personen.map((n) => `<option ${n === this.s.logPersoon ? "selected" : ""}>${esc(n)}</option>`).join("")}</select>
        <button class="knop" data-actie="log-vernieuw">Vernieuw</button>
        <button class="knop goud" data-actie="log-kopieer">Kopieer</button>
        <div class="ruimte"></div>
        <div class="legenda"><span><i class="stip begroet"></i>begroet</span><span><i class="stip wacht"></i>wacht</span><span><i class="stip overgeslagen"></i>overgeslagen</span><span><i class="stip fout"></i>fout</span><span><i class="stip gebeurtenis"></i>gebeurtenis</span></div>
      </div>
      ${wacht.length ? `<div class="wachtnu">Wacht nu: ${wacht.map((w) => `<b>${esc(w.naam)}</b> · ${esc(w.wat)}`).join(" &nbsp; ")}</div>` : ""}
      ${log.kop.begroetingen_aan ? "" : '<div class="wachtnu" style="background:#3A1520;border-color:#7A2E3A;color:#FFB3BF">De begroetingen staan uit (schakelaar Begroetingen).</div>'}
      <div class="regels">${regels || '<div class="leeg">Nog niets gebeurd op deze dag.</div>'}</div>`;
  }

  async _kopieer() {
    const tekst = this.log?.tekst;
    if (!tekst) return;
    let gelukt = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(tekst);
        gelukt = true;
      }
    } catch (_) {}
    if (!gelukt) {
      const ta = document.createElement("textarea");
      ta.value = tekst;
      ta.style.cssText = "position:fixed;left:-9999px;top:0";
      this.shadowRoot.appendChild(ta);
      ta.select();
      try {
        gelukt = document.execCommand("copy");
      } catch (_) {}
      ta.remove();
    }
    this._melding(gelukt ? "Gekopieerd. Plak het in het gesprek met Claude." : "Kopiëren lukte niet in deze browser.", !gelukt);
  }

  _melding(tekst, fout = false) {
    this.shadowRoot.querySelector(".melding")?.remove();
    const el = document.createElement("div");
    el.className = `melding ${fout ? "fout" : ""}`;
    el.textContent = tekst;
    this.shadowRoot.querySelector(".app").appendChild(el);
    clearTimeout(this._meldingTimer);
    this._meldingTimer = setTimeout(() => el.remove(), fout ? 7000 : 2500);
  }
}

if (!customElements.get("trinity-sterrenhemel")) customElements.define("trinity-sterrenhemel", TrinitySterrenhemel);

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

// Het sterrenstelsel van Trinity, zoals op de tablet: twee armen en een warme kern.
function stelsel() {
  let a = 7;
  const rnd = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const g = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
  const R = 74;
  const kl = ["255,238,214", "255,198,146", "244,152,188", "186,164,255", "176,204,255", "112,162,255", "150,222,255", "255,118,196"];
  let html = "";
  for (let i = 0; i < 260; i++) {
    const kern = i < 52;
    let rr, hh;
    if (kern) {
      rr = R * 0.2 * Math.pow(rnd(), 0.8);
      hh = rnd() * 2 * Math.PI;
    } else {
      rr = R * (0.1 + 0.9 * Math.pow(rnd(), 0.9));
      hh = (i % 2) * Math.PI + rr * (330 / R) * 0.0205 + g() * 0.42 * (1 - (0.45 * rr) / R);
      rr += g() * 2.2;
    }
    const f = rr / R, q = rnd();
    const b = !kern && q < 0.045 ? 7 : f < 0.12 ? (q < 0.6 ? 0 : 1) : f < 0.3 ? (q < 0.5 ? 1 : 2) : f < 0.55 ? (q < 0.35 ? 2 : q < 0.7 ? 3 : 4) : q < 0.45 ? 4 : q < 0.8 ? 5 : 6;
    const m = rnd();
    const s = m < 0.12 ? 2.4 : m < 0.5 ? 1.7 : 1.2;
    const x = 80 + rr * Math.cos(hh), y = 80 + rr * Math.sin(hh);
    const al = (0.5 + 0.5 * rnd()).toFixed(2);
    const gloed = s > 2 ? `;box-shadow:0 0 4px 1px rgba(${kl[b]},.6)` : "";
    html += `<i style="left:${(x - s / 2).toFixed(1)}px;top:${(y - s / 2).toFixed(1)}px;width:${s}px;height:${s}px;background:rgba(${kl[b]},${al})${gloed}"></i>`;
  }
  return html;
}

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
const veiligId = (t) => String(t).replace(/[^A-Za-z0-9_-]/g, "_");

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

function svgPlaneet(uid, l) {
  const k = kleurPlaneet(l), v = vormPlaneet(l);
  const g = `pg-${uid}`, s = `ps-${uid}`, c = `pc-${uid}`;
  const golf = (y, d, kl) => `<path d="M-32 ${y} q7.5 -${d} 15 0 t15 0 t15 0 t15 0 t15 0 t15 0 t15 0 t15 0" stroke="${kl}" stroke-width="3.2" fill="none"/>`;
  let achter = "", binnen = "", voor = "";
  if (v === "banden") {
    binnen = `<g class="schuif">${golf(17, 2.5, "rgba(255,255,255,.28)")}${golf(24, 2, "rgba(0,20,60,.28)")}${golf(31, 3, "rgba(255,255,255,.22)")}${golf(38, 2, "rgba(0,20,60,.25)")}</g><ellipse cx="33" cy="33" rx="4.2" ry="2.4" fill="rgba(255,255,255,.55)"/>`;
  } else if (v === "ring") {
    const ring = (boog) => `<path d="M1 28 A27 7.5 0 0 ${boog} 55 28" fill="none" stroke="rgba(${k[3]},.75)" stroke-width="2.6"/><path d="M5 28 A23 6 0 0 ${boog} 51 28" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="1"/>`;
    achter = `<g class="kantel">${ring(1)}</g>`;
    voor = `<g class="kantel">${ring(0)}</g>`;
    binnen = `<g class="schuif">${golf(22, 1.5, "rgba(255,255,255,.18)")}${golf(34, 1.5, "rgba(0,0,0,.15)")}</g>`;
  } else if (v === "maantje" || v === "maantjes") {
    voor = `<g class="baan" style="animation-duration:9s"><circle cx="55" cy="28" r="3.6" fill="#E8EEF8"/><circle cx="54" cy="27" r="1" fill="#B9C4D8"/></g>`;
    if (v === "maantjes") voor += `<g class="baan" style="animation-duration:15s;animation-direction:reverse"><circle cx="28" cy="-1" r="2.6" fill="#F6E7C8"/></g>`;
    binnen = `<g class="schuif">${golf(25, 2, "rgba(255,255,255,.16)")}</g>`;
  } else if (v === "wolken") {
    binnen = `<g class="schuif-l"><path d="M6 22 q6 -6 12 -2 t10 4 q-4 8 -12 6 t-10 -8z M24 34 q8 -4 14 2 t6 8 q-10 4 -16 0z M44 22 q6 -6 12 -2 t10 4 q-4 8 -12 6 t-10 -8z M62 34 q8 -4 14 2 t6 8 q-10 4 -16 0z" fill="rgba(20,70,20,.45)"/></g><g class="schuif">${golf(19, 3, "rgba(255,255,255,.55)")}${golf(36, 2.5, "rgba(255,255,255,.4)")}</g>`;
  } else if (v === "kraters") {
    const krater = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="rgba(0,0,0,.22)"/><circle cx="${x - r * 0.25}" cy="${y - r * 0.25}" r="${r * 0.7}" fill="rgba(255,255,255,.08)"/>`;
    const set = (dx) => krater(16 + dx, 22, 4) + krater(30 + dx, 34, 5.5) + krater(36 + dx, 18, 2.8) + krater(22 + dx, 40, 2.4) + krater(44 + dx, 30, 3);
    binnen = `<g class="schuif-l">${set(0)}${set(38)}</g>`;
  } else if (v === "stippen") {
    const stippen = Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * Math.PI * 2;
      return `<circle cx="${(28 + 25 * Math.cos(a)).toFixed(1)}" cy="${(28 + 25 * Math.sin(a)).toFixed(1)}" r="${i % 3 ? 1.3 : 2}" fill="rgba(${k[3]},.9)"/>`;
    }).join("");
    voor = `<g class="baan" style="animation-duration:24s">${stippen}</g>`;
    binnen = `<g class="schuif">${golf(28, 2, "rgba(255,255,255,.2)")}</g>`;
  }
  return `<svg class="pl" width="56" height="56" viewBox="0 0 56 56" aria-hidden="true">
    <defs>
      <radialGradient id="${g}" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="${k[0]}"/><stop offset=".52" stop-color="${k[1]}"/><stop offset=".95" stop-color="${k[2]}"/></radialGradient>
      <radialGradient id="${s}" cx="30%" cy="28%" r="80%"><stop offset=".55" stop-color="rgba(0,0,0,0)"/><stop offset="1" stop-color="rgba(0,0,10,.55)"/></radialGradient>
      <clipPath id="${c}"><circle cx="28" cy="28" r="19"/></clipPath>
    </defs>
    <circle cx="28" cy="28" r="25" fill="rgba(${k[3]},.10)"/>
    ${achter}
    <circle cx="28" cy="28" r="19" fill="url(#${g})"/>
    <g clip-path="url(#${c})">${binnen}</g>
    <circle cx="28" cy="28" r="19" fill="url(#${s})"/>
    ${voor}
  </svg>`;
}

function svgSter(uid, l) {
  const v = vormSter(l), [kern, gloed] = kleurSter(l);
  const schijn = `filter:drop-shadow(0 0 4px rgba(${gloed},.95)) drop-shadow(0 0 12px rgba(${gloed},.45))`;
  if (v === "straal") {
    return `<svg class="st straal" width="48" height="48" viewBox="-24 -24 48 48" style="${schijn}" aria-hidden="true">
      <g class="stralen"><path d="M0-23 L1.3-1.3 L23 0 L1.3 1.3 L0 23 L-1.3 1.3 L-23 0 L-1.3-1.3Z" fill="${kern}"/><path d="M-11-11 L0.9-0.9 L11 11 L-0.9 0.9Z M11-11 L0.9 0.9 L-11 11 L-0.9-0.9Z" fill="${kern}" opacity=".75"/></g>
      <circle r="5.2" fill="#fff"/><circle r="8" fill="rgba(${gloed},.25)"/></svg>`;
  }
  if (v === "pulsar") {
    return `<svg class="st pulsar" width="44" height="44" viewBox="-22 -22 44 44" style="${schijn}" aria-hidden="true">
      <g class="stralen"><path d="M0-21 L2.2 0 L0 21 L-2.2 0Z" fill="rgba(${gloed},.75)"/></g>
      <circle class="golf" r="7" fill="none" stroke="rgba(${gloed},.8)" stroke-width="1.2"/>
      <circle r="4" fill="#fff"/></svg>`;
  }
  if (v === "komeet") {
    return `<svg class="st komeet" width="56" height="32" viewBox="-40 -16 56 32" style="${schijn}" aria-hidden="true">
      <defs><linearGradient id="kg-${uid}" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="rgba(${gloed},.9)"/><stop offset="1" stop-color="rgba(${gloed},0)"/></linearGradient></defs>
      <path class="staart" d="M6 -3.5 Q-14 -8 -38 -13 Q-16 -2 6 3.5Z" fill="url(#kg-${uid})"/>
      <circle cx="8" r="4.6" fill="${kern}"/><circle cx="8" r="2.4" fill="#fff"/></svg>`;
  }
  if (v === "hoop") {
    const punten = [[0, 0, 2.6], [-8, -5, 1.8], [7, -6, 2], [-5, 7, 1.7], [8, 5, 1.9], [1, -11, 1.4], [-11, 2, 1.3]];
    return `<svg class="st hoop" width="36" height="36" viewBox="-18 -18 36 36" style="${schijn}" aria-hidden="true">
      ${punten.map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${i ? kern : "#fff"}" style="animation-delay:${(i * 0.37).toFixed(2)}s"/>`).join("")}</svg>`;
  }
  return `<svg class="st fonkel" width="32" height="32" viewBox="-16 -16 32 32" style="${schijn}" aria-hidden="true">
    <g class="stralen"><path d="M0-14 L1.1-1.1 L14 0 L1.1 1.1 L0 14 L-1.1 1.1 L-14 0 L-1.1-1.1Z" fill="${kern}"/></g>
    <circle r="3.4" fill="#fff"/></svg>`;
}

function svgEinde(uid, l) {
  if (l.vorm === "supernova") {
    const spaken = Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2, r = i % 2 ? 15 : 24;
      return `<line x1="0" y1="0" x2="${(r * Math.cos(a)).toFixed(1)}" y2="${(r * Math.sin(a)).toFixed(1)}" stroke="rgba(255,235,200,.8)" stroke-width="${i % 2 ? 0.8 : 1.2}"/>`;
    }).join("");
    return `<svg class="ei supernova" width="64" height="64" viewBox="-32 -32 64 64" aria-hidden="true">
      <defs><radialGradient id="sn-${uid}"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".25" stop-color="#FFE6B0"/><stop offset=".6" stop-color="rgba(255,120,80,.35)"/><stop offset="1" stop-color="rgba(160,80,255,0)"/></radialGradient></defs>
      <circle r="28" fill="url(#sn-${uid})"/>
      <g class="spaken">${spaken}</g>
      <circle class="golf" r="10" fill="none" stroke="#FFD27A" stroke-width="1.4"/>
      <circle class="golf" r="10" fill="none" stroke="#FF9AC8" stroke-width="1" style="animation-delay:1.3s"/>
      <circle r="6" fill="#fff"/></svg>`;
  }
  const boog = (b) => `<path d="M-31 0 A31 9 0 0 ${b} 31 0" fill="none" stroke="url(#zg-${uid})" stroke-width="${b ? 5 : 6}"/>`;
  return `<svg class="ei zwart_gat" width="76" height="52" viewBox="-38 -26 76 52" aria-hidden="true">
    <defs><linearGradient id="zg-${uid}" x1="0" x2="1"><stop offset="0" stop-color="#8B4BE0"/><stop offset=".45" stop-color="#FF8A4C"/><stop offset=".6" stop-color="#FFD9A0"/><stop offset="1" stop-color="#8B4BE0"/></linearGradient>
      <radialGradient id="zh-${uid}"><stop offset=".3" stop-color="rgba(255,170,90,.35)"/><stop offset="1" stop-color="rgba(255,170,90,0)"/></radialGradient></defs>
    <ellipse rx="36" ry="18" fill="url(#zh-${uid})"/>
    <g transform="rotate(-14)">
      ${boog(1)}
      <circle r="10.5" fill="#000" stroke="#FFD9A0" stroke-width="1.3"/>
      ${boog(0)}
      <ellipse class="wervel" rx="31" ry="9" fill="none" stroke="rgba(255,244,220,.75)" stroke-width="1.1" stroke-dasharray="3 9"/>
    </g></svg>`;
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

const klem = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const fase = (t, a, b) => klem((t - a) / (b - a));
const glad = (x) => x * x * (3 - 2 * x);
const tussen = (a, b, f) => a + (b - a) * f;
// Een hoek tussen -180 en 180 graden: zo komt iets dat tolde langs de kortste weg weer recht.
const rechtom = (h) => Math.atan2(Math.sin(h), Math.cos(h));

// ---- hoekige schepen: een paar vlakken, echt in 3D gedraaid, elk vlak een eigen tint
function lichaam3d() {
  const punten = [], vlakken = [];
  return {
    punten,
    vlakken,
    vlak(kleur, ...ps) {
      const i = ps.map((p) => punten.push(p) - 1);
      vlakken.push([kleur, i]);
    },
    doos(kleur, x, y, z, b, h, d) {
      const p = (i, j, k) => [x + (i * b) / 2, y + (j * h) / 2, z + (k * d) / 2];
      for (const [u, v, w] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]])
        for (const s of [-1, 1]) {
          const hoek = (a, c) => {
            const q = [0, 0, 0];
            q[u] = s;
            q[v] = a * s;
            q[w] = c;
            return p(...q);
          };
          this.vlak(kleur, hoek(-1, -1), hoek(1, -1), hoek(1, 1), hoek(-1, 1));
        }
    },
  };
}

const KOMEETJAGER = (() => {
  const m = lichaam3d();
  const ring = (x, r, n, draai = 0) => Array.from({ length: n }, (_, i) => [x, r * Math.cos(((i + draai) / n) * 2 * Math.PI), r * Math.sin(((i + draai) / n) * 2 * Math.PI)]);
  const voor = ring(4, 8, 6), achter = ring(-9, 5.5, 6);
  const tint = [[40, 190, 190], [70, 215, 205], [30, 165, 175]];
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    m.vlak(tint[i % 3], [15, 0, 0], voor[i], voor[j]);
    m.vlak(tint[(i + 1) % 3], voor[i], achter[i], achter[j], voor[j]);
  }
  m.vlak([255, 190, 110], ...achter.slice().reverse());
  // De hoepel: acht losse stukken, twee ervan zijn motoren.
  const bu = ring(-1, 17, 8, 0.5), bi = ring(-1, 13.5, 8, 0.5), au = ring(-6, 17, 8, 0.5), ai = ring(-6, 13.5, 8, 0.5);
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8, k = i % 4 === 1 ? [255, 140, 50] : i % 2 ? [55, 120, 140] : [75, 150, 165];
    m.vlak(k, bi[i], bu[i], bu[j], bi[j]);
    m.vlak(k, au[i], ai[i], ai[j], au[j]);
    m.vlak(k, bu[i], au[i], au[j], bu[j]);
    m.vlak(k, ai[i], bi[i], bi[j], ai[j]);
  }
  return m;
})();

// De Nachtvlinder: een slanke romp met vier uitklapbare zonnezeilen. `open` gaat van 0 (dicht) tot 1.
function nachtvlinder(open) {
  const m = lichaam3d();
  const snede = (x, r, p = 0.75) => Array.from({ length: 6 }, (_, i) => [x, r * p * Math.cos((i / 6) * 2 * Math.PI), r * Math.sin((i / 6) * 2 * Math.PI)]);
  const delen = [[30, 5], [14, 9], [-18, 8], [-36, 4]].map(([x, r]) => snede(x, r));
  const paars = [[92, 66, 150], [70, 48, 122], [112, 84, 172]], raam = [255, 226, 150];
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    m.vlak([200, 206, 224], [48, 0, 0], delen[0][i], delen[0][j]);
    delen.slice(1).forEach((b, k) => m.vlak(k === 2 ? [175, 182, 205] : paars[(i + k) % 3], delen[k][i], b[i], b[j], delen[k][j]));
  }
  m.vlak([140, 220, 255], ...delen[3]);
  // Lichtgevende raampjes op de flanken.
  for (const z of [-1, 1]) for (let i = 0; i < 4; i++) m.doos(raam, 8 - i * 7, -1.5, z * 8.6, 3.4, 2, 1);
  // Zeilen: ingeklapt liggen ze langs de romp naar achteren, open staan ze schuin als vleugels.
  const o = 0.25 + open * 0.95;
  for (const op of [-1, 1]) for (const z of [-1, 1]) {
    const punt = (x, l) => [x - l * (1 - open) * 0.7, op * l * Math.sin(o) * 0.95, z * (6 + l * Math.cos(o) * 0.8)];
    const [a, b] = op < 0 ? [6, -10] : [-12, -26], l = op < 0 ? 44 : 32;
    m.vlak([150, 105, 215], punt(a, 0), punt(a - 4, l), punt((a + b) / 2 - 6, l * 0.62), punt((a + b) / 2, 0));
    m.vlak([196, 200, 224], punt((a + b) / 2, 0), punt((a + b) / 2 - 6, l * 0.62), punt(b - 14, l * 0.8), punt(b, 0));
  }
  return m;
}

function teken3d(c, m, rol, stamp, gier) {
  // In stapjes draaien, zoals toen een beeldje per keer.
  const stap = (h) => Math.round(h / 0.09) * 0.09;
  const [cr, sr, cp, sp, cy, sy] = [rol, stamp, gier].flatMap((h) => [Math.cos(stap(h)), Math.sin(stap(h))]);
  const P = m.punten.map(([x, y, z]) => {
    let y1 = y * cr - z * sr, z1 = y * sr + z * cr;
    const x2 = x * cy + z1 * sy, z2 = -x * sy + z1 * cy;
    const y3 = y1 * cp - z2 * sp, z3 = y1 * sp + z2 * cp;
    return [x2, y3, z3];
  });
  const klaar = [];
  for (const [kl, idx] of m.vlakken) {
    const [a, b, d] = idx.map((i) => P[i]);
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1;
    // De normaal altijd naar de kijker; op diepte sorteren doet de rest.
    const s = (n[2] < 0 ? -1 : 1) / l;
    n = n.map((q) => q * s);
    const licht = 0.42 + 0.75 * Math.max(0, -0.35 * n[0] * -1 - 0.7 * n[1] + 0.55 * n[2]);
    klaar.push([idx.reduce((t, i) => t + P[i][2], 0) / idx.length, `rgb(${kl.map((q) => Math.min(255, Math.round(q * licht))).join(",")})`, idx]);
  }
  klaar.sort((p, q) => p[0] - q[0]);
  for (const [, kl, idx] of klaar) {
    c.fillStyle = c.strokeStyle = kl;
    c.lineWidth = 0.5;
    c.beginPath();
    idx.forEach((i, k) => c[k ? "lineTo" : "moveTo"](P[i][0], P[i][1]));
    c.closePath();
    c.fill();
    c.stroke();
  }
}

// ---- tekeningen: neus naar rechts, midden op (0, 0)
const veeg = (c, kl, d) => {
  c.fillStyle = kl;
  c.fill(new Path2D(d));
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
const TEKEN = {
  satelliet(c, t) {
    for (const x of [-25, 9]) {
      c.fillStyle = "#2F6FD0";
      c.fillRect(x, -5, 16, 10);
      streep(c, "#9CC4F5", 0.8, [x, -5], [x + 16, -5], [x + 16, 5], [x, 5], [x, -5]);
      streep(c, "#9CC4F5", 0.6, [x + 5.3, -5], [x + 5.3, 5]);
      streep(c, "#9CC4F5", 0.6, [x + 10.6, -5], [x + 10.6, 5]);
    }
    streep(c, "#CFE3FF", 1.2, [-9, 0], [9, 0]);
    c.fillStyle = "#DCEBFF";
    c.fillRect(-5, -7, 10, 14);
    streep(c, "#DCEBFF", 1, [0, -7], [0, -12]);
    rond(c, t % 1.2 < 0.5 ? "#FF6B6B" : "#5A2A35", 0, -13, 1.8);
  },
  shuttle(c, t) {
    const v = 7 + 3 * Math.sin(t * 40);
    veeg(c, "rgba(255,150,60,.75)", `M-31 -5 L${-34 - v} -1 L-31 4Z`);
    veeg(c, "#FFE9B0", `M-31 -3 L${-32 - v / 2} -1 L-31 2Z`);
    // Staartvin bovenop, laadruim, neus, zwarte buik en vleugel opzij.
    veeg(c, "#E3E8F1", "M-30 -7 L-37 -25 L-28 -25 L-13 -7Z");
    veeg(c, "#2A3350", "M-37 -25 L-28 -25 L-26.4 -23 L-36.2 -23Z");
    veeg(c, "#F5F7FB", "M-32 -8 Q-31 -9 -28 -9 L14 -9 Q26 -8.5 34 -1 Q36 2 32 4 L-31 5Z");
    veeg(c, "#C9D0DE", "M-30 -9 L-20 -9 L-24 -4 L-32 -4Z");
    veeg(c, "#20273D", "M-32 3 L33 1.5 Q35 4 29 6 L-28 7Z");
    veeg(c, "#20273D", "M36 1.5 Q35 -1.5 31 -3.4 Q30 0 32 4Z");
    veeg(c, "#D5DBE7", "M6 0 L-10 0 L-29 5 L-33 11 L-14 10Z");
    veeg(c, "#20273D", "M-29 5 L-33 11 L-14 10 L-15 8.8 L-30 9Z");
    veeg(c, "#26324F", "M20 -7 L26 -4.6 L24 -3 L18.6 -4.8Z");
    streep(c, "#B9C2D3", 0.7, [-17, -6.5], [14, -6.5]);
    for (const x of [-6, 0, 6]) rond(c, "#26324F", x, -3.6, 0.9);
  },
  ufo(c, t, a = {}) {
    if (a.straal) {
      const g = c.createLinearGradient(0, 6, 0, a.straal);
      g.addColorStop(0, "rgba(170,255,200,.45)");
      g.addColorStop(1, "rgba(170,255,200,0)");
      veeg(c, g, `M-8 5 L8 5 L26 ${a.straal} L-26 ${a.straal}Z`);
    }
    // Wie zit erin: de alien, de astronaut of allebei.
    const wie = a.wie || "alien", opzij = wie === "beide" ? 4 : 0;
    if (wie !== "astronaut") {
      rond(c, "#5FBF7A", -opzij, -7, 4, 5);
      rond(c, "#10202A", -1.6 - opzij, -8, 1, 1.5);
      rond(c, "#10202A", 1.8 - opzij, -8, 1, 1.5);
    }
    if (wie !== "alien") {
      if (a.zwaai) streep(c, "#F2F5FA", 1.8, [opzij + 3, -5], [opzij + 5 + Math.sin(t * 9), -11]);
      rond(c, "#F2F5FA", opzij, -8, 4.2, 4.4);
      rond(c, "#22315A", opzij + 1, -8, 2.9, 2.6);
    }
    rond(c, "rgba(170,230,255,.4)", 0, -6, 10, 9);
    rond(c, "#8C98B2", 0, 2, 25, 7);
    rond(c, "#C9D2E3", 0, 0, 25, 5.4);
    ["#FFD27A", "#7FE0C4", "#FF8AC8", "#8FD3FF"].forEach((k, i) => rond(c, Math.floor(t * 5) % 4 === i ? "#fff" : k, -16 + i * 10.6, 3.4 - Math.abs(i - 1.5) * 0.7, 1.7));
  },
  astronaut(c, t, a = {}) {
    const kabel = a.kabel ?? 30;
    if (kabel) {
      c.strokeStyle = "#FFB25C";
      c.lineWidth = 1.3;
      c.beginPath();
      c.moveTo(-6, 3);
      for (let i = 1; i <= 10; i++) c.lineTo(-6 - (i / 10) * kabel, 3 + Math.sin(i * 0.9 - t * 3) * i * 0.8);
      c.stroke();
    }
    // zwaai en nood lopen van 0 tot 1, zodat de armen meebewegen in plaats van te verspringen.
    const zw = +(a.zwaai || 0), nd = +(a.nood || 0), z = tussen(Math.sin(t * 1.3) * 2, Math.sin(t * 9) * 5, zw);
    streep(c, "#D8DEEA", 5, [-2, 8], [-5, 15 + Math.sin(t) * 1.5]);
    streep(c, "#D8DEEA", 5, [3, 8], [6, 15 - Math.sin(t) * 1.5]);
    c.fillStyle = "#A9B4C8";
    c.fillRect(-9.5, -5, 7, 13);
    rond(c, "#F2F5FA", 0, 2, 7, 8.5);
    streep(c, "#F2F5FA", 4.4, [-5, -1], [-11 + z * 0.4 * nd, tussen(5, -10, nd)]);
    streep(c, "#F2F5FA", 4.4, [5, -1], [tussen(12, 11 + z * 0.4, zw), tussen(3 + z, -10, zw)]);
    c.fillStyle = "#E0574F";
    c.fillRect(-2.5, 1, 6, 3.4);
    rond(c, "#F2F5FA", 1, -10, 7.4);
    rond(c, "#22315A", 3, -10, 5, 4.6);
    rond(c, "rgba(255,255,255,.8)", 5, -12, 1.4, 1);
    if (nd > 0.5) {
      if (t % 0.6 < 0.3) rond(c, "rgba(255,70,80,.35)", -1, -18, 6);
      rond(c, t % 0.6 < 0.3 ? "#FF4B5A" : "#6E2A35", -1, -18, 2);
    }
  },
  scooter(c, t, a = {}) {
    // boos: 0 = vriendelijk groen, 1 = vijandig rood, ertussenin verkleurt hij.
    const b = a.boos || 0, meng = (p, q) => `rgb(${p.map((x, i) => Math.round(tussen(x, q[i], b))).join(",")})`;
    const lijf = meng([88, 179, 104], [196, 44, 58]), kop = meng([108, 203, 124], [232, 70, 82]), wagen = meng([230, 103, 168], [74, 62, 92]);
    for (let i = 0; i < 3; i++) rond(c, `rgba(150,255,170,${0.5 - i * 0.15})`, -21 - i * 6 - ((t * 20) % 6), 8, 2.6 - i * 0.6);
    veeg(c, wagen, "M-18 5 Q-14 0 -4 3 L10 3 Q14 -2 17 -4 L19 -2 Q16 8 10 11 L-14 11Z");
    streep(c, "#7A3D66", 1.8, [15, -2], [11, -9]);
    rond(c, "#C7D4EA", -11, 13, 4, 2.4);
    rond(c, "#C7D4EA", 9, 13, 4, 2.4);
    rond(c, lijf, -3, -3, 5.5, 7);
    streep(c, lijf, 2.6, [0, -5], a.zwaai ? [6, -15 + Math.sin(t * 9) * 3] : [10, -8]);
    rond(c, kop, -2, -14, 8.5, 6.5);
    for (const [i, x] of [-6.5, -1.5, 3.5].entries()) {
      streep(c, kop, 1.4, [x, -18], [x * 1.25, -23 - (i === 1 ? 2 : 0)]);
      rond(c, "#fff", x * 1.25, -24 - (i === 1 ? 2 : 0), 2.5);
      if (t % 3.1 > 0.14) rond(c, "#10202A", x * 1.25 + 0.8, -24 - (i === 1 ? 2 : 0), 1.1);
    }
    if (b > 0.5) {
      // Boze wenkbrauwen, en een grijns als hij lacht.
      streep(c, "#4A0F18", 1.6, [-7, -17.5], [-2.6, -15.4]);
      streep(c, "#4A0F18", 1.6, [4, -17.5], [-0.4, -15.4]);
      if (a.lacht) veeg(c, "#4A0F18", "M-5.5 -13 L3 -13 Q-1 -7.6 -5.5 -13Z");
      else streep(c, "#4A0F18", 1.2, [-5, -10.6], [-1.5, -12], [2.5, -10.6]);
    } else streep(c, "#24603A", 1.2, [-5.5, -12.4], [-3, -10.8], [0, -10.8], [2.8, -12.4]);
  },
  inktvis(c, t) {
    for (let i = 0; i < 5; i++) {
      const x = -8 + i * 4;
      streep(c, "#8A5BD6", 2.6, [x, 5], [x + Math.sin(t * 4 + i) * 2, 10], [x + Math.sin(t * 4 + i + 1) * 3.4, 15]);
    }
    rond(c, "#A578EE", 0, -2, 10, 10);
    rond(c, "#fff", -3, -3, 3, 3.6);
    rond(c, "#fff", 4, -3, 3, 3.6);
    rond(c, "#2B1450", -2, -2.6, 1.5);
    rond(c, "#2B1450", 5, -2.6, 1.5);
    streep(c, "#2B1450", 1.1, [-1.6, 2.4], [0.2, 4], [2, 4], [3.6, 2.4]);
    rond(c, "rgba(160,225,255,.16)", 0, 2, 20, 20);
    c.strokeStyle = "rgba(190,235,255,.75)";
    c.lineWidth = 1.2;
    c.beginPath();
    c.arc(0, 2, 20, 0, 7);
    c.stroke();
    streep(c, "rgba(255,255,255,.7)", 2, [-13, -8], [-10, -12], [-6, -14.5]);
    c.fillStyle = "#6B7A9C";
    c.fillRect(-7, 21, 14, 4);
    for (const x of [-4, 4]) rond(c, `rgba(140,220,255,${0.4 + 0.4 * Math.sin(t * 25 + x)})`, x, 28, 1.8, 3);
  },
  wacht(c, t, a = {}) {
    rond(c, `rgba(130,210,255,${0.55 + 0.25 * Math.sin(t * 30)})`, -34, 2, 8, 3.4);
    const g = a.grijp ?? 10;
    streep(c, "#8894AE", 3, [16, 8], [22 + g * 0.4, 14], [24 + g, 9]);
    streep(c, "#C9D2E3", 2, [24 + g, 9], [29 + g, 5]);
    streep(c, "#C9D2E3", 2, [24 + g, 9], [29 + g, 13]);
    veeg(c, "#F2B632", "M-27 -8 Q-28 -11 -23 -11 L8 -11 Q22 -10 25 0 Q26 10 14 11 L-22 11 Q-29 10 -28 4Z");
    veeg(c, "#C98D1B", "M-28 5 L25 5 Q23 11 14 11 L-22 11 Q-28 10 -28 5Z");
    veeg(c, "#22315A", "M6 -8 Q18 -7 20 1 L6 1Z");
    veeg(c, "rgba(170,225,255,.65)", "M8 -6 Q15 -5 17 -1 L8 -1Z");
    for (let i = 0; i < 4; i++) veeg(c, "#2A2A32", `M${-22 + i * 7} 11 L${-18.5 + i * 7} 11 L${-15.5 + i * 7} 5 L${-19 + i * 7} 5Z`);
    const aan = t % 0.7 < 0.35;
    rond(c, aan ? "rgba(90,160,255,.4)" : "rgba(255,90,90,.3)", -8, -14, 11);
    rond(c, aan ? "#8FC0FF" : "#FF7A7A", -8, -13, 3.4, 3);
  },
};

// Twee doeken: `achter` ligt achter het sterrenbeeld, `voor` eroverheen (alleen voor de avonturen).
// `beeld()` geeft waar het sterrenbeeld nu staat: { z: zoom, x, y }. Alles zit daaraan vast en zoomt dus mee.
class Ruimteverkeer {
  constructor(vak, voor, camera, hemel) {
    this.vak = vak;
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
    const op = new Map(this.lichamen.map((p) => [p.id, p]));
    this.lijnen = h.lijnen.map(([a, b]) => [op.get(a), op.get(b)]).filter(([a, b]) => a && b && a !== b);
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
    this.avontuur = !!AVONTUREN[naam];
    this.c = this.doeken[this.avontuur ? 1 : 0];
    this.spiegel = !this.avontuur && Math.random() < 0.5;
    this.schieten = schieten;
    this.t = 0;
    this.dt = 0;
    this.vonken = [];
    this.klok = {};
    this.traag = {};
    this.duwen = new Map();
    this.geraakt = new Set();
    this.schud = [0, 0];
    this.maxVonken = Infinity;
    this.scene = maak(this);
    if (!this.scene) return false;
    let vorig = 0;
    const loop = (nu) => {
      if (!this.scene) return;
      this.raf = requestAnimationFrame(loop);
      // Dertig beelden per seconde is genoeg. Na een pauze (ander tabblad) niet vooruitspringen.
      if (nu - vorig < 30) return;
      const dt = Math.min(0.1, vorig ? (nu - vorig) / 1000 : 0.033);
      vorig = nu;
      this.beeld(dt);
    };
    this.raf = requestAnimationFrame(loop);
    return true;
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.scene = null;
    for (const c of this.doeken) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, c.canvas.width, c.canvas.height);
    }
    // Alles wat even bewoog of oplichtte, weer zoals het was.
    for (const el of this.geraakt || []) el.style.transform = el.style.filter = "";
    this.geraakt = new Set();
  }

  beeld(dt) {
    this.t += dt;
    this.dt = dt;
    if (this.t > this.scene.duur) return this.stop();
    if (this.vak.clientWidth !== this.bw || this.vak.clientHeight !== this.bh) this._maat();
    const k = this.scherm ? { z: 1, x: 0, y: 0 } : this.camera(), q = this.dpr * k.z;
    // Bezoekers komen zacht op en gaan zacht weg, voor als je intussen uitzoomt.
    const alfa = 0.92 * (this.avontuur ? 1 : fase(this.t, 0, 0.5) * (1 - fase(this.t, this.scene.duur - 0.5, this.scene.duur)));
    for (const c of this.doeken) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, c.canvas.width, c.canvas.height);
      c.setTransform(this.spiegel ? -q : q, 0, 0, q, this.dpr * (k.x + this.schud[0] + (this.ox + (this.spiegel ? this.W : 0)) * k.z), this.dpr * (k.y + this.schud[1] + this.oy * k.z));
      c.globalAlpha = alfa;
    }
    this.scene.teken(this.t, dt);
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
  duw(p, { dx = 0, dy = 0, hoek = 0, schaal = 1, sx = 1, sy = 1, licht = 1 }) {
    const d = this.duwen.get(p.id) || { p, dx: 0, dy: 0, hoek: 0, sx: 1, sy: 1, licht: 1 };
    d.dx += dx;
    d.dy += dy;
    d.hoek += hoek;
    d.sx *= schaal * sx;
    d.sy *= schaal * sy;
    d.licht *= licht;
    this.duwen.set(p.id, d);
  }

  _duwen() {
    for (const { p, dx, dy, hoek, sx, sy, licht } of this.duwen.values()) {
      if (!p.el) continue;
      this.geraakt.add(p.el);
      p.el.style.transform = `translate(-50%,-50%) translate(${dx.toFixed(2)}px,${dy.toFixed(2)}px) rotate(${hoek.toFixed(3)}rad) scale(${sx.toFixed(3)},${sy.toFixed(3)})`;
      p.el.style.filter = Math.abs(licht - 1) > 0.01 ? `brightness(${licht.toFixed(2)})` : "";
    }
    this.duwen.clear();
  }

  eigen(el, filter) {
    if (!el) return;
    this.geraakt.add(el);
    el.style.filter = filter;
  }

  boog(x, y, r, kleur, dik) {
    const c = this.c;
    c.strokeStyle = kleur;
    c.lineWidth = dik;
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.stroke();
  }

  // Iets tekenen op een plek, met draaiing en grootte. kant: 1 = naar rechts, -1 = naar links.
  zet(x, y, wat, { hoek = 0, schaal = 1, kant = 1, ...rest } = {}) {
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
    c.save();
    c.translate(x, y);
    c.rotate(hoek);
    c.scale(schaal * this.s * kant, schaal * this.s);
    if (typeof wat === "string") TEKEN[wat](c, rest.t ?? this.t, rest);
    else wat(c);
    c.restore();
  }

  jager(x, y, nr, rol = 0, hoek = 0, kant = 1) {
    const c = this.c;
    // De staart van sterrenstof.
    if (this.om(`staart${nr}`, 0.05)) this.vonk(x - 14 * this.s * kant, y, { n: 1, kleur: ["#9FF3EA", "#FFC27A", "#FFFFFF"], kracht: 14, leven: 0.9, maat: 1.8 });
    this.zet(x, y, () => {
      teken3d(c, KOMEETJAGER, rol, 0.22, 0.55);
      if (Math.cos(rol) > 0.6) {
        c.scale(this.spiegel || kant < 0 ? -1 : 1, 1);
        c.fillStyle = "#0B3B45";
        c.font = "700 7px system-ui,sans-serif";
        c.textAlign = "center";
        c.fillText(nr, 0, 2.5);
      }
    }, { hoek, kant });
  }

  vlinder(x, y, open, hoek = 0) {
    if (this.om("spoor", 0.07)) this.vonk(x - 38 * this.s, y, { n: 1, kleur: ["#8CDCFF", "#C9A6FF", "#fff"], kracht: 8, leven: 1.3, maat: 2 });
    this.zet(x, y, (c) => teken3d(c, nachtvlinder(open), Math.sin(this.t * 0.7) * 0.2, 0.28, 0.42), { hoek, schaal: 1.15 });
  }

  // Letters, ook leesbaar als het tafereel gespiegeld is.
  letters(tekst, x, y, maat, kleur, aan = true) {
    if (!aan) return;
    const c = this.c;
    c.save();
    c.translate(x, y);
    if (this.spiegel) c.scale(-1, 1);
    c.fillStyle = kleur;
    c.font = `700 ${maat}px "JetBrains Mono",ui-monospace,Menlo,Consolas,monospace`;
    c.textAlign = "center";
    c.fillText(tekst, 0, 0);
    c.restore();
  }

  // Een woordje dat opstijgt en vervaagt.
  tekst(tekst, x, y, maat, kleur) {
    tekst = V(tekst);
    this.vonken.push({ x, y, vx: 0, vy: -20, t: 0, leven: 1.4, tekst, maat: maat * this.s, kleur });
  }

  // De astronaut in nood: vanaf `sos` seconden zwaait hij wild, met een knipperlicht en een SOS-wolkje.
  noodgeval(x, y, t, sos, kabel = 34) {
    const nood = t > sos;
    const hoek = nood ? Math.sin(t * 5) * 0.16 : Math.sin(t * 0.9) * 0.25;
    this.zet(x, y, "astronaut", { zwaai: true, nood, hoek, kabel });
    if (!nood) return;
    const c = this.c, s = this.s, bx = x + 26 * s, by = y - 36 * s + Math.sin(t * 2) * 2, g = glad(fase(t, sos, sos + 0.4));
    c.save();
    c.globalAlpha *= g;
    for (const [dx, dy, r] of [[-15, 15, 2], [-10, 10, 3.4], [-9, 0, 8], [0, -3, 10], [10, 0, 8], [0, 3, 8]]) rond(c, "#F2F5FA", bx + dx * s, by + dy * s, r * s);
    c.restore();
    this.letters("SOS", bx, by + 4 * s, 11 * s, t % 0.8 < 0.5 ? "#D22F3F" : "#7A2E3A", g > 0.5);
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

  // Een schot: een oranje ruitje met vaste snelheid en een einde (raak of voorbij).
  schot(x, y, doelX, doelY, kleur = "#FFA63D") {
    if (!this.schieten) return;
    const d = Math.hypot(doelX - x, doelY - y) || 1, v = 420 * this.s;
    this.vonken.push({ x, y, vx: ((doelX - x) / d) * v, vy: ((doelY - y) / d) * v, t: 0, leven: d / v, maat: 4, kleur, schot: true });
  }

  vonkenTeken(dt) {
    const c = this.c;
    for (const v of this.vonken) {
      if (!v.vast) {
        v.t += dt;
        v.x += v.vx * dt;
        v.y += v.vy * dt;
      }
      const f = v.t / v.leven;
      if (f >= 1) continue;
      c.save();
      c.translate(v.x, v.y);
      if (v.tekst) {
        c.globalAlpha = 1 - f ** 3;
        this.letters(v.tekst, 0, 0, v.maat, v.kleur);
      } else if (v.schot) {
        c.rotate(Math.atan2(v.vy, v.vx));
        c.scale(this.s, this.s);
        veeg(c, v.kleur, "M7 0 L0 -2.6 L-7 0 L0 2.6Z");
        veeg(c, "#FFF1D0", "M3 0 L0 -1.1 L-3 0 L0 1.1Z");
      } else {
        c.globalAlpha = (v.rook ? 0.5 : 0.95) * (1 - f);
        const r = v.maat * this.s * (v.rook ? 1 + f * 2.2 : 1 - f * 0.4);
        if (v.hoekig) {
          c.rotate(v.r + v.t * 5);
          veeg(c, v.kleur, `M${r} 0 L${-r * 0.7} ${r * 0.8} L${-r * 0.6} ${-r * 0.9}Z`);
        } else rond(c, v.kleur, 0, 0, r);
      }
      c.restore();
    }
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
          w.c.strokeStyle = "#FFB25C";
          w.c.lineWidth = 1.4;
          w.c.beginPath();
          w.c.moveTo(sx - 30 * s, y + 4 * s);
          w.c.quadraticCurveTo(sx - 58 * s, y + 40 * s, ax, ay);
          w.c.stroke();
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
          if (t > pik) streep(w.c, "#FFB25C", 1.4, ...Array.from({ length: 9 }, (_, i) => [rx + (12 + i * 4) * s, ry - 8 * s + Math.sin(i - t * 12) * 4]));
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
          w.c.fillStyle = "#FFD27A";
          w.c.font = `700 ${24 * s}px system-ui,sans-serif`;
          w.c.textAlign = "center";
          w.c.fillText("!", ux, uy - 24 * s);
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
          const px = tussen(W * 1.05, rx, f), py = tussen(-20, ry, f), g = w.c.createLinearGradient(px, py, px + 90 * s, py - 80 * s);
          g.addColorStop(0, "#fff");
          g.addColorStop(1, "rgba(190,225,255,0)");
          streep(w.c, g, 2.4, [px, py], [px + 90 * s, py - 80 * s]);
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
  const b = a.boos || 0, r = a.rood || 0, meng = (p, q) => p.map((x, i) => tussen(x, q[i], b)).map((x, i) => Math.round(tussen(x, [255, 92, 70][i], r)));
  const lijf = `rgb(${meng([88, 179, 104], [196, 44, 58])})`, kop = `rgb(${meng([108, 203, 124], [232, 70, 82])})`;
  const z = Math.sin(t * 5) * 1.5;
  if (a.zit) for (const x of [-3, 3]) streep(c, lijf, 2.8, [x, -1], [x + 2, 4], [x + 2 + (x > 0 ? z : -z), 10]);
  else for (const x of [-3, 3]) streep(c, lijf, 2.8, [x, -1], [x, 5], [x + 2.4, 5.6]);
  c.save();
  c.rotate(a.buig || 0);
  rond(c, lijf, 0, -7, 5.5, 7.5);
  const op = a.armen || 0;
  for (const k of [-1, 1]) {
    const tril = a.zwaai && k > 0 ? Math.sin(t * 9) * 4 : a.vuist && k > 0 ? Math.sin(t * 22) * 2.5 : 0;
    const h = a.zwaai || a.vuist ? (k > 0 ? 1 : op) : op;
    streep(c, lijf, 2.6, [k * 4, -10], [k * tussen(9, 10, h) + (a.zwaai ? tril : 0), tussen(-3, -21, h) + (a.vuist ? tril : 0)]);
    if (a.vuist && k > 0) rond(c, kop, 10, -22 + tril, 2.8);
  }
  rond(c, kop, 0, -18, 8.5, 6.5);
  [-5, 0, 5].forEach((x, i) => {
    const y = i === 1 ? -30 : -28;
    streep(c, kop, 1.4, [x * 0.9, -22], [x * 1.25, y]);
    rond(c, a.bril ? "#10142A" : "#fff", x * 1.25, y, a.bril ? 3 : 2.5);
    if (!a.bril && t % 3.1 > 0.14) rond(c, "#10202A", x * 1.25 + 0.8, y, 1.1);
  });
  if (a.bril) streep(c, "#10142A", 1.2, [-7, -28], [0, -30], [7, -28]);
  if (b > 0.5) {
    streep(c, "#4A0F18", 1.6, [-5, -21.5], [-0.8, -19.4]);
    streep(c, "#4A0F18", 1.6, [5.6, -21.5], [1.4, -19.4]);
    streep(c, "#4A0F18", 1.2, [-3, -14.4], [0.4, -16], [4, -14.4]);
  } else streep(c, "#24603A", 1.2, [-3.6, -16.4], [-1, -14.6], [1.8, -14.6], [4.4, -16.4]);
  c.restore();
};
TEKEN.pakje = (c) => {
  c.fillStyle = "#E7A65A";
  c.fillRect(-7, -6, 14, 12);
  c.fillStyle = "#E0574F";
  c.fillRect(-1.5, -6, 3, 12);
  c.fillRect(-7, -1.5, 14, 3);
  streep(c, "#E0574F", 1.8, [0, -6], [-4, -10], [-5, -7], [0, -6], [4, -10], [5, -7], [0, -6]);
};
TEKEN.vlag = (c, t, a = {}) => {
  streep(c, "#E8EEF8", 1.4, [0, 0], [0, -22]);
  const g = Math.sin(t * 5) * 1.6;
  if (a.finish) {
    for (let i = 0; i < 12; i++) {
      c.fillStyle = (i + Math.floor(i / 4)) % 2 ? "#111827" : "#fff";
      c.fillRect((i % 4) * 4.5, -22 + Math.floor(i / 4) * 4 + g * ((i % 4) / 4), 4.6, 4.1);
    }
  } else veeg(c, "#FFD27A", `M0 -22 Q6 ${-24 + g} 14 ${-21 + g} L14 ${-12 + g} Q6 ${-15 + g} 0 -13Z`);
};
TEKEN.steen = (c) => veeg(c, "#9AA5BD", "M-4 -2 L-1 -4.4 L4 -2.6 L3.4 3 L-2 4.2Z");
TEKEN.bloem = (c) => {
  streep(c, "#5FBF7A", 1.4, [0, 0], [0, 9]);
  for (let i = 0; i < 5; i++) rond(c, "#FF8AC8", Math.cos(i * 1.257) * 3.4, Math.sin(i * 1.257) * 3.4, 2.6);
  rond(c, "#FFD27A", 0, 0, 2.2);
};
TEKEN.laars = (c) => {
  veeg(c, "#8A5A3A", "M-5 -9 L2 -9 L2 0 Q9 1 9 6 L-5 6Z");
  streep(c, "#3E2718", 1.6, [-5, 6.6], [9, 6.6]);
};
TEKEN.hart = (c) => veeg(c, "#FF8AC8", "M0 8 Q-12 -1 -8 -6 Q-4 -10 0 -4 Q4 -10 8 -6 Q12 -1 0 8Z");
TEKEN.sterretje = (c, t, a = {}) => {
  const q = 6 * (a.maat || 1);
  veeg(c, "#FFE9A8", `M0 ${-q} L${q * 0.28} ${-q * 0.28} L${q} 0 L${q * 0.28} ${q * 0.28} L0 ${q} L${-q * 0.28} ${q * 0.28} L${-q} 0 L${-q * 0.28} ${-q * 0.28}Z`);
};
TEKEN.stoel = (c) => {
  streep(c, "#E8EEF8", 1.8, [-15, 9], [-9, -1], [9, 1], [13, 9]);
  streep(c, "#FF8AC8", 3.4, [-18, -13], [-9, 0], [12, 2]);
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
  const a = w.c, R = Math.hypot(w.W, w.H), g = a.createRadialGradient(T.x, T.y, 20, T.x, T.y, R * 0.85);
  g.addColorStop(0, `rgba(255,205,100,${0.13 * gloed})`);
  g.addColorStop(1, "rgba(255,205,100,0)");
  a.fillStyle = g;
  for (let i = 0; i < 14; i++) {
    const h = (i / 14) * Math.PI * 2 + t * 0.06, b = 0.06 + 0.03 * Math.sin(t * 0.9 + i * 2.1);
    for (const q of [1, 0.7, 0.4]) {
      a.beginPath();
      a.moveTo(T.x, T.y);
      a.lineTo(T.x + Math.cos(h - b * q) * R, T.y + Math.sin(h - b * q) * R);
      a.lineTo(T.x + Math.cos(h + b * q) * R, T.y + Math.sin(h + b * q) * R);
      a.fill();
    }
  }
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
            else {
              w.vonk(x, y, { n: 8, kleur: VUUR, kracht: 50, leven: 0.7 });
              w.vonk(x, y, { n: 4, kleur: ROOK, kracht: 18, leven: 1.8, maat: 5, rook: true });
            }
          });
          if (w.eens("breuk", 7.5)) w.vonk(p.x, p.y, { n: 30, kleur: ["#8FE4FF", "#D8F6FF"], kracht: 110, leven: 0.9, hoekig: true });
          const heel = fase(t, 14, 15) * (1 - fase(t, 15.4, 17));
          w.duw(p, { dx: schok, dy: schok * 0.5, licht: 1 - 0.35 * fase(t, 7.6, 9) * (1 - fase(t, 13, 14.6)) + heel * 0.6 });
          if (kapot && w.om("rook", 0.12)) w.vonk(p.x + (Math.random() - 0.5) * p.r, p.y - p.r * 0.5, { n: 1, kleur: ROOK, kracht: 14, leven: 1.6, maat: 5, rook: true });
          if (schild) {
            const raak = klappen.some(([q]) => t > q && t < q + 0.18);
            w.boog(p.x, p.y, p.r + 13, `rgba(143,228,255,${schild * (raak ? 0.95 : 0.45 + 0.1 * Math.sin(t * 8))})`, 2.4);
            rond(w.c, `rgba(143,228,255,${schild * (raak ? 0.28 : 0.1)})`, p.x, p.y, p.r + 13);
          }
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
            streep(w.c, "rgb(88,179,104)", 2.4 * s, [x + k * 3 * s, y - 5 * s], [p.x + wrijf[0], p.y + wrijf[1]]);
            veeg(w.c, "#FFF3C4", `M${p.x + wrijf[0] - 5} ${p.y + wrijf[1] - 4} l9 -1 l2 7 l-10 2Z`);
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
            if (t > 2 && !eind) streep(c, "#E8EEF8", 1.8, [-32, 6 + Math.sin(f * 2) * 2], [32, 6 - Math.sin(f * 2) * 2]);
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
            streep(w.c, "#8A5BD6", 3.2 * s, ...P);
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
          streep(w.c, "#C98D1B", 1.6 * s, [px + k * 8 * s, py - 8 * s], [lx, py - 14 * s], [lx, ly - 6 * s]);
          rond(w.c, `rgba(255,214,120,${0.24 + 0.06 * Math.sin(t * 13)})`, lx, ly, 15 * s);
          rond(w.c, "#FFE9A8", lx, ly, 4.4 * s, 5.4 * s);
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
          streep(w.c, "#C98D1B", 2 * s, [p.x + k * 7 * s, p.y - 14 * s], [(p.x + T[0]) / 2 + k * 5, (p.y + T[1]) / 2 - 12 * s], T);
          w.c.strokeStyle = "rgba(230,240,255,.8)";
          w.c.lineWidth = 0.8;
          w.c.beginPath();
          w.c.moveTo(...T);
          w.c.quadraticCurveTo((T[0] + h[0]) / 2, Math.max(T[1], h[1]) + (beet ? 0 : 18 * f), ...h);
          w.c.stroke();
          if (vangst) w.zet(h[0], h[1] + 8 * s, ronde ? "sterretje" : "laars", { hoek: Math.sin(t * 5) * 0.3, maat: 1.6 });
          else rond(w.c, "#E0574F", h[0], h[1], 2.6 * s);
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
          const g = c.createRadialGradient(T.x, T.y, 4, T.x, T.y, 120);
          g.addColorStop(0, `rgba(255,240,200,${0.5 * gloed})`);
          g.addColorStop(1, "rgba(255,210,120,0)");
          rond(c, g, T.x, T.y, 120);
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
          if (golf > 0 && golf < Math.hypot(W, H) + 200) {
            w.boog(T.x, T.y, golf, `rgba(255,226,150,${0.75 * (1 - golf / (Math.hypot(W, H) + 200))})`, 7);
            w.boog(T.x, T.y, golf * 0.93, `rgba(255,255,255,${0.35 * (1 - golf / (Math.hypot(W, H) + 200))})`, 2);
          }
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
// ---- Trinity is god, met een oorlog vooraf. Zes aanleidingen, één motor: ruzie, escalatie, chaos, stilte,
// een gouden golf die alles herstelt, en de aanbidding. Het beeld flitst nergens snel, voor wie daar niet tegen kan.

TEKEN.kanon = (c, t, a = {}) => {
  c.save();
  c.translate(0, -5);
  c.rotate(a.richt ?? -0.8);
  veeg(c, "#8C98B2", "M-4 -4 L15 -3 L15 3 L-4 4Z");
  veeg(c, "#C9D2E3", "M12 -4 L18 -4 L18 4 L12 4Z");
  c.restore();
  veeg(c, "#5B6785", "M-9 3 Q-8 -8 0 -8 Q8 -8 9 3Z");
  rond(c, "#FF5A6A", 0, -3, 2);
};
TEKEN.wittevlag = (c, t) => {
  const g = Math.sin(t * 6) * 2;
  streep(c, "#C98D1B", 1.6, [0, 6], [0, -20]);
  veeg(c, "#FFFFFF", `M0 -20 Q7 ${-23 + g} 16 ${-20 + g} L16 ${-10 + g} Q7 ${-13 + g} 0 -10Z`);
};
TEKEN.robot = (c, t, a = {}) => {
  TEKEN.satelliet(c, t);
  const b = a.boos || 0;
  if (b < 0.05) return;
  // Een rood oog en twee tangen: de satelliet doet niet meer wat hij moet.
  rond(c, `rgba(255,70,80,${0.25 * b})`, 0, 0, 15);
  rond(c, "#2A0A12", 0, 0, 5 * b);
  rond(c, "#FF4B5A", Math.sin(t * 2.2) * 1.8, 0, 2.6 * b);
  for (const k of [-1, 1]) streep(c, "#C9D2E3", 1.8, [k * 4, 7], [k * (8 + Math.sin(t * 7) * 2), 14 * b + 2], [k * 4, 17 * b + 2]);
};

const OORLOGKREET = ["AANVAL!", "VUUR!", "HELP!", "WIE SCHOOT ER?", "MIJN SCHIP!", "NIET OP MIJ!", "VERKEERDE PLANEET!", "MAMA!", "NOG EEN KEER!", "WEGWEZEN!"];
// Wanneer de oorlog begint, alles bevriest, Trinity herstelt, iedereen bij haar is, en het uit is.
const OT = { stil: 30, golf: 34, kring: 43, blij: 52.5, weg: 56.5, eind: 62 };

const vert = (x) => V(x);
function oorlog(w, V) {
  const { W, H, s } = w, T = w.trinity;
  if (!T) return null;
  const klein = W < 560, hoogstens = klein ? 8 : 16;
  w.maxVonken = klein ? 200 : 480;
  const lijven = w.lichamen.map((p) => ({ p, schade: 0, schok: 0, kanon: 0, richt: -1.2, klaar: 6 + Math.random() * 4, uit: 9 + Math.random() * 18, heel: null, trek: [0, 0] }));
  const O = {
    w, W, H, s, T, klein, lijven, t: 0, dt: 0,
    planeten: lijven.filter((l) => l.p.soort === "planeet"),
    gat: lijven.find((l) => l.p.soort === "satelliet" && l.p.vorm !== "supernova"),
    nova: lijven.find((l) => l.p.soort === "satelliet" && l.p.vorm === "supernova"),
    schepen: [], kogels: [], id: 0, prooi: null, snel: 1,
    // Een plek op het scherm van een hemellichaam, ook als je intussen zoomt.
    plek: (l) => [l.p.sx + l.trek[0], l.p.sy + l.trek[1]],
    zoom: () => w.camera().z,
    midden: [W * 0.5, H * 0.38],
  };
  const boos = (a) => ["scooter", "alien"].includes(a.wat) || a.wat === "robot";
  O.erbij = (wat, extra = {}) => {
    const k = zijkant(), a = {
      id: `s${O.id++}`, wat, x: k > 0 ? W + 50 : -50, y: H * (0.08 + Math.random() * 0.6), vx: -k * 90, vy: 0,
      boos: wat === "scooter" ? 1 : 0, tol: 0, brand: 0, klaar: Math.random() * 1.5, doel: null, tot: 0, rol: 0, heel: null, slot: null, ...extra,
    };
    O.schepen.push(a);
    return a;
  };
  O.knal = (x, y, n = 12, kleur = VUUR) => w.vonk(x, y, { n: klein ? Math.ceil(n / 2) : n, kleur, kracht: 75, leven: 0.8 });
  O.roep = (tekst, x, y, maat = 12, kleur = "#FF8A94") => w.tekst(tekst, klem(x, 50, W - 50), Math.max(24, y), maat, kleur);
  O.schiet = (x, y, doel, kleur = "#FF5A6A", snel = 340) => {
    if (O.kogels.length > (klein ? 24 : 60)) return;
    const [dx, dy] = doel.p ? O.plek(doel) : [doel.x, doel.y], d = Math.hypot(dx - x, dy - y) || 1, mis = (Math.random() - 0.5) * 30;
    O.kogels.push({ x, y, vx: ((dx - x) / d) * snel, vy: ((dy - y) / d) * snel, over: (d + mis) / snel, doel, kleur });
  };
  O.raak = (doel, x, y) => {
    if (doel.p) {
      doel.schade = Math.min(1, doel.schade + 0.05);
      doel.schok = 1;
      doel.geraakt = O.t;
      O.knal(x, y, doel.schade < 0.35 ? 5 : 9, doel.schade < 0.35 ? ["#8FE4FF", "#fff"] : VUUR);
    } else if (!doel.vast) {
      doel.tol = 1.4;
      if (Math.random() < 0.3) doel.brand = 4;
      O.knal(x, y, 9);
      if (Math.random() < 0.25) O.roep(een(["AU!", "HÉ!", "OEI!"]), x, y - 24, 13, "#FFD27A");
    }
  };
  V.begin?.(O);

  // ---- vliegen en vechten
  const vecht = (t, dt) => {
    const heftig = fase(t, 6, 24);
    // Steeds meer schepen erbij, elk met een eigen reden om boos te zijn.
    const wil = Math.round(tussen(0, hoogstens, fase(t, 5.5, 17)));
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
      a.tol = Math.max(0, a.tol - dt);
      a.rol += dt * (a.tol ? 11 : 0);
      if (!a.tol) a.rol = rechtom(a.rol) * (1 - Math.min(1, dt * 6));
      a.brand = Math.max(0, a.brand - dt);
      if (a.brand && w.om(`b${a.id}`, 0.09)) {
        w.vonk(a.x, a.y - 4, { n: 1, kleur: VUUR, kracht: 20, leven: 0.5, maat: 5 });
        w.vonk(a.x, a.y - 8, { n: 1, kleur: ROOK, kracht: 12, leven: 1.4, maat: 5, rook: true });
      }
      if (t > a.klaar && t > 6.4 && !["astronaut", "wacht"].includes(a.wat) && !a.tol) {
        a.klaar = t + tussen(1.5, 0.55, heftig) * (0.7 + Math.random() * 0.7);
        const doel = O.prooi && Math.random() < 0.7 ? O.prooi : Math.random() < 0.6 && O.planeten.length ? een(O.planeten) : een(O.schepen);
        if (doel && doel !== a) O.schiet(a.x, a.y, doel, a.wat === "inktvis" ? "#3A2A66" : boos(a) ? "#FF5A6A" : a.wat === "vlinder" ? "#C9A6FF" : "#FFA63D");
      }
    }
    // De planeten schieten terug.
    for (const l of O.planeten) {
      l.kanon = Math.min(1, l.kanon + dt * (t > 7 + (l.uit - 9) * 0.25 ? 1.2 : 0));
      if (l.kanon < 1 || t < l.klaar) continue;
      l.klaar = t + tussen(2.4, 0.9, heftig) * (0.7 + Math.random() * 0.7);
      const doel = Math.random() < 0.35 && O.planeten.length > 1 ? een(O.planeten.filter((q) => q !== l)) : een(O.schepen);
      if (!doel) continue;
      const [x, y] = O.plek(l), r = l.p.r * O.zoom(), [dx, dy] = doel.p ? O.plek(doel) : [doel.x, doel.y];
      l.richt = Math.atan2(dy - (y - r), dx - x);
      O.schiet(x + Math.cos(l.richt) * 12, y - r - 4 + Math.sin(l.richt) * 12, doel, "#FFD27A");
      l.schok = Math.max(l.schok, 0.4);
    }
    // Af en toe slokt het zwarte gat een schip op en spuugt het weer uit.
    if (O.gat && t > 16 && !V.gatBezig && w.om("slok", 3.4)) {
      const [gx, gy] = O.plek(O.gat), a = O.schepen.filter((q) => !q.vast && !q.reis).sort((p, q) => Math.hypot(p.x - gx, p.y - gy) - Math.hypot(q.x - gx, q.y - gy))[0];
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
    if (t > 7 && O.schepen.length && w.om("roep", klein ? 2.2 : 1.3)) {
      const a = een(O.schepen);
      O.roep(een(V.kreten || OORLOGKREET), a.x, a.y - 30, 12);
    }
    V.vecht?.(O, t, dt);
  };

  const kogels = (t, dt, golf) => {
    for (const k of O.kogels) {
      if (t < OT.stil) {
        k.x += k.vx * dt;
        k.y += k.vy * dt;
        k.over -= dt;
        if (k.over <= 0) O.raak(k.doel, k.x, k.y);
      } else if (!k.bloem && golf(k.x, k.y)) {
        // Wat stilhing, wordt een bloem die naar beneden dwarrelt.
        k.bloem = t;
        k.over = 5;
        w.vonk(k.x, k.y, { n: 3, kleur: GOUD, kracht: 26, leven: 0.8, maat: 2 });
      } else if (k.bloem) {
        k.y += 26 * dt;
        k.x += Math.sin(t * 2 + k.vx) * 14 * dt;
        k.over -= dt;
      }
    }
    O.kogels = O.kogels.filter((k) => k.over > 0);
    for (const k of O.kogels) {
      const c = w.c;
      if (k.bloem) {
        c.globalAlpha = 0.92 * Math.min(1, k.over);
        w.zet(k.x, k.y, "bloem", { hoek: Math.sin(t * 2 + k.vx) * 0.6, schaal: 0.95 });
        c.globalAlpha = 0.92;
      } else {
        const v = Math.hypot(k.vx, k.vy), lx = (k.vx / v) * 8, ly = (k.vy / v) * 8;
        streep(c, k.kleur, 3.2, [k.x - lx, k.y - ly], [k.x, k.y]);
        streep(c, "#FFF1D0", 1.2, [k.x - lx * 0.4, k.y - ly * 0.4], [k.x, k.y]);
      }
    }
  };

  // ---- de aanbidding: wie loopt staat vooraan, wie vliegt hangt erachter
  const plaatsen = () => {
    const ruim = Math.min(W * 0.62, H * 0.58, 300);
    const voet = O.schepen.filter((a) => ["scooter", "alien", "astronaut", "inktvis"].includes(a.wat)), lucht = O.schepen.filter((a) => !voet.includes(a));
    const rij = (lijst, r0, r1) => lijst.forEach((a, i) => {
      const h = tussen(Math.PI * 0.98, Math.PI * 1.55, lijst.length > 1 ? i / (lijst.length - 1) : 0.5), r = Math.max(82, ruim * (i % 2 ? r1 : r0));
      a.slot = [klem(T.x + Math.cos(h) * r, 24, W - 24), klem(T.y + Math.sin(h) * r, 46, H - 28)];
      a.laat = i === 2 ? 0.75 : 0;
    });
    rij(voet, 0.42, 0.62);
    rij(lucht, 0.84, 1.04);
    V.plaatsen?.(O);
  };

  const teken = (t) => {
    const c = w.c, dt = Math.min(0.05, O.t ? t - O.t : 0.03);
    O.t = t;
    O.dt = dt;
    const k = w.camera();
    for (const l of lijven) [l.p.sx, l.p.sy] = [l.p.x * k.z + k.x, l.p.y * k.z + k.y];
    const ver = Math.hypot(Math.max(T.x, W - T.x), Math.max(T.y, H - T.y)) + 40, straal = t < OT.golf ? -1 : ((t - OT.golf) / 6) * ver;
    const golf = (x, y) => Math.hypot(x - T.x, y - T.y) < straal;
    const woede = fase(t, 7, 22) * (t < OT.golf ? 1 : 1 - fase(t, OT.golf, OT.golf + 6)), gloed = glad(fase(t, 29.5, 33.5)) * (1 - glad(fase(t, OT.weg, OT.eind - 1)));

    // De hemel kleurt langzaam rood; het beeld trilt mee.
    w.achter(() => {
      const g = w.c.createRadialGradient(W / 2, H * 0.4, 40, W / 2, H * 0.4, Math.hypot(W, H) * 0.7);
      g.addColorStop(0, `rgba(190,40,30,${0.2 * woede})`);
      g.addColorStop(1, `rgba(90,10,20,${0.34 * woede})`);
      w.c.fillStyle = g;
      w.c.fillRect(0, 0, W, H);
      if (gloed) goudstralen(w, T, t, gloed);
    });
    const tril = t < OT.stil ? fase(t, 14, 26) * 3.2 : 0;
    w.schud = [Math.sin(t * 33) * tril, Math.cos(t * 29) * tril];

    if (t < OT.stil) {
      V.aanleiding?.(O, t, dt);
      vecht(t, dt);
    }
    if (w.eens("bevries", OT.stil)) {
      for (const v of w.vonken) v.vast = true;
      for (const a of O.schepen) a.reis = null;
      plaatsen();
    }
    // Bevroren rook en vuur wordt sterrenstof zodra de golf er is.
    if (straal > 0) for (const v of w.vonken) if (v.vast && golf(v.x, v.y)) Object.assign(v, { vast: false, t: 0, leven: 0.9 + Math.random(), kleur: een(GOUD), rook: false, vx: (Math.random() - 0.5) * 30, vy: 12 + Math.random() * 20, tekst: null, maat: 2.4 });
    for (const l of lijven) {
      if (l.heel == null && straal > 0 && golf(l.p.sx, l.p.sy)) {
        l.heel = t;
        w.vonk(l.p.sx, l.p.sy, { n: 9, kleur: GOUD, kracht: 46, leven: 1.2, maat: 2.4 });
      }
      const na = l.heel == null ? 0 : t - l.heel, z = k.z || 1;
      if (l.heel != null) {
        l.schade = Math.max(0, l.schade - dt * 1.6);
        l.kanon = Math.max(0, l.kanon - dt * 2);
        l.trek = l.trek.map((q) => q * Math.exp(-dt * 3.5));
      }
      l.schok = Math.max(0, l.schok - dt * 2.4);
      const eerst = l.heel == null ? 1 : Math.max(0, 1 - na * 1.4), oplicht = l.heel != null ? Math.min(1, na * 5) * Math.exp(-na * 0.8) : 0;
      let licht = 1, schaal = 1 + oplicht * 0.18;
      if (l.p.soort === "planeet") licht = 1 - 0.55 * l.schade;
      else if (l.p.soort === "ster") licht = 1 - 0.75 * fase(t, l.uit, l.uit + 1.2) * eerst;
      else if (l.p.soort === "zon") licht = 1 - 0.45 * fase(t, 12, 26) * eerst;
      else if (l === O.nova) {
        const vol = fase(t, 15, 29) * eerst;
        schaal *= 1 + vol * 0.9;
        licht = 1 + vol * 0.5;
      } else if (l === O.gat) schaal *= 1 + 0.35 * fase(t, 15, 26) * eerst + l.schok * 0.2;
      const j = t < OT.stil ? l.schok * 4 : 0;
      w.duw(l.p, { dx: (l.trek[0] + w.schud[0] + Math.sin(t * 47) * j) / z, dy: (l.trek[1] + w.schud[1] + Math.cos(t * 41) * j) / z, schaal: schaal * (l.extra || 1), hoek: l.draai || 0, licht: Math.round((licht + oplicht * 1.1) * 20) / 20 });
      if (l.p.soort !== "planeet") continue;
      const [x, y] = O.plek(l), r = l.p.r * z;
      if (l.kanon) w.zet(x, y - r + 3 + (1 - l.kanon) * 12, "kanon", { richt: l.richt, schaal: l.kanon * klem(z, 0.6, 1.3) });
      const sinds = t - (l.geraakt ?? -9);
      if (l.schade < 0.35 && sinds < 0.5 && t < OT.stil) w.boog(x, y, r + 9, `rgba(143,228,255,${0.8 * (1 - sinds / 0.5)})`, 2);
      if (t < OT.stil && l.schade > 0.3 && w.om(`r${l.p.id}`, klein ? 0.3 : 0.18)) w.vonk(x + (Math.random() - 0.5) * r, y - r * 0.4, { n: 1, kleur: l.schade > 0.7 && Math.random() < 0.5 ? VUUR : ROOK, kracht: 14, leven: 1.7, maat: 5, rook: true });
    }

    kogels(t, dt, golf);
    V.onder?.(O, t);
    for (const a of O.schepen) {
      if (a.heel == null && straal > 0 && golf(a.x, a.y)) {
        a.heel = t;
        a.van = [a.x, a.y];
        a.rol0 = rechtom(a.rol);
        a.brand = a.tol = 0;
        w.vonk(a.x, a.y, { n: 10, kleur: GOUD, kracht: 50, leven: 1.1, maat: 2.4 });
      }
      let hoek = a.rol, kant, armen = 0, buig = 0, blij = false, x = a.x, y = a.y;
      if (a.heel != null) {
        const na = t - a.heel, f = glad(fase(t, Math.max(a.heel + 0.5, OT.golf + 2.5), Math.max(a.heel + 4, OT.kring))), weg = Math.max(0, t - OT.weg);
        a.x = x = tussen(a.van[0], a.slot[0], f);
        a.y = y = tussen(a.van[1], a.slot[1], f);
        hoek = a.rol0 * (1 - glad(fase(na, 0, 0.8)));
        a.boos *= Math.exp(-dt * 3);
        const diep = t > OT.kring + 1 && t < OT.blij ? Math.max(0, Math.sin(((t - OT.kring - 1 - a.laat) * Math.PI) / 1.9)) : 0;
        blij = t > OT.blij;
        armen = t > OT.kring - 0.5 ? 1 : 0;
        buig = diep;
        if (blij) y -= Math.abs(Math.sin(t * 5 + a.slot[0])) * 9 * s;
        x += (a.slot[0] < T.x - 60 ? -1 : 1) * weg ** 2 * 34;
        y -= weg ** 2 * 22;
        kant = w.kijk(a.id, weg ? (a.slot[0] < T.x - 60 ? -1 : 1) : f < 1 && Math.abs(a.slot[0] - a.van[0]) > 20 && t > OT.golf + 2.5 ? a.slot[0] - a.van[0] : T.x - x);
      } else kant = w.kijk(a.id, a.vast ? a.kant || 1 : t < OT.stil ? a.vx : 0);
      const basis = { kant, hoek, schaal: (a.krimp ?? 1) * (a.maat ?? 1), ...(t >= OT.stil && a.heel == null ? { t: OT.stil } : {}) };
      const buiging = buig * 0.55 * Math.sign(kant || 1);
      if (V.schip?.(O, a, t, basis, { x, y, armen, buig, blij })) continue;
      if (a.wat === "jager") w.zet(x, y, (q) => teken3d(q, KOMEETJAGER, a.heel == null ? klem((a.vy || 0) / 120, -1, 1) : 0, 0.22, 0.55), { ...basis, hoek: hoek + buiging });
      else if (a.wat === "vlinder") w.zet(x, y, (q) => teken3d(q, nachtvlinder(a.heel == null ? 0.3 : glad(fase(t, OT.kring, OT.kring + 2))), 0, 0.28, 0.42), { ...basis, hoek: hoek + buiging * 0.6, schaal: basis.schaal * 1.1 });
      else if (a.wat === "scooter" && a.heel != null && t > a.heel + 0.6) w.zet(x, y, "alien", { ...basis, boos: a.boos, armen, buig: buig * 1.25, zwaai: blij });
      else if (a.wat === "alien") w.zet(x, y, "alien", { ...basis, boos: a.boos, zit: a.zit && a.heel == null, vuist: a.heel == null && t < OT.stil, armen, buig: buig * 1.25, zwaai: blij });
      else if (a.wat === "astronaut") {
        if (a.heel == null) w.zet(x + kant * 12 * s, y - 6 * s, "wittevlag", { ...basis, kant: 1 });
        w.zet(x, y, "astronaut", { ...basis, kabel: 0, nood: a.heel == null, zwaai: blij || armen, hoek: hoek + buig * 0.9 * Math.sign(kant || 1) });
      } else w.zet(x, y, a.wat, { ...basis, hoek: hoek + buiging, boos: a.boos, grijp: 6, straal: a.wat === "ufo" && t < OT.stil && t > 14 && Math.sin(t * 0.9 + a.klaar) > 0.6 ? 80 : 0 });
    }
    V.boven?.(O, t, straal);

    // ---- de stilte: alles donker, alleen Trinity licht op
    const donker = 0.74 * glad(fase(t, OT.stil, OT.stil + 1.4)) * (1 - glad(fase(t, OT.golf, OT.golf + 2.2)));
    if (donker) {
      const g = c.createRadialGradient(T.x, T.y, 50, T.x, T.y, 330);
      g.addColorStop(0, "rgba(2,4,12,0)");
      g.addColorStop(1, `rgba(2,4,12,${donker})`);
      c.fillStyle = g;
      c.fillRect(-20, -20, W + 40, H + 40);
      const op = glad(fase(t, 31.4, 32)) * (1 - glad(fase(t, 33.6, 34.4)));
      c.globalAlpha = op;
      w.letters(vert(V.woord || "GENOEG."), W / 2, H * 0.42, klein ? 34 : 54, "#FFE9A8", op > 0.02);
      c.globalAlpha = 0.92;
    }
    w.eigen(w.trinityEl, `brightness(${(1 + gloed * 1.3).toFixed(2)}) sepia(${(gloed * 0.6).toFixed(2)}) saturate(${(1 + gloed).toFixed(2)})`);
    if (gloed) {
      const g = c.createRadialGradient(T.x, T.y, 4, T.x, T.y, 125);
      g.addColorStop(0, `rgba(255,240,200,${0.5 * gloed})`);
      g.addColorStop(1, "rgba(255,210,120,0)");
      rond(c, g, T.x, T.y, 125);
      if (w.om("goudstof", 0.1)) w.vonk(T.x + (Math.random() - 0.5) * 120, T.y + (Math.random() - 0.5) * 90, { n: 1, kleur: GOUD, kracht: 14, leven: 1.6, maat: 2 });
    }
    if (straal > 0 && straal < ver + 60) {
      const f = 1 - straal / (ver + 60);
      w.boog(T.x, T.y, straal, `rgba(255,226,150,${0.35 + 0.5 * f})`, 9);
      w.boog(T.x, T.y, straal * 0.95, `rgba(255,255,255,${0.15 + 0.3 * f})`, 2.5);
    }
    for (const [i, u] of [[0, OT.kring + 1.6], [1, OT.kring + 5.2]]) {
      const a = O.schepen.filter((q) => q.slot)[i * 2];
      if (a && w.eens(`god${i}`, u)) O.roep("OOOH TRINITY", a.slot[0], a.slot[1] - 40 * s, 12, "#FFE9A8");
    }
    if (w.eens("zegen", OT.blij - 0.6)) w.vonk(T.x, T.y, { n: klein ? 40 : 80, kleur: GOUD, kracht: 190, leven: 2.6, maat: 3 });
    V.eind?.(O, t);
  };
  return { duur: OT.eind, teken };
}

const troepen = ["scooter", "jager", "scooter", "ufo", "jager", "vlinder", "scooter", "wacht", "jager", "astronaut", "inktvis", "scooter", "ufo", "satelliet"];
const OORLOGEN = {
  oorlog_buren: {
    naam: "Oorlog 1 · Burenruzie",
    troepen,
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
    plaatsen: (O) => {
      // De twee buren staan straks naast elkaar.
      const [a, b] = O.buur;
      b.slot = [klem(a.slot[0] + 24 * O.s, 24, O.W - 24), a.slot[1]];
    },
    eind: (O, t) => {
      const [a, b] = O.buur;
      if (O.w.eens("sorry", OT.blij)) O.roep("SORRY, BUUR", a.slot[0], a.slot[1] - 46 * O.s, 13, "#9FF3AE");
      if (t > OT.blij && t < OT.weg && O.w.om("hart", 0.4)) O.w.tekst("♥", (a.x + b.x) / 2 + (Math.random() - 0.5) * 20, a.y - 34 * O.s, 16, "#FF8AC8");
    },
  },
  oorlog_pakje: {
    naam: "Oorlog 2 · Het gestolen pakje",
    troepen,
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
      const naar = glad(fase(t, OT.kring + 0.5, OT.kring + 4)), open = OT.blij - 1.2;
      if (naar) [x, y] = [tussen(x, T.x - 6, naar), tussen(y, T.y - 74, naar) - Math.sin(naar * Math.PI) * 40];
      if (t < open) w.zet(x, y, "pakje", { schaal: 1.25, hoek: t < OT.stil ? Math.sin(t * 6) * 0.25 : 0 });
      if (w.eens("open", open)) {
        w.vonk(T.x, T.y - 74, { n: O.klein ? 40 : 80, kleur: BOTS, kracht: 130, leven: 2.4, maat: 4, hoekig: true });
        O.roep("HET WAS VOOR TRINITY!", T.x - 70, T.y - 104, 15, "#FFE9A8");
      }
      if (t > open && t < OT.weg) w.zet(T.x - 6, T.y - 78, "hart", { schaal: 1.6 + Math.sin(t * 5) * 0.2 });
    },
  },
  oorlog_inktvis: {
    naam: "Oorlog 3 · De reuzeninktvis",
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
      const los = 1 - glad(fase(t, OT.golf + 1.5, OT.golf + 3.5));
      O.grepen.forEach((l, i) => {
        if (!l.grip || !los) return;
        const [x1, y1] = O.plek(l), x0 = O.reus.x + (i - 2) * 20, y0 = O.reus.y + 40, f = l.grip * los, tt = Math.min(t, OT.stil);
        const P = Array.from({ length: 12 }, (_, j) => {
          const q = (j / 11) * f;
          return [tussen(x0, x1, q) + Math.sin(q * 7 + tt * 3 + i) * 16 * (1 - q), tussen(y0, y1, q) + Math.sin(q * 5 + tt * 2) * 12];
        });
        streep(O.w.c, "#6E43B5", 13, ...P);
        streep(O.w.c, "#9A6BE6", 7, ...P);
        O.w.boog(x1, y1, (l.p.r * O.zoom() + 3) * f, "#8A5BD6", 6 * f);
      });
    },
    schip: (O, a, t) => {
      if (a === O.reus && a.heel != null) a.maat = tussen(4.6, 1.15, glad(fase(t, a.heel + 0.3, a.heel + 4)));
      return false;
    },
    eind: (O, t) => {
      if (O.w.eens("klein", OT.kring + 0.4)) O.roep("IK WILDE ALLEEN SPELEN", O.reus.slot[0], O.reus.slot[1] - 40 * O.s, 13, "#C9A6FF");
      if (t > OT.blij && t < OT.weg && O.w.om("hart", 0.45)) O.w.tekst("♥", O.reus.x + (Math.random() - 0.5) * 30, O.reus.y - 26, 16, "#FF8AC8");
    },
  },
  oorlog_botsing: {
    naam: "Oorlog 4 · De kettingbotsing",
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
      const stuiter = (a, x, y, kracht) => {
        const d = Math.hypot(a.x - x, a.y - y) || 1;
        a.vx = ((a.x - x) / d) * kracht;
        a.vy = ((a.y - y) / d) * kracht;
        a.tol = 0.9;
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
    plaatsen: (O) => {
      O.twee.slot = [klem(O.een.slot[0] + 40 * O.s, 24, O.W - 24), O.een.slot[1]];
    },
    eind: (O) => {
      const { w, een: a, twee: b, s } = O;
      for (const [q, u, tekst] of [[a, OT.blij, "NA U"], [b, OT.blij + 1, "NEE, NA U"], [a, OT.blij + 2, "IK STA EROP"], [b, OT.blij + 3, "SAMEN DAN?"]]) if (w.eens(`na${u}`, u)) O.roep(tekst, q.x, q.y - 44 * s, 12, "#9FF3AE");
    },
  },
  oorlog_gat: {
    naam: "Oorlog 5 · Het zwarte gat op hol",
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
      const { w } = O, [gx, gy] = O.plek(O.gat), macht = fase(t, 5, 26);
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
      for (const a of O.schepen) {
        if (a.vast) continue;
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
    boven: (O, t) => {
      if (t < OT.golf) return;
      const f = O.gat.heel == null ? 0 : glad(fase(t, O.gat.heel, O.gat.heel + 2.4));
      O.gat.extra = tussen(2.5, 1, f);
      for (const l of O.lijven) if (l.draai) l.draai *= 1 - Math.min(1, (l.heel == null ? 0 : 1) * O.dt * 4);
    },
    eind: (O) => {
      const [gx, gy] = O.plek(O.gat);
      if (O.gat.heel != null && O.w.eens("boer", O.gat.heel + 2.6)) {
        O.roep("BOERP", gx, gy - 34, 24, "#FFB27A");
        O.w.vonk(gx, gy, { n: 26, kleur: ["#FFB27A", "#C9A6FF", "#fff"], kracht: 80, leven: 1.2 });
      }
      if (O.gat.heel != null && O.w.eens("pardon", O.gat.heel + 4.4)) O.roep("PARDON", gx, gy - 34, 13, "#C9A6FF");
    },
  },
  oorlog_robots: {
    naam: "Oorlog 6 · Opstand van de satellieten",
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
        streep(w.c, "#AEE9FF", 5, ...P);
        streep(w.c, "#fff", 2, ...P);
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
        c.globalAlpha = 0.85 * f;
        streep(c, "rgba(255,70,80,.5)", 7 * f, [l.a.x, l.a.y], [x, y]);
        streep(c, "#FFD0D4", 2 * f, [l.a.x, l.a.y], [x, y]);
        c.globalAlpha = 0.92;
      }
    },
    eind: (O, t) => {
      const R = O.schepen.filter((a) => a.wat === "robot" && a.slot);
      if (O.w.eens("boot", OT.kring - 1.5)) O.roep("OPNIEUW OPGESTART", R[0].x, R[0].y - 34, 12, "#8FD3FF");
      if (O.w.eens("hallo", OT.blij)) O.roep("HALLO WERELD ♥", R[0].x, R[0].y - 34, 14, "#8FD3FF");
    },
  },
};
for (const [k, V] of Object.entries(OORLOGEN)) AVONTUREN[k] = { naam: V.naam, nodig: V.nodig || "", zeldzaam: true, scherm: true, schieten: true, oorlog: true, maak: (w) => (V.kan && !V.kan(w) ? null : oorlog(w, V)) };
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
.hemel{flex:999 1 300px;min-width:0;position:relative;border-radius:20px;border:1px solid var(--rand);overflow:hidden;background:#070D1F;min-height:560px}
.lagen{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.laag{position:absolute;left:0;top:0;height:100%;background-repeat:repeat}
.l1{width:calc(100% + 200px);background-image:radial-gradient(1px 1px at 30px 40px,#fff,transparent),radial-gradient(1px 1px at 120px 150px,#cfe3ff,transparent),radial-gradient(1px 1px at 170px 80px,#fff,transparent);background-size:200px 200px;opacity:.45}
.l2{width:calc(100% + 320px);background-image:radial-gradient(1.2px 1.2px at 60px 90px,#fff,transparent),radial-gradient(1.2px 1.2px at 250px 260px,#dbe9ff,transparent),radial-gradient(1px 1px at 180px 30px,#fff,transparent);background-size:320px 320px;opacity:.7}
.l3{width:calc(100% + 480px);background-image:radial-gradient(1.8px 1.8px at 90px 140px,#fff,transparent),radial-gradient(1.6px 1.6px at 380px 330px,#e6f0ff,transparent);background-size:480px 480px;opacity:.9}
@keyframes d1{to{transform:translate3d(-200px,0,0)}}@keyframes d2{to{transform:translate3d(-320px,0,0)}}@keyframes d3{to{transform:translate3d(-480px,0,0)}}
.drift .l1{animation:d1 240s linear infinite}.drift .l2{animation:d2 300s linear infinite}.drift .l3{animation:d3 360s linear infinite}
.drift.vlug .l1{animation-duration:80s}.drift.vlug .l2{animation-duration:100s}.drift.vlug .l3{animation-duration:120s}
.wolk{position:absolute;border-radius:50%}
@keyframes adem{0%,100%{opacity:.5;transform:scale(1)}50%{opacity:1;transform:scale(1.08)}}
.adem .wolk{animation:adem 20s ease-in-out infinite}
.vallend{display:none;position:absolute;right:60px;top:60px;width:130px;height:2px;border-radius:2px;background:linear-gradient(90deg,#fff,rgba(190,225,255,0));transform-origin:left center;opacity:0}
@keyframes val{0%{transform:translate3d(0,0,0) rotate(-24deg);opacity:0}1%{opacity:1}6%{transform:translate3d(-300px,135px,0) rotate(-24deg);opacity:0}100%{opacity:0}}
.valt .vallend{display:block;animation:val 60s linear infinite;animation-delay:8s}
.tw{position:absolute;width:2px;height:2px;border-radius:50%;background:#fff}
@keyframes twinkel{0%,100%{opacity:.25}50%{opacity:1}}
.twinkel .tw{animation:twinkel 3.2s ease-in-out infinite}
.trinity{position:absolute;right:26px;bottom:6px;width:160px;height:160px;transform:rotate(-18deg) scaleY(.5);pointer-events:none}
.trinity .waas{position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle,rgba(186,164,255,.18),rgba(112,162,255,.07) 45%,transparent 70%)}
.trinity .armen{position:absolute;inset:0}
.trinity .armen i{position:absolute;border-radius:50%}
.trinity .kern{position:absolute;left:66px;top:66px;width:28px;height:28px;border-radius:50%;background:radial-gradient(circle,#FFFAF0,rgba(255,238,214,.85) 25%,rgba(255,198,146,.35) 55%,transparent 72%);box-shadow:0 0 18px 6px rgba(255,220,180,.32)}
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
@media (prefers-reduced-motion:reduce){.rm .laag,.rm .wolk,.rm .vallend,.rm .tw,.rm .armen,.rm .route,.rm .lichaam *{animation:none!important}}
.scroller{position:absolute;inset:0;overflow:auto;outline:none;touch-action:none;cursor:grab}
.scroller:active{cursor:grabbing}
.gezoomd .scroller{overflow:hidden}
.omhulsel{position:relative}
.podium{position:absolute;left:0;top:0;touch-action:none;transform-origin:0 0}
.sbnaam{position:absolute;left:24px;top:18px;font-size:32px;letter-spacing:10px;color:rgba(214,228,255,.28);pointer-events:none;text-transform:uppercase}
.sbtijd{position:absolute;left:26px;top:58px;font-size:12px;letter-spacing:1px;color:#7F95C2;pointer-events:none}
svg.lijnen{position:absolute;left:0;top:0;overflow:visible}
.lijn{fill:none;stroke:#9CC4F5;stroke-width:1.3;stroke-opacity:.55;pointer-events:none}
.lijn.gekozen{stroke:#FFFFFF;stroke-opacity:.95;stroke-width:2}
.raak{fill:none;stroke:transparent;stroke-width:14;cursor:pointer;pointer-events:stroke}
.als{font-size:11px;fill:#C9B8FF;pointer-events:none}
.proefaan .lijn{stroke-opacity:.18}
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
.proefaan .lichaam.oproute>svg{filter:drop-shadow(0 0 6px rgba(255,214,130,.95)) drop-shadow(0 0 16px rgba(255,190,90,.5))!important}
.haak{position:absolute;right:-12px;top:50%;width:12px;height:12px;margin-top:-6px;border-radius:50%;background:#0F1A38;border:1.5px solid var(--ijs);opacity:0;cursor:crosshair}
.lichaam:hover .haak,.lichaam.gekozen .haak{opacity:1}
.zon{width:64px;height:64px}
.zon .bol{width:42px;height:42px;border-radius:50%;background:radial-gradient(circle at 38% 35%,#FFF6D8,#FFC75C 45%,#E07B22 80%);box-shadow:0 0 26px 10px rgba(255,186,84,.45),0 0 70px 26px rgba(255,150,60,.18)}
.zon.maan .bol{background:radial-gradient(circle at 38% 35%,#F4F7FF,#C9D6F2 50%,#7F95C2 85%);box-shadow:0 0 22px 8px rgba(190,210,255,.35)}
.zon .naam{color:#FFE2A0;font-weight:500}
.planeet .naam{font-weight:500}
svg{overflow:visible}
.schuif,.schuif-l,.baan,.kantel,.stralen,.staart,.spaken,.wervel{transform-box:view-box}
.baan{transform-origin:28px 28px}.kantel{transform-origin:28px 28px}
@keyframes schuif{to{transform:translateX(-30px)}}@keyframes schuifl{to{transform:translateX(-38px)}}@keyframes baan{to{transform:rotate(360deg)}}
@keyframes kantel{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg)}}
.anim-pl .schuif{animation:schuif 7s linear infinite}.anim-pl .schuif-l{animation:schuifl 16s linear infinite}
.anim-pl .baan{animation:baan 10s linear infinite}.anim-pl .kantel{animation:kantel 12s ease-in-out infinite}
.stralen,.spaken{transform-origin:0 0}
@keyframes fonkel{0%,100%{transform:scale(.78);opacity:.75}50%{transform:scale(1.12);opacity:1}}
@keyframes draaiz{to{transform:rotate(360deg)}}
@keyframes golf{0%{transform:scale(1);opacity:.9}100%{transform:scale(2.6);opacity:0}}
@keyframes flakker{0%,100%{opacity:.75}50%{opacity:1}}
@keyframes twinkel2{0%,100%{opacity:.35}50%{opacity:1}}
.golf{transform-box:fill-box;transform-origin:center}
.anim-fk .fonkel .stralen{animation:fonkel 3.2s ease-in-out infinite}
.anim-fk .straal .stralen{animation:draaiz 48s linear infinite}
.anim-fk .pulsar .stralen{animation:draaiz 3s linear infinite}
.anim-fk .pulsar .golf{animation:golf 2.4s ease-out infinite}
.anim-fk .komeet .staart{animation:flakker 1.7s ease-in-out infinite}
.anim-fk .hoop circle{animation:twinkel2 2.6s ease-in-out infinite}
.anim-ei .supernova .golf{animation:golf 2.6s ease-out infinite}
.anim-ei .supernova .spaken{animation:draaiz 60s linear infinite}
@keyframes wervel{to{stroke-dashoffset:-48}}
.anim-ei .zwart_gat .wervel{animation:wervel 2.2s linear infinite}
.bezoekers{position:absolute;inset:0;overflow:hidden;pointer-events:none}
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
  "Trinity is god": "Trinity is god", "Vrede: iedereen aanbidt haar": "Peace: everyone worships her", "Oorlog 1 · Burenruzie": "War 1 · Feuding neighbours", "Oorlog 2 · Het gestolen pakje": "War 2 · The stolen parcel", "Oorlog 3 · De reuzeninktvis": "War 3 · The giant squid", "Oorlog 4 · De kettingbotsing": "War 4 · The pile-up", "Oorlog 5 · Het zwarte gat op hol": "War 5 · The runaway black hole", "Oorlog 6 · Opstand van de satellieten": "War 6 · Rise of the satellites",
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
    const tw = [[12, 22], [44, 70], [70, 30], [86, 58], [30, 84], [58, 48]]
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
              <div class="wolk" style="left:6%;top:18%;width:46%;height:58%;background:radial-gradient(ellipse at center,rgba(124,92,220,.26),transparent 68%)"></div>
              <div class="wolk" style="left:52%;top:55%;width:42%;height:44%;background:radial-gradient(ellipse at center,rgba(32,150,170,.2),transparent 68%);animation-delay:-7s"></div>
              <div class="wolk" style="left:50%;top:-6%;width:36%;height:40%;background:radial-gradient(ellipse at center,rgba(232,137,58,.15),transparent 68%);animation-delay:-13s"></div>
              <div class="laag l1"></div><div class="laag l2"></div><div class="laag l3"></div>
              ${tw}
              <div class="vallend"></div>
              <div class="bezoekers"></div>
              <div class="trinity"><span class="waas"></span><span class="armen">${stelsel()}</span><span class="kern"></span></div>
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
      .filter(([n, a]) => !(vanzelf && a.oorlog) && (this.w.schieten || !a.schieten) && !(vanzelf && a.zeldzaam && Math.random() > 0.3) && w.kan(n))
      .map(([n]) => n);
  }

  _ruimte() {
    const r = this.shadowRoot, vak = r.querySelector(".lagen .bezoekers");
    if (this._verkeer?.vak !== vak) {
      const sc = r.querySelector(".scroller");
      const camera = () => ({ z: this._zoom || 1, x: this._rand[0] - sc.scrollLeft, y: this._rand[1] - sc.scrollTop });
      const straal = { planeet: 19, zon: 21, ster: 11, nevel: 34, satelliet: 20 };
      const hemel = () => ({
        lichamen: Object.entries(this._huidig.lichamen).map(([id, l]) => ({ id, x: l.x || 0, y: l.y || 0, soort: l.soort, vorm: l.vorm, r: straal[l.soort], el: r.querySelector(`.lichaam[data-id="${CSS.escape(id)}"]`) })),
        lijnen: this._huidig.lijnen.map((l) => [l.van, l.naar]),
        trinity: r.querySelector(".trinity"),
      });
      this._verkeer = new Ruimteverkeer(vak, r.querySelector(".bezoekers.voor"), camera, hemel);
    }
    return this._verkeer;
  }

  _vliegen(soort) {
    return this._ruimte().begin(soort, !!this.w.schieten);
  }

  // Wie aan het sterrenbeeld werkt, heeft geen last van een avontuur.
  _avontuurStop() {
    if (this._verkeer?.bezig && this._verkeer.avontuur) this._verkeer.stop();
  }

  // De knop in het tandwiel: wat je in de lijst koos, of steeds een andere tot je alles gezien hebt.
  _laatZien() {
    if (this._stilstand) return this._melding('Dit apparaat vraagt om minder beweging. Zet "Volg minder beweging" uit om bezoekers te zien.', true);
    if (this._tel) this._velWeg();
    this._verkeer?.stop();
    const keuze = this.s.tafereel;
    if (keuze) {
      const a = AVONTUREN[keuze];
      if (!this.w.schieten && (a?.schieten || SCHIETGRAAG.includes(keuze))) return this._melding("Hierin wordt geschoten. Zet Schieten aan om dit te zien.", true);
      if (!this._vliegen(keuze)) this._melding(a?.nodig ? `Hiervoor moet er ${a.nodig} in beeld staan. Zoom uit of kies een ander moment.` : "Dit kan nu niet.", true);
      return;
    }
    const kan = new Set([...this._avonturen(), ...this._ontmoetingen(), ...Object.keys(BEZOEKERS), ...(this.w.schieten ? Object.keys(EASTEREGG) : [])]);
    this._gezien ||= new Set();
    let over = [...kan].filter((n) => !this._gezien.has(n));
    if (!over.length) {
      this._gezien.clear();
      over = [...kan];
    }
    // Eerst wat er met het eigen sterrenbeeld gebeurt.
    const eigen = over.filter((n) => AVONTUREN[n]), nu = een(eigen.length && Math.random() < 0.7 ? eigen : over);
    this._gezien.add(nu);
    this._vliegen(nu);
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
    h.classList.toggle("anim-pl", !!w.planeten);
    h.classList.toggle("anim-fk", !!w.fonkel);
    h.classList.toggle("anim-ei", !!w.einde);
    h.classList.toggle("anim-gas", !!w.gas);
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
    this._avontuurStop();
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
      <svg class="lijnen" width="${W}" height="${H}"></svg>`;
    for (const [id, l] of Object.entries(L)) html += this._lichaam(id, l, route.has(id));
    podium.innerHTML = html;
    podium.classList.toggle("proefaan", !!this.s.proef);
    this._lijnen();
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
    const uid = veiligId(id);
    const kl = `lichaam ${l.soort} ${this.s.sel === id ? "gekozen" : ""} ${opRoute ? "oproute" : ""}`;
    const pos = `left:${l.x || 0}px;top:${l.y || 0}px`;
    const label = l.soort === "satelliet" ? this._speakerNaam(l) : l.naam || "";
    const naam = `<span class="naam">${esc(label)}</span>`;
    const haak = `<span class="haak" data-haak="${esc(id)}" title="Sleep naar een ander hemellichaam om te verbinden"></span>`;
    if (l.soort === "zon") return `<div class="${kl} ${l.maan ? "maan" : ""}" data-id="${esc(id)}" style="${pos}"><span class="bol"></span>${naam}${haak}</div>`;
    if (l.soort === "planeet") return `<div class="${kl}" data-id="${esc(id)}" style="${pos}">${svgPlaneet(uid, l)}${naam}${haak}</div>`;
    if (l.soort === "ster") return `<div class="${kl}" data-id="${esc(id)}" style="${pos}">${svgSter(uid, l)}${naam}${haak}</div>`;
    if (l.soort === "nevel") return `<div class="${kl}" data-id="${esc(id)}" style="${pos}">${this._nevel(l)}<b>${esc(l.naam || "Keuze")}</b>${haak}</div>`;
    return `<div class="${kl}" data-id="${esc(id)}" style="${pos}">${svgEinde(uid, l)}${naam}</div>`;
  }

  _lijnen(tijdelijk) {
    const sb = this._huidig;
    const L = sb.lichamen;
    let html = "";
    sb.lijnen.forEach((lijn, i) => {
      const a = L[lijn.van], b = L[lijn.naar];
      if (!a || !b) return;
      const d = `M${a.x} ${a.y} L${b.x} ${b.y}`;
      html += `<path class="lijn ${this.s.lijn === i ? "gekozen" : ""}" d="${d}"></path><path class="raak" data-lijn="${i}" d="${d}"></path>`;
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
    if (haak || lichaam) this._avontuurStop();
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
    this._lijnen();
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
      ${this._schakel("draai", "Draaiende Trinity", "Het sterrenstelsel van Trinity draait in de verte.")}
      ${this._schakel("bezoekers", "Bezoekers", "Af en toe komt er iets langs: een astronaut, een alien, de Nachtvlinder, de Komeetjagers…")}
      ${this._schakel("ontmoetingen", "Ontmoetingen", "Heel soms beleven de bezoekers iets met elkaar: een redding, een aanval, een lift…")}
      ${this._schakel("schieten", "Schieten", "De Komeetjagers en de boze aliens mogen schieten.")}
      ${this._schakel("avonturen", "Interactie met je sterrenbeeld", "Soms beleven ze iets met je planeten, sterren en lijnen. Je sterrenbeeld zelf verandert daar nooit van.")}
      <label class="veld">Laat er een zien<select data-veld="tafereel"><option value="">Verras me</option>${[["Trinity is god", Object.entries(AVONTUREN).filter(([, a]) => a.zeldzaam).map(([k, a]) => [k, a.naam])], ["Met je sterrenbeeld", Object.entries(AVONTUREN).filter(([, a]) => !a.zeldzaam).map(([k, a]) => [k, a.naam])], ["Ontmoetingen", ONTMOETNAAM], ["Bezoekers", BEZOEKNAAM]].map(([kop, l]) => `<optgroup label="${kop}">${l.map(([k, n]) => `<option value="${k}" ${this.s.tafereel === k ? "selected" : ""}>${esc(n)}</option>`).join("")}</optgroup>`).join("")}</select></label>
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
      <div class="klein">De hemel beweegt alleen als dit paneel open is; het werk doet de grafische kaart.</div>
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
      return this._weergaveBewaar();
    }
    if (t.dataset.snelheid) {
      this.w.snelheid = t.dataset.snelheid;
      return this._weergaveBewaar();
    }
    if (t.dataset.alles) {
      for (const k of ["drift", "adem", "vallend", "twinkel", "draai", "route", "bezoekers", "ontmoetingen", "avonturen", "planeten", "fonkel", "einde", "gas"]) this.w[k] = t.dataset.alles === "1";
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

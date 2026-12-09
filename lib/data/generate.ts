// Altamar Distribuciones S.A. — empresa ficticia. Dataset sintético coherente para la demo de Cognis Analytics.
// Todos los módulos leen de estos mismos hechos: lo que se vende en Ventas es lo que entra en el P&L, en Compras y en Stock.
import type { Dataset, Month, Supplier, Family, Product, Vendor, Client, StockItem, PurchaseOrder } from './types'

export function generateDataset(): Dataset {
  let seed = 20261203;
  const rnd = (): number => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const R = (a: number, b: number): number => a + (b - a) * rnd();
  const gauss = (): number => { const u = rnd() || 1e-9, v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185 * v); };
  const wpick = (w: number[]): number => { let t = 0; for (const x of w) t += x; let r = rnd() * t; for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) return i; } return w.length - 1; };

  const NM = 35; // ene-2024 .. nov-2026
  const MES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const months: Month[] = [...Array(NM)].map((_, i) => ({ i, y: 2024 + Math.floor(i / 12), m: i % 12, lab: MES[i % 12] + ' ' + String(2024 + Math.floor(i / 12)).slice(2), mes: MES[i % 12] }));

  const ZONES = ['AMBA', 'Centro', 'Litoral', 'Cuyo', 'NOA', 'NEA', 'Patagonia'];
  const ZW = [35, 18, 14, 10, 9, 7, 7];
  const ZT = [.10, .13, .12, .16, .14, .17, .19]; // objetivo de crecimiento con el que se armó el presupuesto
  const CH = ['Supermercados', 'Autoservicios', 'Mayoristas', 'Perfumerías', 'Horeca'];
  const CW = [20, 35, 15, 15, 15];
  const CHM = [2.4, .8, 3.0, .7, .6];
  const CHD = [1.25, .9, 1.35, .85, .8];
  const BR = ['CD Buenos Aires', 'CD Córdoba', 'CD Rosario', 'CD Mendoza'];
  const ZB = [0, 1, 2, 3, 1, 2, 3];

  const LN = ['Bebidas', 'Almacén', 'Desayuno', 'Limpieza', 'Cuidado personal', 'Snacks'];
  const SEA = [
    [1.35, 1.25, 1.05, .9, .8, .75, .78, .8, .9, 1, 1.15, 1.4],
    [.97, .94, 1.02, 1, 1.02, 1, 1.02, 1, .99, 1.01, 1.03, 1.12],
    [.85, .85, .95, 1.05, 1.12, 1.18, 1.2, 1.15, 1.05, .95, .88, .9],
    [.96, .93, 1.01, 1, 1.01, .99, 1, 1, 1, 1.02, 1.04, 1.1],
    [.97, .94, 1, 1, 1.02, 1, 1, 1, 1, 1.02, 1.06, 1.2],
    [1.15, 1.08, 1.02, .95, .92, .9, .95, .95, .98, 1, 1.05, 1.25]];
  const PGR = [.0045, .004, .005, .004, .0058, .0045];
  const CGR = [.004, .0042, .0048, .0038, .0028, .0045];
  const PI: number[][] = LN.map((_, l) => { const a: number[] = []; let p = 1; for (let m = 0; m < NM; m++) { a.push(p); p *= 1 + PGR[l]; } return a; });
  const CI: number[][] = LN.map((_, l) => { const a: number[] = []; let c = 1; for (let m = 0; m < NM; m++) { a.push(c); c *= 1 + (l === 0 && m >= 22 ? .011 : CGR[l]); } return a; });

  const FAMS: [string, string, number, number, string, string[]][] = [
    ['Bebidas', 'Gaseosas', 1.9, .24, 'Embotelladora del Sur', ['Cola 2,25 L', 'Cola sin azúcar 1,5 L', 'Lima-limón 2,25 L', 'Naranja 1,5 L', 'Pomelo 1,5 L', 'Tónica 1,5 L']],
    ['Bebidas', 'Aguas', .9, .31, 'Embotelladora del Sur', ['Agua mineral 2 L', 'Agua con gas 1,5 L', 'Saborizada pera 1,5 L', 'Saborizada pomelo 1,5 L', 'Bidón 6,25 L', 'Agua mineral 500 ml']],
    ['Bebidas', 'Jugos', 1.4, .28, 'Embotelladora del Sur', ['Jugo naranja 1 L', 'Jugo multifruta 1 L', 'Jugo manzana 1 L', 'Jugo durazno 1 L', 'Jugo en polvo naranja x18', 'Jugo en polvo limón x18']],
    ['Bebidas', 'Cervezas', 2.2, .22, 'Cervecería Cerro Alto', ['Cerveza rubia 1 L', 'Cerveza rubia lata 473 ml', 'Cerveza negra 1 L', 'Cerveza roja lata 473 ml', 'Cerveza IPA lata 473 ml', 'Cerveza sin alcohol 1 L']],
    ['Almacén', 'Aceites', 3.1, .2, 'Aceitera Pampeana', ['Aceite girasol 900 ml', 'Aceite girasol 1,5 L', 'Aceite mezcla 900 ml', 'Aceite oliva 500 ml', 'Aceite maíz 900 ml', 'Aceite girasol 5 L']],
    ['Almacén', 'Pastas', 1.2, .3, 'Molinos La Llanura', ['Spaghetti 500 g', 'Mostachol 500 g', 'Tirabuzón 500 g', 'Fideo al huevo 500 g', 'Ñoquis secos 500 g', 'Lasagna 500 g']],
    ['Almacén', 'Arroz y legumbres', 1.5, .27, 'Molinos La Llanura', ['Arroz largo fino 1 kg', 'Arroz doble carolina 1 kg', 'Arroz integral 1 kg', 'Lentejas 400 g', 'Garbanzos 400 g', 'Porotos alubia 400 g']],
    ['Almacén', 'Conservas', 1.8, .31, 'Alimentos del Valle', ['Tomate perita 400 g', 'Puré de tomate 520 g', 'Arvejas 300 g', 'Choclo cremoso 300 g', 'Atún al natural 170 g', 'Durazno en almíbar 820 g']],
    ['Desayuno', 'Café', 6.5, .34, 'Cafés y Yerbas del Norte', ['Café molido 500 g', 'Café molido 250 g', 'Café instantáneo 170 g', 'Café en grano 1 kg', 'Café cápsulas x10', 'Café torrado 500 g']],
    ['Desayuno', 'Yerba', 3.6, .25, 'Cafés y Yerbas del Norte', ['Yerba con palo 1 kg', 'Yerba sin palo 1 kg', 'Yerba suave 500 g', 'Yerba compuesta 500 g', 'Yerba barbacuá 1 kg', 'Yerba despalada 500 g']],
    ['Desayuno', 'Galletitas', 1.1, .33, 'Dulces Aconcagua', ['Crackers 300 g', 'Galletitas vainilla 300 g', 'Rellenas chocolate 120 g', 'Galletitas integrales 200 g', 'Galletitas de agua 3x100 g', 'Surtidas 400 g']],
    ['Desayuno', 'Lácteos larga vida', 1.3, .21, 'Lácteos Las Tunas', ['Leche entera 1 L', 'Leche descremada 1 L', 'Leche chocolatada 1 L', 'Leche en polvo 800 g', 'Crema 200 ml', 'Dulce de leche 400 g']],
    ['Limpieza', 'Detergentes', 1.7, .36, 'Química Austral', ['Lavavajillas 500 ml', 'Lavavajillas 750 ml', 'Lavandina 1 L', 'Limpiador de pisos 900 ml', 'Desengrasante 500 ml', 'Limpiavidrios 500 ml']],
    ['Limpieza', 'Lavandería', 5.2, .32, 'Química Austral', ['Jabón líquido 3 L', 'Jabón en polvo 800 g', 'Suavizante 900 ml', 'Jabón líquido 800 ml', 'Quitamanchas 450 ml', 'Jabón en pan x2']],
    ['Limpieza', 'Papel', 2.8, .26, 'Papelera del Litoral', ['Papel higiénico x4', 'Papel higiénico x12', 'Rollo de cocina x3', 'Servilletas x70', 'Pañuelos x6', 'Higiénico doble hoja x4']],
    ['Cuidado personal', 'Shampoo', 4.2, .4, 'Laboratorios Brisa', ['Shampoo 400 ml', 'Acondicionador 400 ml', 'Shampoo anticaspa 200 ml', 'Shampoo niños 400 ml', 'Crema de peinar 300 ml', 'Shampoo sólido 80 g']],
    ['Cuidado personal', 'Jabones', 1, .38, 'Laboratorios Brisa', ['Jabón de tocador 90 g', 'Jabón de tocador x3', 'Jabón líquido 250 ml', 'Jabón glicerina 120 g', 'Jabón exfoliante 120 g', 'Repuesto jabón líquido 400 ml']],
    ['Cuidado personal', 'Cuidado oral', 2.4, .37, 'Laboratorios Brisa', ['Crema dental 90 g', 'Crema dental blanqueadora', 'Cepillo dental medio', 'Enjuague bucal 500 ml', 'Hilo dental 50 m', 'Crema dental niños']],
    ['Snacks', 'Snacks salados', 1.6, .35, 'Dulces Aconcagua', ['Papas fritas 150 g', 'Palitos salados 150 g', 'Maní salado 200 g', 'Chizitos 120 g', 'Mix frutos secos 100 g', 'Nachos 200 g']],
    ['Snacks', 'Golosinas', .7, .39, 'Dulces Aconcagua', ['Alfajor triple', 'Chocolate con leche 100 g', 'Caramelos 800 g', 'Chicles x20', 'Turrón 25 g', 'Barra de cereal x6']]];

  const supNames: string[] = [...new Set(FAMS.map(f => f[4]))];
  const SUP: Supplier[] = supNames.map((n, i) => ({ id: i, n, pago: Math.round(R(28, 70) / 5) * 5, lead: Math.round(R(5, 24)), otif: R(.8, .985) }));
  SUP[0].otif = .86; SUP[0].lead = 9;
  const FAM: Family[] = FAMS.map((f, i) => ({ id: i, l: LN.indexOf(f[0]), n: f[1], base: f[2], mg: f[3], sup: supNames.indexOf(f[4]), fd: [.035, -.02, .01, .04, -.025, .015, -.01, .0, .02, .03, -.015, .025, .03, .035, -.02, .005, -.025, .0, .01, -.03][i] }));

  const P: Product[] = []; const LCODE = ['BEB', 'ALM', 'DES', 'LIM', 'CUP', 'SNK'];
  FAMS.forEach((f, fi) => {
    const pops = [1.7, 1.3, 1, .8, .6, .45].map(x => x * R(.8, 1.2));
    f[5].forEach((nm, k) => {
      const price = f[2] * R(.7, 1.45) * (nm.match(/5 L|6,25 L|3 L|1 kg|x12|800 g/) ? 1.9 : 1);
      const mg = Math.min(.46, Math.max(.14, f[3] + R(-.04, .04)));
      P.push({ id: P.length, n: nm, f: fi, l: FAM[fi].l, code: LCODE[FAM[fi].l] + '-' + String(100 + P.length * 7).padStart(4, '0'), price, cost: price * (1 - mg), pop: pops[k], dead: -1 });
    });
  });
  // SKUs que dejan de rotar (descontinuados sin liquidar)
  [9, 23, 41, 58, 77, 95, 113].forEach(i => { P[i].dead = 28; });

  const VEND: Vendor[] = [
    ['Martina Sosa', 0, .14, .055], ['Lucas Ferreyra', 0, .02, .095], ['Valentina Ríos', 0, .08, .06], ['Tomás Aguirre', 0, -.05, .105],
    ['Camila Ledesma', 1, .11, .05], ['Joaquín Paz', 1, .03, .075], ['Florencia Godoy', 2, .09, .065], ['Matías Quiroga', 2, -.03, .09],
    ['Agustina Molina', 3, .16, .06], ['Nicolás Herrera', 4, .05, .08], ['Sofía Benítez', 5, .12, .07], ['Franco Medina', 6, .01, .085]]
    .map((v, i) => ({ id: i, n: v[0] as string, z: v[1] as number, skill: v[2] as number, disc: v[3] as number }));

  const PREF = [['Supermercado', 'Súper', 'Hipermercado'], ['Autoservicio', 'Minimercado', 'Almacén'], ['Mayorista', 'Distribuidora', 'Comercial'], ['Perfumería', 'Farmacia', 'Perfumería'], ['Hotel', 'Restaurante', 'Parrilla', 'Café']];
  const CORE = ['Don Pedro', 'La Esquina', 'El Trébol', 'San Martín', 'Los Andes', 'La Estrella', 'El Sol', 'Del Centro', 'La Paloma', 'Santa Rita', 'El Faro', 'Las Acacias', 'La Rueda', 'Nueva Era', 'El Progreso', 'San Cayetano', 'La Colonia', 'Los Pinos', 'El Ceibo', 'Belgrano', 'La Cumbre', 'El Molino', 'Los Robles', 'El Puente', 'La Plaza', 'Mitre', 'Don Luis', 'Doña Rosa', 'El Galpón', 'La Cabaña', 'Rivadavia', 'Los Olivos', 'El Mirador', 'La Huella', 'San José', 'El Jacarandá', 'Las Lomas', 'Del Valle', 'Los Álamos', 'La Victoria', 'El Arco', 'La Fuente', 'Don Tito', 'Hermanos Ruiz', 'Hermanos Díaz', 'Lucero', 'El Hornero', 'La Perla', 'Costa Azul', 'El Algarrobo', 'Tres Cerros', 'Punta Norte', 'Río Blanco', 'La Posta', 'Barrio Norte', 'Sol de Mayo', 'Bahía', 'El Cardón', 'Los Tilos', 'Ruta 40', 'La Delfina', 'Don Atilio', 'El Aljibe', 'Las Moras', 'San Expedito', 'Familia Gómez', 'El Retiro', 'Nogalito', 'La Ribera', 'Cumbres'];
  const AFF = [[1.2, 1, 1, 1, 1, 1], [1.1, 1.2, 1.1, .9, .7, 1.2], [1.2, 1.3, 1.1, 1, .7, 1.1], [.1, .1, .2, 1.4, 2.4, .4], [1.8, 1.4, 1.2, .5, .2, .4]];
  const used = new Set<string>(); const CL: Client[] = [];
  for (let i = 0; i < 180; i++) {
    const ch = wpick(CW), z = wpick(ZW);
    let n: string, tries = 0;
    do { n = PREF[ch][Math.floor(rnd() * PREF[ch].length)] + ' ' + CORE[Math.floor(rnd() * CORE.length)]; tries++; } while (used.has(n) && tries < 40);
    if (used.has(n)) n += ' ' + (i + 2); used.add(n);
    const vz = VEND.filter(v => v.z === z); const v = vz[Math.floor(rnd() * vz.length)];
    const r = rnd();
    CL.push({
      id: i, n, ch, z, b: ZB[z], v: v.id,
      size: Math.exp(gauss() * .7) * CHM[ch],
      start: rnd() < .74 ? 0 : Math.floor(R(12, 34)),
      churn: r < .1 ? Math.floor(R(13, 32)) : -1,
      decl: (r >= .1 && r < .18) ? Math.floor(R(27, 33)) : -1,
      g: R(-.03, .19), pay: rnd() < .6 ? 0 : rnd() < .75 ? 1 : 2,
      aff: AFF[ch].map(x => x * R(.6, 1.4)), skip: (ch === 1 || ch >= 3) ? R(.06, .42) : R(.02, .12),
      fam: [], ar: [], limit: 0
    });
  }
  // surtido de cada cliente: qué familias compra (base de la venta cruzada)
  CL.forEach((c, i) => {
    const lmax = Math.max(...c.aff);
    c.fam = FAMS.map((f, fi) => rnd() < Math.min(.95, Math.max(.08, .12 + .62 * c.aff[LN.indexOf(f[0])] / lmax + .08 * Math.log(c.size + .3))) ? 1 : 0);
    if (c.fam.reduce((a, b) => a + b, 0) < 3) c.fam = c.fam.map((x, fi) => x || (fi % 7 === i % 7 ? 1 : 0));
    if (c.start > 0 && i % 5 === 0) c.churn = c.start + 1; // compraron una sola vez
  });
  const sz = CL.reduce((s, c) => s + (c.start === 0 ? c.size : 0), 0);
  const BASE = 2.85e6 / sz;

  // ---- Hechos de venta: una fila por cliente × SKU × mes
  const FM: number[] = [], FC: number[] = [], PP: number[] = [], FQ: number[] = [], FG: number[] = [], FN: number[] = [], FK: number[] = [];
  const famByLine: number[][] = LN.map((_, l) => FAM.filter(f => f.l === l).map(f => f.id));
  const skuByFam: Product[][] = FAM.map(f => P.filter(p => p.f === f.id));
  for (let m = 0; m < NM; m++) {
    const mo = m % 12;
    for (const c of CL) {
      if (m < c.start || (c.churn >= 0 && m >= c.churn)) continue;
      if (rnd() < c.skip) continue;
      const v = VEND[c.v];
      let val = BASE * c.size * Math.pow(1 + c.g + v.skill, m / 12) * (1 + .12 * gauss());
      if (c.decl >= 0 && m >= c.decl) val *= Math.pow(.8, m - c.decl + 1);
      if (c.start > 0 && m - c.start < 4) val *= .45 + .14 * (m - c.start);
      const k = Math.max(3, Math.min(16, Math.round(3 + Math.sqrt(c.size) * 5 + R(-1, 2))));
      const lw = c.aff.map((a, l) => a * SEA[l][mo]);
      for (let j = 0; j < k; j++) {
        let l = wpick(lw); let fams = famByLine[l].filter(f => c.fam[f]);
        if (!fams.length) { fams = FAMS.map((_, f) => f).filter(f => c.fam[f]); }
        const fi = fams[Math.floor(rnd() * fams.length)]; l = FAM[fi].l;
        const skus = skuByFam[fi]; const p = skus[wpick(skus.map(s => (s.dead >= 0 && m >= s.dead) ? 0 : s.pop))];
        const share = val / k * Math.exp(gauss() * .4) * SEA[l][mo];
        const price = p.price * PI[l][m];
        const q = Math.max(1, Math.round(share / price));
        const g = q * price;
        const d = Math.max(0, Math.min(.26, v.disc * CHD[c.ch] + FAM[fi].fd + R(-.015, .02) + (rnd() < .08 ? .06 : 0)));
        FM.push(m); FC.push(c.id); PP.push(p.id); FQ.push(q); FG.push(g); FN.push(g * (1 - d)); FK.push(q * p.cost * CI[l][m]);
      }
    }
  }
  const facts = { M: Uint8Array.from(FM), C: Uint16Array.from(FC), P: Uint16Array.from(PP), Q: Float32Array.from(FQ), G: Float64Array.from(FG), N: Float64Array.from(FN), K: Float64Array.from(FK), len: FM.length };

  // ---- Cuenta corriente al 30/11/2026
  const cm = new Float64Array(CL.length * NM);
  for (let i = 0; i < facts.len; i++) cm[facts.C[i] * NM + facts.M[i]] += facts.N[i];
  const AGB = [[.86, .14, 0, 0, 0], [.55, .3, .12, .03, 0], [.3, .25, .2, .12, .13]];
  CL.forEach(c => {
    const last2 = cm[c.id * NM + 34] + cm[c.id * NM + 33];
    let avg = 0, n = 0; for (let m = 23; m < 35; m++) { avg += cm[c.id * NM + m]; n++; } avg /= n;
    const bal = last2 * [.85, 1.15, 1.55][c.pay] * R(.85, 1.1);
    c.ar = AGB[c.pay].map(x => x * bal);
    if (c.churn >= 0 && c.pay > 0) { const lp = cm[c.id * NM + c.churn - 1] || avg; c.ar[4] += lp * R(.3, .8); }
    c.limit = Math.max(2000, Math.round(avg * [2.3, 1.9, 1.35][c.pay] / 500) * 500);
  });

  // ---- Stock por SKU y depósito (unidades; se escala contra el inventario contable en la app)
  const avgU = new Float64Array(P.length), oldU = new Float64Array(P.length), brU: number[][] = P.map(() => [0, 0, 0, 0]);
  for (let i = 0; i < facts.len; i++) {
    const m = facts.M[i];
    if (m >= 32) avgU[facts.P[i]] += facts.Q[i] / 3;
    if (m >= 12 && m < 24) oldU[facts.P[i]] += facts.Q[i];
    if (m >= 29) brU[facts.P[i]][CL[facts.C[i]].b] += facts.Q[i];
  }
  const ST: StockItem[] = P.map((p, i) => {
    let cover: number; const r = rnd();
    if (p.dead >= 0) cover = -1; else if (r < .07) cover = 0; else if (r < .17) cover = R(3, 13); else if (r < .91) cover = R(20, 58); else cover = R(75, 125);
    const units = cover < 0 ? Math.round(oldU[i] / 12 * R(2, 4)) : Math.round(avgU[i] / 30 * cover);
    const tot = brU[i].reduce((a, b) => a + b, 0) || 1;
    return { units, br: brU[i].map(x => x / tot), sbr: [], tr: null };
  });

  // ---- Órdenes de compra abiertas
  const PO: PurchaseOrder[] = [];
  for (let i = 0; i < 14; i++) {
    const s = Math.floor(rnd() * SUP.length); const em = Math.floor(R(15, 30));
    const lead = SUP[s].lead; const d = em + lead; // día contado desde el 1/11
    const eta = d > 30 ? (d - 30) + '/12/2026' : d + '/11/2026';
    const late = d <= 32 ? 33 - d : 0; // hoy = 3/12/2026
    PO.push({ id: 'OC-' + (48210 + i * 13), sup: s, em: em + '/11/2026', eta, amt: Math.round(R(8, 140)) * 1000, st: late ? 'Atrasada' : rnd() < .5 ? 'En tránsito' : 'Confirmada', late, d });
  }

  // ---- Día de compra dentro de cada mes (para recencia y frecuencia en días)
  const cday = new Uint8Array(CL.length * NM);
  for (let k = 0; k < cm.length; k++) if (cm[k] > 0) cday[k] = 1 + Math.floor(rnd() * 28);
  // ---- Stock: reparto por depósito con desbalance y mercadería en tránsito
  ST.forEach(s => {
    const raw = s.br.map(x => x * Math.pow(R(.2, 2.2), 1.4)); const t = raw.reduce((a, b) => a + b, 0) || 1; s.sbr = raw.map(x => x / t);
    s.tr = rnd() < .5 ? { f: R(.7, 1.8), eta: Math.round(R(3, 38)) } : null;
  });

  return { months, NM, ZONES, ZT, CH, BR, LN, PI, CI, FAM, SUP, P, VEND, CL, facts, cm, cday, ST, PO, ZB, company: 'Altamar Distribuciones' };
}

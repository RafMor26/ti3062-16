// Arcana Manager · repetición 3D de una partida en el Valle de Arcana (mapa, personajes y criaturas hechos en Blender).
// Solo DIBUJA lo que ya calculó y guardó el servidor (ganador, K/D/A de cada jugador, dracos y duración); no decide
// ni envía nada (RNF-04). Lo que el servidor no guarda (dónde y cuándo cae cada baja o cada torre) se reparte con un
// azar fijo por partida y una simulación de paso fijo, así que la misma partida se ve siempre igual.
import * as THREE from './vendor/three.min.js';

const { GLTFLoader } = THREE;
const caja = document.getElementById('arena3d');
if (caja) iniciar(caja).catch(e => { caja.remove(); console.warn('Repetición 3D no disponible:', e); });   // queda el minimapa 2D

async function iniciar(caja) {
  const prueba = document.createElement('canvas');
  if (!prueba.getContext('webgl2') || matchMedia('(prefers-reduced-motion: reduce)').matches) throw new Error('sin 3D');
  const datos = JSON.parse(caja.dataset.partida);
  const dracos = JSON.parse(caja.dataset.dracos || '[]');
  const ganador = caja.dataset.ganador, perdedor = ganador === 'azul' ? 'rojo' : 'azul';
  const nombreEq = l => caja.dataset[l] || l;
  const minutos = +caja.dataset.minutos || 30;
  let semilla = (+caja.dataset.id || 1) * 2654435761 >>> 0;
  const azar = () => { semilla = (semilla + 0x6D2B79F5) >>> 0; let t = semilla; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  let semV = 12345; const azarV = () => (semV = (semV * 16807) % 2147483647) / 2147483647;   // solo para efectos visuales
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ================================================================ escena
  const lienzo = document.createElement('canvas'); lienzo.className = 'arena-lienzo';
  const hud = document.createElement('div'); hud.className = 'arena-hud';
  const etiquetas = document.createElement('div'); etiquetas.className = 'arena-etiquetas';
  const aviso = document.createElement('p'); aviso.className = 'arena-cargando'; aviso.textContent = 'Cargando el Valle de Arcana…';
  caja.append(lienzo, etiquetas, hud, aviso);
  const render = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true });
  render.setPixelRatio(Math.min(2, devicePixelRatio)); render.outputColorSpace = THREE.SRGBColorSpace;
  render.shadowMap.enabled = true; render.shadowMap.type = THREE.PCFShadowMap;
  const escena = new THREE.Scene(); escena.background = new THREE.Color('#161c19'); escena.fog = new THREE.Fog('#161c19', 190, 330);
  const camara = new THREE.PerspectiveCamera(38, 16 / 9, 1, 500);
  escena.add(new THREE.HemisphereLight('#d8e6ff', '#2f3a26', 1.15));
  const sol = new THREE.DirectionalLight('#ffe9c7', 2.6); sol.position.set(-45, 82, -35);   // misma dirección que la luz horneada
  sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0008; sol.shadow.normalBias = 0.04;
  Object.assign(sol.shadow.camera, { left: -72, right: 72, top: 72, bottom: -72, near: 10, far: 220 }); sol.shadow.camera.updateProjectionMatrix();
  escena.add(sol);

  const [gltf, bin] = await Promise.all([new GLTFLoader().loadAsync('modelos/arena.glb'), fetch('modelos/arena-altura.bin').then(r => r.arrayBuffer())]);
  const ALT = new Uint16Array(bin), NA = 257, LA = 64;
  const altura = (x3, z3) => {   // three (x, z) → Blender (x, -z)
    const fx = Math.min(NA - 1.001, Math.max(0, (x3 + LA) / (2 * LA) * (NA - 1))), fy = Math.min(NA - 1.001, Math.max(0, (-z3 + LA) / (2 * LA) * (NA - 1)));
    const i = Math.floor(fx), j = Math.floor(fy), tx = fx - i, ty = fy - j, h = (a, b) => ALT[b * NA + a] / 1000 - 3;
    return h(i, j) * (1 - tx) * (1 - ty) + h(i + 1, j) * tx * (1 - ty) + h(i, j + 1) * (1 - tx) * ty + h(i + 1, j + 1) * tx * ty;
  };
  const suelo = (x3, z3) => Math.max(altura(x3, z3), -0.5);

  // ---------------- caminos: rejilla de lo caminable (bajo 1 m y dentro de la muralla) y búsqueda A*
  // Los acantilados de la jungla no se cruzan: los campeones siguen los senderos, las líneas y el río.
  const CEL = (2 * LA) / (NA - 1);
  const libre = new Uint8Array(NA * NA);
  for (let j = 0; j < NA; j++) for (let i = 0; i < NA; i++) {
    const x = -LA + i * CEL, y = -LA + j * CEL;
    libre[j * NA + i] = ALT[j * NA + i] / 1000 - 3 < 1.0 && Math.max(Math.abs(x), Math.abs(y)) < 48.5 ? 1 : 0;
  }
  const caminable = new Uint8Array(libre);   // margen de una celda para el cuerpo
  for (let j = 1; j < NA - 1; j++) for (let i = 1; i < NA - 1; i++) {
    const k = j * NA + i;
    if (libre[k] && (!libre[k - 1] || !libre[k + 1] || !libre[k - NA] || !libre[k + NA])) caminable[k] = 0;
  }
  const celdaDe = p => [Math.round((p.x + LA) / CEL), Math.round((-p.z + LA) / CEL)];
  const puntoDe = (i, j) => new THREE.Vector3(-LA + i * CEL, 0, -(-LA + j * CEL));
  const pisable = (i, j) => i >= 0 && j >= 0 && i < NA && j < NA && caminable[j * NA + i] === 1;
  function cercana(i, j) {   // celda caminable más próxima (por si el destino cae en roca)
    if (pisable(i, j)) return [i, j];
    for (let r = 1; r < 14; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      if (Math.max(Math.abs(di), Math.abs(dj)) === r && pisable(i + di, j + dj)) return [i + di, j + dj];
    }
    return [i, j];
  }
  function vista(a, b) {   // ¿hay camino recto entre a y b sin pisar roca?
    const d = plano(a, b), n = Math.ceil(d / (CEL * 0.6));
    for (let k = 1; k < n; k++) {
      const f = k / n, [i, j] = celdaDe({ x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f });
      if (!pisable(i, j)) return false;
    }
    return true;
  }
  const gCost = new Float32Array(NA * NA), padre = new Int32Array(NA * NA), visto = new Uint32Array(NA * NA);
  let marca = 0;
  function aEstrella(desde, hasta) {
    const [si, sj] = cercana(...celdaDe(desde)), [gi, gj] = cercana(...celdaDe(hasta));
    const ini = sj * NA + si, fin = gj * NA + gi;
    marca++; const heap = [], hq = (i, j) => Math.hypot(i - gi, j - gj);
    const push = (k, f) => { heap.push([f, k]); let c = heap.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let c = 0; for (;;) { const l = 2 * c + 1, r = l + 1; let m = c; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m; } } return top; };
    visto[ini] = marca; gCost[ini] = 0; padre[ini] = -1; push(ini, hq(si, sj));
    let n = 0;
    while (heap.length && n++ < 40000) {
      const [, k] = pop(); if (k === fin) break;
      const i = k % NA, j = (k / NA) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = i + di, nj = j + dj; if (!pisable(ni, nj)) continue;
        if (di && dj && (!pisable(i + di, j) || !pisable(i, j + dj))) continue;   // sin cortar esquinas de roca
        const nk = nj * NA + ni, g = gCost[k] + (di && dj ? 1.4142 : 1);
        if (visto[nk] === marca && g >= gCost[nk]) continue;
        visto[nk] = marca; gCost[nk] = g; padre[nk] = k; push(nk, g + hq(ni, nj));
      }
    }
    if (visto[fin] !== marca) return null;
    const celdas = []; for (let k = fin; k !== -1; k = padre[k]) celdas.push(k);
    celdas.reverse();
    const pts = celdas.map(k => puntoDe(k % NA, (k / NA) | 0));
    const lisa = [pts[0]];   // se queda solo con los quiebres (línea de vista)
    let a = 0;
    while (a < pts.length - 1) { let b = pts.length - 1; while (b > a + 1 && !vista(pts[a], pts[b])) b--; lisa.push(pts[b]); a = b; }
    return lisa;
  }
  const mundo = gltf.scene; escena.add(mundo); aviso.remove();
  const obj = n => mundo.getObjectByName(n);
  const aniso = render.capabilities.getMaxAnisotropy();
  mundo.traverse(o => { if (!o.isMesh) return;
    o.castShadow = o.name !== 'agua' && !o.name.startsWith('llamas'); o.receiveShadow = true;
    for (const k of ['map', 'normalMap']) if (o.material[k]) o.material[k].anisotropy = aniso; });
  const agua = obj('agua');
  if (agua) { Object.assign(agua.material, { transparent: true, depthWrite: false, opacity: 0.74, roughness: 0.35 }); agua.material.color.set('#8fb4bd'); }
  const llamas = obj('llamas');
  const PLANT = {};
  for (const n of ['pj_tanque', 'pj_luchador', 'pj_asesino', 'pj_mago', 'pj_tirador', 'pj_soporte', 'sb_melee', 'sb_mago', 'cr_lobo', 'cr_golem', 'cr_escarabajo']) { PLANT[n] = obj(n); if (PLANT[n]) PLANT[n].visible = false; }
  const draco = obj('draco'), coloso = obj('coloso');

  // ================================================================ mapa (Blender (x, y) → three (x, -y))
  const v = (x, y) => new THREE.Vector3(x, 0, -y);
  const LINEAS = { sup: [v(-42, -34), v(-42, 42), v(34, 42)], mid: [v(-34, -34), v(34, 34)], inf: [v(-34, -42), v(42, -42), v(42, 34)] };
  const BASE = { azul: v(-40, -40), rojo: v(40, 40) };
  const FOSO_DRACO = v(17, -17);
  const largo = pts => pts.slice(1).reduce((s, p, i) => s + p.distanceTo(pts[i]), 0);
  const LARGO = Object.fromEntries(Object.entries(LINEAS).map(([k, p]) => [k, largo(p)]));
  const enLinea = (k, f) => {   // f = 0 en la base azul, 1 en la base roja
    const pts = LINEAS[k]; let d = Math.max(0, Math.min(1, f)) * LARGO[k];
    for (let i = 0; i < pts.length - 1; i++) { const L = pts[i].distanceTo(pts[i + 1]); if (d <= L) return pts[i].clone().lerp(pts[i + 1], d / L); d -= L; }
    return pts[pts.length - 1].clone();
  };
  const fDe = (k, p) => { let mejor = 0, dm = 1e9; for (let i = 0; i <= 300; i++) { const d = enLinea(k, i / 300).distanceTo(p); if (d < dm) { dm = d; mejor = i / 300; } } return mejor; };
  const COLOR = { azul: '#4a7bd8', rojo: '#d24a4a' };
  const CLARO = { azul: '#8fb6ff', rojo: '#ff9a8a' };
  const ELEM = { fuego: '#ff7043', agua: '#4fc3f7', tierra: '#c9a64a', aire: '#b6f5dc' };
  const LINEA_ROL = { superior: 'sup', jungla: 'jungla', central: 'mid', inferior: 'inf', soporte: 'inf' };
  const NOM_LINEA = { sup: 'superior', mid: 'central', inf: 'inferior' };
  const rival = l => l === 'azul' ? 'rojo' : 'azul';
  const signo = l => l === 'azul' ? 1 : -1;
  const plano = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

  function clonar(nombre, color, brillo, escala) {
    const m = PLANT[nombre].clone(true); m.visible = true; m.scale.setScalar(escala); m.rotation.order = 'YXZ';
    m.traverse(o => { if (!o.isMesh) return;
      o.castShadow = true; o.material = o.material.clone();
      const n = o.material.name;
      if (n === 'pj_equipo') o.material.color.set(color);
      if (n === 'pj_accesorio') o.material.color.set(brillo);
      if (n === 'pj_brillo' || n === 'sb_brillo') { o.material.color.set(brillo); o.material.emissive?.set(brillo); }
    });
    mundo.add(m); return m;
  }

  // ================================================================ barras de vida en 3D y efectos
  const geoPlano = new THREE.PlaneGeometry(1, 1);
  const matFondo = new THREE.MeshBasicMaterial({ color: '#0d0d0d', depthTest: false });
  const matBarra = {};
  const mb = c => matBarra[c] || (matBarra[c] = new THREE.MeshBasicMaterial({ color: c, depthTest: false }));
  function barra(ancho, alto, color) {
    const g = new THREE.Group(), f = new THREE.Mesh(geoPlano, matFondo), r = new THREE.Mesh(geoPlano, mb(color));
    f.scale.set(ancho + 0.2, alto + 0.2, 1); r.scale.set(ancho, alto, 1); r.position.z = 0.01; f.renderOrder = 20; r.renderOrder = 21;
    g.add(f, r); g.userData = { r, ancho }; g.visible = false; mundo.add(g); return g;
  }
  function verBarra(g, pos, y, hp, visible) {
    g.visible = visible; if (!visible) return;
    g.position.set(pos.x, y, pos.z); g.quaternion.copy(camara.quaternion);
    const { r, ancho } = g.userData; const h = Math.max(0.001, Math.min(1, hp)); r.scale.x = h * ancho; r.position.x = -(1 - h) * ancho / 2;
  }
  const efectos = [];
  const geoChispa = new THREE.IcosahedronGeometry(0.3, 0);
  function chispas(p, color, n = 6, fuerza = 10, alto = 1.5) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geoChispa, new THREE.MeshBasicMaterial({ color, transparent: true }));
      m.position.set(p.x, (p.y || 0) + alto, p.z); mundo.add(m);
      efectos.push({ tipo: 'chispa', m, vel: new THREE.Vector3((azarV() - .5) * fuerza, 4 + azarV() * fuerza, (azarV() - .5) * fuerza), vida: 0.9 });
    }
  }
  const geoTajo = new THREE.TorusGeometry(1.1, 0.12, 4, 18, Math.PI * 1.1);
  function tajo(p, color) {
    const m = new THREE.Mesh(geoTajo, new THREE.MeshBasicMaterial({ color, transparent: true, depthTest: false, blending: THREE.AdditiveBlending }));
    m.position.set(p.x, suelo(p.x, p.z) + 2.2, p.z); m.renderOrder = 15; mundo.add(m);
    efectos.push({ tipo: 'tajo', m, vida: 0.25, giro: azarV() * 6 });
  }
  const geoColumna = new THREE.CylinderGeometry(1.0, 1.0, 14, 16, 1, true);
  function columna(p, color) {
    const m = new THREE.Mesh(geoColumna, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }));
    m.position.set(p.x, suelo(p.x, p.z) + 7, p.z); mundo.add(m); efectos.push({ tipo: 'columna', m, vida: 1.2 });
  }

  // ---------------- proyectiles
  const geoOrbe = new THREE.IcosahedronGeometry(0.38, 1);
  const geoFlecha = new THREE.BoxGeometry(0.1, 0.1, 1.3);
  const proyectiles = [];
  const matProy = {};
  const mp = c => matProy[c] || (matProy[c] = new THREE.MeshBasicMaterial({ color: c }));
  function disparar(desde, alto, blanco, { color, tipo = 'orbe', vel = 32, escala = 1, alImpactar }) {
    const m = new THREE.Mesh(tipo === 'flecha' ? geoFlecha : geoOrbe, mp(color)); m.scale.setScalar(escala);
    m.position.set(desde.x, suelo(desde.x, desde.z) + alto, desde.z); mundo.add(m);
    proyectiles.push({ m, blanco, vel, color, alImpactar });
  }
  const altoBlanco = b => b.malla ? 2.6 : b.o ? 5 : b.esc ? 1.2 * b.esc : 1.4;

  // ================================================================ entidades
  // ---------------- campeones
  const VEL = { tanque: 7.6, luchador: 8.4, asesino: 9.4, mago: 8, tirador: 8.2, soporte: 8 };
  const RANGO = { tanque: 2.8, luchador: 2.8, asesino: 2.6, mago: 10, tirador: 11, soporte: 9 };
  const CD = { tanque: 0.95, luchador: 0.8, asesino: 0.6, mago: 1.05, tirador: 0.85, soporte: 1.1 };
  const pjs = datos.map((d, i) => {
    const clase = PLANT['pj_' + d.c] ? d.c : 'luchador';
    const malla = clonar('pj_' + clase, COLOR[d.l], ELEM[d.e] || '#dddddd', 1.75);
    const parte = n => malla.getObjectByName(clase + '_' + n);
    const et = document.createElement('span'); et.className = 'arena-nombre ' + d.l;
    const nom = document.createElement('b'); nom.textContent = d.a;
    const vida = document.createElement('i'), relleno = document.createElement('i'); vida.append(relleno);
    et.append(nom, vida); etiquetas.append(et);
    return { ...d, i, clase, malla, et, relleno, nom, linea: LINEA_ROL[d.r] || 'mid', rango: RANGO[clase], vel: VEL[clase], cd: 0, hp: 1, vivo: true, muerteT: 0, reapareceT: 0,
      pos: BASE[d.l].clone().add(new THREE.Vector3(Math.cos(i * 1.7) * 4, 0, Math.sin(i * 1.7) * 4)), yaw: 0, fase: 0, mov: 0,
      atkT: -9, combateHasta: -9, lateral: ((i % 5) - 2) * 1.1,
      partes: { torso: parte('torso'), cabeza: parte('cabeza'), bd: parte('brazo_d'), bi: parte('brazo_i'), pd: parte('pierna_d'), pi: parte('pierna_i') },
      ranged: ['mago', 'tirador', 'soporte'].includes(clase) };
  });
  const lado = l => pjs.filter(p => p.l === l);

  // ---------------- torres, barreras y núcleos
  const torres = [];
  for (const l of ['azul', 'rojo']) for (const k of ['sup', 'mid', 'inf']) {
    for (let j = 1; j <= 3; j++) { const o = obj(`torre_${l}_${k}_${j}`); if (o) torres.push({ nombre: o.name, o, l, k, j, pos: o.position.clone(), hp: 1, viva: true, cd: 0, barra: barra(4.2, 0.45, COLOR[l]), dispara: true }); }
    const b = obj(`barrera_${l}_${k}`); if (b) torres.push({ nombre: b.name, o: b, l, k, j: 4, pos: b.position.clone(), hp: 1, viva: true, cd: 0, barra: barra(4.2, 0.45, COLOR[l]), dispara: false });
  }
  for (const tr of torres) tr.f = fDe(tr.k, tr.pos);
  const nucleos = Object.fromEntries(['azul', 'rojo'].map(l => [l, { o: obj('nucleo_' + l), pos: obj('nucleo_' + l).position.clone(), hp: 1, barra: barra(6, 0.6, COLOR[l]) }]));
  const torreDe = n => torres.find(tr => tr.nombre === n);

  // ---------------- súbditos
  const subditos = [];
  function oleada() {
    for (const l of ['azul', 'rojo']) for (const k of ['sup', 'mid', 'inf']) for (let i = 0; i < 4; i++) {
      const tipo = i < 2 ? 'melee' : 'mago';
      const m = clonar(tipo === 'melee' ? 'sb_melee' : 'sb_mago', COLOR[l], CLARO[l], 1.7);
      const f0 = l === 'azul' ? 0.0 - i * 0.012 : 1.0 + i * 0.012;
      subditos.push({ sub: true, l, k, tipo, m, f: f0, lat: (i % 2 ? 1 : -1) * (0.6 + 0.5 * (i >> 1)), hp: 1, vivo: true, cd: azar() * 0.8, atkT: -9, muerteT: 0,
        rango: tipo === 'melee' ? 2.2 : 7, pos: enLinea(k, f0), barra: barra(1.5, 0.2, COLOR[l]), yaw: 0 });
    }
  }

  // ---------------- criaturas de la jungla
  const CAMPOS = [];
  const DEF_CAMPO = [{ en: [-27, 6], tipo: 'lobos' }, { en: [-8, -27], tipo: 'golem' }, { en: [-22, -14], tipo: 'escarabajos' }];
  for (const l of ['azul', 'rojo']) for (const d of DEF_CAMPO) {
    const s = signo(l), centro = v(d.en[0] * s, d.en[1] * s);
    const miembros = d.tipo === 'lobos' ? [['cr_lobo', 2.2, 1.8, 0, 0], ['cr_lobo', 1.6, 1, 2.6, 1.6], ['cr_lobo', 1.6, 1, -2.6, 1.4]]
      : d.tipo === 'golem' ? [['cr_golem', 1.35, 3.2, 0, 0], ['cr_golem', 0.7, 1, 2.8, 2], ['cr_golem', 0.7, 1, -2.8, 2]]
      : [['cr_escarabajo', 1.9, 1.2, 0, 0], ['cr_escarabajo', 1.5, 0.8, 2.2, 1.8], ['cr_escarabajo', 1.5, 0.8, -2.2, 1.6]];
    const hacia = BASE[l].clone().sub(centro).normalize(), lateral = new THREE.Vector3(-hacia.z, 0, hacia.x);
    const criaturas = miembros.filter(([n]) => PLANT[n]).map(([n, e, hpMax, ox, oz]) => {
      const m = clonar(n, '#888', '#4ff0d2', e);
      const base = centro.clone().addScaledVector(lateral, ox).addScaledVector(hacia, -oz);
      return { m, base, pos: base.clone(), hpMax, hp: 1, viva: true, cd: 0, atkT: -9, muerteT: 0, yaw: Math.atan2(hacia.x, hacia.z), esc: e, aggro: null,
        cabeza: m.getObjectByName('cr_lobo_cabeza'), bi: m.getObjectByName('cr_golem_brazo_i'), bd: m.getObjectByName('cr_golem_brazo_d'),
        barra: barra(2.2, 0.28, '#e0c04a') };
    });
    CAMPOS.push({ l, tipo: d.tipo, centro, criaturas, vivo: true, reapareceT: 0 });
  }
  const camposDe = l => CAMPOS.filter(c => c.l === l);

  // ---------------- draco y coloso
  const dracoE = { pos: FOSO_DRACO.clone(), hp: 1, vivo: dracos.length > 0 && !!draco, muerteT: -9, reaparece: Infinity, siguiente: null, barra: barra(6, 0.55, '#e0c04a'), atkT: -9, cd: 0, esc: 2 };
  const alaI = obj('draco_ala_i'), alaD = obj('draco_ala_d'), cabezaDraco = obj('draco_cabeza');
  const brazosColoso = [obj('coloso_brazo_i'), obj('coloso_brazo_d')];
  const colorDraco = el => draco?.traverse(o => {   // escamas y alas del color de su elemento; cuernos y ojos no cambian
    if (!o.isMesh || !['cr_draco', 'cr_draco_ala'].includes(o.material.name)) return;
    o.material = o.material.clone(); o.material.color.set(ELEM[el] || '#e07a3a');
    if (o.material.name === 'cr_draco_ala') o.material.color.multiplyScalar(0.7);
  });
  if (draco) { draco.visible = dracoE.vivo; if (dracos[0]) colorDraco(dracos[0].elemento); }

  // ================================================================ guion de la partida (determinista)
  const DUR = Math.round(Math.min(140, Math.max(90, minutos * 3))), FIN = DUR - 10;   // segundos de repetición (según la duración real); los últimos 10 son el asalto final
  const eventos = [];
  // bajas: cada asesinato del servidor es una baja; la víctima sale de los rivales que todavía "deben" muertes,
  // de preferencia el rival de su misma línea (lo que tiene sentido en una partida)
  const deben = Object.fromEntries(pjs.map(p => [p.i, p.d]));
  const bajasDe = Object.fromEntries(pjs.map(p => [p.i, []]));
  for (const p of pjs) for (let k = 0; k < p.k; k++) {
    const rivales = lado(rival(p.l));
    const peso = r => (deben[r.i] > 0 ? 1 : 0.08) * (r.linea === p.linea ? 5 : (r.linea === 'jungla' || p.linea === 'jungla') ? 2 : 1);
    let x = azar() * rivales.reduce((s, r) => s + peso(r), 0), victima = rivales[0];
    for (const r of rivales) { x -= peso(r); if (x <= 0) { victima = r; break; } }
    deben[victima.i]--;
    bajasDe[victima.i].push({ tipo: 'baja', asesino: p, victima });
  }
  for (const lista of Object.values(bajasDe)) {   // las muertes de cada uno quedan repartidas en la partida
    const n = lista.length, tramo = (FIN - 12) / Math.max(1, n);
    lista.sort(() => azar() - 0.5).forEach((e, j) => { e.t = 9 + (j + 0.5) * tramo + (azar() - 0.5) * tramo * 0.5; eventos.push(e); });
  }
  dracos.forEach((d, i) => eventos.push({ t: 12 + (i + 1) * (FIN - 18) / (dracos.length + 1), tipo: 'draco', ...d }));
  const kills = l => lado(l).reduce((s, p) => s + p.k, 0);
  const ratio = kills(perdedor) / Math.max(1, kills(perdedor) + kills(ganador));
  const caidas = [];
  for (const k of ['sup', 'mid', 'inf']) {
    const n = k === 'mid' ? 3 : 1 + Math.floor(azar() * 3);
    for (let j = 1; j <= n; j++) caidas.push({ lado: perdedor, nombre: `torre_${perdedor}_${k}_${j}`, linea: k, j });
    if (k === 'mid') caidas.push({ lado: perdedor, nombre: `barrera_${perdedor}_mid`, linea: k, j: 4 });
    if (azar() < ratio * 1.6) caidas.push({ lado: ganador, nombre: `torre_${ganador}_${k}_1`, linea: k, j: 1 });
  }
  caidas.sort((a, b) => a.j - b.j || azar() - 0.5).forEach((c, i) => eventos.push({ t: 16 + i * (FIN - 20) / caidas.length + azar() * 1.5, tipo: 'torre', ...c }));
  eventos.sort((a, b) => a.t - b.t);
  const VENT = { baja: 2.4, draco: 5, torre: 5 };   // segundos de pelea antes de cada evento

  // ================================================================ HUD
  const marcador = { azul: 0, rojo: 0 };
  const feed = [];
  let t = 0, velocidad = 1, pausa = false, terminado = false, modoCam = 'accion';
  hud.innerHTML = '<div class="arena-marcador"><b class="azul">0</b><span>min 0</span><b class="rojo">0</b></div>'
    + '<div class="arena-dracos"><span class="azul"></span><span class="rojo"></span></div><ul class="arena-feed"></ul>'
    + '<div class="arena-botones"><button type="button" data-a="pausa">⏸</button><button type="button" data-a="vel">×1</button>'
    + '<button type="button" data-a="cam">🗺 Mapa</button><button type="button" data-a="otra">⟲ Repetir</button></div>'
    + '<canvas class="arena-mini" width="150" height="150"></canvas><p class="arena-cartel" hidden></p>';
  const $ = s => hud.querySelector(s);
  hud.addEventListener('click', e => {
    const b = e.target.closest('button'), a = b?.dataset.a; if (!a) return;
    if (a === 'pausa') { pausa = !pausa; b.textContent = pausa ? '▶' : '⏸'; }
    if (a === 'vel') { velocidad = velocidad === 1 ? 2 : velocidad === 2 ? 4 : 1; b.textContent = '×' + velocidad; }
    if (a === 'cam') { modoCam = modoCam === 'accion' ? 'mapa' : 'accion'; b.textContent = modoCam === 'accion' ? '🗺 Mapa' : '🎥 Acción'; }
    if (a === 'otra') location.reload();
  });
  const anotar = html => { feed.unshift(html); feed.length = Math.min(feed.length, 5); $('.arena-feed').innerHTML = feed.map(x => '<li>' + x + '</li>').join(''); };
  const eq = l => `<span class="${l}">${esc(nombreEq(l))}</span>`;
  const pj = p => `<span class="${p.l}">${esc(p.a)}</span>`;

  // ================================================================ simulación (paso fijo)
  const PASO = 1 / 30;
  let proxOleada = 1.5, iEvento = 0;
  const frente = { sup: 0.5, mid: 0.5, inf: 0.5 };
  const tmp = new THREE.Vector3();

  function mover(ent, destino, parar, h) {
    tmp.set(destino.x - ent.pos.x, 0, destino.z - ent.pos.z); const d = tmp.length();
    if (d <= parar) return true;
    let meta = destino;
    if (ent.malla && !vista(ent.pos, destino)) {   // campeones: por los senderos, sin trepar acantilados
      const r = ent.ruta;
      if (!r || plano(r.destino, destino) > 2.5 || (t - r.t > 1.2 && plano(r.destino, destino) > 0.6)) {
        const pts = aEstrella(ent.pos, destino);
        ent.ruta = { destino: destino.clone(), pts: pts || [ent.pos.clone()], i: pts ? 1 : 0, t };   // sin camino: espera y vuelve a buscar
      }
      const R = ent.ruta;
      while (R.i < R.pts.length - 1 && (plano(ent.pos, R.pts[R.i]) < 0.7 || vista(ent.pos, R.pts[R.i + 1]))) R.i++;
      meta = R.pts[Math.min(R.i, R.pts.length - 1)];
      tmp.set(meta.x - ent.pos.x, 0, meta.z - ent.pos.z);
    } else if (ent.malla) ent.ruta = null;
    const prisa = ent.malla && d > 18 && t > ent.combateHasta ? 1.7 : 1;   // los trayectos largos (volver de la base) se recorren más rápido
    const paso = Math.min(meta === destino ? d - parar : tmp.length(), ent.vel * prisa * h);
    if (paso > 1e-4) { ent.pos.addScaledVector(tmp.normalize(), paso); ent.yaw = Math.atan2(tmp.x, tmp.z); ent.mov = prisa; }
    return false;
  }
  const mirar = (ent, p) => { ent.yaw = Math.atan2(p.x - ent.pos.x, p.z - ent.pos.z); };
  const alcance = (p, b, extra = 0) => plano(p.pos, b.pos) <= p.rango + extra;
  const dano = (ent, x, piso = 0) => { ent.hp = Math.max(piso, ent.hp - x); };

  // ataque de un campeón: anima y aplica el efecto (cuerpo a cuerpo al instante; a distancia, al llegar el proyectil)
  function atacar(p, blanco, efecto) {
    mirar(p, blanco.pos); p.combateHasta = t + 1.6;
    if (p.cd > 0) return;
    p.cd = CD[p.clase]; p.atkT = t;
    if (!p.ranged) { tajo(blanco.pos, p.clase === 'asesino' ? '#d9b3ff' : p.clase === 'tanque' ? '#ffd27a' : '#fff2c4'); efecto(); return; }
    const color = p.clase === 'tirador' ? '#f3e2b8' : ELEM[p.e] || '#fff';
    disparar(p.pos, 3.4, blanco, { color, tipo: p.clase === 'tirador' ? 'flecha' : 'orbe', vel: p.clase === 'tirador' ? 46 : 30, escala: p.clase === 'soporte' ? 0.8 : 1.1, alImpactar: efecto });
  }
  function morir(p) {
    if (!p.vivo) return;
    p.vivo = false; p.hp = 0; p.muerteT = t; p.reapareceT = t + 3.5;
    chispas(p.pos, COLOR[p.l], 10, 12);
  }
  function matarSubdito(s) { if (!s.vivo) return; s.vivo = false; s.muerteT = t; s.hp = 0; chispas(s.pos, COLOR[s.l], 4, 6, 0.6); }
  function matarCriatura(campo, cr) {
    if (!cr.viva) return; cr.viva = false; cr.hp = 0; cr.muerteT = t; chispas(cr.pos, '#e0c04a', 6, 8, 1);
    if (campo.criaturas.every(c => !c.viva)) { campo.vivo = false; campo.reapareceT = t + 24; }
  }

  function eventoAhora(e) {
    if (e.tipo === 'baja') {
      marcador[e.asesino.l]++;
      if (e.victima.vivo) { morir(e.victima); if (e.asesino.vivo) { mirar(e.asesino, e.victima.pos); e.asesino.atkT = t; } }
      anotar(`${pj(e.asesino)} ⚔ ${pj(e.victima)}`);
    }
    if (e.tipo === 'draco' && draco) {
      dracoE.vivo = false; dracoE.muerteT = t; dracoE.hp = 0;
      chispas(FOSO_DRACO, ELEM[e.elemento], 22, 16, 3);
      const ficha = document.createElement('i'); ficha.style.background = ELEM[e.elemento] || '#ccc'; ficha.title = e.elemento; $('.arena-dracos .' + e.lado).append(ficha);
      anotar(`${eq(e.lado)} derrota al draco de ${esc(e.elemento)}`);
      const sig = eventos.find(x => x.tipo === 'draco' && x.t > t + 0.01);
      dracoE.reaparece = sig ? t + 7 : Infinity; dracoE.siguiente = sig ? sig.elemento : null;
    }
    if (e.tipo === 'torre') {
      const tr = torreDe(e.nombre); if (!tr || !tr.viva) return;
      tr.viva = false; tr.hp = 0; tr.caeT = t; chispas(tr.pos, COLOR[tr.l], 20, 14, 4);
      anotar(`cae ${tr.j === 4 ? 'la barrera' : 'una torre'} de ${eq(tr.l)} (${NOM_LINEA[tr.k]})`);
    }
  }

  // ---- qué hace cada campeón en este instante
  function bajaPendiente(p) {   // la próxima baja donde participa (como asesino o víctima)
    for (let j = iEvento; j < eventos.length; j++) {
      const e = eventos[j]; if (e.t - t > 9) break;
      if (e.tipo === 'baja' && (e.asesino === p || e.victima === p) && e.victima.vivo) return e;
    }
    return null;
  }
  function proximos(tipo, margen) {
    const r = [];
    for (let j = iEvento; j < eventos.length; j++) { const e = eventos[j]; if (e.t - t > margen) break; if (e.tipo === tipo) r.push(e); }
    return r;
  }
  function puntoLinea(p) {
    let f = frente[p.linea] - signo(p.l) * (p.ranged ? 0.07 : 0.035);
    for (const tr of torres) if (tr.viva && tr.k === p.linea && tr.l !== p.l) {   // no se mete bajo una torre rival viva
      const lim = tr.f - signo(p.l) * (13 / LARGO[p.linea]);
      f = p.l === 'azul' ? Math.min(f, lim) : Math.max(f, lim);
    }
    const q = enLinea(p.linea, f), dir = enLinea(p.linea, Math.min(1, f + 0.01)).sub(q).normalize();
    return q.add(new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(p.lateral));
  }
  function enemigoCerca(p, radio) {
    let mejor = null, dm = radio;
    for (const s of subditos) if (s.vivo && s.l !== p.l) { const d = plano(s.pos, p.pos); if (d < dm) { dm = d; mejor = s; } }
    if (mejor) return mejor;
    for (const r of pjs) if (r.vivo && r.l !== p.l) { const d = plano(r.pos, p.pos); if (d < dm) { dm = d; mejor = r; } }
    return mejor;
  }
  function pelear(p, b, efecto) { if (!alcance(p, b)) mover(p, b.pos, p.rango * 0.85, h0); else atacar(p, b, efecto); }
  let h0 = PASO;

  function pasoCampeon(p, h) {
    p.mov = 0; p.cd = Math.max(0, p.cd - h); h0 = h;
    if (!p.vivo) {
      if (t >= p.reapareceT) { p.vivo = true; p.hp = 1; p.pos.copy(BASE[p.l]).add(new THREE.Vector3(Math.cos(p.i) * 3, 0, Math.sin(p.i) * 3)); columna(p.pos, CLARO[p.l]); }
      return;
    }
    p.hp = Math.min(1, p.hp + h * (plano(p.pos, BASE[p.l]) < 12 ? 0.5 : 0.025));
    const e = bajaPendiente(p);
    // 1) víctima de una baja del guion: responde a su asesino
    if (e && e.victima === p && e.t - t <= VENT.baja && e.asesino.vivo && plano(p.pos, e.asesino.pos) < 16) {
      pelear(p, e.asesino, () => dano(e.asesino, 0.06, 0.25));
      return;
    }
    // 2) asalto final: el ganador va al núcleo rival; el perdedor lo defiende
    if (t > FIN) {
      const nuc = nucleos[perdedor];
      if (p.l === ganador) {
        if (!mover(p, nuc.pos, p.ranged ? p.rango * 0.8 : 4.5 + (p.i % 3), h)) return;
        atacar(p, nuc, () => chispas(nuc.pos, COLOR[perdedor], 3, 8, 3));
      } else {
        const en = enemigoCerca(p, p.rango + 4);
        if (en) pelear(p, en, () => dano(en, 0.04, 0.3));
        else mover(p, nuc.pos.clone().add(new THREE.Vector3(Math.cos(p.i) * 7, 0, Math.sin(p.i) * 7)), 0.5, h);
      }
      return;
    }
    // una baja cercana tiene prioridad sobre el objetivo; si la víctima está lejos, manda el objetivo
    const bajaCerca = e && e.asesino === p && plano(p.pos, e.victima.pos) < 15 && e.t - t <= VENT.baja + 0.5;
    // 3) draco: el equipo que lo toma (jungla, inferior y soporte) lo pelea; el jungla rival intenta disputarlo
    if (!bajaCerca) for (const d of proximos('draco', 10)) {
      const toma = d.lado === p.l && ['jungla', 'inferior', 'soporte'].includes(p.r);
      const disputa = d.lado !== p.l && p.r === 'jungla';
      if (!toma && !disputa) continue;
      if (d.t - t > VENT.draco + plano(p.pos, FOSO_DRACO) / (p.vel * 1.5) + 1) continue;
      if (toma) {
        if (plano(p.pos, FOSO_DRACO) > p.rango + 3) mover(p, FOSO_DRACO, p.rango + 2, h);
        else if (d.t - t <= VENT.draco) atacar(p, dracoE, () => chispas(FOSO_DRACO, ELEM[d.elemento], 2, 6, 2));
        else mirar(p, FOSO_DRACO);
      } else {
        const en = enemigoCerca(p, 14);
        if (en && !en.sub && plano(p.pos, FOSO_DRACO) < 18) pelear(p, en, () => dano(en, 0.04, 0.3));
        else mover(p, FOSO_DRACO.clone().add(new THREE.Vector3(signo(p.l) * -10, 0, signo(p.l) * -4)), 1, h);
      }
      return;
    }
    // 4) torres: los de esa línea atacan la torre que va a caer
    if (!bajaCerca) for (const ev of proximos('torre', 10)) {
      if (ev.linea !== p.linea || ev.lado === p.l) continue;
      const to = torreDe(ev.nombre); if (!to || !to.viva) continue;
      if (ev.t - t > VENT.torre + plano(p.pos, to.pos) / (p.vel * 1.5) + 1) continue;
      const r = Math.max(p.rango, 4.5);
      if (plano(p.pos, to.pos) > r + 0.5) mover(p, to.pos, r * 0.85, h);
      else atacar(p, to, () => chispas(to.pos, COLOR[to.l], 2, 6, 4));
      return;
    }
    // 5) asesino de una baja del guion: va por su víctima
    if (e && e.asesino === p) {
      const falta = e.t - t, viaje = plano(p.pos, e.victima.pos) / (p.vel * 1.5);
      if (falta <= VENT.baja + viaje + 0.4) {
        if (!alcance(p, e.victima)) mover(p, e.victima.pos, p.rango * 0.85, h);
        else if (falta <= VENT.baja) atacar(p, e.victima, () => { if (e.victima.vivo && e.t > t) e.victima.hp = Math.min(e.victima.hp, Math.max(0.06, (e.t - t) / VENT.baja * 0.85)); chispas(e.victima.pos, COLOR[e.victima.l], 3, 6); });
        else mirar(p, e.victima.pos);
        return;
      }
    }
    // ayuda a un aliado que está por conseguir una baja cerca
    for (const b of proximos('baja', VENT.baja)) if (b.asesino.l === p.l && b.asesino !== p && b.victima.vivo && plano(p.pos, b.victima.pos) < 15) {
      pelear(p, b.victima, () => chispas(b.victima.pos, COLOR[b.victima.l], 2, 5));
      return;
    }
    // 6) rutina: el jungla limpia sus campamentos; los demás juegan su línea
    if (p.linea === 'jungla') {
      const mios = camposDe(p.l), orden = [mios[2], mios[0], mios[1]];
      const campo = orden.find(c => c.vivo) || orden.reduce((a, b) => (a.reapareceT < b.reapareceT ? a : b));
      const cr = campo.criaturas.filter(c => c.viva).sort((a, b) => plano(a.pos, p.pos) - plano(b.pos, p.pos))[0];
      if (!cr) { mover(p, campo.centro, 4, h); return; }
      if (plano(p.pos, cr.pos) > p.rango + 1) { mover(p, cr.pos, p.rango * 0.8, h); return; }
      atacar(p, cr, () => { cr.hp -= 0.3 / cr.hpMax; cr.aggro = p; chispas(cr.pos, '#e0c04a', 2, 5); if (cr.hp <= 0) matarCriatura(campo, cr); });
      return;
    }
    const meta = puntoLinea(p);
    const en = enemigoCerca(p, p.rango + 1.5);
    if (en && en.sub) { pelear(p, en, () => { dano(en, 0.36); if (en.hp <= 0) matarSubdito(en); }); return; }
    if (en && plano(p.pos, meta) < 6) { pelear(p, en, () => dano(en, 0.04, 0.35)); return; }   // intercambio de golpes, sin bajas fuera del guion
    mover(p, meta, 0.6, h);
  }

  function pasoSubdito(s, h) {
    if (!s.vivo) return;
    s.cd = Math.max(0, s.cd - h);
    // blanco: súbdito rival más cercano; si no hay, un campeón rival; si no, la torre (o el núcleo) que lo frena
    let blanco = null, dm = s.rango + 1;
    for (const o of subditos) if (o.vivo && o.l !== s.l && o.k === s.k) { const d = plano(o.pos, s.pos); if (d < dm) { dm = d; blanco = o; } }
    if (!blanco) for (const p of pjs) if (p.vivo && p.l !== s.l) { const d = plano(p.pos, s.pos); if (d < s.rango + 0.5 && d < dm) { dm = d; blanco = p; } }
    if (!blanco) for (const tr of torres) if (tr.viva && tr.l !== s.l && tr.k === s.k && plano(tr.pos, s.pos) < s.rango + 3) { blanco = tr; break; }
    if (!blanco && s.l === ganador && t > FIN - 3) { const n = nucleos[perdedor]; if (plano(n.pos, s.pos) < s.rango + 5) blanco = n; }
    if (blanco) {
      s.yaw = Math.atan2(blanco.pos.x - s.pos.x, blanco.pos.z - s.pos.z);
      if (s.cd <= 0) {
        s.cd = 1.15; s.atkT = t;
        const hit = () => { if (blanco.sub) { dano(blanco, 0.2); if (blanco.hp <= 0) matarSubdito(blanco); } else if (blanco.malla) dano(blanco, 0.015, 0.3); };
        if (s.tipo === 'mago') disparar(s.pos, 1.8, blanco, { color: CLARO[s.l], escala: 0.5, vel: 24, alImpactar: hit }); else hit();
      }
      return;
    }
    const dir = signo(s.l);
    s.f += dir * 4.2 * h / LARGO[s.k];
    if ((dir > 0 && s.f > 1.02) || (dir < 0 && s.f < -0.02)) { s.vivo = false; s.muerteT = t; }
    const q = enLinea(s.k, s.f), d = enLinea(s.k, s.f + dir * 0.01).sub(q).normalize();
    s.pos.copy(q).add(new THREE.Vector3(-d.z, 0, d.x).multiplyScalar(s.lat)); s.yaw = Math.atan2(d.x, d.z);
  }

  function pasoTorre(tr, h) {
    if (!tr.viva) return;
    const e = eventos.find(x => x.tipo === 'torre' && x.nombre === tr.nombre && x.t >= t);   // la vida baja solo en el asalto que la derriba
    tr.hp = e && e.t - t < VENT.torre ? Math.max(0.02, (e.t - t) / VENT.torre) : 1;
    if (!tr.dispara) return;
    tr.cd = Math.max(0, tr.cd - h); if (tr.cd > 0) return;
    let blanco = null, dm = 11;
    for (const s of subditos) if (s.vivo && s.l !== tr.l) { const d = plano(s.pos, tr.pos); if (d < dm) { dm = d; blanco = s; } }
    if (!blanco) for (const p of pjs) if (p.vivo && p.l !== tr.l) { const d = plano(p.pos, tr.pos); if (d < dm) { dm = d; blanco = p; } }
    if (!blanco) return;
    tr.cd = 1.3; tr.tiroT = t;
    disparar(tr.pos, 7, blanco, { color: CLARO[tr.l], escala: 1.3, vel: 28, alImpactar: () => { if (blanco.sub) { dano(blanco, 0.5); if (blanco.hp <= 0) matarSubdito(blanco); } else dano(blanco, 0.08, 0.25); } });
  }

  function pasoCriaturas(h) {
    for (const c of CAMPOS) {
      if (!c.vivo && t >= c.reapareceT) { c.vivo = true; for (const cr of c.criaturas) { cr.viva = true; cr.hp = 1; cr.pos.copy(cr.base); cr.m.visible = true; cr.m.scale.setScalar(cr.esc); cr.aggro = null; } }
      for (const cr of c.criaturas) {
        if (!cr.viva) continue;
        cr.cd = Math.max(0, cr.cd - h);
        const a = cr.aggro;
        if (a && a.vivo && plano(a.pos, cr.base) < 14) {
          cr.yaw = Math.atan2(a.pos.x - cr.pos.x, a.pos.z - cr.pos.z);
          if (plano(a.pos, cr.pos) > 2.2 + cr.esc) { tmp.set(a.pos.x - cr.pos.x, 0, a.pos.z - cr.pos.z).normalize(); const sig = cr.pos.clone().addScaledVector(tmp, 4 * h); if (pisable(...celdaDe(sig))) cr.pos.copy(sig); }
          else if (cr.cd <= 0) { cr.cd = 1.2; cr.atkT = t; dano(a, 0.025, 0.35); }
        } else {
          cr.aggro = null; tmp.set(cr.base.x - cr.pos.x, 0, cr.base.z - cr.pos.z);
          const d = tmp.length(); if (d > 0.3) cr.pos.addScaledVector(tmp.normalize(), Math.min(d, 5 * h));
          cr.hp = Math.min(1, cr.hp + h * 0.3);
        }
      }
    }
  }

  function pasoDraco(h) {
    if (!draco) return;
    if (!dracoE.vivo && t >= dracoE.reaparece) { dracoE.vivo = true; dracoE.hp = 1; colorDraco(dracoE.siguiente); }
    if (!dracoE.vivo) return;
    const d = eventos.find(x => x.tipo === 'draco' && x.t > t);
    dracoE.hp = d && d.t - t < VENT.draco ? Math.max(0.02, (d.t - t) / VENT.draco) : 1;
    dracoE.cd = Math.max(0, dracoE.cd - h);
    if (d && d.t - t < VENT.draco && dracoE.cd <= 0) {
      const cerca = pjs.filter(p => p.vivo && plano(p.pos, FOSO_DRACO) < 14);
      if (cerca.length) {
        const b = cerca[Math.floor(azar() * cerca.length)]; dracoE.cd = 1.3; dracoE.atkT = t;
        disparar(cabezaDraco ? cabezaDraco.getWorldPosition(new THREE.Vector3()).setY(0) : FOSO_DRACO, 4.2, b, { color: ELEM[d.elemento] || '#ff7043', escala: 1.6, vel: 22, alImpactar: () => { dano(b, 0.06, 0.3); chispas(b.pos, ELEM[d.elemento], 5, 8); } });
      }
    }
  }

  function paso(h) {
    t += h;
    while (iEvento < eventos.length && eventos[iEvento].t <= t) eventoAhora(eventos[iEvento++]);
    if (t >= proxOleada && t < FIN + 6) { oleada(); proxOleada += 10; }
    for (const k of ['sup', 'mid', 'inf']) {   // frente de cada línea: donde chocan los súbditos de ambos equipos
      let az = -1, ro = 2;
      for (const s of subditos) if (s.vivo && s.k === k) { if (s.l === 'azul') az = Math.max(az, s.f); else ro = Math.min(ro, s.f); }
      const meta = az >= 0 && ro <= 1 ? (az + ro) / 2 : az >= 0 ? az : ro <= 1 ? ro : 0.5;
      frente[k] += (meta - frente[k]) * Math.min(1, h * 1.5);
    }
    for (const s of subditos) pasoSubdito(s, h);
    for (const tr of torres) pasoTorre(tr, h);
    pasoCriaturas(h);
    pasoDraco(h);
    for (const p of pjs) pasoCampeon(p, h);
    for (let i = proyectiles.length - 1; i >= 0; i--) {
      const pr = proyectiles[i], b = pr.blanco;
      tmp.set(b.pos.x, suelo(b.pos.x, b.pos.z) + altoBlanco(b), b.pos.z).sub(pr.m.position);
      const d = tmp.length();
      if (d < pr.vel * h + 0.3) { mundo.remove(pr.m); proyectiles.splice(i, 1); pr.alImpactar?.(); chispas(pr.m.position, pr.color, 3, 6, 0); continue; }
      tmp.normalize(); pr.m.position.addScaledVector(tmp, pr.vel * h);
      pr.m.lookAt(pr.m.position.x + tmp.x, pr.m.position.y + tmp.y, pr.m.position.z + tmp.z);
    }
    const nuc = nucleos[perdedor];
    if (t > FIN) nuc.hp = Math.max(0, 1 - (t - FIN) / (DUR - FIN - 1.5));
    if (t >= DUR && !terminado) { terminado = true; nuc.o.visible = false; chispas(nuc.pos, COLOR[perdedor], 50, 22, 3); final(); }
  }

  // ================================================================ cámara (director) y minimapa
  const foco = new THREE.Vector3(0, 0, 6), focoMeta = new THREE.Vector3(0, 0, 6);
  let focoHasta = 0, focoPrio = 0, ronda = 0, seguir = null;
  function elegirFoco() {
    if (t > FIN - 1) { focoMeta.copy(nucleos[perdedor].pos); seguir = null; return; }
    // prioridad: draco y torres (pocos y decisivos) sobre las bajas; un evento más importante interrumpe al actual
    let mejor = null, prio = 0;
    for (let j = iEvento; j < eventos.length; j++) {
      const e = eventos[j]; if (e.t - t > 4.5) break;
      const p = e.tipo === 'draco' ? 3 : e.tipo === 'torre' ? 2 : e.victima.vivo && e.t - t < 3 ? 1 : 0;
      if (p > prio) { prio = p; mejor = e; }
    }
    if (mejor && (t >= focoHasta || prio > focoPrio)) {
      focoPrio = prio;
      if (mejor.tipo === 'draco') { focoMeta.copy(FOSO_DRACO); focoHasta = mejor.t + 1.5; seguir = null; return; }
      if (mejor.tipo === 'torre') { const tr = torreDe(mejor.nombre); focoMeta.copy(tr ? tr.pos : focoMeta); focoHasta = mejor.t + 1.5; seguir = null; return; }
      focoMeta.copy(mejor.victima.pos).lerp(mejor.asesino.pos, 0.3); focoHasta = mejor.t + 1.3; seguir = mejor.victima; return;
    }
    if (t < focoHasta) return;
    focoPrio = 0;
    const que = ['mid', 'jungla', 'inf', 'sup', 'jungla2'][ronda++ % 5];   // sin eventos: recorre las líneas y la jungla
    if (que.startsWith('jungla')) { const j = pjs.find(p => p.linea === 'jungla' && p.l === (que === 'jungla' ? 'azul' : 'rojo') && p.vivo); seguir = j || null; if (j) focoMeta.copy(j.pos); }
    else { seguir = null; focoMeta.copy(enLinea(que, frente[que])); }
    focoHasta = t + 5;
  }
  const mini = $('.arena-mini'), mctx = mini.getContext('2d');
  const aMini = p => [75 + p.x / 54 * 72, 75 + p.z / 54 * 72];
  function dibujarMini() {
    mctx.fillStyle = '#1d2b1e'; mctx.fillRect(0, 0, 150, 150);
    mctx.strokeStyle = '#8b7b5c'; mctx.lineWidth = 5; mctx.lineCap = 'round';
    for (const pts of Object.values(LINEAS)) { mctx.beginPath(); pts.forEach((p, i) => mctx[i ? 'lineTo' : 'moveTo'](...aMini(p))); mctx.stroke(); }
    mctx.strokeStyle = '#2f6f86'; mctx.lineWidth = 6; mctx.beginPath(); mctx.moveTo(...aMini(v(-48, 48))); mctx.lineTo(...aMini(v(48, -48))); mctx.stroke();
    for (const tr of torres) if (tr.viva) { mctx.fillStyle = COLOR[tr.l]; const [x, y] = aMini(tr.pos); mctx.fillRect(x - 2.5, y - 2.5, 5, 5); }
    for (const l of ['azul', 'rojo']) if (nucleos[l].o.visible) { mctx.fillStyle = CLARO[l]; const [x, y] = aMini(nucleos[l].pos); mctx.beginPath(); mctx.arc(x, y, 5, 0, 7); mctx.fill(); }
    for (const p of pjs) if (p.vivo) { const [x, y] = aMini(p.pos); mctx.fillStyle = CLARO[p.l]; mctx.strokeStyle = '#000'; mctx.lineWidth = 1; mctx.beginPath(); mctx.arc(x, y, 3.5, 0, 7); mctx.fill(); mctx.stroke(); }
    if (modoCam === 'accion') { const [x, y] = aMini(foco); mctx.strokeStyle = '#fff'; mctx.lineWidth = 1; mctx.strokeRect(x - 18, y - 12, 36, 24); }
  }

  // ================================================================ dibujo (animación de cada cuadro)
  function animarCampeon(p) {
    const m = p.malla, P = p.partes;
    if (!p.vivo) {
      const e = t - p.muerteT;
      m.rotation.x = -Math.min(1, e / 0.35) * 1.45;
      m.position.set(p.pos.x, suelo(p.pos.x, p.pos.z) - Math.max(0, e - 1.4) * 1.6, p.pos.z);
      m.visible = e < 2.6;
      return;
    }
    m.visible = true; m.rotation.x = 0;
    let dy = p.yaw - m.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); m.rotation.y += dy * 0.25;
    m.position.set(p.pos.x, suelo(p.pos.x, p.pos.z), p.pos.z);
    if (p.mov && !pausa) p.fase += 0.3 * p.mov * Math.min(velocidad, 2);
    const caminar = p.mov ? Math.sin(p.fase) : 0;
    m.position.y += p.mov ? Math.abs(Math.cos(p.fase)) * 0.12 : Math.sin(t * 2 + p.i) * 0.02;
    if (P.pd) P.pd.rotation.x = caminar * 0.75; if (P.pi) P.pi.rotation.x = -caminar * 0.75;
    let bd = -caminar * 0.5, bi = caminar * 0.5, inclina = 0;
    const combate = t < p.combateHasta, a = (t - p.atkT) / 0.42;   // a: 0..1 durante el golpe
    if (p.clase === 'tirador') {
      if (combate) { bi = -1.5; bd = -1.35; if (a >= 0 && a < 1) bd = -1.35 + Math.sin(a * Math.PI) * 0.6; }
    } else if (p.clase === 'mago' || p.clase === 'soporte') {
      if (combate) bd = -0.7;
      if (a >= 0 && a < 1) { bd = a < 0.4 ? -0.7 - a / 0.4 * 1.6 : -2.3 + (a - 0.4) / 0.6 * 1.2; inclina = Math.sin(a * Math.PI) * 0.15; }
    } else {
      if (combate) { bd = -0.9; if (p.clase === 'tanque') bi = -1.1; if (p.clase === 'asesino') bi = -0.9; }
      if (a >= 0 && a < 1) {
        bd = a < 0.35 ? -0.9 - a / 0.35 * 1.9 : -2.8 + (a - 0.35) / 0.65 * 2.6; inclina = Math.sin(a * Math.PI) * 0.25;
        if (p.clase === 'asesino') bi = a < 0.5 ? -0.9 : -0.9 - (a - 0.5) / 0.5 * 1.6;
      }
    }
    if (P.bd) P.bd.rotation.x = bd; if (P.bi) P.bi.rotation.x = bi;
    if (P.torso) P.torso.rotation.x = inclina;
    if (P.cabeza) P.cabeza.rotation.y = Math.sin(t * 0.7 + p.i) * 0.15;
  }
  function animarSubdito(s) {
    if (!s.vivo) {
      const e = t - s.muerteT;
      s.m.rotation.x = -Math.min(1, e / 0.3) * 1.4;
      if (e > 1.2) { mundo.remove(s.m); mundo.remove(s.barra); s.borrar = true; }
      return;
    }
    const a = (t - s.atkT) / 0.35, emb = a >= 0 && a < 1 && s.tipo === 'melee' ? Math.sin(a * Math.PI) * 0.6 : 0;
    s.m.rotation.y = s.yaw;
    s.m.position.set(s.pos.x + Math.sin(s.yaw) * emb, suelo(s.pos.x, s.pos.z) + Math.abs(Math.sin(t * 9 + s.lat * 3)) * 0.15, s.pos.z + Math.cos(s.yaw) * emb);
  }
  function animarCriatura(cr) {
    if (!cr.viva) { const e = t - cr.muerteT; cr.m.visible = e < 1.4; cr.m.scale.setScalar(cr.esc * Math.max(0.01, 1 - e / 1.4)); return; }
    let dy = cr.yaw - cr.m.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); cr.m.rotation.y += dy * 0.2;
    const a = (t - cr.atkT) / 0.45, golpe = a >= 0 && a < 1 ? Math.sin(a * Math.PI) : 0;
    cr.m.position.set(cr.pos.x + Math.sin(cr.m.rotation.y) * golpe * 0.6, suelo(cr.pos.x, cr.pos.z) + Math.sin(t * 2.5 + cr.base.x) * 0.05, cr.pos.z + Math.cos(cr.m.rotation.y) * golpe * 0.6);
    if (cr.cabeza) cr.cabeza.rotation.x = -golpe * 0.6 + Math.sin(t * 1.3 + cr.base.z) * 0.1;
    if (cr.bd) { cr.bd.rotation.x = -golpe * 1.8; cr.bi.rotation.x = -golpe * 1.4; }
  }

  // ---------------- bucle
  let ultimo = performance.now(), acum = 0;
  function ajustar() {
    const w = caja.clientWidth, h = Math.round(w * 9 / 16);
    render.setSize(w, h, false); lienzo.style.height = h + 'px'; camara.aspect = w / h; camara.updateProjectionMatrix();
  }
  addEventListener('resize', ajustar); ajustar();
  caja.closest('.tarjeta')?.classList.add('con-arena');
  document.getElementById('mapa')?.setAttribute('hidden', '');   // con 3D el minimapa 2D sobra

  function cuadro(ahora) {
    const real = Math.min(0.1, (ahora - ultimo) / 1000); ultimo = ahora;
    if (!pausa && !terminado) { acum += real * velocidad; let n = 0; while (acum >= PASO && n++ < 12) { paso(PASO); acum -= PASO; } if (n >= 12) acum = 0; }
    for (const p of pjs) animarCampeon(p);
    for (const s of subditos) animarSubdito(s);
    for (let i = subditos.length - 1; i >= 0; i--) if (subditos[i].borrar) subditos.splice(i, 1);
    for (const c of CAMPOS) for (const cr of c.criaturas) animarCriatura(cr);
    for (const tr of torres) if (!tr.viva && tr.caeT !== undefined) { const e = Math.min(1, (t - tr.caeT) / 1.4); tr.o.rotation.z = e * 1.1; tr.o.position.y = -e * 4; tr.o.visible = e < 1; }
    if (draco) {
      if (dracoE.vivo) {
        draco.visible = true; draco.scale.setScalar(1 + Math.sin(t * 2) * 0.02); draco.rotation.y = Math.sin(t * 0.4) * 0.5;
        const a = (t - dracoE.atkT) / 0.5, golpe = a >= 0 && a < 1 ? Math.sin(a * Math.PI) : 0, pelea = dracoE.hp < 0.999;
        const aleteo = Math.sin(t * (pelea ? 7 : 2.2)) * (pelea ? 0.45 : 0.18) + (pelea ? 0.2 : 0);
        if (alaI) { alaI.rotation.z = aleteo; alaD.rotation.z = -aleteo; }
        if (cabezaDraco) cabezaDraco.rotation.x = -golpe * 0.5 + Math.sin(t * 1.1) * 0.06;
        draco.position.y = -0.22 + golpe * 0.5 + (pelea ? 0.3 + Math.sin(t * 7) * 0.2 : 0);
      }
      else { const e = t - dracoE.muerteT; draco.visible = e < 1.2; draco.scale.setScalar(Math.max(0.01, 1 - e / 1.2)); }
    }
    if (coloso) { coloso.position.y = -0.22 + Math.sin(t * 1.1) * 0.06; brazosColoso.forEach((b, k) => { if (b) b.rotation.x = Math.sin(t * 0.8 + k * 2) * 0.12; }); }
    if (t > DUR - 2 && !terminado) nucleos[perdedor].o.rotation.y += 0.15;
    if (agua?.material.map) { agua.material.map.offset.x = ahora / 90000; agua.material.map.offset.y = ahora / 140000; }
    if (llamas) llamas.scale.y = 1 + Math.sin(ahora / 90) * 0.08 + Math.sin(ahora / 37) * 0.05;
    const ritmo = pausa ? 0 : Math.max(1, velocidad);
    for (let i = efectos.length - 1; i >= 0; i--) {
      const f = efectos[i]; f.vida -= real * ritmo;
      if (f.tipo === 'chispa') { f.vel.y -= 30 * real * ritmo; f.m.position.addScaledVector(f.vel, real * ritmo); f.m.material.opacity = Math.max(0, f.vida); }
      if (f.tipo === 'tajo') { f.m.quaternion.copy(camara.quaternion); f.m.rotateZ(f.giro); f.m.scale.setScalar(1 + (0.25 - f.vida) * 4); f.m.material.opacity = Math.max(0, f.vida * 4); }
      if (f.tipo === 'columna') { f.m.material.opacity = Math.max(0, f.vida / 1.2 * 0.3); f.m.scale.x = f.m.scale.z = 1 + (1.2 - f.vida); }
      if (f.vida <= 0) { mundo.remove(f.m); f.m.material.dispose(); efectos.splice(i, 1); }
    }
    // cámara
    elegirFoco();
    if (seguir && seguir.vivo && t < focoHasta) focoMeta.lerp(seguir.pos, 0.05);
    foco.lerp(focoMeta, 1 - Math.exp(-real * 2.2));
    if (modoCam === 'accion') {
      const k = t > FIN - 1 ? 1.1 : 1;
      camara.position.set(foco.x + 3, suelo(foco.x, foco.z) + 20 * k, foco.z + 17 * k); camara.lookAt(foco.x, suelo(foco.x, foco.z) + 1.5, foco.z);
    } else {
      const c = Math.max(0, Math.min(1, (t - FIN) / 6)), f2 = new THREE.Vector3(0, 0, 6).lerp(nucleos[perdedor].pos, c);
      camara.position.set(f2.x + Math.sin(t * 0.05) * 4, 128 - c * 72, f2.z + 80 - c * 40); camara.lookAt(f2);
    }
    // barras 3D
    for (const s of subditos) verBarra(s.barra, s.pos, suelo(s.pos.x, s.pos.z) + 3, s.hp, s.vivo && s.hp < 0.999);
    for (const c of CAMPOS) for (const cr of c.criaturas) verBarra(cr.barra, cr.pos, suelo(cr.pos.x, cr.pos.z) + 2.4 * cr.esc + 0.8, cr.hp, cr.viva && cr.hp < 0.999);
    for (const tr of torres) verBarra(tr.barra, tr.pos, 10, tr.hp, tr.viva && (tr.hp < 0.999 || t - (tr.tiroT ?? -9) < 2.5));
    for (const l of ['azul', 'rojo']) verBarra(nucleos[l].barra, nucleos[l].pos, 9, nucleos[l].hp, nucleos[l].o.visible);
    if (draco) verBarra(dracoE.barra, FOSO_DRACO, 7.5, dracoE.hp, dracoE.vivo && dracoE.hp < 0.999);
    // HUD
    $('.arena-marcador .azul').textContent = marcador.azul; $('.arena-marcador .rojo').textContent = marcador.rojo;
    $('.arena-marcador span').textContent = 'min ' + Math.min(minutos, Math.round(t / DUR * minutos));
    const W = lienzo.clientWidth, H = lienzo.clientHeight;
    for (const p of pjs) {
      tmp.set(p.malla.position.x, p.malla.position.y + 4.6, p.malla.position.z).project(camara);
      const fuera = tmp.z > 1 || Math.abs(tmp.x) > 1.1 || Math.abs(tmp.y) > 1.1;
      p.et.style.transform = `translate(${(tmp.x + 1) / 2 * W}px, ${(1 - tmp.y) / 2 * H}px) translate(-50%, -100%)`;
      p.et.style.opacity = fuera ? 0 : p.vivo ? 1 : 0.3;
      p.relleno.style.width = Math.round(p.hp * 100) + '%';
    }
    dibujarMini();
    render.render(escena, camara);
    requestAnimationFrame(cuadro);
  }
  function final() {
    const mvp = pjs.find(p => p.m);
    if (mvp) {
      const anillo = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.18, 6, 28), new THREE.MeshBasicMaterial({ color: '#f2b65a' }));
      anillo.rotation.x = Math.PI / 2; anillo.position.y = 0.2; anillo.scale.setScalar(1 / 1.75); mvp.malla.add(anillo);
      mvp.et.classList.add('mvp-et'); mvp.nom.textContent = 'MVP · ' + mvp.a;
    }
    const c = $('.arena-cartel'); c.hidden = false;
    c.innerHTML = `Victoria de <b class="${ganador}">${esc(nombreEq(ganador))}</b> · ${minutos} min${mvp ? ` · MVP <b>${esc(mvp.a)}</b>` : ''}`;
  }
  requestAnimationFrame(cuadro);
}

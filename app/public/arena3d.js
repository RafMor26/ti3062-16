// Arcana Manager · repetición 3D de una partida en el Valle de Arcana (mapa y personajes hechos en Blender).
// Solo DIBUJA lo que ya calculó y guardó el servidor (ganador, KDA de cada jugador, dracos y duración); no decide
// ni envía nada (RNF-04). Los detalles que el servidor no guarda (en qué segundo cae cada torre o quién mata a quién)
// se reparten con un azar fijo por partida, así que la misma partida se ve siempre igual.
import * as THREE from './vendor/three.min.js';

const { GLTFLoader } = THREE;
const caja = document.getElementById('arena3d');
if (caja) iniciar(caja).catch(() => caja.remove());   // si algo falla queda el minimapa 2D

async function iniciar(caja) {
  const prueba = document.createElement('canvas');
  if (!prueba.getContext('webgl2') || matchMedia('(prefers-reduced-motion: reduce)').matches) throw new Error('sin 3D');
  const datos = JSON.parse(caja.dataset.partida);
  const dracos = JSON.parse(caja.dataset.dracos || '[]');
  const ganador = caja.dataset.ganador, perdedor = ganador === 'azul' ? 'rojo' : 'azul';
  const minutos = +caja.dataset.minutos || 30;
  let semilla = (+caja.dataset.id || 1) * 2654435761 >>> 0;
  const azar = () => { semilla = (semilla + 0x6D2B79F5) >>> 0; let t = semilla; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // ---------- escena ----------
  const lienzo = document.createElement('canvas'); lienzo.className = 'arena-lienzo';
  const hud = document.createElement('div'); hud.className = 'arena-hud';
  caja.append(lienzo, hud);
  const aviso = document.createElement('p'); aviso.className = 'arena-cargando'; aviso.textContent = 'Cargando el Valle de Arcana…'; caja.append(aviso);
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

  // alturas del terreno (257x257, metros) para apoyar personajes y súbditos en el suelo
  const [gltf, bin] = await Promise.all([new GLTFLoader().loadAsync('modelos/arena.glb'), fetch('modelos/arena-altura.bin').then(r => r.arrayBuffer())]);
  const ALT = new Uint16Array(bin), NA = 257, LA = 64;
  const altura = (x3, z3) => {   // three (x, z) → Blender (x, -z)
    const fx = Math.min(NA - 1.001, Math.max(0, (x3 + LA) / (2 * LA) * (NA - 1))), fy = Math.min(NA - 1.001, Math.max(0, (-z3 + LA) / (2 * LA) * (NA - 1)));
    const i = Math.floor(fx), j = Math.floor(fy), tx = fx - i, ty = fy - j, h = (a, b) => ALT[b * NA + a] / 1000 - 3;
    return h(i, j) * (1 - tx) * (1 - ty) + h(i + 1, j) * tx * (1 - ty) + h(i, j + 1) * (1 - tx) * ty + h(i + 1, j + 1) * tx * ty;
  };
  const suelo = (x3, z3) => Math.max(altura(x3, z3), -0.5);
  const mundo = gltf.scene; escena.add(mundo); aviso.remove();
  const aniso = render.capabilities.getMaxAnisotropy();
  mundo.traverse(o => { if (!o.isMesh) return;
    o.castShadow = o.name !== 'agua' && !o.name.startsWith('llamas'); o.receiveShadow = true;
    for (const k of ['map', 'normalMap']) if (o.material[k]) o.material[k].anisotropy = aniso; });
  const agua = mundo.getObjectByName('agua');
  if (agua) { Object.assign(agua.material, { transparent: true, depthWrite: false, opacity: 0.74, roughness: 0.12 }); agua.material.color.set('#8fb4bd'); }
  const llamas = mundo.getObjectByName('llamas');
  const obj = n => mundo.getObjectByName(n);
  const plantillas = {};
  for (const c of ['tanque', 'luchador', 'asesino', 'mago', 'tirador', 'soporte']) { const o = obj('pj_' + c); plantillas[c] = o; o.visible = false; }
  const draco = obj('draco'), coloso = obj('coloso'); draco.visible = false;

  // Blender (x, y) → three.js (x, -y)
  const v = (x, y) => new THREE.Vector3(x, 0, -y);
  const LINEAS = { sup: [v(-42, -34), v(-42, 42), v(34, 42)], mid: [v(-34, -34), v(34, 34)], inf: [v(-34, -42), v(42, -42), v(42, 34)] };
  const BASE = { azul: v(-40, -40), rojo: v(40, 40) };
  const FOSO_DRACO = v(17, -17);
  const CAMPAMENTOS = { azul: [v(-27, 6), v(-8, -27), v(-22, -14)], rojo: [v(27, -6), v(8, 27), v(22, 14)] };
  const largo = pts => pts.slice(1).reduce((s, p, i) => s + p.distanceTo(pts[i]), 0);
  const enLinea = (k, f) => {   // f = 0 en la base azul, 1 en la base roja
    const pts = LINEAS[k]; let d = Math.max(0, Math.min(1, f)) * largo(pts);
    for (let i = 0; i < pts.length - 1; i++) { const L = pts[i].distanceTo(pts[i + 1]); if (d <= L) return pts[i].clone().lerp(pts[i + 1], d / L); d -= L; }
    return pts[pts.length - 1].clone();
  };
  const COLOR = { azul: '#4a7bd8', rojo: '#d24a4a' };
  const ELEM = { fuego: '#ff7043', agua: '#4fc3f7', tierra: '#c9a64a', aire: '#b6f5dc' };
  const LINEA_ROL = { superior: 'sup', jungla: 'jungla', central: 'mid', inferior: 'inf', soporte: 'inf' };

  // ---------- personajes ----------
  const etiquetas = document.createElement('div'); etiquetas.className = 'arena-etiquetas'; caja.append(etiquetas);
  const pjs = datos.map((d, i) => {
    const m = plantillas[d.c] ? plantillas[d.c].clone(true) : plantillas.luchador.clone(true);
    m.visible = true;
    m.traverse(o => { if (o.isMesh) {
      o.material = o.material.clone();
      if (o.material.name === 'pj_equipo') o.material.color.set(COLOR[d.l]);
      if (o.material.name === 'pj_accesorio') o.material.color.set(ELEM[d.e] || '#dddddd');
    } });
    m.scale.setScalar(2.3); mundo.add(m);
    const et = document.createElement('span'); et.className = 'arena-nombre ' + d.l; et.textContent = d.a; etiquetas.append(et);
    return { ...d, i, malla: m, et, linea: LINEA_ROL[d.r] || 'mid', pos: BASE[d.l].clone(), vivo: true, cae: 0 };
  });
  const lado = l => pjs.filter(p => p.l === l);

  // ---------- guion de la partida (determinista) ----------
  const DUR = 34, FIN = DUR - 8;          // segundos de repetición; los últimos 8 son el asalto final
  const eventos = [];
  // bajas: cada asesinato del servidor se convierte en una baja, contra un rival que todavía "debe" muertes
  const deben = Object.fromEntries(pjs.map(p => [p.i, p.d]));
  for (const p of pjs) for (let k = 0; k < p.k; k++) {
    const rivales = pjs.filter(r => r.l !== p.l);
    const con = rivales.filter(r => deben[r.i] > 0);
    const victima = (con.length ? con : rivales)[Math.floor(azar() * (con.length ? con.length : rivales.length))];
    deben[victima.i]--;
    eventos.push({ t: 6 + azar() * (FIN - 9), tipo: 'baja', asesino: p, victima });
  }
  // dracos en el orden real, repartidos en la partida
  dracos.forEach((d, i) => eventos.push({ t: 7 + (i + 1) * (FIN - 10) / (dracos.length + 1), tipo: 'draco', ...d }));
  // torres: el ganador derriba la línea central completa y parte del resto; el perdedor, según sus bajas
  const kills = l => lado(l).reduce((s, p) => s + p.k, 0);
  const ratio = kills(perdedor) / Math.max(1, kills(perdedor) + kills(ganador));
  const caidas = [];
  for (const k of ['sup', 'mid', 'inf']) {
    const n = k === 'mid' ? 3 : 1 + Math.floor(azar() * 3);
    for (let j = 1; j <= n; j++) caidas.push({ lado: perdedor, nombre: `torre_${perdedor}_${k}_${j}`, linea: k, j });
    if (k === 'mid') caidas.push({ lado: perdedor, nombre: `barrera_${perdedor}_mid`, linea: k, j: 4 });
    if (azar() < ratio * 1.6) caidas.push({ lado: ganador, nombre: `torre_${ganador}_${k}_1`, linea: k, j: 1 });
  }
  caidas.sort((a, b) => a.j - b.j).forEach((c, i) => eventos.push({ t: 9 + i * (FIN - 11) / caidas.length + azar() * 1.2, tipo: 'torre', ...c }));
  eventos.sort((a, b) => a.t - b.t);

  // frente de cada línea (0 = base azul, 1 = base roja): avanza a medida que caen torres
  const frente = { sup: 0.5, mid: 0.5, inf: 0.5 };
  const fraccionTorre = (l, k, j) => { const f = k === 'mid' ? [0.38, 0.25, 0.14, 0.07][j - 1] : [0.42, 0.25, 0.135, 0.06][j - 1]; return l === 'azul' ? f : 1 - f; };

  // ---------- estado y HUD ----------
  const marcador = { azul: 0, rojo: 0 }, dracosLado = { azul: [], rojo: [] };
  const feed = [];
  let t = 0, velocidad = 1, pausa = false, terminado = false;
  hud.innerHTML = '<div class="arena-marcador"><b class="azul">0</b><span>min 0</span><b class="rojo">0</b></div>'
    + '<div class="arena-dracos"><span class="azul"></span><span class="rojo"></span></div><ul class="arena-feed"></ul>'
    + '<div class="arena-botones"><button type="button" data-a="pausa">⏸</button><button type="button" data-a="vel">×1</button><button type="button" data-a="otra">⟲ Repetir</button></div>'
    + '<p class="arena-cartel" hidden></p>';
  const $ = s => hud.querySelector(s);
  hud.addEventListener('click', e => {
    const a = e.target.closest('button')?.dataset.a; if (!a) return;
    if (a === 'pausa') { pausa = !pausa; e.target.textContent = pausa ? '▶' : '⏸'; }
    if (a === 'vel') { velocidad = velocidad === 1 ? 2 : velocidad === 2 ? 4 : 1; e.target.textContent = '×' + velocidad; }
    if (a === 'otra') location.reload();
  });
  const anotar = txt => { feed.unshift(txt); feed.length = Math.min(feed.length, 4); $('.arena-feed').innerHTML = feed.map(x => '<li>' + x + '</li>').join(''); };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ---------- súbditos: oleadas pequeñas que caminan hacia el frente ----------
  const geoSub = new THREE.BoxGeometry(0.9, 0.9, 0.9);
  const matSub = { azul: new THREE.MeshLambertMaterial({ color: '#7fa6ff' }), rojo: new THREE.MeshLambertMaterial({ color: '#ff8f8f' }) };
  const subditos = [];
  let proxOleada = 1;
  function oleada() {
    for (const l of ['azul', 'rojo']) for (const k of ['sup', 'mid', 'inf']) for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(geoSub, matSub[l]); m.castShadow = true; mundo.add(m);
      subditos.push({ m, l, k, f: l === 'azul' ? 0.04 - i * 0.012 : 0.96 + i * 0.012, vida: 0 });
    }
  }

  // ---------- partículas (explosiones) ----------
  const geoChispa = new THREE.IcosahedronGeometry(0.45, 0);
  const chispas = [];
  const explotar = (p, color, n = 14) => { for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(geoChispa, new THREE.MeshBasicMaterial({ color, transparent: true }));
    m.position.copy(p).add(new THREE.Vector3(0, 2, 0)); mundo.add(m);
    chispas.push({ m, vel: new THREE.Vector3((azar() - .5) * 18, 8 + azar() * 12, (azar() - .5) * 18), vida: 1.2 });
  } };

  // ---------- objetivos de cada personaje en el instante t ----------
  let enDraco = null;   // { hasta, lado }
  function objetivo(p) {
    if (t > FIN) {   // asalto final: el ganador va al núcleo rival y el perdedor defiende su base
      const nucleo = obj('nucleo_' + perdedor).position.clone();
      const base = p.l === ganador ? nucleo : BASE[p.l];
      return base.clone().add(new THREE.Vector3(Math.cos(p.i * 1.3) * 7, 0, Math.sin(p.i * 1.3) * 7));
    }
    if (enDraco && (p.linea === 'jungla' || p.linea === 'inf')) return FOSO_DRACO.clone().add(new THREE.Vector3(Math.cos(p.i) * 4 + (p.l === 'azul' ? -3 : 3), 0, Math.sin(p.i) * 4));
    if (p.linea === 'jungla') {
      const cs = CAMPAMENTOS[p.l]; return cs[Math.floor(t / 5 + p.i) % cs.length].clone();
    }
    const f = frente[p.linea] + (p.l === 'azul' ? -0.035 : 0.035) - (p.r === 'soporte' ? (p.l === 'azul' ? 0.02 : -0.02) : 0);
    return enLinea(p.linea, f).add(new THREE.Vector3(Math.cos(p.i * 2.1) * 1.6, 0, Math.sin(p.i * 2.1) * 1.6));
  }

  // ---------- bucle ----------
  let ultimo = performance.now(), iEvento = 0;
  const tmp = new THREE.Vector3();
  function ajustar() {
    const w = caja.clientWidth, h = Math.round(w * 9 / 16);
    render.setSize(w, h, false); lienzo.style.height = h + 'px'; camara.aspect = w / h; camara.updateProjectionMatrix();
  }
  addEventListener('resize', ajustar); ajustar();
  caja.closest('.tarjeta')?.classList.add('con-arena');
  document.getElementById('mapa')?.setAttribute('hidden', '');   // con 3D el minimapa 2D sobra

  function cuadro(ahora) {
    const dt = Math.min(0.05, (ahora - ultimo) / 1000) * (pausa ? 0 : velocidad); ultimo = ahora;
    if (!terminado) t += dt;
    // eventos
    while (iEvento < eventos.length && eventos[iEvento].t <= t) {
      const e = eventos[iEvento++];
      if (e.tipo === 'baja') marcador[e.asesino.l]++;   // el marcador siempre suma el KDA real del servidor
      if (e.tipo === 'baja' && e.victima.vivo) {
        e.victima.vivo = false; e.victima.cae = 0;
        explotar(e.victima.malla.position, COLOR[e.victima.l], 8);
        anotar(`<span class="${e.asesino.l}">${esc(e.asesino.a)}</span> ⚔ <span class="${e.victima.l}">${esc(e.victima.a)}</span>`);
        setTimeout(() => { e.victima.vivo = true; e.victima.pos.copy(BASE[e.victima.l]); e.victima.malla.rotation.x = 0; }, 3000 / velocidad);
      }
      if (e.tipo === 'draco') {
        enDraco = { hasta: t + 3.2, lado: e.lado };
        draco.visible = true; draco.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.set(ELEM[e.elemento] || '#e07a3a'); } });
        setTimeout(() => { draco.visible = false; explotar(FOSO_DRACO, ELEM[e.elemento], 18); dracosLado[e.lado].push(e.elemento);
          const ficha = document.createElement('i'); ficha.style.background = ELEM[e.elemento] || '#ccc'; ficha.title = e.elemento;
          $('.arena-dracos .' + e.lado).append(ficha);
          anotar(`<span class="${e.lado}">${e.lado}</span> toma el draco de ${esc(e.elemento)}`); }, 2600 / velocidad);
      }
      if (e.tipo === 'torre') {
        const o = obj(e.nombre);
        if (o && !o.userData.cae) { o.userData.cae = 0.001; explotar(o.position, COLOR[e.lado], 16);
          anotar(`cae ${e.nombre.startsWith('barrera') ? 'la barrera' : 'una torre'} <span class="${e.lado}">${e.lado}</span> (${{ sup: 'superior', mid: 'central', inf: 'inferior' }[e.linea]})`);
          const f = fraccionTorre(e.lado, e.linea, e.j);   // el frente se acerca a la base del que perdió la torre
          frente[e.linea] = e.lado === 'azul' ? Math.min(frente[e.linea], f + 0.06) : Math.max(frente[e.linea], f - 0.06); }
      }
    }
    if (enDraco && t > enDraco.hasta) enDraco = null;
    // personajes
    for (const p of pjs) {
      if (!p.vivo) { p.cae = Math.min(1, p.cae + dt * 3); p.malla.rotation.x = -p.cae * Math.PI / 2; p.malla.position.y = suelo(p.pos.x, p.pos.z); }
      else {
        const meta = objetivo(p); tmp.copy(meta).sub(p.pos); const dist = tmp.length();
        if (dist > 0.3) { p.pos.add(tmp.setLength(Math.min(dist, dt * 16))); p.malla.rotation.y = Math.atan2(meta.x - p.pos.x, meta.z - p.pos.z); }
        p.malla.position.y = suelo(p.pos.x, p.pos.z) + Math.abs(Math.sin(ahora / 120 + p.i)) * (dist > 0.5 ? 0.5 : 0.05);
      }
      p.malla.position.x = p.pos.x; p.malla.position.z = p.pos.z;
    }
    if (agua?.material.map) { agua.material.map.offset.x = ahora / 90000; agua.material.map.offset.y = ahora / 140000; }
    if (llamas) { llamas.scale.y = 1 + Math.sin(ahora / 90) * 0.08 + Math.sin(ahora / 37) * 0.05; }
    // draco: gira en su foso
    if (draco.visible) draco.rotation.y += dt * 1.5;
    if (coloso) coloso.position.y = Math.sin(ahora / 700) * 0.15;
    // torres que caen
    mundo.traverse(o => { if (o.userData.cae && o.userData.cae < 1) { o.userData.cae = Math.min(1, o.userData.cae + dt * 0.8); o.rotation.z = o.userData.cae * 1.2; o.position.y = -o.userData.cae * 3; if (o.userData.cae >= 1) o.visible = false; } });
    // súbditos
    if (t >= proxOleada && t < FIN) { oleada(); proxOleada += 4.5; }
    for (let i = subditos.length - 1; i >= 0; i--) {
      const s = subditos[i], meta = frente[s.k]; s.f += (s.l === 'azul' ? 1 : -1) * dt * 0.05;
      const llego = s.l === 'azul' ? s.f >= meta - 0.01 : s.f <= meta + 0.01;
      if (llego) { s.f = s.l === 'azul' ? meta - 0.01 : meta + 0.01; s.vida += dt; }
      s.m.position.copy(enLinea(s.k, s.f)).add(new THREE.Vector3(0, 0, (s.l === 'azul' ? 1 : -1) * 0.8));
      s.m.position.y = suelo(s.m.position.x, s.m.position.z) + 0.45;
      if (s.vida > 2.2 || t > FIN) { mundo.remove(s.m); subditos.splice(i, 1); }
    }
    // chispas
    for (let i = chispas.length - 1; i >= 0; i--) { const c = chispas[i]; c.vida -= dt; c.vel.y -= 30 * dt; c.m.position.addScaledVector(c.vel, dt); c.m.material.opacity = Math.max(0, c.vida); if (c.vida <= 0) { mundo.remove(c.m); chispas.splice(i, 1); } }
    // núcleo final
    const nucleo = obj('nucleo_' + perdedor);
    if (t > DUR - 2.2 && !terminado) { nucleo.scale.setScalar(Math.max(0.01, 1 - (t - (DUR - 2.2)) / 1.4)); nucleo.rotation.y += dt * 8; }
    if (t >= DUR && !terminado) { terminado = true; nucleo.visible = false; explotar(nucleo.position, COLOR[perdedor], 40); final(); }
    // cámara: vista general que se acerca al núcleo rival al final
    const cerca = Math.max(0, Math.min(1, (t - FIN) / 6));
    const foco = new THREE.Vector3(0, 0, 6).lerp(obj('nucleo_' + perdedor).position, cerca);
    camara.position.set(foco.x + Math.sin(t * 0.05) * 4, 128 - cerca * 72, foco.z + 80 - cerca * 40); camara.lookAt(foco);
    // HUD
    $('.arena-marcador .azul').textContent = marcador.azul; $('.arena-marcador .rojo').textContent = marcador.rojo;
    $('.arena-marcador span').textContent = 'min ' + Math.min(minutos, Math.round(t / DUR * minutos));
    const W = lienzo.clientWidth, H = lienzo.clientHeight;
    for (const p of pjs) {
      tmp.copy(p.malla.position).add(new THREE.Vector3(0, 5.4, 0)).project(camara);
      p.et.style.transform = `translate(${(tmp.x + 1) / 2 * W}px, ${(1 - tmp.y) / 2 * H}px) translate(-50%, -100%)`;
      p.et.style.opacity = p.vivo ? 1 : 0.25;
    }
    render.render(escena, camara);
    requestAnimationFrame(cuadro);
  }
  function final() {
    const mvp = pjs.find(p => p.m);
    if (mvp) {
      const anillo = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.35, 6, 24), new THREE.MeshBasicMaterial({ color: '#f2b65a' }));
      anillo.rotation.x = Math.PI / 2; anillo.position.set(0, 0.3, 0); mvp.malla.add(anillo); anillo.scale.setScalar(1 / 2.3);
      mvp.et.classList.add('mvp-et'); mvp.et.textContent = 'MVP · ' + mvp.a;
    }
    const c = $('.arena-cartel'); c.hidden = false;
    c.innerHTML = `Victoria de <b class="${ganador}">${esc(caja.dataset[ganador] || ganador)}</b> · ${minutos} min${mvp ? ` · MVP <b>${esc(mvp.a)}</b>` : ''}`;
  }
  requestAnimationFrame(cuadro);
}

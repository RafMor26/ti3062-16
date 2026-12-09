// Arcana Manager · pantalla de entrada en 3D.
// Un rincón de la habitación a oscuras con el PC encendido; solo el PC se puede clickear.
// Al hacerle clic, la cámara se acerca al monitor y aparece la app (la escena solo dibuja: no maneja datos).
import * as THREE from './vendor/three.min.js';
import { crearAtmosfera } from './atmosfera.js';
const { GLTFLoader } = THREE;

export function iniciarEntrada(contenedor, { alEntrar, saltar = false }) {
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'default' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  contenedor.prepend(renderer.domElement);

  const escena = new THREE.Scene();
  escena.background = new THREE.Color('#0a0918');
  escena.fog = new THREE.Fog('#0c0a1c', 3.2, 8);
  const camara = new THREE.PerspectiveCamera(52, 16 / 9, .02, 30);
  const CAM = new THREE.Vector3(-.12, 1.27, .62), MIRA = new THREE.Vector3(-.3, 1.06, -.55);       // sentado frente al escritorio
  const CAM_CERCA = new THREE.Vector3(-.019, 1.137, .06), MIRA_CERCA = new THREE.Vector3(-.019, 1.137, -.38); // frente al monitor
  camara.position.copy(CAM); camara.lookAt(MIRA);

  // ---------- pantalla del PC: se dibuja en un lienzo ----------
  const lienzo = document.createElement('canvas'); lienzo.width = 320; lienzo.height = 240;
  const ctx = lienzo.getContext('2d');
  const texPantalla = new THREE.CanvasTexture(lienzo); texPantalla.colorSpace = THREE.SRGBColorSpace;
  let modo = 'espera';
  function dibujarPantalla(t) {
    const w = 320, h = 240;
    ctx.fillStyle = '#05070d'; ctx.fillRect(0, 0, w, h);
    const g = ctx.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, 220); g.addColorStop(0, 'rgba(40,70,130,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    // rombo de Arcana
    const cy = 92, pulso = 1 + Math.sin(t * 2) * .04;
    ctx.save(); ctx.translate(w / 2, cy); ctx.scale(pulso, pulso);
    ctx.fillStyle = '#7fe3ff'; ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(22, 0); ctx.lineTo(0, 34); ctx.lineTo(-22, 0); ctx.fill();
    ctx.fillStyle = '#0a2a4a'; ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(11, 0); ctx.lineTo(0, 18); ctx.lineTo(-11, 0); ctx.fill();
    ctx.restore();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f2b65a'; ctx.font = 'bold 30px monospace'; ctx.fillText('ARCANA', w / 2, 158);
    ctx.fillStyle = '#e9e4d2'; ctx.font = '15px monospace'; ctx.fillText('M A N A G E R', w / 2, 180);
    ctx.font = '13px monospace';
    if (modo === 'espera') { if (Math.floor(t * 1.6) % 2 === 0) { ctx.fillStyle = '#8dffb4'; ctx.fillText('> haz clic para entrar_', w / 2, 214); } }
    else { const n = Math.min(20, Math.floor((t - inicioZoom) * 14)); ctx.fillStyle = '#8dffb4'; ctx.fillText('cargando ' + '█'.repeat(n).padEnd(20, '░'), w / 2, 214); }
    for (let y = 0; y < h; y += 3) { ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(0, y, w, 1); } // líneas de barrido
    texPantalla.needsUpdate = true;
  }

  // Póster de Arcana en la pared (mismo diseño que en la habitación del sistema de gestión)
  const lienzoP = document.createElement('canvas'); lienzoP.width = 192; lienzoP.height = 256;
  const cp = lienzoP.getContext('2d');
  { const w = 192, h = 256, g = cp.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2a1a4a'); g.addColorStop(.6, '#8a3a5a'); g.addColorStop(1, '#f08a4a');
    cp.fillStyle = g; cp.fillRect(0, 0, w, h); cp.fillStyle = '#1a1030'; for (let x = 0; x < w; x += 24) cp.fillRect(x, h - 56 - (x * 7 % 36), 16, 80);
    cp.fillStyle = '#7fe3ff'; cp.beginPath(); cp.moveTo(96, 88); cp.lineTo(120, 136); cp.lineTo(96, 184); cp.lineTo(72, 136); cp.fill();
    cp.fillStyle = '#ffd27a'; cp.font = 'bold 32px monospace'; cp.textAlign = 'center'; cp.fillText('ARCANA', 96, 48);
    cp.font = '20px monospace'; cp.fillStyle = '#fff'; cp.fillText('MANAGER', 96, 232); }
  const texPoster = new THREE.CanvasTexture(lienzoP); texPoster.colorSpace = THREE.SRGBColorSpace; texPoster.flipY = false; // UV del modelo (glTF)

  // ---------- luces ----------
  const cielo = new THREE.HemisphereLight('#4a5299', '#1c1226', .55); escena.add(cielo);
  const luzLuna = new THREE.PointLight('#7a86ff', .55, 3.2, 1.4); luzLuna.position.set(-1.45, 1.6, -.6); escena.add(luzLuna);
  const luzPantalla = new THREE.SpotLight('#7fe8ff', 1.6, 2.4, 1.25, 1, 1.6); luzPantalla.position.set(-.02, 1.1, -.3);
  luzPantalla.target.position.set(-.02, .85, .8); escena.add(luzPantalla, luzPantalla.target);
  const brilloCarcasa = new THREE.PointLight('#9fe9ff', .5, .75, 2); brilloCarcasa.position.set(-.02, 1.16, -.12); escena.add(brilloCarcasa);
  const relleno = new THREE.PointLight('#6a6ad8', .4, 3, 1.5); relleno.position.set(.6, 1.8, 1.4); escena.add(relleno);
  let atm = null;
  try {
    const q = parseFloat(new URLSearchParams(location.search).get('calidad'));
    atm = crearAtmosfera(renderer, escena, camara, { calidad: q > 0 ? Math.min(q, 1.5) : .85 });
  } catch (e) {
    console.warn('Atmósfera desactivada:', e);
    const lamp = new THREE.PointLight('#ffb36a', 1.1, 2.4, 1.8); lamp.position.set(-1.04, 1.04, -.585); escena.add(lamp);
  }

  // ---------- modelo ----------
  const brillo = /^(Escritorio_cubierta|Escritorio_ala|Ventana_marco|Ventana_herraje|Lampara_cuerpo|Taza_ceramica|Taza_cafe|mod_notebook)/;
  let pc = null;
  new GLTFLoader().load('modelos/escena.glb', gltf => {
    gltf.scene.traverse(o => {
      if (!o.isMesh) return;
      if (/^A_papeles/.test(o.name)) { o.visible = false; return; } // sin el frasco encima parecen un bloque
      const v = o.material, mapa = v.map || v.emissiveMap;
      if (mapa) mapa.anisotropy = 4;
      if (/^Lampara_ampolleta/.test(o.name)) { o.material = new THREE.MeshBasicMaterial({ color: '#ffe7b8' }); return; }
      if (/^Ventana_vidrio/.test(o.name)) { o.material = new THREE.MeshPhongMaterial({ map: v.map, transparent: true, depthWrite: false, side: THREE.DoubleSide, shininess: 90, specular: '#6a7090' }); o.renderOrder = 1; return; }
      if (/pantalla_notebook/.test(o.name)) { o.material = new THREE.MeshBasicMaterial({ map: texPantalla }); return; }
      if (/^Cartel_lamina/.test(o.name)) { o.material = new THREE.MeshLambertMaterial({ map: texPoster }); return; }
      if (/^(Ventana_cielo|cielo)/.test(o.name) || /cielo/.test(v.name)) { o.material = new THREE.MeshBasicMaterial({ map: mapa, fog: false }); return; }
      const base = { map: v.map || null, color: v.map ? '#ffffff' : v.color, alphaTest: v.alphaTest || (v.transparent ? .5 : 0), side: v.side };
      o.material = brillo.test(o.name) ? new THREE.MeshPhongMaterial({ ...base, shininess: 24, specular: '#2a2630' }) : new THREE.MeshLambertMaterial(base);
      if (/^Lampara_cuerpo/.test(o.name)) o.material.emissive = new THREE.Color('#2a1804');
    });
    escena.add(gltf.scene);
    pc = gltf.scene.getObjectByName('mod_notebook');
    pc?.traverse(o => { if (o.isMesh && o.material.emissive) o.userData.emisivo = o.material.emissive.clone(); });
    atm?.marcarSucio();
    contenedor.classList.add('listo');
    if (saltar) entrar(true);
  }, undefined, e => { console.error('No se pudo cargar la escena', e); alEntrar(); });

  // ---------- interacción: solo el PC ----------
  const rayo = new THREE.Raycaster(), puntero = new THREE.Vector2(9, 9);
  let sobrePC = false, entrando = false, inicioZoom = 0, t0 = 0;
  const sobre = ev => {
    const r = renderer.domElement.getBoundingClientRect();
    puntero.set((ev.clientX - r.left) / r.width * 2 - 1, -(ev.clientY - r.top) / r.height * 2 + 1);
  };
  function apuntar() {
    if (!pc || entrando) return;
    rayo.setFromCamera(puntero, camara);
    const si = rayo.intersectObject(pc, true).length > 0;
    if (si !== sobrePC) {
      sobrePC = si; renderer.domElement.style.cursor = si ? 'pointer' : 'default';
      contenedor.classList.toggle('sobre-pc', si);
      pc.traverse(o => { if (o.isMesh && o.material.emissive && o.userData.emisivo) { o.material.emissive.copy(o.userData.emisivo); if (si) o.material.emissive.add(new THREE.Color(.06, .07, .09)); } });
    }
  }
  renderer.domElement.addEventListener('pointermove', sobre);
  renderer.domElement.addEventListener('pointerleave', () => puntero.set(9, 9));
  renderer.domElement.addEventListener('click', ev => { sobre(ev); apuntar(); if (sobrePC) entrar(); });
  function entrar(inmediato = false) {
    if (entrando) return;
    entrando = true; modo = 'cargando'; inicioZoom = performance.now() / 1000;
    renderer.domElement.style.cursor = 'default';
    if (inmediato || reducido) { camara.position.copy(CAM_CERCA); camara.lookAt(MIRA_CERCA); fin(); return; }
    t0 = performance.now();
  }
  let terminado = false;
  function fin() { if (terminado) return; terminado = true; contenedor.classList.add('dentro'); alEntrar(); }

  // ---------- bucle ----------
  const raton = new THREE.Vector2();
  addEventListener('pointermove', e => raton.set(e.clientX / innerWidth - .5, e.clientY / innerHeight - .5));
  function tamano() {
    const w = contenedor.clientWidth || innerWidth, h = contenedor.clientHeight || innerHeight;
    renderer.setSize(w, h, false); camara.aspect = w / h; camara.updateProjectionMatrix();
    atm?.tamano(renderer.domElement.width, renderer.domElement.height);
  }
  addEventListener('resize', tamano); tamano();
  const mira = new THREE.Vector3(), suave = e => e < .5 ? 4 * e * e * e : 1 - Math.pow(-2 * e + 2, 3) / 2;
  let ultimo = performance.now(), cuadros = 0;
  function cuadro(ahora) {
    const dt = Math.min(.05, (ahora - ultimo) / 1000); ultimo = ahora; const t = ahora / 1000;
    if (entrando && t0) {
      const p = Math.min(1, (ahora - t0) / 1700), e = suave(p);
      camara.position.lerpVectors(CAM, CAM_CERCA, e); mira.lerpVectors(MIRA, MIRA_CERCA, e); camara.lookAt(mira);
      camara.fov = 52 - 12 * e; camara.updateProjectionMatrix();
      if (p >= 1) fin();
    } else if (!entrando) {
      camara.position.set(CAM.x + raton.x * .05, CAM.y - raton.y * .025 + (reducido ? 0 : Math.sin(t * .6) * .004), CAM.z);
      mira.set(MIRA.x + raton.x * .12, MIRA.y - raton.y * .06, MIRA.z); camara.lookAt(mira);
    }
    luzPantalla.intensity = 1.55 + (reducido ? 0 : Math.sin(t * 9) * .05);
    if (++cuadros % 3 === 0) dibujarPantalla(t);
    apuntar();
    if (atm) atm.dibujar(t, reducido, dt); else renderer.render(escena, camara);
    if (!terminado) requestAnimationFrame(cuadro);   // una vez dentro, la escena se queda quieta detrás de la app
  }
  dibujarPantalla(0);
  requestAnimationFrame(cuadro);
  return { entrar: () => entrar() };
}

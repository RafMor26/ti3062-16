// Arcana Manager · pantalla de entrada en 3D.
// Un rincón de la habitación a oscuras con el PC encendido; solo el PC se puede clickear.
// Al hacerle clic, la cámara se acerca al monitor y aparece la app; con "Volver" la cámara se aleja otra vez.
// La escena solo dibuja: no maneja datos de la liga.
import * as THREE from './vendor/three.min.js';
import { crearAtmosfera } from './atmosfera.js';
const { GLTFLoader } = THREE;

// En esta escena las cosas del escritorio están más cerca del PC que en la habitación del sistema de gestión
const ACERCAR = { Lampara_: .45, Lapicero_: .17, Papel_3: .12, Calendario_: .2, Taza_: -.04 };
const DESPL_LAMPARA = new THREE.Vector3(ACERCAR.Lampara_, 0, 0);

export function iniciarEntrada(contenedor, { alEntrar, alSalir, saltar = false, apagado = false }) {
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'default' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  contenedor.prepend(renderer.domElement);

  const escena = new THREE.Scene();
  escena.background = new THREE.Color('#0a0918');
  escena.fog = new THREE.Fog('#0c0a1c', 3.2, 8);
  const FOV = 50, FOV_CERCA = 40;
  const camara = new THREE.PerspectiveCamera(FOV, 16 / 9, .02, 30);
  const CAM = new THREE.Vector3(-.02, 1.25, .64), MIRA = new THREE.Vector3(-.03, 1.03, -.5);          // centrada en el PC
  const CAM_CERCA = new THREE.Vector3(-.019, 1.137, .08), MIRA_CERCA = new THREE.Vector3(-.019, 1.137, -.38); // frente al monitor
  camara.position.copy(CAM); camara.lookAt(MIRA);

  const lienzoTex = (w, h, dibujar) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d'); dibujar?.(ctx, w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.ctx = ctx;
    return t;
  };

  // ---------- pantalla del PC ----------
  const texPantalla = lienzoTex(320, 240);
  let modo = 'espera', inicioCarga = 0;
  function dibujarPantalla(t) {
    const ctx = texPantalla.ctx, w = 320, h = 240;
    if (modo === 'negro') {
      ctx.fillStyle = '#020306'; ctx.fillRect(0, 0, w, h);
      const a = Math.max(0, 1 - (t - inicioCarga) * 1.4); ctx.fillStyle = `rgba(220,240,255,${a})`; ctx.beginPath(); ctx.arc(w / 2, h / 2, 3, 0, 7); ctx.fill();
      texPantalla.needsUpdate = true; return;
    }
    // escritorio turquesa con una ventana estilo Windows 98, igual que la app cuando se enciende el monitor
    ctx.fillStyle = '#2bb5b2'; ctx.fillRect(0, 0, w, h);
    const bisel = (x, y, ww, hh, hundido) => {
      ctx.fillStyle = hundido ? '#34343b' : '#c9cad0'; ctx.fillRect(x, y, ww, 2); ctx.fillRect(x, y, 2, hh);
      ctx.fillStyle = hundido ? '#c9cad0' : '#34343b'; ctx.fillRect(x, y + hh - 2, ww, 2); ctx.fillRect(x + ww - 2, y, 2, hh);
    };
    const vx = 34, vy = 22, vw = 252, vh = 196;
    ctx.fillStyle = '#000'; ctx.fillRect(vx + 1, vy + 1, vw, vh);
    ctx.fillStyle = '#9e9fa6'; ctx.fillRect(vx, vy, vw, vh); bisel(vx, vy, vw, vh, false);
    const tb = ctx.createLinearGradient(vx, 0, vx + vw, 0); tb.addColorStop(0, '#0c1d55'); tb.addColorStop(1, '#2c4a8c');
    ctx.fillStyle = tb; ctx.fillRect(vx + 3, vy + 3, vw - 6, 18);
    ctx.textAlign = 'left'; ctx.fillStyle = '#e6e2d3'; ctx.font = 'bold 11px monospace'; ctx.fillText('arcana_manager.exe', vx + 9, vy + 16);
    ctx.fillStyle = '#9e9fa6'; ctx.fillRect(vx + vw - 20, vy + 6, 14, 12); bisel(vx + vw - 20, vy + 6, 14, 12, false);
    ctx.fillStyle = '#141418'; ctx.font = 'bold 9px monospace'; ctx.fillText('x', vx + vw - 16, vy + 15);
    const cy = 78, pulso = 1 + Math.sin(t * 2) * .04;
    ctx.save(); ctx.translate(w / 2, cy); ctx.scale(pulso, pulso);
    ctx.fillStyle = '#2c4a8c'; ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(15, 0); ctx.lineTo(0, 22); ctx.lineTo(-15, 0); ctx.fill();
    ctx.fillStyle = '#9fd8ff'; ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(7, 0); ctx.lineTo(0, 10); ctx.lineTo(-7, 0); ctx.fill();
    ctx.restore();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#13286e'; ctx.font = 'bold 28px monospace'; ctx.fillText('ARCANA', w / 2, 132);
    ctx.fillStyle = '#2a2a30'; ctx.font = '13px monospace'; ctx.fillText('M A N A G E R', w / 2, 152);
    // franja de terminal (negra con letras verdes) para el estado
    ctx.fillStyle = '#000'; ctx.fillRect(vx + 14, 166, vw - 28, 38); bisel(vx + 14, 166, vw - 28, 38, true);
    ctx.font = '13px monospace';
    if (modo === 'espera') { if (Math.floor(t * 1.6) % 2 === 0) { ctx.fillStyle = '#7dff8a'; ctx.fillText('> haz clic para entrar_', w / 2, 190); } }
    else if (modo === 'cargando') { const n = Math.max(0, Math.min(18, Math.floor((t - inicioCarga) * 14))); ctx.fillStyle = '#7dff8a'; ctx.fillText('cargando ' + '█'.repeat(n).padEnd(18, '░'), w / 2, 190); }
    else if (modo === 'cerrado') { ctx.fillStyle = '#9fd8ff'; ctx.fillText('sesión cerrada · hasta pronto', w / 2, 190); }
    for (let y = 0; y < h; y += 3) { ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.fillRect(0, y, w, 1); }
    texPantalla.needsUpdate = true;
  }

  // ---------- póster de Arcana ----------
  const texPoster = lienzoTex(192, 256, (cp, w, h) => {
    const g = cp.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2a1a4a'); g.addColorStop(.6, '#8a3a5a'); g.addColorStop(1, '#f08a4a');
    cp.fillStyle = g; cp.fillRect(0, 0, w, h); cp.fillStyle = '#1a1030'; for (let x = 0; x < w; x += 24) cp.fillRect(x, h - 56 - (x * 7 % 36), 16, 80);
    cp.fillStyle = '#7fe3ff'; cp.beginPath(); cp.moveTo(96, 88); cp.lineTo(120, 136); cp.lineTo(96, 184); cp.lineTo(72, 136); cp.fill();
    cp.fillStyle = '#ffd27a'; cp.font = 'bold 32px monospace'; cp.textAlign = 'center'; cp.fillText('ARCANA', 96, 48);
    cp.font = '20px monospace'; cp.fillStyle = '#fff'; cp.fillText('MANAGER', 96, 232);
  });

  // ---------- calendario propio de la liga (distinto al de la habitación) ----------
  const texCalFoto = lienzoTex(256, 170, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0d1b3a'); g.addColorStop(1, '#3a2152'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#e9e4d2'; for (let i = 0; i < 40; i++) c.fillRect((i * 73) % w, (i * 37) % 90, 2, 2);                      // estrellas
    c.fillStyle = '#f7e7b0'; c.beginPath(); c.arc(200, 40, 18, 0, 7); c.fill(); c.fillStyle = '#0d1b3a'; c.beginPath(); c.arc(208, 34, 16, 0, 7); c.fill(); // luna
    c.fillStyle = '#1a1030'; c.beginPath(); c.moveTo(0, h); c.lineTo(0, 120); c.lineTo(50, 86); c.lineTo(95, 118); c.lineTo(140, 72); c.lineTo(190, 112); c.lineTo(256, 90); c.lineTo(256, h); c.fill(); // montañas
    c.fillStyle = '#ff7a4a'; c.beginPath(); c.moveTo(70, 52); c.lineTo(104, 40); c.lineTo(126, 48); c.lineTo(104, 54); c.lineTo(92, 70); c.lineTo(86, 56); c.fill(); // draco en vuelo
    c.fillStyle = '#7fe3ff'; c.font = 'bold 20px monospace'; c.textAlign = 'center'; c.fillText('DRACOS', 128, 152);
  });
  const texCalHoja = lienzoTex(256, 272, (c, w, h) => {
    c.fillStyle = '#f3efe2'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#1f5a7a'; c.fillRect(0, 0, w, 44);
    c.fillStyle = '#fff'; c.font = 'bold 20px monospace'; c.textAlign = 'left'; c.fillText('DICIEMBRE', 12, 29);
    c.fillStyle = '#ffd27a'; c.font = 'bold 15px monospace'; c.textAlign = 'right'; c.fillText('2026', w - 12, 28);
    c.fillStyle = '#1f5a7a'; c.font = 'bold 12px monospace'; c.textAlign = 'center';
    ['L', 'M', 'M', 'J', 'V', 'S', 'D'].forEach((d, i) => c.fillText(d, 22 + i * 35, 64));
    c.font = '15px monospace';
    for (let dia = 1; dia <= 31; dia++) {
      const pos = dia, col = pos % 7, fila = Math.floor(pos / 7);                 // diciembre de 2026 parte en martes
      const x = 22 + col * 35, y = 92 + fila * 36;
      if (col === 5 && dia < 27) {                                                  // jornadas de la liga: los sábados
        c.fillStyle = '#7fe3ff'; c.beginPath(); c.moveTo(x, y - 19); c.lineTo(x + 14, y - 5); c.lineTo(x, y + 9); c.lineTo(x - 14, y - 5); c.fill();
        c.fillStyle = '#0a2a4a';
      } else c.fillStyle = col === 6 ? '#b8322a' : '#2a2a30';
      c.fillText(String(dia), x, y);
    }
    c.fillStyle = '#1f5a7a'; c.font = '11px monospace'; c.textAlign = 'left'; c.fillText('◆ jornada de la liga', 10, h - 10);
  });
  [texPoster, texCalFoto, texCalHoja].forEach(t => { t.flipY = false; }); // UV del modelo (glTF)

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
    atm = crearAtmosfera(renderer, escena, camara, { calidad: q > 0 ? Math.min(q, 1.5) : .85, desplazarLampara: DESPL_LAMPARA });
  } catch (e) {
    console.warn('Atmósfera desactivada:', e);
    const lamp = new THREE.PointLight('#ffb36a', 1.1, 2.4, 1.8); lamp.position.set(-1.04, 1.04, -.585).add(DESPL_LAMPARA); escena.add(lamp);
  }

  // ---------- modelo ----------
  const brillo = /^(Escritorio_cubierta|Escritorio_ala|Ventana_marco|Ventana_herraje|Lampara_cuerpo|Taza_ceramica|Taza_cafe|mod_notebook)/;
  let pc = null;
  new GLTFLoader().load('modelos/escena.glb', gltf => {
    gltf.scene.children.forEach(o => {                       // acerca al PC las cosas del escritorio
      for (const [pref, dx] of Object.entries(ACERCAR)) if (o.name.startsWith(pref)) o.position.x += dx;
    });
    gltf.scene.traverse(o => {
      if (!o.isMesh) return;
      if (/^A_papeles/.test(o.name)) { o.visible = false; return; }
      const v = o.material, mapa = v.map || v.emissiveMap;
      if (mapa) mapa.anisotropy = 4;
      if (/^Lampara_ampolleta/.test(o.name)) { o.material = new THREE.MeshBasicMaterial({ color: '#ffe7b8' }); return; }
      if (/^Ventana_vidrio/.test(o.name)) { o.material = new THREE.MeshPhongMaterial({ map: v.map, transparent: true, depthWrite: false, side: THREE.DoubleSide, shininess: 90, specular: '#6a7090' }); o.renderOrder = 1; return; }
      if (/pantalla_notebook/.test(o.name)) { o.material = new THREE.MeshBasicMaterial({ map: texPantalla }); return; }
      if (/^Cartel_lamina/.test(o.name)) { o.material = new THREE.MeshLambertMaterial({ map: texPoster }); return; }
      if (v.name === 'calendario_foto') { o.material = new THREE.MeshLambertMaterial({ map: texCalFoto }); return; }
      if (v.name === 'calendario_hoja') { o.material = new THREE.MeshLambertMaterial({ map: texCalHoja }); return; }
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
    else if (apagado) {           // venía de "Apagar": la cámara se aleja del monitor apagado y el PC vuelve a esperar
      estado = 'saliendo'; t0 = performance.now(); contenedor.classList.add('moviendo');
      setTimeout(() => { if (estado !== 'dentro') { modo = 'cerrado'; inicioCarga = performance.now() / 1000; } }, 1300);
    }
  }, undefined, e => { console.error('No se pudo cargar la escena', e); alEntrar(); });

  // ---------- estados: fuera → entrando → dentro → saliendo → fuera ----------
  let estado = apagado ? 'quieto' : 'fuera', t0 = 0;
  const rayo = new THREE.Raycaster(), puntero = new THREE.Vector2(9, 9);
  let sobrePC = false;
  const sobre = ev => {
    const r = renderer.domElement.getBoundingClientRect();
    puntero.set((ev.clientX - r.left) / r.width * 2 - 1, -(ev.clientY - r.top) / r.height * 2 + 1);
  };
  function resaltar(si) {
    if (si === sobrePC) return;
    sobrePC = si; renderer.domElement.style.cursor = si ? 'pointer' : 'default';
    contenedor.classList.toggle('sobre-pc', si);
    pc?.traverse(o => { if (o.isMesh && o.material.emissive && o.userData.emisivo) { o.material.emissive.copy(o.userData.emisivo); if (si) o.material.emissive.add(new THREE.Color(.06, .07, .09)); } });
  }
  function apuntar() {
    if (!pc || estado !== 'fuera') return;
    rayo.setFromCamera(puntero, camara);
    resaltar(rayo.intersectObject(pc, true).length > 0);
  }
  renderer.domElement.addEventListener('pointermove', sobre);
  renderer.domElement.addEventListener('pointerleave', () => puntero.set(9, 9));
  renderer.domElement.addEventListener('click', ev => { sobre(ev); apuntar(); if (sobrePC) entrar(); });

  function entrar(inmediato = false) {
    if (estado !== 'fuera') return;
    resaltar(false);
    estado = 'entrando'; modo = 'cargando'; inicioCarga = performance.now() / 1000; t0 = performance.now();
    contenedor.classList.add('moviendo');
    if (inmediato || reducido) { ponerCamara(1); llegarDentro(); dibujarUnaVez(); return; }
    arrancar();
  }
  function llegarDentro() { estado = 'dentro'; contenedor.classList.add('dentro'); alEntrar(); }
  function salir() {
    if (estado !== 'dentro') return;
    estado = 'saliendo'; modo = 'cerrado'; t0 = performance.now();
    contenedor.classList.add('moviendo');
    contenedor.classList.remove('dentro'); alSalir?.();
    if (reducido) { ponerCamara(0); llegarFuera(); }
    arrancar();
  }
  function llegarFuera() { estado = 'fuera'; contenedor.classList.remove('moviendo'); setTimeout(() => { if (estado === 'fuera') modo = 'espera'; }, 1500); }

  // ---------- cámara y bucle ----------
  const raton = new THREE.Vector2();
  addEventListener('pointermove', e => raton.set(e.clientX / innerWidth - .5, e.clientY / innerHeight - .5));
  function tamano() {
    const w = contenedor.clientWidth || innerWidth, h = contenedor.clientHeight || innerHeight;
    renderer.setSize(w, h, false); camara.aspect = w / h; camara.updateProjectionMatrix();
    atm?.tamano(renderer.domElement.width, renderer.domElement.height);
    if (estado === 'dentro') dibujarUnaVez();
  }
  addEventListener('resize', tamano);
  const mira = new THREE.Vector3(), suave = e => e < .5 ? 4 * e * e * e : 1 - Math.pow(-2 * e + 2, 3) / 2;
  function ponerCamara(e) {   // e: 0 = sentado frente al escritorio, 1 = pegado al monitor
    camara.position.lerpVectors(CAM, CAM_CERCA, e); mira.lerpVectors(MIRA, MIRA_CERCA, e); camara.lookAt(mira);
    camara.fov = FOV + (FOV_CERCA - FOV) * e; camara.updateProjectionMatrix();
  }
  let ultimo = performance.now(), cuadros = 0, corriendo = false;
  function dibujar(t, dt) {
    luzPantalla.intensity = 1.55 + (reducido ? 0 : Math.sin(t * 9) * .05);
    if (++cuadros % 3 === 0 || estado !== 'fuera') dibujarPantalla(t);
    if (atm) atm.dibujar(t, reducido, dt); else renderer.render(escena, camara);
  }
  function dibujarUnaVez() { const t = performance.now() / 1000; dibujar(t, .016); }
  function cuadro(ahora) {
    const dt = Math.min(.05, (ahora - ultimo) / 1000); ultimo = ahora; const t = ahora / 1000;
    if (estado === 'entrando') {
      const p = Math.min(1, (ahora - t0) / 1700); ponerCamara(suave(p));
      if (p >= 1) llegarDentro();
    } else if (estado === 'saliendo') {
      const p = Math.min(1, (ahora - t0) / 1500); ponerCamara(1 - suave(p));
      if (p >= 1) llegarFuera();
    } else if (estado === 'fuera') {
      camara.position.set(CAM.x + raton.x * .05, CAM.y - raton.y * .025 + (reducido ? 0 : Math.sin(t * .6) * .004), CAM.z);
      mira.set(MIRA.x + raton.x * .12, MIRA.y - raton.y * .06, MIRA.z); camara.lookAt(mira);
      if (camara.fov !== FOV) { camara.fov = FOV; camara.updateProjectionMatrix(); }
      apuntar();
    }
    dibujar(t, dt);
    if (estado === 'dentro') { corriendo = false; return; }  // dentro, la escena queda quieta detrás de la app
    requestAnimationFrame(cuadro);
  }
  function arrancar() { if (corriendo) return; corriendo = true; ultimo = performance.now(); requestAnimationFrame(cuadro); }
  if (apagado) { ponerCamara(1); modo = 'negro'; inicioCarga = performance.now() / 1000; }
  tamano(); dibujarPantalla(0); arrancar();
  return { entrar: () => entrar(), salir };
}

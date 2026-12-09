// =====================================================================================
// Habitación 3D (estilo consola de 1997): cada objeto del escritorio abre un módulo.
// Se carga solo cuando el tema "Habitación 3D" está activo.
//   · Look de video antiguo: 480 líneas suavizadas, trama fina, grano, corrimiento de color y tono azul-morado.
//   · Todos los modelos y texturas se generan aquí mismo (no hay archivos 3D externos).
//   · La habitación (paredes, piso, ventana, escritorio, estantería) viene de Blender: modelos/habitacion.glb
//     (archivo fuente: modelos/habitacion.blend). Los objetos de los módulos aún se dibujan aquí.
// =====================================================================================
import * as THREE from './vendor/three.min.js';
import { crearAtmosfera } from './atmosfera.js';
const { GLTFLoader } = THREE;

const ATMOSFERA = true;          // luz volumétrica, sombras, polvo y gradación nocturna (atmosfera.js)
const ESTILO_RETRO = false;       // true = filtro de video antiguo (trama, grano, tono morado); false = imagen nítida
const ALTO_INTERNO = 480;          // resolución vertical interna (más bajo = más pixelado; 480 = video antiguo)
const NIVELES_COLOR = 40;          // niveles por canal al reducir colores (más bajo = más trama)

export function crearSala(contenedor, api) {
  // ---------- motor ----------
  const renderer = new THREE.WebGLRenderer({ antialias: !ESTILO_RETRO, powerPreference: ESTILO_RETRO ? 'low-power' : 'default' });
  renderer.setPixelRatio(ESTILO_RETRO ? 1 : Math.min(devicePixelRatio, 2));
  // con el filtro retro, la corrección gamma la hace el filtro final; sin él, la hace el propio renderer
  renderer.outputColorSpace = ESTILO_RETRO ? THREE.LinearSRGBColorSpace : THREE.SRGBColorSpace;
  contenedor.prepend(renderer.domElement);
  renderer.domElement.className = 's-lienzo';
  if (!ESTILO_RETRO) renderer.domElement.style.imageRendering = 'auto';

  const escena = new THREE.Scene();
  escena.background = new THREE.Color('#0d0b1e');
  escena.fog = new THREE.Fog('#120d26', 3.5, 9);
  const camara = new THREE.PerspectiveCamera(64, 16 / 9, .03, 30);
  const BASE_CAM = new THREE.Vector3(0, 1.3, .92), BASE_MIRA = new THREE.Vector3(0, 1.1, -.5); // primera persona: ojos de quien está sentado

  const objetivo = new THREE.WebGLRenderTarget(854, ALTO_INTERNO, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true });
  const filtro = new THREE.ShaderMaterial({
    uniforms: { tImagen: { value: objetivo.texture }, res: { value: new THREE.Vector2(854, ALTO_INTERNO) }, niveles: { value: NIVELES_COLOR }, tiempo: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `
      uniform sampler2D tImagen; uniform vec2 res; uniform float niveles; uniform float tiempo; varying vec2 vUv;
      float b2(vec2 a){ a = floor(a); return fract(dot(a, vec2(.5, a.y * .75))); }
      float bayer(vec2 a){ return b2(.5 * a) * .25 + b2(a); }
      float azar(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + tiempo * 37.) * 43758.5453); }
      void main(){
        vec2 q = vUv - .5, px = floor(vUv * res);
        vec2 corr = q * dot(q, q) * .012;                                   // corrimiento de color hacia los bordes
        vec3 c = vec3(texture2D(tImagen, vUv + corr).r, texture2D(tImagen, vUv).g, texture2D(tImagen, vUv - corr).b);
        c = pow(max(c, 0.), vec3(1. / 2.2));                                // a sRGB
        c = mix(c, c * vec3(.92, .9, 1.12) + vec3(.02, .0, .05), .55);      // tono azul-morado
        float l = dot(c, vec3(.299, .587, .114)); c = mix(vec3(l), c, 1.12); // un poco más de saturación
        c += (azar(px) - .5) * .045;                                        // grano de video
        c += (bayer(px) - .5) / niveles;                                    // trama fina
        c = floor(c * niveles + .5) / niveles;
        c *= 1. - dot(q, q) * .9;                                           // viñeta
        gl_FragColor = vec4(c, 1.);
      }`,
    depthTest: false, depthWrite: false
  });
  const escenaFiltro = new THREE.Scene();
  escenaFiltro.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), filtro));
  const camFiltro = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  // vértices que "saltan" a una grilla de pantalla, como en la PS1
  const uSnap = { value: new THREE.Vector2(854, ALTO_INTERNO) }; // a esta resolución el temblor es apenas perceptible
  function ps1(mat) {
    mat.onBeforeCompile = s => {
      s.uniforms.uSnap = uSnap;
      s.vertexShader = 'uniform vec2 uSnap;\n' + s.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\n vec4 sp = gl_Position; sp.xyz /= sp.w; sp.xy = floor(sp.xy * uSnap + .5) / uSnap; sp.xyz *= sp.w; gl_Position = sp;');
    };
    return mat;
  }

  // ---------- texturas pixeladas hechas en un lienzo ----------
  function textura(ancho, alto, dibujar, repetir) {
    const lienzo = document.createElement('canvas'); lienzo.width = ancho; lienzo.height = alto;
    const c = lienzo.getContext('2d'); c.imageSmoothingEnabled = false; dibujar(c, ancho, alto);
    const t = new THREE.CanvasTexture(lienzo);
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace;
    if (repetir) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repetir); }
    t.lienzo = lienzo; t.ctx = c;
    return t;
  }
  const ruido = (c, w, h, base, var_, semilla = 1) => {
    let s = semilla; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    c.fillStyle = base; c.fillRect(0, 0, w, h);
    for (let i = 0; i < w * h * .5; i++) { c.fillStyle = `rgba(${var_},${rnd() * .12})`; c.fillRect(Math.floor(rnd() * w), Math.floor(rnd() * h), 1, 1); }
  };
  const texMadera = textura(64, 64, (c, w, h) => {
    c.fillStyle = '#7a5434'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y++) { c.fillStyle = `rgba(40,20,8,${.08 + .12 * Math.abs(Math.sin(y * .7) * Math.sin(y * .13))})`; c.fillRect(0, y, w, 1); }
    for (let i = 0; i < 9; i++) { c.fillStyle = 'rgba(30,14,4,.25)'; c.fillRect(Math.random() * w, Math.random() * h, 6 + Math.random() * 10, 1); }
  }, [3, 1]);
  const texPared = textura(64, 64, (c, w, h) => { ruido(c, w, h, '#2b2a44', '220,220,255', 7); for (let x = 0; x < w; x += 16) { c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(x, 0, 1, h); } }, [6, 3]);
  const texAlfombra = textura(32, 32, (c, w, h) => { ruido(c, w, h, '#2a2230', '255,200,255', 3);
    for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) if ((x + y) % 16 === 0) { c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(x, y, 8, 8); } }, [10, 10]);
  const texPolera = textura(32, 32, (c, w, h) => ruido(c, w, h, '#3a3550', '255,255,255', 5));
  const texTeclado = textura(64, 32, (c, w, h) => {
    c.fillStyle = '#1b1c22'; c.fillRect(0, 0, w, h);
    for (let y = 3; y < 24; y += 5) for (let x = 3; x < 61; x += 5) { c.fillStyle = '#3a3c46'; c.fillRect(x, y, 4, 4); }
    c.fillStyle = '#3a3c46'; c.fillRect(16, 23, 30, 4); c.fillStyle = '#2c2e36'; c.fillRect(24, 28, 16, 4);
  });

  // pantalla del notebook: escritorio turquesa con el avance del proyecto (se actualiza en vivo)
  const texPantalla = textura(128, 84, () => {});
  function dibujarPantalla(cursor) {
    const c = texPantalla.ctx, w = 128, h = 84, d = api.datos();
    c.fillStyle = '#2bb5b2'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) { c.fillStyle = '#e8f0f0'; c.fillRect(4, 5 + i * 12, 7, 6); c.fillStyle = '#145c5a'; c.fillRect(4, 12 + i * 12, 7, 1); }
    // ventana resumen.exe casi a pantalla completa, con letra más grande para leerla desde la silla
    c.fillStyle = '#c4c4c4'; c.fillRect(15, 3, 111, 72); c.fillStyle = '#0a2a8a'; c.fillRect(16, 4, 109, 8);
    c.fillStyle = '#fff'; c.font = '7px monospace'; c.fillText('resumen.exe', 18, 10.5);
    c.fillStyle = '#e8f0f0'; c.fillRect(118, 5, 6, 6); c.fillStyle = '#000'; c.fillText('x', 119, 10);
    c.fillStyle = '#000'; c.fillRect(17, 13, 107, 60);
    c.font = 'bold 9px monospace';
    if (d.bloqueado) { // sistema bloqueado: la pantalla no muestra datos del proyecto
      c.fillStyle = '#7dff8a'; c.fillText('> acceso', 20, 25); c.fillText('  restringido', 20, 35);
      c.fillStyle = '#9fd8ff'; c.fillText('> esperando', 20, 50); c.fillText('  credencial_', 20, 60);
      if (cursor) { c.fillStyle = '#7dff8a'; c.fillRect(20, 63, 5, 8); }
      c.fillStyle = '#c4c4c4'; c.fillRect(0, h - 7, w, 7); c.fillStyle = '#2a8a2a'; c.fillRect(1, h - 6, 14, 5);
      texPantalla.needsUpdate = true; return;
    }
    c.fillStyle = '#7dff8a'; c.fillText('> avance ' + d.avance + '%', 20, 24);
    c.fillStyle = '#123'; c.fillRect(20, 27, 100, 7); c.fillStyle = '#7dff8a'; c.fillRect(20, 27, Math.round(100 * d.avance / 100), 7);
    c.fillStyle = '#9fd8ff'; c.fillText('tareas  ' + d.hechas + '/' + d.tareas, 20, 45);
    c.fillText('nist    ' + d.controles + '/' + d.totalControles, 20, 55);
    c.fillText('pruebas ' + d.pruebas + '/' + d.totalPruebas, 20, 65);
    if (cursor) { c.fillStyle = '#7dff8a'; c.fillRect(110, 58, 5, 8); }
    c.fillStyle = '#c4c4c4'; c.fillRect(0, h - 7, w, 7); c.fillStyle = '#2a8a2a'; c.fillRect(1, h - 6, 14, 5);
    texPantalla.needsUpdate = true;
  }

  // pantalla del equipo de música: ecualizador cuyas barras son los indicadores
  const texEq = textura(48, 16, () => {});
  function dibujarEq(t) {
    const c = texEq.ctx, d = api.datos();
    c.fillStyle = '#050a10'; c.fillRect(0, 0, 48, 16);
    const base = d.bloqueado ? [.62, .45, .74, .52] : [d.avance / 100, d.hechas / Math.max(1, d.tareas), d.controles / Math.max(1, d.totalControles), d.pruebas / Math.max(1, d.totalPruebas)];
    for (let i = 0; i < 12; i++) {
      const v = Math.max(.08, Math.min(1, base[i % 4] * .7 + .25 + .25 * Math.sin(t * 6 + i * 1.7) * Math.sin(t * 2.3 + i)));
      const alto = Math.round(v * 13);
      for (let y = 0; y < alto; y++) { c.fillStyle = y > 10 ? '#ff6a4a' : y > 7 ? '#ffd24a' : '#4ad8ff'; c.fillRect(2 + i * 4, 14 - y, 3, 1); }
    }
    texEq.needsUpdate = true;
  }

  const texCalendario = textura(48, 64, (c, w, h) => {
    c.fillStyle = '#f2eee0'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#b8322a'; c.fillRect(0, 0, w, 12);
    c.fillStyle = '#fff'; c.font = 'bold 7px monospace'; c.fillText('DIC 2026', 6, 9);
    c.font = '5px monospace';
    for (let d = 1; d <= 31; d++) {
      const i = d + 1, x = 3 + (i % 7) * 6.3, y = 20 + Math.floor(i / 7) * 8;
      if (d === 14) { c.fillStyle = '#b8322a'; c.fillRect(x - 1, y - 5, 7, 7); c.fillStyle = '#fff'; } else c.fillStyle = '#333';
      c.fillText(String(d), x, y);
    }
    c.fillStyle = '#b8322a'; c.fillText('DEFENSA', 12, 61);
  });
  const texCartel = textura(48, 64, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2a1a4a'); g.addColorStop(.6, '#8a3a5a'); g.addColorStop(1, '#f08a4a'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#1a1030'; for (let x = 0; x < w; x += 6) c.fillRect(x, h - 14 - (x * 7 % 9), 4, 20);
    c.fillStyle = '#7fe3ff'; c.beginPath(); c.moveTo(24, 22); c.lineTo(30, 34); c.lineTo(24, 46); c.lineTo(18, 34); c.fill();
    c.fillStyle = '#ffd27a'; c.font = 'bold 8px monospace'; c.fillText('ARCANA', 9, 12);
    c.font = '5px monospace'; c.fillStyle = '#fff'; c.fillText('MANAGER', 14, 58);
  });
  const lomo = (color, texto) => textura(16, 64, (c, w, h) => {
    c.fillStyle = color; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(1, 0, 2, h);
    c.fillStyle = '#f2eee0'; c.fillRect(3, 8, 10, 30); c.fillStyle = '#222'; c.save(); c.translate(11, 36); c.rotate(-Math.PI / 2); c.font = '6px monospace'; c.fillText(texto, 0, 0); c.restore();
    c.fillStyle = '#ddd'; c.beginPath(); c.arc(8, 50, 3, 0, 7); c.fill(); c.fillStyle = color; c.beginPath(); c.arc(8, 50, 1.6, 0, 7); c.fill();
  });
  const texParlante = textura(32, 32, (c) => {
    c.fillStyle = '#16161c'; c.fillRect(0, 0, 32, 32);
    [[15, '#2a2a34'], [12, '#1c1c24'], [8, '#30303c'], [4, '#4a4a58']].forEach(([r, col]) => { c.fillStyle = col; c.beginPath(); c.arc(16, 16, r, 0, 7); c.fill(); });
  });
  const texHoja = textura(32, 44, (c, w, h) => {
    c.fillStyle = '#f6f4ec'; c.fillRect(0, 0, w, h); c.fillStyle = '#222'; c.font = 'bold 5px monospace'; c.fillText('INFORME', 5, 8);
    c.fillStyle = '#999'; for (let y = 13; y < 40; y += 4) c.fillRect(4, y, 18 + (y * 7 % 8), 1);
    c.fillStyle = '#b8322a'; c.fillRect(4, 36, 8, 4);
  });

  // ---------- utilidades de modelado ----------
  const mat = (o) => ps1(new THREE.MeshLambertMaterial(o));
  const brillo = (o) => ps1(new THREE.MeshPhongMaterial(o)); // superficies con reflejo suave
  const clicables = [];
  function caja(w, h, d, m, x, y, z, padre = escena) {
    const malla = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    malla.position.set(x, y, z); padre.add(malla); return malla;
  }
  function objeto(nombre, etiqueta, accion, x, y, z) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.userData = { nombre, etiqueta, accion, base: new THREE.Vector3(x, y, z) };
    escena.add(g); clicables.push(g); return g;
  }

  // ---------- habitación modelada en Blender ----------
  const metal = mat({ color: '#3a3a44' });
  const cargador = new GLTFLoader();
  const conBrillo = /^(Escritorio_cubierta|Escritorio_ala|Repisa|Cajon|Lata|Celular_cuerpo|TV_cuerpo|Basurero|Ventana_marco|Ventana_herraje|Lampara_cuerpo|Parlante_caja|Taza_ceramica|Taza_cafe|Cenicero_cuerpo)/;
  const brillan = /^(Ventana_cielo|TV_pantalla|Celular_pantalla)/; // se ven iluminados por sí mismos
  function convertir(raiz) { // pasa los materiales del modelo al estilo de la escena
      raiz.traverse(o => {
        if (!o.isMesh) return;
        const v = o.material, mapa = v.map || v.emissiveMap;
        if (mapa) { mapa.anisotropy = 4; mapa.needsUpdate = true; }
        if (mapa && /malla/.test(v.name)) { mapa.generateMipmaps = false; mapa.minFilter = THREE.LinearFilter; } // que los agujeros de la papelera no se borren de lejos
        if (/^Exterior_/.test(o.name)) { // árboles de afuera: siluetas iluminadas por la luna, sin la niebla de la pieza
          o.material = new THREE.MeshBasicMaterial({ map: v.map, color: '#5a6b93', alphaTest: .5, side: THREE.DoubleSide, fog: false }); return;
        }
        if (/^Lampara_ampolleta/.test(o.name)) { o.material = ps1(new THREE.MeshBasicMaterial({ color: '#ffe7b8' })); return; } // la ampolleta encendida
        if (/^Ventana_vidrio/.test(o.name)) { // vidrio sucio: deja ver el patio, con mugre en los bordes y un reflejo suave
          o.material = ps1(new THREE.MeshPhongMaterial({ map: v.map, transparent: true, depthWrite: false, side: THREE.DoubleSide, shininess: 90, specular: '#6a7090' })); o.renderOrder = 1; return;
        }
        const base = { map: v.map || null, color: v.map ? '#ffffff' : v.color, alphaTest: v.alphaTest || (v.transparent ? .5 : 0), side: v.side }; // respeta hojas con transparencia
        o.material = (brillan.test(o.name) || /^(estatica|lcd)/.test(v.name)) ? ps1(new THREE.MeshBasicMaterial({ map: mapa }))
          : conBrillo.test(o.name) ? brillo({ ...base, shininess: 24, specular: '#2a2630' }) : mat(base);
        if (/^Ventana_cielo/.test(o.name)) o.material.fog = false; // el cielo está lejos: la niebla lo taparía
        if (/^Lampara_cuerpo/.test(o.name)) o.material.emissive = new THREE.Color('#2a1804'); // la pintura de la pantalla no queda negra por fuera
        if (o.material.emissive) o.material.userData.emisivo = o.material.emissive.clone();
      });
  }
  function cargarModelo(ruta) {
    cargador.load(ruta, gltf => {
      convertir(gltf.scene);
      escena.add(gltf.scene);
      atm?.marcarSucio();
    }, undefined, e => console.error('No se pudo cargar ' + ruta, e));
  }
  cargarModelo('modelos/habitacion.glb');   // paredes, piso, ventana, escritorio, estantería
  cargarModelo('modelos/decoracion.glb');   // libros, VHS, papeles, diario mural, pósters, etc. (hechos en Blender)
  cargarModelo('modelos/assets.glb');       // piezas descargadas: escena PS1 (consola, TV, cables), reloj de pared, radio, planta, control, revista, libros
  const luzLuna = new THREE.PointLight('#7a86ff', 1.2, 3.2, 1.4); luzLuna.position.set(-1.45, 1.6, -.6); escena.add(luzLuna);

  // notebook (abre el mini menú)
  const nb = objeto('notebook', 'Notebook · resumen y menú', 'notebook', 0, .775, -.34);
  const carcasa = brillo({ color: '#9a9aa4', shininess: 40, specular: '#555560' });
  caja(.46, .025, .32, carcasa, 0, .012, 0, nb);
  const teclado = new THREE.Mesh(new THREE.PlaneGeometry(.38, .15), mat({ map: texTeclado })); teclado.rotation.x = -Math.PI / 2; teclado.position.set(0, .026, -.04); nb.add(teclado);
  caja(.1, .002, .07, mat({ color: '#6a6a74' }), 0, .026, .1, nb);
  const tapa = new THREE.Group(); tapa.position.set(0, .02, -.16); tapa.rotation.x = -.28; nb.add(tapa);
  caja(.46, .31, .018, carcasa, 0, .155, 0, tapa);
  const pantalla = new THREE.Mesh(new THREE.PlaneGeometry(.41, .27), new THREE.MeshBasicMaterial({ map: texPantalla })); ps1(pantalla.material);
  pantalla.position.set(0, .16, .0095); tapa.add(pantalla);
  // la pantalla ilumina hacia adelante (teclado, papeles, la cara de quien mira), no la pared de atrás del monitor
  const luzPantalla = new THREE.SpotLight('#7fe8ff', 1.4, 2.4, 1.25, 1, 1.6); luzPantalla.position.set(-.02, 1.1, -.3);
  luzPantalla.target.position.set(-.02, .85, .8); escena.add(luzPantalla, luzPantalla.target);
  const brilloCarcasa = new THREE.PointLight('#9fe9ff', .5, .75, 2); brilloCarcasa.position.set(-.02, 1.16, -.12); escena.add(brilloCarcasa); // reflejo de la pantalla en el marco del monitor

  // impresora (izquierda): suena e imprime el informe
  const imp = objeto('impresora', 'Impresora · informe PDF', 'impresora', -.86, .775, -.57);
  const plastico = brillo({ color: '#cfcac0', shininess: 30, specular: '#444' }), oscuro = mat({ color: '#2a2a30' });
  caja(.46, .19, .34, plastico, 0, .095, 0, imp);
  caja(.4, .02, .03, oscuro, 0, .13, .17, imp);                    // ranura de salida
  const bandeja = caja(.36, .012, .18, plastico, 0, .23, -.2, imp); bandeja.rotation.x = .5;
  const papelEntrada = caja(.3, .004, .16, mat({ color: '#f6f4ec' }), 0, .245, -.21, imp); papelEntrada.rotation.x = .5;
  const ledImp = caja(.02, .01, .01, new THREE.MeshBasicMaterial({ color: '#3aff6a' }), .17, .17, .172, imp);
  const hoja = new THREE.Mesh(new THREE.PlaneGeometry(.26, .34), mat({ map: texHoja, side: THREE.DoubleSide }));
  hoja.rotation.x = -Math.PI / 2; hoja.position.set(0, .125, .02); hoja.visible = false; imp.add(hoja);
  // recorrido de la hoja al imprimir (se ajusta solo si el modelo de Blender trae el vacío "salida_papel")
  const HOJA = { y: .125, z: .02, baja: .1, avanza: .3, giro: .35 };
  hoja.userData.conservar = ledImp.userData.conservar = true; // no se borran al cambiar la impresora por un modelo

  // equipo de música + parlante (derecha)
  const eq = objeto('musica', 'Equipo de música · resumen', 'resumen', .86, .775, -.46);
  caja(.42, .2, .3, mat({ color: '#1c1c24' }), 0, .1, 0, eq);
  const visor = new THREE.Mesh(new THREE.PlaneGeometry(.3, .08), new THREE.MeshBasicMaterial({ map: texEq })); ps1(visor.material); visor.position.set(0, .13, .151); eq.add(visor);
  [-.14, .14].forEach(x => { const p = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, .02, 8), mat({ color: '#8a8a96' })); p.rotation.x = Math.PI / 2; p.position.set(x, .05, .155); eq.add(p); });
  caja(.4, .02, .28, mat({ color: '#2a2a34' }), 0, .21, 0, eq);
  const parlante = new THREE.Group(); parlante.position.set(.36, 0, .02); parlante.userData.conservar = true; eq.add(parlante); // el modelo mod_musica no lo reemplaza
  caja(.24, .42, .24, mat({ color: '#18181e' }), 0, .21, 0, parlante);
  const conos = [.3, .12].map((y, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(i ? .16 : .18, i ? .16 : .18), mat({ map: texParlante })); m.position.set(0, y, .121); parlante.add(m); return m; });
  const luzEq = new THREE.PointLight('#4ad8ff', .5, 1.2, 2); luzEq.position.set(.86, 1, -.2); escena.add(luzEq);

  // estantería (arriba a la derecha)
  // (las repisas y escuadras vienen del modelo de Blender; los archivadores de abajo se reemplazan por los
  //  modelos mod_archivador_* de interactivos.glb, con su etiqueta pintada en el lomo)
  const archivadores = [['problematica', 'Problemática', '#b8322a', 'PROBLEMA'], ['cloud', 'Análisis cloud', '#2a6ab8', 'CLOUD'], ['nist', 'Controles NIST', '#3a8a3a', 'NIST'], ['validacion', 'Validación', '#c98a2a', 'PRUEBAS']];
  archivadores.forEach(([id, nombre, color, txt], i) => {
    const a = objeto('archivador-' + id, 'Archivador · ' + nombre, id, .44 + i * .085, 1.435, -.76);
    const m = [mat({ color }), mat({ color }), mat({ color }), mat({ color }), mat({ map: lomo(color, txt) }), mat({ color })];
    caja(.07, .3, .2, m, 0, .15, 0, a);
  });
  // la maceta de la repisa baja ahora es un modelo descargado (assets.glb, A_maceta_repisa y A_planta_repisa)
  // router/servidor con luces (repisa alta)
  const router = objeto('router', 'Router · implementación', 'implementacion', .62, 1.835, -.76);
  caja(.36, .07, .2, mat({ color: '#22222a' }), 0, .035, 0, router);
  const antena = caja(.012, .18, .012, oscuro, .15, .14, -.08, router); antena.rotation.z = -.2;
  const leds = Array.from({ length: 6 }, (_, i) => caja(.018, .012, .005, new THREE.MeshBasicMaterial({ color: '#1a3a1a' }), -.13 + i * .045, .045, .102, router));
  // cajas y discos en la repisa alta

  // calendario (pared izquierda)
  const cal = objeto('calendario', 'Calendario · planificación', 'planificacion', -.62, 1.86, -.885);
  const hojaCal = new THREE.Mesh(new THREE.PlaneGeometry(.34, .45), mat({ map: texCalendario })); hojaCal.position.set(0, -.235, 0); cal.add(hojaCal);
  caja(.02, .02, .02, mat({ color: '#b8322a' }), 0, 0, .01, cal);

  // cartel del caso (centro): Arcana Manager
  const cartel = objeto('cartel', 'Cartel · mi proyecto (caso Arcana)', 'proyecto', .02, 1.62, -.885);
  const lamCartel = new THREE.Mesh(new THREE.PlaneGeometry(.36, .48), mat({ map: texCartel })); cartel.add(lamCartel);

  // lámpara (decoración)
  // la lámpara articulada ahora es un modelo de Blender (decoracion.glb, Lampara_*); aquí solo queda su luz
  const luzLampara = new THREE.PointLight('#ffb36a', 1.05, 2.4, 1.8); luzLampara.position.set(-1.04, 1.04, -.585); escena.add(luzLampara); // justo bajo la ampolleta
  // la taza y el cenicero son modelos de Blender (decoracion.glb, Taza_* y Cenicero_*)

  // luz general: noche azulada
  const cielo = new THREE.HemisphereLight('#5a5aa8', '#24142e', .95); escena.add(cielo);
  const luna = new THREE.DirectionalLight('#8a8aff', .35); luna.position.set(-2, 3, 2); escena.add(luna);
  const relleno = new THREE.PointLight('#6a6ad8', .9, 3, 1.5); relleno.position.set(.6, 1.8, 1.9); escena.add(relleno); // luz suave sobre la espalda del personaje
  // con la atmósfera nocturna, la luna entra por la ventana y la lámpara es un foco con sombras (ver atmosfera.js):
  // aquí se bajan las luces generales para que manden las fuentes reales de luz
  const atm = (() => { // si el equipo no soporta algo de la atmósfera, la escena sigue con la luz simple
    if (!ATMOSFERA || ESTILO_RETRO) return null;
    const q = parseFloat(new URLSearchParams(location.search).get('calidad'));
    try { return crearAtmosfera(renderer, escena, camara, { calidad: q > 0 ? Math.min(q, 1.5) : 1 }); } catch (e) { console.error('Atmósfera desactivada:', e); renderer.shadowMap.enabled = false; return null; }
  })();
  if (atm && new URLSearchParams(location.search).has('depurar')) window.__atm = atm;
  if (atm) {
    cielo.intensity = .58; cielo.color.set('#4a5299'); cielo.groundColor.set('#1c1226');
    escena.remove(luna); relleno.intensity = .45;
    escena.remove(luzLampara); luzLuna.intensity = .55;
    escena.fog.color.set('#0c0a1c'); escena.background.set('#0a0918');
  }

  // ---------- objetos interactivos hechos en Blender (opcional) ----------
  // modelos/interactivos.glb puede traer objetos llamados mod_<nombre>. Cada uno reemplaza al objeto
  // dibujado por código y hereda su clic, su brillo y su animación. Nombres válidos:
  //   mod_notebook · mod_impresora (vacíos opcionales: salida_papel, luz_impresora) · mod_musica (pieza "visor" = pantalla de barras) · mod_calendario · mod_cartel · mod_router
  //   mod_archivador_problematica · mod_archivador_cloud · mod_archivador_nist · mod_archivador_validacion
  // Si el notebook trae una pieza cuyo nombre contenga "pantalla", ahí se muestra el resumen en vivo.
  cargador.load('modelos/interactivos.glb', gltf => {
    const nuevos = {};
    gltf.scene.traverse(o => { if (o.name.startsWith('mod_') && !nuevos[o.name]) nuevos[o.name] = o; });
    clicables.forEach(g => {
      const nuevo = nuevos['mod_' + g.userData.nombre.replace(/-/g, '_')]; if (!nuevo) return;
      g.remove(...g.children.filter(h => !h.userData.conservar)); // se quita el modelo hecho por código
      convertir(nuevo);
      if (g.userData.nombre === 'notebook') nuevo.traverse(o => { if (o.isMesh && /pantalla/i.test(o.name)) o.material = pantalla.material; });
      if (g === eq) nuevo.traverse(o => { if (o.isMesh && /visor/i.test(o.name)) o.material = visor.material; }); // barras de avance en vivo
      if (g === router) { // luces del router nuevo: siguen parpadeando con la misma animación
        const nl = []; nuevo.traverse(o => { const m = /router_led_(\d+)/.exec(o.name); if (m && o.isMesh) { o.material = ps1(new THREE.MeshBasicMaterial({ color: '#1a3a1a' })); nl[+m[1]] = o; } });
        if (nl.length) leds.splice(0, leds.length, ...nl.filter(Boolean));
      }
      escena.add(nuevo); escena.updateMatrixWorld(true); g.attach(nuevo); atm?.marcarSucio(); // conserva la posición que tiene en Blender
      if (g === imp) { // vacíos opcionales del modelo: por dónde sale la hoja y dónde va la luz verde
        const local = n => { const v = nuevo.getObjectByName(n); return v && g.worldToLocal(v.getWorldPosition(new THREE.Vector3())); };
        const salida = local('salida_papel'), luz = local('luz_impresora');
        if (salida) { Object.assign(HOJA, { y: salida.y, z: salida.z, baja: Math.max(0, salida.y - .006), avanza: .1, giro: .03 }); hoja.position.set(0, HOJA.y, HOJA.z); }
        if (luz) ledImp.position.copy(luz);
      }
    });
    // parlante detallado (raíz "Parlante"): reemplaza la caja del parlante y sus conos pasan a "bombear" con la música
    const modParl = gltf.scene.getObjectByName('Parlante');
    if (modParl) {
      parlante.clear(); convertir(modParl); escena.add(modParl); escena.updateMatrixWorld(true); parlante.attach(modParl);
      const nuevosConos = ['Parlante_woofer', 'Parlante_tweeter'].map(n => modParl.getObjectByName(n)).filter(Boolean);
      nuevosConos.forEach(c => { c.userData.base = c.position.clone(); c.userData.bombeo = true; });
      conos.splice(0, conos.length, ...nuevosConos);
    }
  }, undefined, () => { /* sin archivo: se usan los objetos hechos por código */ });

  // ---------- resaltado sutil, animaciones y sonido ----------
  const mallas = g => { const r = []; g.traverse(o => { if (o.isMesh) r.push(o); }); return r; };
  clicables.forEach(g => mallas(g).forEach(m => { const ms = Array.isArray(m.material) ? m.material : [m.material];
    ms.forEach(x => { if (x.emissive) x.userData.emisivo = x.emissive.clone(); }); }));
  function resaltar(g, si) {
    if (!g) return;
    mallas(g).forEach(m => (Array.isArray(m.material) ? m.material : [m.material]).forEach(x => {
      if (!x.emissive) return;
      if (!x.userData.emisivo) x.userData.emisivo = x.emissive.clone();
      x.emissive.copy(x.userData.emisivo); if (si) x.emissive.add(new THREE.Color(.07, .065, .05));
    }));
  }
  const animaciones = [];
  const animar = (duracion, fn, alTerminar) => animaciones.push({ inicio: performance.now(), duracion, fn, alTerminar });

  let audio = null, sonido = true;
  const ctxAudio = () => (audio ||= new (window.AudioContext || window.webkitAudioContext)());
  function ruidoBuffer(seg) { const a = ctxAudio(), b = a.createBuffer(1, a.sampleRate * seg, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
  function tic(frec = 520) {
    if (!sonido) return; const a = ctxAudio(), o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
    o.type = 'triangle'; o.frequency.setValueAtTime(frec, t); o.frequency.exponentialRampToValueAtTime(frec * .6, t + .08);
    g.gain.setValueAtTime(.05, t); g.gain.exponentialRampToValueAtTime(.0001, t + .1); o.connect(g).connect(a.destination); o.start(t); o.stop(t + .12);
  }
  function sonidoImpresora() { // motor paso a paso + arrastre de papel, generado (sin archivos de audio)
    if (!sonido) return; const a = ctxAudio(), t0 = a.currentTime, salida = a.createGain(); salida.gain.value = .9; salida.connect(a.destination);
    const golpe = a.createBufferSource(); golpe.buffer = ruidoBuffer(.06); const fg = a.createBiquadFilter(); fg.type = 'highpass'; fg.frequency.value = 1800;
    const gg = a.createGain(); gg.gain.setValueAtTime(.12, t0); gg.gain.exponentialRampToValueAtTime(.001, t0 + .06); golpe.connect(fg).connect(gg).connect(salida); golpe.start(t0);
    for (let i = 0; i < 9; i++) { // pasadas del cabezal
      const t = t0 + .25 + i * .26, o = a.createOscillator(), mod = a.createOscillator(), mg = a.createGain(), f = a.createBiquadFilter(), g = a.createGain();
      o.type = 'square'; o.frequency.value = 150 + (i % 2) * 40; mod.frequency.value = 38; mg.gain.value = 60; mod.connect(mg).connect(o.frequency);
      f.type = 'lowpass'; f.frequency.value = 1300; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.035, t + .02); g.gain.setValueAtTime(.035, t + .17); g.gain.linearRampToValueAtTime(0, t + .2);
      o.connect(f).connect(g).connect(salida); o.start(t); mod.start(t); o.stop(t + .22); mod.stop(t + .22);
    }
    const papel = a.createBufferSource(); papel.buffer = ruidoBuffer(1.1); const fp = a.createBiquadFilter(); fp.type = 'bandpass'; fp.frequency.value = 2600; fp.Q.value = .8;
    const gp = a.createGain(), tp = t0 + 2.55; gp.gain.setValueAtTime(0, tp); gp.gain.linearRampToValueAtTime(.05, tp + .25); gp.gain.linearRampToValueAtTime(0, tp + 1.05);
    papel.connect(fp).connect(gp).connect(salida); papel.start(tp);
  }

  let imprimiendo = false;
  const acciones = {
    notebook(g) { tic(700); animar(300, t => { pantalla.material.color.setScalar(1 + .6 * Math.sin(t * Math.PI)); }); setTimeout(() => api.notebook(), 220); },
    impresora(g) {
      if (imprimiendo) return; imprimiendo = true; sonidoImpresora();
      animar(2400, t => { g.position.y = g.userData.base.y + Math.sin(t * 90) * .0018; ledImp.material.color.set(Math.floor(t * 12) % 2 ? '#3aff6a' : '#0a3a1a'); },
        () => { g.position.y = g.userData.base.y; ledImp.material.color.set('#3aff6a');
          hoja.visible = true;
          animar(1100, t => { const e = 1 - Math.pow(1 - t, 3); hoja.position.set(0, HOJA.y - e * HOJA.baja, HOJA.z + e * HOJA.avanza); hoja.rotation.x = -Math.PI / 2 + e * HOJA.giro; },
            () => { imprimiendo = false; api.impresora(); });
        });
    },
    salto(g) { tic(560); const b = g.userData.base;
      animar(520, t => { g.position.y = b.y + Math.sin(Math.PI * t) * .07 * (1 - t * .3); g.rotation.z = Math.sin(t * Math.PI * 3) * .06 * (1 - t); }, () => { g.position.copy(b); g.rotation.z = 0; api.abrir(g.userData.accion); }); },
    planificacion(g) { tic(480); animar(1500, t => { g.rotation.z = .32 * Math.exp(-3.5 * t) * Math.sin(t * 15); }, () => { g.rotation.z = 0; }); setTimeout(() => api.abrir('planificacion'), 450); },
    resumen(g) { tic(400); animar(900, t => { const s = 1 + .14 * Math.exp(-5 * t) * Math.abs(Math.sin(t * 28)); conos.forEach(c => c.userData.bombeo ? c.position.set(c.userData.base.x, c.userData.base.y, c.userData.base.z + (s - 1) * .08) : c.scale.setScalar(s)); luzEq.intensity = .5 + 1.4 * Math.exp(-4 * t); }); setTimeout(() => api.abrir('resumen'), 420); },
    implementacion(g) { tic(880); animar(900, t => leds.forEach((l, i) => l.material.color.set((Math.floor(t * 20) + i) % 2 ? '#5aff7a' : '#ffb04a')), () => {}); setTimeout(() => api.abrir('implementacion'), 420); },
    proyecto(g) { tic(620); animar(700, t => { g.rotation.z = Math.sin(t * Math.PI * 4) * .05 * (1 - t); }, () => { g.rotation.z = 0; }); setTimeout(() => api.abrir('proyecto'), 350); }
  };
  const accionDe = g => acciones[g.userData.accion] || acciones.salto;

  // ---------- mirar alrededor (con límites) y apuntar a objetos ----------
  const raton = new THREE.Vector2(9, 9), mirar = { x: 0, y: 0, ax: 0, ay: 0, arr: null };
  // límites del giro en radianes (x: negativo = izquierda; y: negativo = abajo). Para mirar más lejos, agrandar estos números.
  const GIRO = { izq: -1.3, der: .85, abajo: -.5, arriba: .4 };
  // vistas a las que llevan las flechas de los lados de la pantalla (y las teclas ← →)
  const VISTAS = [{ x: -.95, y: -.1 }, { x: 0, y: 0 }, { x: .75, y: -.05 }];
  let vista = 1;
  const fIzq = contenedor.querySelector('.s-flecha-izq'), fDer = contenedor.querySelector('.s-flecha-der');
  function marcarFlechas() { if (fIzq) fIzq.disabled = vista === 0; if (fDer) fDer.disabled = vista === VISTAS.length - 1; }
  function irVista(i) {
    vista = Math.max(0, Math.min(VISTAS.length - 1, i));
    mirar.ax = VISTAS[vista].x; mirar.ay = VISTAS[vista].y; marcarFlechas();
  }
  function vistaCercana() { let m = 0; VISTAS.forEach((v, i) => { if (Math.abs(v.x - mirar.ax) < Math.abs(VISTAS[m].x - mirar.ax)) m = i; }); return m; }
  fIzq?.addEventListener('click', () => irVista(vistaCercana() - 1));
  fDer?.addEventListener('click', () => irVista(vistaCercana() + 1));
  marcarFlechas();
  const rayo = new THREE.Raycaster();
  const etiqueta = contenedor.querySelector('.s-etiqueta');
  let encima = null;
  contenedor.addEventListener('pointermove', ev => {
    const r = renderer.domElement.getBoundingClientRect();
    raton.set((ev.clientX - r.left) / r.width * 2 - 1, -(ev.clientY - r.top) / r.height * 2 + 1);
    if (mirar.arr) { mirar.ax = Math.max(GIRO.izq, Math.min(GIRO.der, mirar.arr.ax + (ev.clientX - mirar.arr.x) / r.width * -2.4)); mirar.ay = Math.max(GIRO.abajo, Math.min(GIRO.arriba, mirar.arr.ay + (ev.clientY - mirar.arr.y) / r.height * 1.4)); vista = vistaCercana(); marcarFlechas(); }
    etiqueta.style.transform = `translate(${ev.clientX + 16}px, ${ev.clientY + 14}px)`;
  });
  contenedor.addEventListener('pointerleave', () => raton.set(9, 9));
  renderer.domElement.addEventListener('pointerdown', ev => { mirar.arr = { x: ev.clientX, y: ev.clientY, ax: mirar.ax, ay: mirar.ay, movido: false }; });
  addEventListener('pointerup', ev => {
    const a = mirar.arr; mirar.arr = null; if (!a) return;
    if (Math.hypot(ev.clientX - a.x, ev.clientY - a.y) > 6) return; // fue un arrastre, no un clic
    if (encima) accionDe(encima)(encima);
  });

  function apuntar() {
    if (raton.x > 2) { if (encima) { resaltar(encima, false); encima = null; } etiqueta.hidden = true; return; }
    rayo.setFromCamera(raton, camara);
    const hit = rayo.intersectObjects(clicables, true)[0];
    let g = hit?.object; while (g && !clicables.includes(g)) g = g.parent;
    if (g !== encima) { resaltar(encima, false); resaltar(g, true); encima = g || null;
      etiqueta.hidden = !encima; if (encima) etiqueta.textContent = encima.userData.etiqueta;
      renderer.domElement.style.cursor = encima ? 'pointer' : 'grab'; }
  }

  // ---------- tamaño y bucle ----------
  function ajustarTamano() {
    const w = contenedor.clientWidth, h = contenedor.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false);
    const ancho = Math.round(ALTO_INTERNO * w / h);
    objetivo.setSize(ancho, ALTO_INTERNO); filtro.uniforms.res.value.set(ancho, ALTO_INTERNO);
    uSnap.value.set(ESTILO_RETRO ? ancho : 1e5, ESTILO_RETRO ? ALTO_INTERNO : 1e5); // sin filtro retro, los vértices no tiemblan
    camara.aspect = w / h; camara.fov = w / h < 1 ? 88 : 64; camara.updateProjectionMatrix();
    atm?.tamano(renderer.domElement.width, renderer.domElement.height);
  }
  new ResizeObserver(ajustarTamano).observe(contenedor); ajustarTamano();

  const reducido = matchMedia('(prefers-reduced-motion: reduce)');
  let activo = true, ultimo = performance.now(), ultimaPantalla = 0, ultimoEq = 0;
  const mira = new THREE.Vector3();
  const INCL_BASE = Math.atan2(BASE_MIRA.y - BASE_CAM.y, BASE_CAM.z - BASE_MIRA.z);
  function cuadro(ahora) {
    requestAnimationFrame(cuadro);
    if (!activo || api.pausada()) return;
    const dt = Math.min(.05, (ahora - ultimo) / 1000); ultimo = ahora; const t = ahora / 1000;
    // cámara: sigue suavemente al mouse y al arrastre, siempre dentro de un rango corto
    const objX = (raton.x > 2 ? 0 : raton.x) * .1 + mirar.ax, objY = (raton.x > 2 ? 0 : raton.y) * .05 + mirar.ay; // seguimiento sutil del mouse; para mirar más, arrastrar
    const k = reducido.matches ? 1 : 1 - Math.pow(.004, dt);
    mirar.x += (objX - mirar.x) * k; mirar.y += (objY - mirar.y) * k;
    camara.position.set(BASE_CAM.x + Math.sin(mirar.x) * .08, BASE_CAM.y + (reducido.matches ? 0 : Math.sin(t * .6) * .006), BASE_CAM.z);
    const giro = mirar.x, incl = INCL_BASE + mirar.y; // giro e inclinación reales (en radianes) para poder mirar hacia los lados
    mira.set(camara.position.x + Math.sin(giro) * Math.cos(incl), camara.position.y + Math.sin(incl), camara.position.z - Math.cos(giro) * Math.cos(incl)); camara.lookAt(mira);
    // vida en la escena
    if (!reducido.matches) {
      luzPantalla.intensity = 1.35 + Math.sin(t * 9) * .04;
    }
    leds.forEach((l, i) => { if (!animaciones.length) l.material.color.set(Math.sin(t * (3 + i * 1.3) + i * 4) > .2 ? '#5aff7a' : '#1a3a1a'); });
    if (ahora - ultimaPantalla > 530) { ultimaPantalla = ahora; dibujarPantalla(Math.floor(t * 1.9) % 2 === 0); }
    if (ahora - ultimoEq > 90) { ultimoEq = ahora; dibujarEq(t); }
    for (let i = animaciones.length - 1; i >= 0; i--) {
      const a = animaciones[i], p = Math.min(1, (ahora - a.inicio) / a.duracion); a.fn(p);
      if (p >= 1) { animaciones.splice(i, 1); a.alTerminar?.(); }
    }
    apuntar();
    filtro.uniforms.tiempo.value = (t % 100);
    if (ESTILO_RETRO) {
      renderer.setRenderTarget(objetivo); renderer.render(escena, camara);
      renderer.setRenderTarget(null); renderer.render(escenaFiltro, camFiltro);
    } else if (atm) atm.dibujar(t, reducido.matches, dt);
    else renderer.render(escena, camara);
  }
  dibujarPantalla(true); dibujarEq(0);
  requestAnimationFrame(cuadro);

  return {
    activar(si) { activo = si; if (si) { ultimo = performance.now(); ajustarTamano(); } },
    sonido(si) { sonido = si; },
    girar(paso) { irVista(vistaCercana() + paso); },
    refrescar() { dibujarPantalla(true); },
    reiniciarHoja() { hoja.visible = false; hoja.position.set(0, HOJA.y, HOJA.z); hoja.rotation.x = -Math.PI / 2; }
  };
}

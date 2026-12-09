// =====================================================================================
// Atmósfera nocturna de la habitación: luz volumétrica, sombras, motas de polvo y gradación de color.
//
// Idea de la iluminación ("son las 3 de la mañana y sigues revisando cosas"):
//   · Luz principal: la lámpara articulada (tungsteno cálido, 2700 K). Cono visible en el aire con polvo
//     y sombras suaves sobre el escritorio.
//   · Luz de contra: la luna entra por la ventana. Rayos fríos con la sombra de los travesaños y de la
//     persiana dibujada en el escritorio y el piso.
//   · Relleno: el brillo cian del monitor CRT, que parpadea apenas, y un halo húmedo frente a la pantalla.
//   · Vida: motas de polvo que solo se ven cuando cruzan un haz, y de vez en cuando los focos de un auto
//     que pasa por la calle y barren el techo con la sombra de la ventana.
//   · Imagen: tono fílmico suave, brillo (bloom) en las fuentes de luz, sombras levantadas hacia el azul,
//     luces cálidas, grano fino y viñeta. Nostálgico, sin perder legibilidad.
//
// Técnica: la escena se dibuja a una textura con su profundidad. Después, a media resolución, cada píxel
// recorre el rayo de la cámara (raymarching) y suma la luz dispersada por el aire, consultando mapas de
// profundidad propios de la luna y de la lámpara para saber qué partes del aire están en sombra.
// Al final se mezcla todo con el brillo y la gradación de color.
// =====================================================================================
import * as THREE from './vendor/three.min.js';

// ---------- posiciones de la habitación (coordenadas de la página) ----------
const VENTANA = new THREE.Vector3(-1.45, 1.55, -.99);
const LAMPARA = { pos: new THREE.Vector3(-1.049, 1.079, -.591), eje: new THREE.Vector3(.508, -.835, .212).normalize() };
const PANTALLA = { pos: new THREE.Vector3(-.02, 1.137, -.36), normal: new THREE.Vector3(0, 0, 1) };
// la luna está alta y un poco a la derecha de la ventana: el haz cae en diagonal sobre el ala izquierda del
// escritorio (la PS1, la tele) y deja la sombra de los travesaños y la persiana; no compite con la lámpara
const DIR_LUNA = new THREE.Vector3(-.16, -.61, .78).normalize();          // hacia dónde viaja la luz de la luna
const OBJ_LUNA = new THREE.Vector3(-1.62, .9, .05);                     // centro de la zona que alcanza

// objetos que no deben bloquear la luz (vidrios, cielo, árboles de afuera, la propia lámpara)
const NO_PROYECTA = /^(Ventana_vidrio|Ventana_cielo|cielo|Exterior_|Lampara_)/;
const NO_RECIBE = /^(Ventana_cielo|cielo|Exterior_)/;

const RUIDO_GLSL = `
  float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
  float ruido3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float fbm(vec3 p){ return ruido3(p) * .68 + ruido3(p * 2.53 + 7.1) * .32; }
`;
const LUCES_GLSL = `
  uniform sampler2D mapaLuna; uniform mat4 matLuna; uniform sampler2D mapaLamp; uniform mat4 matLamp;
  uniform vec3 lampPos; uniform vec3 lampEje; uniform float lampCosExt; uniform float lampCosInt;
  float sombraLuna(vec3 p){
    vec4 s = matLuna * vec4(p, 1.); vec3 c = s.xyz / s.w * .5 + .5;
    if (any(lessThan(c, vec3(0.))) || any(greaterThan(c, vec3(1.)))) return 0.;
    vec2 o = vec2(.75 / 1024.);
    return .25 * (step(c.z - .0015, texture2D(mapaLuna, c.xy + vec2(-o.x, -o.y)).x) + step(c.z - .0015, texture2D(mapaLuna, c.xy + vec2(o.x, -o.y)).x)
                + step(c.z - .0015, texture2D(mapaLuna, c.xy + vec2(-o.x, o.y)).x) + step(c.z - .0015, texture2D(mapaLuna, c.xy + vec2(o.x, o.y)).x));
  }
  float conoLamp(vec3 p){ vec3 d = normalize(p - lampPos); return smoothstep(lampCosExt, lampCosInt, dot(d, lampEje)); }
  float sombraLamp(vec3 p){
    vec4 s = matLamp * vec4(p, 1.); if (s.w <= 0.) return 0.; vec3 c = s.xyz / s.w * .5 + .5;
    if (any(lessThan(c, vec3(0.))) || any(greaterThan(c, vec3(1.)))) return 0.;
    return step(c.z - .0006, texture2D(mapaLamp, c.xy).x);
  }
`;

export function crearAtmosfera(renderer, escena, camara, opciones = {}) {
  const calidad = opciones.calidad ?? 1;            // 1 = normal, .6 = equipos modestos
  // opciones.desplazarLampara (Vector3): mueve la lámpara y su rebote si la escena la tiene en otro lugar
  const despl = opciones.desplazarLampara || new THREE.Vector3();
  const LAMP = { pos: LAMPARA.pos.clone().add(despl), eje: LAMPARA.eje };
  let nivel = calidad;                               // se ajusta solo si el equipo no alcanza 60 cuadros por segundo
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  // =================================================================== luces
  // luna: direccional, entra solo por la ventana porque las paredes proyectan sombra
  const luna = new THREE.DirectionalLight('#8ea2ff', 1.15);
  luna.position.copy(OBJ_LUNA).addScaledVector(DIR_LUNA, -7); luna.target.position.copy(OBJ_LUNA);
  luna.castShadow = true; luna.shadow.mapSize.set(2048, 2048);
  Object.assign(luna.shadow.camera, { left: -2.4, right: 2.4, top: 2.4, bottom: -2.4, near: .5, far: 14 });
  luna.shadow.bias = -.0004; luna.shadow.normalBias = .02; luna.shadow.radius = 3;
  escena.add(luna, luna.target);
  const reboteLuna = new THREE.PointLight('#7d8ce0', .32, 1.5, 2); reboteLuna.position.set(-1.62, 1.12, -.02); escena.add(reboteLuna);

  // lámpara: foco cálido con sombras + una luz puntual muy suave para el rebote en la pared
  const lampara = new THREE.SpotLight('#ffb067', 5.2, 3.4, .86, .55, 1.6);
  lampara.position.copy(LAMP.pos); lampara.target.position.copy(LAMP.pos).add(LAMP.eje);
  lampara.castShadow = true; lampara.shadow.mapSize.set(1024, 1024);
  lampara.shadow.camera.near = .03; lampara.shadow.camera.far = 3.4; lampara.shadow.bias = -.0006; lampara.shadow.normalBias = .015; lampara.shadow.radius = 4;
  escena.add(lampara, lampara.target);
  // el rebote nace del charco de luz sobre el escritorio y sube: va por encima de la impresora (si quedara a ras del
  // escritorio, como no proyecta sombra, iluminaría por debajo de los objetos)
  const rebote = new THREE.PointLight('#ff9a52', .3, 1.6, 2); rebote.position.set(-.86, 1.18, -.42).add(despl); escena.add(rebote);

  // focos de un auto que pasa: cada cierto rato la ventana (con sus travesaños) se proyecta y recorre la pared izquierda
  const faros = new THREE.SpotLight('#ffe3b5', 0, 14, .38, .55, 1);
  faros.position.set(4.5, .7, -7); faros.target.position.copy(VENTANA);
  faros.castShadow = true; faros.shadow.mapSize.set(512, 512); faros.shadow.autoUpdate = false; faros.shadow.bias = -.001;
  faros.shadow.camera.near = .5; faros.shadow.camera.far = 12;
  escena.add(faros, faros.target);
  let proximoAuto = 18 + Math.random() * 25, autoInicio = -1, autoFijo = -1;

  // =================================================================== mapas de profundidad propios (para el aire)
  const nuevoMapa = (n) => { const d = new THREE.DepthTexture(n, n); d.type = THREE.UnsignedIntType;
    return new THREE.WebGLRenderTarget(n, n, { depthTexture: d, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); };
  const mapaLuna = nuevoMapa(1024), mapaLamp = nuevoMapa(512);
  const camLuna = new THREE.OrthographicCamera(-2.4, 2.4, 2.4, -2.4, .5, 14);
  camLuna.position.copy(luna.position); camLuna.lookAt(OBJ_LUNA); camLuna.updateMatrixWorld(); camLuna.updateProjectionMatrix();
  const camLamp = new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(.86) * 2 + 6, 1, .03, 3.4);
  camLamp.position.copy(LAMP.pos); camLamp.lookAt(LAMP.pos.clone().add(LAMP.eje)); camLamp.updateMatrixWorld(); camLamp.updateProjectionMatrix();
  const matLuna = new THREE.Matrix4().multiplyMatrices(camLuna.projectionMatrix, camLuna.matrixWorldInverse);
  const matLamp = new THREE.Matrix4().multiplyMatrices(camLamp.projectionMatrix, camLamp.matrixWorldInverse);
  const soloProfundidad = new THREE.MeshBasicMaterial({ colorWrite: false });
  let sucio = true, ultimoMapa = 0;
  function dibujarMapas() {
    const ocultos = [];
    escena.traverse(o => { if ((o.isMesh && NO_PROYECTA.test(o.name)) || o.isPoints || o.userData.sinMapa) { if (o.visible) { o.visible = false; ocultos.push(o); } } });
    const previo = renderer.getRenderTarget(), fondo = escena.background, niebla = escena.fog;
    escena.overrideMaterial = soloProfundidad; escena.background = null; escena.fog = null;
    for (const [rt, cam] of [[mapaLuna, camLuna], [mapaLamp, camLamp]]) { renderer.setRenderTarget(rt); renderer.clear(); renderer.render(escena, cam); }
    escena.overrideMaterial = null; escena.background = fondo; escena.fog = niebla;
    renderer.setRenderTarget(previo);
    ocultos.forEach(o => { o.visible = true; });
  }
  // qué objetos proyectan y reciben sombra (se repite cada vez que llega un modelo nuevo)
  function prepararSombras() {
    escena.traverse(o => {
      if (!o.isMesh || o.userData.sombraLista) return;
      o.castShadow = !NO_PROYECTA.test(o.name) && !o.userData.sinSombra;
      o.receiveShadow = !NO_RECIBE.test(o.name);
      o.userData.sombraLista = true;
    });
  }

  // =================================================================== motas de polvo
  const N_MOTAS = Math.round(1400 * calidad);
  const posM = new Float32Array(N_MOTAS * 3), semM = new Float32Array(N_MOTAS);
  for (let i = 0; i < N_MOTAS; i++) {
    const enHaz = i % 3 !== 0;   // dos de cada tres cerca de la lámpara y de la ventana
    const x = enHaz ? -1.9 + Math.random() * 1.9 : -2 + Math.random() * 4;
    const y = enHaz ? .78 + Math.random() * 1.4 : .1 + Math.random() * 2.4;
    const z = enHaz ? -.95 + Math.random() * 1.6 : -.9 + Math.random() * 1.9;
    posM.set([x, y, z], i * 3); semM[i] = Math.random();
  }
  const geoM = new THREE.BufferGeometry();
  geoM.setAttribute('position', new THREE.BufferAttribute(posM, 3)); geoM.setAttribute('semilla', new THREE.BufferAttribute(semM, 1));
  const uComunes = {
    mapaLuna: { value: mapaLuna.depthTexture }, matLuna: { value: matLuna }, mapaLamp: { value: mapaLamp.depthTexture }, matLamp: { value: matLamp },
    lampPos: { value: LAMP.pos }, lampEje: { value: LAMP.eje }, lampCosExt: { value: Math.cos(.86) }, lampCosInt: { value: Math.cos(.86 * .45) },
    tiempo: { value: 0 }
  };
  const matM = new THREE.ShaderMaterial({
    uniforms: { ...uComunes, escala: { value: 600 }, intensidad: { value: 1 } },
    vertexShader: `
      attribute float semilla; uniform float tiempo; uniform float escala; varying float vLuz; varying vec3 vColor;
      ${LUCES_GLSL}
      void main(){
        vec3 p = position;
        float s = semilla * 6.2831;
        p += vec3(sin(tiempo * .11 + s * 3.) * .06 + sin(tiempo * .031 + s) * .1,
                  sin(tiempo * .07 + s * 5.) * .045 - mod(tiempo * .004 + semilla, 1.) * .12,
                  cos(tiempo * .09 + s * 2.) * .06);
        float d = distance(p, lampPos);
        float lamp = conoLamp(p) * sombraLamp(p) / (1. + d * d * 3.5);
        float luna = sombraLuna(p) * step(-.93, p.z) * .55;
        vColor = vec3(1., .72, .45) * lamp * 2.2 + vec3(.58, .66, 1.) * luna;
        vLuz = lamp + luna;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        float cerca = smoothstep(.35, .9, -mv.z);             // las motas pegadas a la cámara no se dibujan (serían discos gigantes)
        vLuz *= cerca; vColor *= cerca;
        gl_PointSize = clamp((.6 + semilla * 1.1) * escala / -mv.z, 1., 5.5) * step(.002, vLuz);
      }`,
    fragmentShader: `
      uniform float intensidad; varying float vLuz; varying vec3 vColor;
      void main(){ vec2 c = gl_PointCoord - .5; float a = smoothstep(.5, .05, length(c)); if (a < .01) discard;
        gl_FragColor = vec4(vColor * a * .55 * intensidad, 1.); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  });
  const motas = new THREE.Points(geoM, matM); motas.frustumCulled = false; motas.userData.sinMapa = true; motas.renderOrder = 5;
  escena.add(motas);

  // =================================================================== objetivos de dibujo
  const ops = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  const rtEscena = new THREE.WebGLRenderTarget(2, 2, { ...ops, samples: 4, depthTexture: new THREE.DepthTexture(2, 2) });
  const rtVol = new THREE.WebGLRenderTarget(2, 2, ops);
  const rtB1 = new THREE.WebGLRenderTarget(2, 2, ops), rtB2 = new THREE.WebGLRenderTarget(2, 2, ops);
  const rtAO = new THREE.WebGLRenderTarget(2, 2, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); const escenaQuad = new THREE.Scene(); escenaQuad.add(quad);
  const camQuad = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const vertQuad = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  const pasar = (material, destino) => { quad.material = material; renderer.setRenderTarget(destino); renderer.render(escenaQuad, camQuad); };

  // ---------- volumétrico (raymarching) ----------
  const matVol = new THREE.ShaderMaterial({
    uniforms: { ...uComunes, tProf: { value: rtEscena.depthTexture }, invProy: { value: new THREE.Matrix4() }, mundoCam: { value: new THREE.Matrix4() },
      camPos: { value: new THREE.Vector3() }, dirLuna: { value: DIR_LUNA }, colLuna: { value: new THREE.Color('#7f95ff') },
      colLamp: { value: new THREE.Color('#ffae62') }, pantPos: { value: PANTALLA.pos }, pantNorm: { value: PANTALLA.normal },
      colPant: { value: new THREE.Color('#5fe4ff') }, brilloPant: { value: 1 }, brilloLamp: { value: 1 }, cuadro: { value: 0 },
      kLuna: { value: 14 }, kLamp: { value: 320 }, kPant: { value: 1.2 }, kDens: { value: 1 },
      pasos: { value: Math.round(44 * calidad) }, res: { value: new THREE.Vector2(2, 2) } },
    vertexShader: vertQuad,
    fragmentShader: `
      uniform sampler2D tProf; uniform mat4 invProy; uniform mat4 mundoCam; uniform vec3 camPos;
      uniform vec3 dirLuna; uniform vec3 colLuna; uniform vec3 colLamp; uniform vec3 pantPos; uniform vec3 pantNorm; uniform vec3 colPant;
      uniform float brilloPant; uniform float brilloLamp; uniform float tiempo; uniform float cuadro; uniform float pasos; uniform vec2 res;
      uniform float kLuna; uniform float kLamp; uniform float kPant; uniform float kDens;
      varying vec2 vUv;
      ${LUCES_GLSL}
      ${RUIDO_GLSL}
      float hg(float c, float g){ float g2 = g * g; return (1. - g2) / (12.566 * pow(1. + g2 - 2. * g * c, 1.5)); }
      float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
      void main(){
        float z = texture2D(tProf, vUv).x;
        vec4 v = invProy * vec4(vUv * 2. - 1., z * 2. - 1., 1.); v /= v.w;
        vec3 fin = (mundoCam * vec4(v.xyz, 1.)).xyz;
        vec3 rd = fin - camPos; float dist = length(rd); rd /= dist;
        dist = min(dist, 7.);
        float paso = dist / pasos;
        float t = paso * ign(gl_FragCoord.xy + mod(cuadro, 64.) * 5.588);
        vec3 luz = vec3(0.); float trans = 1.;
        float faseLuna = hg(dot(dirLuna, -rd), .45) * 6.;
        for (int i = 0; i < 64; i++) {
          if (float(i) >= pasos) break;
          vec3 p = camPos + rd * t;
          bool adentro = p.z > -.95 && p.y > 0. && p.y < 2.6 && abs(p.x) < 2.1;
          float dens = kDens * (.055 + .075 * fbm(p * 2.6 + vec3(tiempo * .012, -tiempo * .02, tiempo * .009))) * (adentro ? 1. : .03);
          // luna por la ventana
          vec3 l = colLuna * sombraLuna(p) * faseLuna * kLuna;
          // cono de la lámpara
          vec3 dl = p - lampPos; float d2 = dot(dl, dl);
          float cono = conoLamp(p);
          if (cono > 0.) l += colLamp * cono * sombraLamp(p) * hg(dot(normalize(dl), -rd), .35) * kLamp * brilloLamp / (1. + d2 * 5.);
          // halo del monitor (sin sombra, solo delante de la pantalla)
          vec3 dp = p - pantPos; float dd = dot(dp, dp);
          l += colPant * exp(-dd / .09) * max(0., dot(normalize(dp), pantNorm)) * kPant * brilloPant;
          luz += trans * l * dens * paso;
          trans *= exp(-dens * paso * .35);
          t += paso;
        }
        gl_FragColor = vec4(luz, trans);
      }`,
    depthTest: false, depthWrite: false
  });

  // ---------- oclusión ambiental (contacto y rincones) ----------
  const matAO = new THREE.ShaderMaterial({
    uniforms: { tProf: { value: rtEscena.depthTexture }, invProy: { value: new THREE.Matrix4() }, proy: { value: new THREE.Matrix4() },
      res: { value: new THREE.Vector2(2, 2) }, radio: { value: .2 }, fuerza: { value: 1.35 } },
    vertexShader: vertQuad,
    fragmentShader: `
      uniform sampler2D tProf; uniform mat4 invProy; uniform mat4 proy; uniform vec2 res; uniform float radio; uniform float fuerza; varying vec2 vUv;
      vec3 vista(vec2 uv){ float z = texture2D(tProf, uv).x; vec4 v = invProy * vec4(uv * 2. - 1., z * 2. - 1., 1.); return v.xyz / v.w; }
      float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
      void main(){
        if (texture2D(tProf, vUv).x > .9999) { gl_FragColor = vec4(1.); return; }
        vec3 p = vista(vUv);
        vec3 n = normalize(cross(dFdx(p), dFdy(p))); if (dot(n, -p) < 0.) n = -n;
        float ruv = radio * proy[1][1] * .5 / max(.05, -p.z);
        float ao = 0., giro = ign(gl_FragCoord.xy) * 6.2831;
        for (int i = 0; i < 12; i++) {
          float f = (float(i) + .5) / 12.; float a = float(i) * 2.39996 + giro;
          vec2 o = vec2(cos(a), sin(a)) * f * ruv * vec2(res.y / res.x, 1.);
          vec3 v = vista(vUv + o) - p; float d2 = dot(v, v);
          ao += max(0., dot(v, n) - .015 * -p.z) / (d2 + .004) * (1. - smoothstep(radio * radio, 4. * radio * radio, d2));
        }
        ao = clamp(1. - ao * fuerza * radio / 12., 0., 1.);
        gl_FragColor = vec4(vec3(ao), 1.);
      }`,
    depthTest: false, depthWrite: false
  });

  // ---------- brillo (bloom) ----------
  const matBrillo = new THREE.ShaderMaterial({
    uniforms: { tImg: { value: null }, umbral: { value: .82 } }, vertexShader: vertQuad,
    fragmentShader: `uniform sampler2D tImg; uniform float umbral; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tImg, vUv).rgb; float l = max(c.r, max(c.g, c.b));
        float k = clamp((l - umbral) / (l + 1e-4), 0., 1.); gl_FragColor = vec4(c * k, 1.); }`,
    depthTest: false, depthWrite: false
  });
  const matDifuso = new THREE.ShaderMaterial({
    uniforms: { tImg: { value: null }, dir: { value: new THREE.Vector2() } }, vertexShader: vertQuad,
    fragmentShader: `uniform sampler2D tImg; uniform vec2 dir; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tImg, vUv).rgb * .2270;
        c += (texture2D(tImg, vUv + dir * 1.3846).rgb + texture2D(tImg, vUv - dir * 1.3846).rgb) * .3162;
        c += (texture2D(tImg, vUv + dir * 3.2308).rgb + texture2D(tImg, vUv - dir * 3.2308).rgb) * .0703;
        gl_FragColor = vec4(c, 1.); }`,
    depthTest: false, depthWrite: false
  });

  // ---------- mezcla final: tono fílmico, gradación nostálgica, grano y viñeta ----------
  const matFinal = new THREE.ShaderMaterial({
    uniforms: { tEscena: { value: rtEscena.texture }, tVol: { value: rtVol.texture }, tBrillo: { value: rtB1.texture }, tAO: { value: rtAO.texture }, fuerzaAO: { value: .85 },
      texelVol: { value: new THREE.Vector2() }, tiempo: { value: 0 }, exposicion: { value: 1.08 }, fuerzaVol: { value: 1 }, fuerzaBrillo: { value: .55 } },
    vertexShader: vertQuad,
    fragmentShader: `
      uniform sampler2D tEscena; uniform sampler2D tVol; uniform sampler2D tBrillo; uniform sampler2D tAO; uniform float fuerzaAO; uniform vec2 texelVol;
      uniform float tiempo; uniform float exposicion; uniform float fuerzaVol; uniform float fuerzaBrillo; varying vec2 vUv;
      float azar(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + tiempo * 61.7) * 43758.5453); }
      vec3 filmico(vec3 x){ // curva suave tipo película: hombro largo, sin aplastar los negros
        x *= exposicion; return x * (1. + x / 6.25) / (1. + x); }
      void main(){
        vec2 q = vUv - .5;
        vec2 ab = q * dot(q, q) * .0035;  // aberración cromática mínima en los bordes
        vec3 c = vec3(texture2D(tEscena, vUv + ab).r, texture2D(tEscena, vUv).g, texture2D(tEscena, vUv - ab).b);
        // volumétrico: 5 muestras para suavizar el grano del raymarching
        vec3 v = texture2D(tVol, vUv).rgb * .4;
        v += (texture2D(tVol, vUv + vec2(texelVol.x, 0.)).rgb + texture2D(tVol, vUv - vec2(texelVol.x, 0.)).rgb
            + texture2D(tVol, vUv + vec2(0., texelVol.y)).rgb + texture2D(tVol, vUv - vec2(0., texelVol.y)).rgb) * .15;
        float ao = texture2D(tAO, vUv).r * .4 + (texture2D(tAO, vUv + vec2(texelVol.x, 0.)).r + texture2D(tAO, vUv - vec2(texelVol.x, 0.)).r
                 + texture2D(tAO, vUv + vec2(0., texelVol.y)).r + texture2D(tAO, vUv - vec2(0., texelVol.y)).r) * .15;
        c *= mix(1., ao, fuerzaAO);
        c = c + v * fuerzaVol + texture2D(tBrillo, vUv).rgb * fuerzaBrillo;
        c = filmico(c);
        c = pow(max(c, 0.), vec3(1. / 2.2));
        // gradación: negros levantados hacia azul medianoche, luces apenas cálidas, saturación contenida
        float l = dot(c, vec3(.2126, .7152, .0722));
        c = mix(vec3(l), c, .9);
        c = c * vec3(1.02, 1., .97) + vec3(.012, .016, .04) * (1. - l);
        c = mix(c, c * vec3(1.05, .98, .9), smoothstep(.55, 1., l) * .5);
        c += (azar(gl_FragCoord.xy) - .5) * .028;          // grano de película
        c *= 1. - smoothstep(.25, .95, length(q * vec2(1.1, 1.))) * .42; // viñeta
        gl_FragColor = vec4(c, 1.);
      }`,
    depthTest: false, depthWrite: false
  });

  // =================================================================== tamaño
  let ancho = 2, alto = 2;
  function tamano(w, h) { // w y h en píxeles reales del lienzo
    ancho = w; alto = h;
    rtEscena.setSize(w, h);
    const vw = Math.max(2, Math.round(Math.min(w / 2, 1100 * nivel))), vh = Math.max(2, Math.round(vw * h / w));
    matVol.uniforms.pasos.value = Math.max(12, Math.min(56, Math.round(44 * nivel)));
    rtVol.setSize(vw, vh); matVol.uniforms.res.value.set(vw, vh); matFinal.uniforms.texelVol.value.set(1 / vw, 1 / vh);
    rtAO.setSize(vw, vh); matAO.uniforms.res.value.set(vw, vh);
    const bw = Math.max(2, Math.round(w / 4)), bh = Math.max(2, Math.round(h / 4));
    rtB1.setSize(bw, bh); rtB2.setSize(bw, bh);
  }

  // =================================================================== cada cuadro
  let cuadro = 0, media = 1 / 60, ultimoAjuste = 0;
  function dibujar(t, reducido, dt = 1 / 60) {
    cuadro++;
    // calidad adaptable: si el equipo va lento, baja la resolución del aire y los pasos; si sobra, la sube
    media += (Math.min(dt, .2) - media) * .05;
    if (t - ultimoAjuste > 2) {
      if (media > 1 / 32 && nivel > .3) { nivel = Math.max(.3, nivel - .15); tamano(ancho, alto); ultimoAjuste = t; }
      else if (media < 1 / 70 && nivel < calidad) { nivel = Math.min(calidad, nivel + .1); tamano(ancho, alto); ultimoAjuste = t; }
    }
    prepararSombras();
    if (sucio || t - ultimoMapa > 1.5) { dibujarMapas(); sucio = false; ultimoMapa = t; }
    // parpadeos casi imperceptibles: filamento de la lámpara y barrido del CRT
    const parpadeo = reducido ? 1 : 1 + Math.sin(t * 7.3) * .006 + Math.sin(t * 23.1) * .004 + (Math.random() - .5) * .006;
    lampara.intensity = 5.2 * parpadeo; matVol.uniforms.brilloLamp.value = parpadeo;
    matVol.uniforms.brilloPant.value = reducido ? 1 : .94 + Math.sin(t * 9) * .03 + Math.sin(t * 61) * .02;
    // auto que pasa
    if (!reducido && autoInicio < 0 && t > proximoAuto) autoInicio = t;
    if (autoInicio >= 0 || autoFijo >= 0) {
      const p = autoFijo >= 0 ? autoFijo : (t - autoInicio) / 4.2;
      if (p >= 1) { autoInicio = -1; faros.intensity = 0; faros.shadow.needsUpdate = true; proximoAuto = t + 45 + Math.random() * 60; }
      else {
        // el auto avanza por la calle: los focos se mueven de lado y el reflejo cruza el techo al revés
        const s = p * p * (3 - 2 * p);
        // el auto pasa por la calle de derecha a izquierda: la ventana, con sus travesaños, se proyecta en la pared izquierda
        faros.position.set(4.5 - s * 5, .7, -7); faros.target.position.copy(VENTANA); faros.target.updateMatrixWorld(); faros.updateMatrixWorld();
        faros.intensity = 24 * Math.sin(Math.PI * p) ** 1.3; faros.shadow.needsUpdate = true;
      }
    }
    uComunes.tiempo.value = t; matFinal.uniforms.tiempo.value = t % 100; matVol.uniforms.cuadro.value = cuadro;
    matM.uniforms.escala.value = alto * .012;
    // 1) escena con sombras
    renderer.setRenderTarget(rtEscena); renderer.render(escena, camara);
    // 2) aire iluminado
    camara.updateMatrixWorld();
    matVol.uniforms.invProy.value.copy(camara.projectionMatrixInverse); matVol.uniforms.mundoCam.value.copy(camara.matrixWorld);
    matVol.uniforms.camPos.value.setFromMatrixPosition(camara.matrixWorld);
    pasar(matVol, rtVol);
    matAO.uniforms.invProy.value.copy(camara.projectionMatrixInverse); matAO.uniforms.proy.value.copy(camara.projectionMatrix);
    pasar(matAO, rtAO);
    // 3) brillo
    matBrillo.uniforms.tImg.value = rtEscena.texture; pasar(matBrillo, rtB1);
    for (let i = 0; i < 2; i++) {
      matDifuso.uniforms.tImg.value = rtB1.texture; matDifuso.uniforms.dir.value.set(1 / rtB1.width * (1 + i), 0); pasar(matDifuso, rtB2);
      matDifuso.uniforms.tImg.value = rtB2.texture; matDifuso.uniforms.dir.value.set(0, 1 / rtB1.height * (1 + i)); pasar(matDifuso, rtB1);
    }
    // 4) mezcla final a la pantalla
    pasar(matFinal, null);
  }

  return {
    dibujar, tamano,
    marcarSucio() { sucio = true; },
    pasarAuto() { proximoAuto = 0; autoInicio = -1; },
    fijarAuto(p) { autoFijo = p; },   // solo para revisar el barrido de los focos
    luces: { luna, reboteLuna, lampara, rebote, faros },
    ajustes: { volumen: matFinal.uniforms.fuerzaVol, brillo: matFinal.uniforms.fuerzaBrillo, exposicion: matFinal.uniforms.exposicion,
      luna: matVol.uniforms.kLuna, lamp: matVol.uniforms.kLamp, pant: matVol.uniforms.kPant, dens: matVol.uniforms.kDens, ao: matFinal.uniforms.fuerzaAO },
    mapas: { mapaLuna, mapaLamp }
  };
}

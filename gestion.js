// Sistema de gestión del proyecto TI3062-16: lógica del escritorio, módulos, datos e informe.
// Va en un archivo aparte (no dentro de index.html) para que la política CSP permita solo scripts del propio sitio.
  'use strict';

  // ---------- Configuración ----------
  const URL_DATOS = 'data/proyecto-16.json';
  const NOMBRE_EXPORT = 'proyecto-16.json';
  const OPCIONES = {
    estadosTarea: ['Pendiente', 'En curso', 'Hecho'],
    tiposReq: ['Funcional', 'Seguridad', 'Disponibilidad', 'Rendimiento'],
    tiposComponente: ['Usuario', 'Rol', 'Base de datos', 'API / endpoint', 'Red', 'Instancia', 'Almacenamiento', 'Registros'],
    capas: ['Identidad', 'Red', 'Aplicación', 'Proveedor'],
    estadosControl: ['Planificado', 'Implementado', 'Verificado'],
    resultados: ['Pendiente', 'Aprobada', 'Fallida'],
    tiposHallazgo: ['Falla', 'Desviación', 'Comportamiento esperado', 'Riesgo'],
    impactos: ['Bajo', 'Medio', 'Alto'],
    prioridades: ['Alta', 'Media', 'Baja']
  };

  // ═══ ÍCONOS ════════════════════════════════════════════════════════════════════════
  // ¿QUÉ SON?  Todos los íconos son dibujos SVG escritos en este mismo archivo, no hay archivos
  //            .ico ni .png. Los de ICONOS se arman con cuadraditos (pixel art de 32×32 píxeles) usando
  //            la función r(x, y, ancho, alto, color); x e y van de 0 a 31 y el 0,0 es la esquina
  //            superior izquierda. Los colores son las constantes de abajo (K negro, W blanco, etc.).
  //
  // ¿DÓNDE SALE CADA UNO?  El nombre del ícono es el id del módulo, y se usa en el escritorio,
  //            en la barra de título de su ventana, en la barra de tareas y en el menú Inicio.
  //            Además: "orbe" = botón Inicio y "avatar" = foto de usuario (bienvenida y menú Inicio).
  //
  // DOS JUEGOS DE DIBUJOS:  ICONOS = pixel art 32×32 (temas XP y clásico)
  //                         ICONOS_VISTA = íconos con brillo 48×48 (tema Vista)
  //                         MAPAS_RETRO = íconos de 16×16 dibujados con letras (tema Retro, el predeterminado)
  //            Si un nombre no está en ICONOS_VISTA (por ejemplo "avatar"), se usa el de ICONOS.
  //
  // ¿CÓMO PONGO UNO MÍO?  Lo más fácil:
  //            1. Copia tu imagen en la carpeta  iconos/  del repositorio
  //               (sirve .png, .ico, .svg, .gif, .jpg o .webp; ideal cuadrada, 32×32 o 64×64).
  //            2. Escribe el nombre del archivo en la lista del tema que quieras, en la línea
  //               ICONOS_ARCHIVO = temas XP y clásico · ICONOS_ARCHIVO_VISTA = tema Vista
  //               ICONOS_ARCHIVO_RETRO = temas Retro y Galería
  //               del ícono que quieres cambiar. Ejemplo:  nist: 'iconos/escudo.png',
  //            3. Guarda y recarga. Si dejas '' (vacío) se usa el dibujo SVG de siempre.
  //            También puedes editar el dibujo directamente en ICONOS, más abajo.
  const ICONOS_ARCHIVO = {
    proyecto: 'iconos/computer-3.png',        // "Mi proyecto"            · ej.: 'iconos/proyecto.png'
    resumen: 'iconos/ciadmin_403-0.png',         // "Resumen"                · ej.: 'iconos/resumen.ico'
    planificacion: 'iconos/calendar-3.png',   // "Planificación"          · ej.: 'iconos/calendario.svg'
    problematica: '',    // "Problemática"
    cloud: '',           // "Análisis cloud"
    nist: '',            // "Controles NIST"
    implementacion: '',  // "Implementación"
    validacion: '',      // "Validación"
    documento: '',       // "Informe PDF"
    orbe: '',            // logo del botón Inicio (barra de tareas, 20×20)
    avatar: ''           // foto de usuario (pantalla de bienvenida y menú Inicio; mejor 120×120)
  };
  // Imágenes propias solo para el tema Retro (mejor 16×16, 32×32 o 48×48).
  const ICONOS_ARCHIVO_RETRO = {
    proyecto: '', resumen: '', planificacion: '', problematica: '', cloud: '', nist: '',
    implementacion: '', validacion: '', documento: '', orbe: '', avatar: ''
  };
  // Imágenes propias solo para el tema Vista (mejor 48×48 o 64×64, con fondo transparente).
  const ICONOS_ARCHIVO_VISTA = {
    proyecto: '', resumen: '', planificacion: '', problematica: '', cloud: '', nist: '',
    implementacion: '', validacion: '', documento: '',
    orbe: '',     // botón Inicio redondo (mejor 64×64)
    avatar: ''
  };

  // Dibujos SVG originales en pixel art (32×32, paleta de 16 colores de la época).
  const K = '#000000', D = '#808080', L = '#c0c0c0', W = '#ffffff', N = '#000080', B = '#0000ff', T = '#008080', C = '#00ffff',
        M = '#800000', R = '#ff0000', Y = '#ffff00', G = '#008000', V = '#00ff00', CAF = '#a0703c', CAO = '#6b4423';
  const r = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
  const px = (...partes) => `<svg viewBox="0 0 32 32" shape-rendering="crispEdges">${partes.join('')}</svg>`;
  const relieve = (x, y, w, h) => r(x, y, w, h, K) + r(x + 1, y + 1, w - 2, h - 2, L) + r(x + 1, y + 1, w - 2, 1, W) + r(x + 1, y + 1, 1, h - 2, W) + r(x + 1, y + h - 2, w - 2, 1, D) + r(x + w - 2, y + 1, 1, h - 2, D);

  const ICONOS = {  // ← aquí están los dibujos; cada uno parte con su nombre
    // ── proyecto: computador con monitor → "Mi proyecto"
    proyecto: px(
      relieve(3, 2, 26, 20), r(6, 5, 20, 13, K), r(7, 6, 18, 11, T), r(8, 7, 7, 1, C), r(8, 8, 3, 1, C),
      r(10, 10, 5, 5, W), r(11, 11, 3, 1, N), r(11, 13, 3, 1, N), r(16, 11, 7, 1, Y), r(16, 13, 5, 1, W), r(23, 19, 3, 1, V),
      r(12, 22, 8, 2, K), r(13, 22, 6, 1, D), relieve(4, 24, 24, 6), r(15, 26, 10, 1, K), r(7, 26, 2, 1, V)),
    // ── resumen: ventana con gráfico de barras → "Resumen"
    resumen: px(
      r(2, 4, 28, 24, K), r(3, 5, 26, 22, L), r(3, 5, 26, 4, N), r(4, 6, 8, 2, W), r(25, 6, 3, 2, L),
      r(4, 10, 24, 16, W), r(4, 10, 24, 1, D), r(4, 10, 1, 16, D),
      r(6, 18, 6, 8, K), r(7, 19, 4, 6, R), r(13, 13, 6, 13, K), r(14, 14, 4, 11, Y), r(20, 16, 6, 10, K), r(21, 17, 4, 8, G), r(5, 25, 22, 1, K)),
    // ── planificacion: calendario → "Planificación"
    planificacion: px(
      r(4, 5, 24, 25, K), r(5, 6, 22, 23, W), r(5, 6, 22, 6, R), r(5, 11, 22, 1, M), r(9, 8, 14, 2, W),
      r(9, 2, 3, 6, K), r(10, 3, 1, 4, L), r(20, 2, 3, 6, K), r(21, 3, 1, 4, L),
      r(5, 17, 22, 1, D), r(5, 23, 22, 1, D), r(10, 12, 1, 17, D), r(16, 12, 1, 17, D), r(21, 12, 1, 17, D),
      r(17, 18, 4, 5, N), r(6, 13, 3, 3, L), r(23, 24, 3, 4, L), r(27, 6, 1, 24, D), r(5, 29, 23, 1, D)),
    // ── problematica: diana con flecha → "Problemática"
    problematica: '<svg viewBox="0 0 32 32" shape-rendering="crispEdges">' +
      `<circle cx="14" cy="18" r="12.5" fill="${K}"/><circle cx="14" cy="18" r="11.5" fill="${R}"/><circle cx="14" cy="18" r="8.5" fill="${W}"/>` +
      `<circle cx="14" cy="18" r="5.5" fill="${R}"/><circle cx="14" cy="18" r="2.5" fill="${W}"/>` +
      `<path d="M14 18L27 5" stroke="${K}" stroke-width="2"/><path d="M24 2h6v6h-2V4h-4z" fill="${Y}" stroke="${K}" stroke-width="1"/>` +
      r(13, 17, 2, 2, K) + '</svg>',
    // ── cloud: nube con flecha de descarga → "Análisis cloud"
    cloud: '<svg viewBox="0 0 32 32" shape-rendering="crispEdges">' +
      `<circle cx="10" cy="17" r="7" fill="${K}"/><circle cx="17" cy="12" r="8" fill="${K}"/><circle cx="24" cy="17" r="6" fill="${K}"/>` + r(5, 17, 24, 8, K) +
      `<circle cx="10" cy="17" r="6" fill="${W}"/><circle cx="17" cy="12" r="7" fill="${W}"/><circle cx="24" cy="17" r="5" fill="${W}"/>` + r(6, 17, 22, 7, W) +
      r(6, 22, 22, 2, L) + r(12, 7, 5, 1, C) + r(10, 8, 3, 1, C) +
      r(15, 14, 3, 7, K) + r(16, 15, 1, 6, B) + `<path d="M12 20h9l-4.5 6z" fill="${B}" stroke="${K}" stroke-width="1"/>` + '</svg>',
    // ── nist: escudo con visto bueno → "Controles NIST"
    nist: '<svg viewBox="0 0 32 32" shape-rendering="crispEdges">' +
      `<path d="M16 1L29 5v11c0 7-6 12-13 15C9 28 3 23 3 16V5z" fill="${K}"/>` +
      `<path d="M16 3L27 6.5v9.5c0 6-5 10.5-11 13-6-2.5-11-7-11-13V6.5z" fill="${N}"/>` +
      `<path d="M16 3L5 6.5v9.5c0 6 5 10.5 11 13z" fill="${B}"/>` +
      `<path d="M9 15l5 5 9-10" stroke="${K}" stroke-width="5" fill="none"/><path d="M9 15l5 5 9-10" stroke="${Y}" stroke-width="3" fill="none"/>` + '</svg>',
    // ── implementacion: servidor (torre) → "Implementación"
    implementacion: px(
      relieve(8, 1, 16, 30), r(11, 5, 10, 5, K), r(12, 6, 8, 3, D), r(12, 7, 5, 1, L), r(18, 7, 1, 1, V),
      r(11, 11, 10, 5, K), r(12, 12, 8, 3, D), r(12, 13, 5, 1, L), r(18, 13, 1, 1, V),
      r(11, 17, 10, 4, K), r(12, 18, 8, 2, D), r(18, 18, 1, 1, Y),
      r(11, 23, 10, 1, D), r(11, 25, 10, 1, D), r(15, 27, 2, 2, K), r(15, 27, 1, 1, V)),
    // ── validacion: portapapeles con lista → "Validación"
    validacion: px(
      r(5, 3, 22, 28, K), r(6, 4, 20, 26, CAF), r(6, 29, 20, 1, CAO), r(25, 4, 1, 26, CAO),
      r(8, 7, 16, 21, K), r(8, 7, 15, 20, W),
      r(11, 1, 10, 6, K), r(12, 2, 8, 4, L), r(12, 5, 8, 1, D), r(14, 3, 4, 1, K),
      r(10, 12, 1, 2, G), r(11, 13, 1, 2, G), r(12, 12, 1, 2, G), r(13, 11, 1, 2, G), r(14, 10, 1, 2, G),
      r(10, 18, 1, 2, G), r(11, 19, 1, 2, G), r(12, 18, 1, 2, G), r(13, 17, 1, 2, G), r(14, 16, 1, 2, G),
      r(10, 22, 1, 1, R), r(11, 23, 1, 1, R), r(12, 24, 1, 1, R), r(13, 25, 1, 1, R), r(13, 22, 1, 1, R), r(12, 23, 1, 1, R), r(11, 24, 1, 1, R), r(10, 25, 1, 1, R),
      r(16, 11, 6, 1, D), r(16, 18, 6, 1, D), r(16, 24, 5, 1, D)),
    // ── documento: hoja con etiqueta PDF → "Informe PDF"
    documento: px(
      r(6, 1, 15, 1, K), r(6, 1, 1, 30, K), r(6, 30, 21, 1, K), r(26, 8, 1, 23, K), r(20, 1, 1, 8, K), r(20, 8, 7, 1, K),
      r(21, 2, 1, 1, K), r(22, 3, 1, 1, K), r(23, 4, 1, 1, K), r(24, 5, 1, 1, K), r(25, 6, 1, 1, K), r(26, 7, 1, 1, K),
      r(7, 2, 13, 28, W), r(20, 9, 6, 21, W), r(21, 3, 1, 5, L), r(22, 4, 1, 4, L), r(23, 5, 1, 3, L), r(24, 6, 1, 2, L), r(25, 7, 1, 1, L),
      r(9, 11, 13, 1, D), r(9, 14, 15, 1, D), r(9, 17, 11, 1, D),
      r(3, 20, 19, 10, K), r(4, 21, 17, 8, R), r(4, 21, 17, 1, '#ff8080'), r(4, 28, 17, 1, M),
      `<text x="12.5" y="27.5" text-anchor="middle" font-size="7" font-weight="700" fill="${W}" font-family="Tahoma, Verdana, sans-serif">PDF</text>`),
    // ── orbe: escudo blanco → botón Inicio
    orbe: '<svg viewBox="0 0 24 24"><path d="M12 2l8 3v6c0 5-3.4 9-8 11-4.6-2-8-6-8-11V5z" fill="#fff" opacity=".95"/><path d="M8.5 12l2.5 2.5 4.5-5" stroke="#1d63b8" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    // ── avatar: silueta sobre naranjo → foto de usuario
    avatar: '<svg viewBox="0 0 120 120"><defs><linearGradient id="ia1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb347"/><stop offset="1" stop-color="#e2531c"/></linearGradient><linearGradient id="ia2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#ffe3c2"/></linearGradient></defs><rect width="120" height="120" fill="url(#ia1)"/><circle cx="60" cy="46" r="20" fill="url(#ia2)"/><path d="M22 112c4-24 20-36 38-36s34 12 38 36z" fill="url(#ia2)"/><path d="M0 0h120v46C80 30 40 34 0 52z" fill="#fff" opacity=".18"/></svg>'
  };

  // Dibujos SVG originales para el tema Vista (48×48, con degradados y brillo). Mismos nombres que ICONOS.
  const lg = (id, c1, c2, vertical = true) => `<linearGradient id="${id}" x1="0" y1="0" x2="${vertical ? 0 : 1}" y2="${vertical ? 1 : 0}"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>`;
  const vs = (defs, cuerpo) => `<svg viewBox="0 0 48 48"><defs>${defs}</defs>${cuerpo}</svg>`;
  const ICONOS_VISTA = {  // ← dibujos del tema Vista; cada uno parte con su nombre
    // ── proyecto: monitor plano con ventanas en pantalla → "Mi proyecto"
    proyecto: vs(lg('a', '#60666e', '#1b1e23') + lg('b', '#8fd8ff', '#0b3f8f') + lg('c', '#eef1f5', '#97a0aa'),
      '<path d="M19 35h10l2.5 6h-15z" fill="url(#c)"/><ellipse cx="24" cy="42.5" rx="12" ry="2.6" fill="url(#c)" stroke="#6b737c" stroke-width=".8"/>' +
      '<rect x="2.5" y="5" width="43" height="31" rx="3" fill="url(#a)" stroke="#0e1013"/><rect x="5.5" y="8" width="37" height="25" rx="1" fill="url(#b)"/>' +
      '<rect x="9" y="12" width="14" height="10" rx="1" fill="#fff" opacity=".9"/><rect x="9" y="12" width="14" height="2.5" fill="#2d7fdc"/>' +
      '<rect x="25" y="19" width="14" height="10" rx="1" fill="#fff" opacity=".7"/><rect x="25" y="19" width="14" height="2.5" fill="#3aa24a"/>' +
      '<path d="M5.5 8h37v8C30 12 18 15 5.5 21z" fill="#fff" opacity=".3"/><circle cx="41" cy="34.5" r=".9" fill="#6dff8a"/>'),
    // ── resumen: tarjeta con gráfico de barras y línea de tendencia → "Resumen"
    resumen: vs(lg('a', '#ffffff', '#dce5f0') + lg('g', '#a8f08a', '#2c9419') + lg('b', '#94ceff', '#1a5ec6') + lg('o', '#ffd889', '#de7510'),
      '<rect x="4" y="6" width="40" height="36" rx="4" fill="url(#a)" stroke="#7d8da3"/><path d="M9 36.5h31M9.5 11v26" stroke="#8a97a8" stroke-width="1.2"/>' +
      '<rect x="12" y="24" width="7" height="12" rx="1" fill="url(#g)" stroke="#2a7a18" stroke-width=".7"/>' +
      '<rect x="21" y="15" width="7" height="21" rx="1" fill="url(#b)" stroke="#164f9e" stroke-width=".7"/>' +
      '<rect x="30" y="20" width="7" height="16" rx="1" fill="url(#o)" stroke="#a8580a" stroke-width=".7"/>' +
      '<path d="M12 21l12-9 8 5 8-8" fill="none" stroke="#d7263d" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M4 10a4 4 0 0 1 4-4h32a4 4 0 0 1 4 4v8C30 13 18 14 4 20z" fill="#fff" opacity=".45"/>'),
    // ── planificacion: calendario con anillos y un día marcado → "Planificación"
    planificacion: vs(lg('a', '#ffffff', '#dfe6ef') + lg('h', '#78bdff', '#1756bd') + lg('r', '#f4f6f8', '#8c949e', false),
      '<rect x="5" y="8" width="38" height="35" rx="4" fill="url(#a)" stroke="#6e7f96"/><path d="M5 12a4 4 0 0 1 4-4h30a4 4 0 0 1 4 4v7H5z" fill="url(#h)"/>' +
      '<path d="M5 12a4 4 0 0 1 4-4h30a4 4 0 0 1 4 4v2H5z" fill="#fff" opacity=".3"/>' +
      '<path d="M9 25.5h30M9 31.5h30M9 37.5h30M16 21v20M23.5 21v20M31 21v20" stroke="#c5cfdc" stroke-width="1"/>' +
      '<rect x="24.5" y="26.5" width="6" height="4.5" rx="1" fill="#e5352b"/><rect x="9.5" y="32" width="6" height="5" rx="1" fill="#7cc2ff" opacity=".6"/>' +
      '<rect x="13" y="3.5" width="3.5" height="10" rx="1.7" fill="url(#r)" stroke="#5d6670" stroke-width=".7"/><rect x="31.5" y="3.5" width="3.5" height="10" rx="1.7" fill="url(#r)" stroke="#5d6670" stroke-width=".7"/>'),
    // ── problematica: diana con flecha clavada → "Problemática"
    problematica: vs(lg('r', '#ff6b5e', '#a90f0f') + lg('w', '#ffffff', '#e3e3e3') + lg('f', '#7fd0ff', '#1d6fd1'),
      '<circle cx="22" cy="26" r="19" fill="url(#r)" stroke="#6d0909"/><circle cx="22" cy="26" r="14.5" fill="url(#w)"/><circle cx="22" cy="26" r="10.5" fill="url(#r)"/>' +
      '<circle cx="22" cy="26" r="6.5" fill="url(#w)"/><circle cx="22" cy="26" r="3" fill="url(#r)"/>' +
      '<ellipse cx="22" cy="15" rx="15" ry="7" fill="#fff" opacity=".28"/>' +
      '<path d="M22 26L42 6" stroke="#4a3320" stroke-width="2.4" stroke-linecap="round"/><path d="M38.5 4.5l6-2.5-2.5 6-3.2 1.2-1.5-1.5z" fill="url(#f)" stroke="#164f9e" stroke-width=".7"/>'),
    // ── cloud: nube brillante con flecha verde → "Análisis cloud"
    cloud: vs(lg('c', '#ffffff', '#b6d6f5') + lg('g', '#a3f07e', '#23901a'),
      '<path d="M13 38a9.5 9.5 0 0 1-1-19A12.5 12.5 0 0 1 36 20a8.5 8.5 0 0 1 0 18z" fill="url(#c)" stroke="#5a8cc4" stroke-width="1.2"/>' +
      '<path d="M13 21a12.5 12.5 0 0 1 22-1C27 18 19 20 12 25z" fill="#fff" opacity=".7"/>' +
      '<path d="M20.5 21h7v9h5.5L24 40l-9-10h5.5z" fill="url(#g)" stroke="#17650f" stroke-width="1" stroke-linejoin="round"/>' +
      '<path d="M21.5 22h5v3h-5z" fill="#fff" opacity=".45"/>'),
    // ── nist: escudo azul con visto bueno dorado → "Controles NIST"
    nist: vs(lg('s', '#79c0ff', '#0f3a91') + lg('d', '#ffe680', '#e09b00'),
      '<path d="M24 3l17 6v13c0 11-7.5 19-17 23C14.5 41 7 33 7 22V9z" fill="url(#s)" stroke="#0a2a6b" stroke-width="1.2"/>' +
      '<path d="M24 5.5L9.5 10.5V22c0 9.5 6.3 16.5 14.5 20.3z" fill="#fff" opacity=".14"/>' +
      '<path d="M24 5.5l14.5 5V16C30 11 18 12 9.5 18v-7.5z" fill="#fff" opacity=".32"/>' +
      '<path d="M15 24l6.5 6.5L34 17" fill="none" stroke="#7a4a00" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M15 24l6.5 6.5L34 17" fill="none" stroke="url(#d)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'),
    // ── implementacion: servidor torre oscuro con luces → "Implementación"
    implementacion: vs(lg('a', '#2a2e34', '#5b626b', false) + lg('b', '#16181c', '#33383f'),
      '<rect x="12" y="3" width="24" height="42" rx="3" fill="url(#a)" stroke="#0b0c0e"/><rect x="12" y="3" width="5" height="42" rx="2" fill="#fff" opacity=".1"/>' +
      '<rect x="16" y="8" width="16" height="4.5" rx="1" fill="url(#b)" stroke="#6b737c" stroke-width=".6"/><rect x="16" y="14.5" width="16" height="4.5" rx="1" fill="url(#b)" stroke="#6b737c" stroke-width=".6"/>' +
      '<rect x="16" y="21" width="16" height="4.5" rx="1" fill="url(#b)" stroke="#6b737c" stroke-width=".6"/>' +
      '<circle cx="29.5" cy="10.2" r="1" fill="#56ff76"/><circle cx="29.5" cy="16.7" r="1" fill="#56ff76"/><circle cx="29.5" cy="23.2" r="1" fill="#4ab8ff"/>' +
      '<path d="M17 30h14M17 32.5h14M17 35h14" stroke="#0e1013" stroke-width="1"/>' +
      '<circle cx="24" cy="40" r="2.5" fill="#1a1d21" stroke="#7d8690" stroke-width=".7"/><circle cx="24" cy="40" r="1" fill="#59c2ff"/>'),
    // ── validacion: portapapeles con lista de chequeo → "Validación"
    validacion: vs(lg('m', '#d79a59', '#87521f') + lg('p', '#ffffff', '#e8edf3') + lg('c', '#f6f7f9', '#a1a8b1'),
      '<rect x="7" y="5" width="34" height="40" rx="3.5" fill="url(#m)" stroke="#5e3612"/><rect x="11" y="10" width="26" height="32" rx="1" fill="url(#p)" stroke="#a7b0bc" stroke-width=".7"/>' +
      '<rect x="16.5" y="2" width="15" height="8.5" rx="2.5" fill="url(#c)" stroke="#5d6670" stroke-width=".8"/><rect x="21" y="3.5" width="6" height="2" rx="1" fill="#5d6670"/>' +
      '<path d="M14 18l2.5 2.5 4.5-5M14 26l2.5 2.5 4.5-5" fill="none" stroke="#22a12b" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M14.5 32.5l5 5M19.5 32.5l-5 5" stroke="#d92b2b" stroke-width="2.2" stroke-linecap="round"/>' +
      '<path d="M24 18.5h9M24 26.5h9M24 35h7" stroke="#8d98a6" stroke-width="1.6" stroke-linecap="round"/>'),
    // ── documento: hoja con banda roja "PDF" → "Informe PDF"
    documento: vs(lg('p', '#ffffff', '#e3e8ef') + lg('r', '#ff7d6b', '#bd1508'),
      '<path d="M10 3h20l9 9v33H10z" fill="url(#p)" stroke="#8994a3"/><path d="M30 3v9h9" fill="#d5dbe3" stroke="#8994a3" stroke-linejoin="round"/>' +
      '<path d="M15 14h11M15 18h19M15 22h19" stroke="#a9b3c0" stroke-width="1.4"/>' +
      '<rect x="5" y="27" width="32" height="13" rx="2.5" fill="url(#r)" stroke="#7d0d04"/><rect x="5.5" y="27.5" width="31" height="5" rx="2" fill="#fff" opacity=".3"/>' +
      '<text x="21" y="37.2" text-anchor="middle" font-size="9" font-weight="700" fill="#fff" font-family="Segoe UI, Tahoma, sans-serif">PDF</text>'),
    // ── orbe: esfera de vidrio con escudo luminoso → botón Inicio (barra de tareas)
    orbe: '<svg viewBox="0 0 48 48"><defs><radialGradient id="o1" cx=".5" cy=".78" r=".75"><stop offset="0" stop-color="#46c4ff"/><stop offset=".45" stop-color="#0f5ba8"/><stop offset="1" stop-color="#04162e"/></radialGradient>' +
      '<linearGradient id="o2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity=".05"/></linearGradient>' +
      '<linearGradient id="o3" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b8f5ff"/><stop offset="1" stop-color="#6cf0a0"/></linearGradient></defs>' +
      '<circle cx="24" cy="24" r="22" fill="url(#o1)" stroke="#02101f" stroke-width="1.2"/><circle cx="24" cy="24" r="20.8" fill="none" stroke="#9fdcff" stroke-opacity=".45"/>' +
      '<path d="M24 12.5l8.5 3v6.5c0 5.5-3.7 9.5-8.5 11.5-4.8-2-8.5-6-8.5-11.5v-6.5z" fill="url(#o3)" opacity=".95"/>' +
      '<path d="M19.5 22.5l3.2 3.2 6-6.4" fill="none" stroke="#0b3f73" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<ellipse cx="24" cy="13.5" rx="15" ry="9" fill="url(#o2)"/></svg>'
  };

  // Íconos del tema Retro: mapas de 16×16 píxeles. Cada letra es un píxel:
  //   #  = color tinta (oscuro)    +  = color medio    w  = color claro    .  = transparente
  // Para editar un ícono basta con cambiar las letras (cada fila debe tener 16).
  const MAPAS_RETRO = {
    proyecto: [
      "................",
      ".##############.",
      ".#wwwwwwwwwwww#.",
      ".#w##########w#.",
      ".#w#++++++++#w#.",
      ".#w#+##+++++#w#.",
      ".#w#++++++++#w#.",
      ".#w#+#####++#w#.",
      ".#w#++++++++#w#.",
      ".#w##########w#.",
      ".#wwwwwwwwww#w#.",
      ".##############.",
      "......####......",
      ".....######.....",
      "...##########...",
      "................"
    ],
    resumen: [
      "................",
      ".#..............",
      ".#..........##..",
      ".#..........##..",
      ".#....##....##..",
      ".#....##....##..",
      ".#....##....##..",
      ".#.##.##....##..",
      ".#.##.##.##.##..",
      ".#.##.##.##.##..",
      ".#.##.##.##.##..",
      ".#.##.##.##.##..",
      ".#.##.##.##.##..",
      ".##############.",
      "................",
      "................"
    ],
    planificacion: [
      "....#......#....",
      ".##############.",
      ".##############.",
      ".#wwwwwwwwwwww#.",
      ".#w+w+w+w+w+ww#.",
      ".#wwwwwwwwwwww#.",
      ".#w+w+w##+w+ww#.",
      ".#wwwww##wwwww#.",
      ".#w+w+w+w+w+ww#.",
      ".#wwwwwwwwwwww#.",
      ".#w+w+w+w+wwww#.",
      ".#wwwwwwwwwwww#.",
      ".##############.",
      "................",
      "................",
      "................"
    ],
    problematica: [
      ".......##.....##",
      "....########...#",
      "...##wwwwww##+..",
      "..##ww####ww+#..",
      ".##ww######+w##.",
      ".#ww##wwww+#ww#.",
      ".#w##ww##+w##w#.",
      "##w##w####w##w##",
      "##w##w####w##w##",
      ".#w##ww##ww##w#.",
      ".#ww##wwww##ww#.",
      ".##ww######ww##.",
      "..##ww####ww##..",
      "...##wwwwww##...",
      "....########....",
      ".......##......."
    ],
    cloud: [
      "................",
      "................",
      "......####......",
      ".....#wwww#.....",
      "..###wwwwww#....",
      ".#wwwwwwwwww##..",
      ".#wwwwwwwwwwww#.",
      "#wwwwwwwwwwwwww#",
      "#wwwwwwwwwwwwww#",
      ".#wwwwwwwwwwww#.",
      ".##############.",
      ".......##.......",
      ".......##.......",
      ".....######.....",
      "......####......",
      ".......##......."
    ],
    nist: [
      "................",
      ".##############.",
      ".#wwwwwwwwwwww#.",
      ".#wwwwwwwwww#w#.",
      ".#wwwwwwwww##w#.",
      ".#w#wwwwww##ww#.",
      ".#w##wwww##www#.",
      ".#ww##ww##wwww#.",
      ".#www####wwwww#.",
      ".#wwww##wwwwww#.",
      ".#wwwwwwwwwwww#.",
      "..#wwwwwwwwww#..",
      "...#wwwwwwww#...",
      "....##wwww##....",
      "......####......",
      "................"
    ],
    implementacion: [
      "....########....",
      "....#wwwwww#....",
      "....#####w##....",
      "....#wwwwww#....",
      "....#####w##....",
      "....#wwwwww#....",
      "....#####w##....",
      "....#wwwwww#....",
      "....#w+w+w+#....",
      "....#+w+w+w#....",
      "....#w+w+w+#....",
      "....#wwwwww#....",
      "....#ww##ww#....",
      "....#wwwwww#....",
      "....########....",
      "...##......##..."
    ],
    validacion: [
      ".....######.....",
      "...###wwww###...",
      "..#+########+#..",
      "..#+wwwwwwww+#..",
      "..#+wwwwwwww+#..",
      "..#+w#w#####+#..",
      "..#+ww#wwwww+#..",
      "..#+wwwwwwww+#..",
      "..#+w#w#####+#..",
      "..#+ww#wwwww+#..",
      "..#+wwwwwwww+#..",
      "..#+w#w#####+#..",
      "..#+ww#wwwww+#..",
      "..#+wwwwwwww+#..",
      "..############..",
      "................"
    ],
    documento: [
      "..#########.....",
      "..#wwwwwww##....",
      "..#wwwwwww#w#...",
      "..#wwwwwww####..",
      "..#wwwwwwwwww#..",
      "..#w#######ww#..",
      "..#wwwwwwwwww#..",
      "..#w########w#..",
      "..#wwwwwwwwww#..",
      "##############..",
      "#www#ww##www##..",
      "#w#w#w#w#w####..",
      "#www#w#w#ww###..",
      "#w###w#w#w####..",
      "#w###ww##w####..",
      "##############.."
    ],
    avatar: [
      "................",
      ".....######.....",
      "....#wwwwww#....",
      "....#w#ww#w#....",
      "....#wwwwww#....",
      "....#ww##ww#....",
      ".....#wwww#.....",
      "......####......",
      "....########....",
      "...##########...",
      "..############..",
      ".##############.",
      ".##############.",
      ".##############.",
      ".##############.",
      ".##############."
    ],
    orbe: [
      "................",
      ".##############.",
      ".#wwwwwwwwwwww#.",
      ".#wwwwwwwwww#w#.",
      ".#wwwwwwwww##w#.",
      ".#w#wwwwww##ww#.",
      ".#w##wwww##www#.",
      ".#ww##ww##wwww#.",
      ".#www####wwwww#.",
      ".#wwww##wwwwww#.",
      ".#wwwwwwwwwwww#.",
      "..#wwwwwwwwww#..",
      "...#wwwwwwww#...",
      "....##wwww##....",
      "......####......",
      "................"
    ]
  };
  function pixeles(filas) {
    const clase = { '#': 't', '+': 'm', 'w': 'l' }, trazos = { t: '', m: '', l: '' };
    filas.forEach((fila, y) => {
      let x = 0;
      while (x < fila.length) {
        const c = fila[x]; let n = 1;
        while (fila[x + n] === c) n++;
        if (clase[c]) trazos[clase[c]] += `M${x} ${y}h${n}v1h-${n}z`;
        x += n;
      }
    });
    return '<svg class="ri" viewBox="0 0 16 16" shape-rendering="crispEdges">' +
      Object.entries(trazos).filter(([, d]) => d).map(([k, d]) => `<path class="${k}" d="${d}"/>`).join('') + '</svg>';
  }
  const ICONOS_RETRO = Object.fromEntries(Object.entries(MAPAS_RETRO).map(([k, v]) => [k, pixeles(v)]));

  let S = null; // estado completo del proyecto

  // ---------- Utilidades ----------
  const plantilla = () => JSON.parse(document.getElementById('plantilla').textContent);
  const hoy = () => new Date().toISOString().slice(0, 10);

  // Une los datos cargados con la plantilla, para que nunca falte una clave.
  function unir(base, datos) {
    if (Array.isArray(base)) return Array.isArray(datos) ? datos : base;
    if (base && typeof base === 'object') {
      const salida = { ...base };
      if (datos && typeof datos === 'object' && !Array.isArray(datos)) {
        for (const k of Object.keys(datos)) salida[k] = k in base ? unir(base[k], datos[k]) : datos[k];
      }
      return salida;
    }
    return datos === undefined || datos === null ? base : datos;
  }

  // Crea elementos sin usar innerHTML: los datos del proyecto nunca se interpretan como HTML.
  function el(tag, attrs = {}, ...hijos) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') e.className = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (v !== undefined && v !== null) e.setAttribute(k, v);
    }
    for (const h of hijos.flat()) if (h !== null && h !== undefined) e.append(h instanceof Node ? h : String(h));
    return e;
  }

  // Devuelve el ícono pedido: la imagen de ICONOS_ARCHIVO si tiene una, o si no el dibujo SVG de ICONOS.
  // Los íconos son SVG fijos escritos en este archivo (nunca datos del usuario).
  // Cada copia recibe ids propios para sus degradados, así ninguna depende de otra oculta.
  let copiasIcono = 0;
  // En el tema Vista se usan los dibujos de ICONOS_VISTA; en XP y clásico, los de ICONOS.
  function icono(nombre) {
    const s = el('span', { 'aria-hidden': 'true', style: 'display:contents', 'data-icono': nombre });
    llenarIcono(s);
    return s;
  }
  function llenarIcono(s) {
    const nombre = s.dataset.icono;
    const pixel = temaActual === 'retro' || esHoja(); // la Galería usa los mismos íconos pixel que Retro
    const archivo = (temaActual === 'vista' ? ICONOS_ARCHIVO_VISTA : pixel ? ICONOS_ARCHIVO_RETRO : ICONOS_ARCHIVO)[nombre];
    if (archivo && !s.dataset.fallo) { // imagen propia en la carpeta iconos/
      // si la imagen no existe o no carga, se vuelve al dibujo SVG
      s.replaceChildren(el('img', { class: 'ico', src: archivo, alt: '', onerror: () => { s.dataset.fallo = '1'; llenarIcono(s); } }));
      return;
    }
    const n = ++copiasIcono;
    const fuente = (temaActual === 'vista' && ICONOS_VISTA[nombre]) || (pixel && ICONOS_RETRO[nombre]) || ICONOS[nombre] || '';
    s.innerHTML = fuente.replace(/id="([^"]+)"/g, `id="$1-${n}"`).replace(/url\(#([^)]+)\)/g, `url(#$1-${n})`);
  }
  function repintarIconos() { document.querySelectorAll('[data-icono]').forEach(llenarIcono); }

  function siguienteId(lista, prefijo, digitos = 2) {
    const n = lista.reduce((m, x) => {
      const r = String(x.id || '').match(new RegExp('^' + prefijo + '(\\d+)$'));
      return r ? Math.max(m, +r[1]) : m;
    }, 0);
    return prefijo + String(n + 1).padStart(digitos, '0');
  }

  // ---------- Guardado en el navegador (IndexedDB) ----------
  function abrirBD() {
    return new Promise((ok, mal) => {
      const r = indexedDB.open('ti3062-16', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('estado');
      r.onsuccess = () => ok(r.result);
      r.onerror = () => mal(r.error);
    });
  }
  async function leerLocal(clave = 'proyecto') {
    const bd = await abrirBD();
    return new Promise((ok, mal) => {
      const r = bd.transaction('estado').objectStore('estado').get(clave);
      r.onsuccess = () => ok(r.result);
      r.onerror = () => mal(r.error);
    });
  }
  async function guardarLocal(valor, clave = 'proyecto') {
    const bd = await abrirBD();
    return new Promise((ok, mal) => {
      const tx = bd.transaction('estado', 'readwrite');
      tx.objectStore('estado').put(valor, clave);
      tx.oncomplete = () => ok();
      tx.onerror = () => mal(tx.error);
    });
  }

  let temporizador;
  function cambiado() {
    estado('Guardando…');
    clearTimeout(temporizador);
    temporizador = setTimeout(async () => {
      S.proyecto.actualizado = hoy();
      S.marca = new Date().toISOString(); // momento exacto del último cambio
      try { await guardarLocal(S); estado('Guardado'); }
      catch (e) { estado('No se pudo guardar'); console.error(e); }
      ['resumen', 'documento'].forEach(refrescar); // vistas calculadas
      refrescarGaleria();
    }, 400);
  }
  function estado(t) { document.getElementById('estado').textContent = t; }

  // ---------- Exportar / importar ----------
  function exportar() {
    const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
    const a = el('a', { href: URL.createObjectURL(blob), download: NOMBRE_EXPORT });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  async function importar(archivo) {
    try {
      const datos = JSON.parse(await archivo.text());
      if (!datos || typeof datos !== 'object' || !datos.proyecto) throw new Error('no es un archivo de proyecto');
      if (!confirm('Esto reemplaza todo lo guardado en este navegador por el archivo importado. ¿Continuar?')) return;
      S = unir(plantilla(), datos);
      await guardarLocal(S);
      estado('Proyecto importado');
      Object.keys(ventanas).forEach(refrescar);
      refrescarGaleria();
      actualizarUsuario();
    } catch (e) { alert('No se pudo importar: ' + e.message); }
  }

  // Reemplaza lo guardado en este navegador por data/proyecto-16.json del repositorio publicado.
  async function cargarRepositorio() {
    cerrarMenu();
    if (!confirm('Esto reemplaza lo guardado en este navegador por los datos del repositorio. ¿Continuar?')) return;
    try {
      const r = await fetch(URL_DATOS, { cache: 'no-store' });
      if (!r.ok) throw new Error('respuesta ' + r.status);
      S = unir(plantilla(), await r.json());
      await guardarLocal(S);
      estado('Cargado del repositorio');
      Object.keys(ventanas).forEach(refrescar);
      refrescarGaleria();
      actualizarUsuario();
    } catch (e) { alert('No se pudieron cargar los datos del repositorio: ' + e.message); }
  }

  // ---------- Editores ----------
  let moduloEnRender = null; // módulo que se está dibujando (para refrescar su ventana)

  function campoTexto(obj, clave, etiqueta, largo = false) {
    const opts = { oninput: e => { obj[clave] = e.target.value; cambiado(); if (largo) ajustar(e.target); } };
    const input = largo ? el('textarea', { rows: 4, ...opts }) : el('input', { type: 'text', ...opts });
    input.value = obj[clave] ?? '';
    return el('div', { class: 'campo' }, el('label', {}, etiqueta), input);
  }

  // Lista editable como texto: una línea por elemento.
  function campoLista(obj, clave, etiqueta) {
    const t = el('textarea', { rows: 3, placeholder: 'Una por línea', oninput: e => {
      obj[clave] = e.target.value.split('\n').map(s => s.trim()).filter(Boolean); cambiado(); ajustar(e.target);
    } });
    t.value = (obj[clave] || []).join('\n');
    return el('div', { class: 'campo' }, el('label', {}, etiqueta), t);
  }

  function reducirImagen(archivo) {
    return new Promise((ok, mal) => {
      const img = new Image();
      img.onload = () => {
        const max = 1280, f = Math.min(1, max / Math.max(img.width, img.height));
        const c = el('canvas'); c.width = Math.round(img.width * f); c.height = Math.round(img.height * f);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(img.src);
        ok(c.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => mal(new Error('imagen no válida'));
      img.src = URL.createObjectURL(archivo);
    });
  }

  function celda(fila, col) {
    const mod = moduloEnRender;
    const guardar = v => { fila[col.k] = v; cambiado(); };
    const valor = fila[col.k] ?? '';
    if (col.t === 'sel') {
      const opciones = typeof col.o === 'function' ? col.o() : col.o;
      const s = el('select', { onchange: e => guardar(e.target.value) },
        el('option', { value: '' }, '—'), opciones.map(o => el('option', { value: o }, o)));
      s.value = valor;
      return s;
    }
    if (col.t === 'area') {
      const t = el('textarea', { rows: 1, oninput: e => { guardar(e.target.value); ajustar(e.target); } });
      t.value = valor; return t;
    }
    if (col.t === 'img') {
      const caja = el('div');
      if (valor) { const im = el('img', { class: 'miniatura', alt: 'Evidencia' }); im.src = valor; caja.append(im); }
      caja.append(el('input', { type: 'file', accept: 'image/*', onchange: async e => {
        const f = e.target.files[0]; if (!f) return;
        try { guardar(await reducirImagen(f)); refrescar(mod); } catch (err) { alert(err.message); }
      } }));
      return caja;
    }
    const tipo = col.t === 'date' ? 'date' : col.t === 'num' ? 'number' : 'text';
    const i = el('input', { type: tipo, oninput: e => guardar(col.t === 'num' ? (e.target.value === '' ? '' : +e.target.value) : e.target.value) });
    i.value = valor;
    return i;
  }

  // Tabla editable sobre un arreglo del estado. cols: {k, l, t, o, w}
  function tabla(lista, cols, nueva, etiquetaAgregar = 'Agregar fila') {
    const mod = moduloEnRender;
    const cuerpo = lista.map((fila, i) => el('tr', {},
      cols.map(c => {
        const ancho = c.w || (c.t === 'sel' ? 150 : c.t === 'date' ? 150 : 0);
        const estilo = !ancho ? {} : c.t === 'area' ? { style: 'min-width:' + ancho + 'px' } : { style: 'width:' + ancho + 'px;min-width:' + ancho + 'px' };
        return el('td', estilo, celda(fila, c));
      }),
      el('td', { class: 'acciones' }, el('button', { type: 'button', class: 'boton peligro', title: 'Eliminar fila', onclick: () => {
        if (confirm('¿Eliminar esta fila?')) { lista.splice(i, 1); cambiado(); refrescar(mod); }
      } }, '×'))));
    return el('div', {},
      el('div', { class: 'tabla' }, el('table', {},
        el('thead', {}, el('tr', {}, cols.map(c => el('th', {}, c.l)), el('th'))),
        el('tbody', {}, cuerpo))),
      el('button', { type: 'button', class: 'boton agregar', onclick: () => { lista.push(nueva()); cambiado(); refrescar(mod); } }, '+ ' + etiquetaAgregar));
  }

  // ---------- Módulos ----------
  const roles = () => S.roles;

  function vistaProyecto() {
    const p = S.proyecto;
    return [
      el('div', { class: 'rejilla' },
        campoTexto(p, 'estudiante', 'Estudiante'),
        campoTexto(p, 'nn', 'Número de lista'),
        campoTexto(p, 'carrera', 'Carrera'),
        campoTexto(p, 'asignatura', 'Asignatura'),
        campoTexto(p, 'docente', 'Docente'),
        campoTexto(p, 'sede', 'Sede'),
        campoTexto(p, 'urlSistema', 'URL del sistema'),
        campoTexto(p, 'urlRepositorio', 'URL del repositorio')),
      campoTexto(p, 'evaluacion', 'Evaluación'),
      el('p', { class: 'ayuda' }, 'Estos datos forman la portada del informe. Última actualización: ' + (p.actualizado || '—'))
    ];
  }

  function vistaResumen() {
    const t = S.tareas, hechas = t.filter(x => x.estado === 'Hecho').length;
    const avance = t.length ? Math.round(hechas / t.length * 100) : 0;
    const ctrlImpl = S.controles.filter(c => c.estado === 'Implementado' || c.estado === 'Verificado').length;
    const aprob = S.pruebas.filter(p => p.resultado === 'Aprobada').length;
    const fall = S.pruebas.filter(p => p.resultado === 'Fallida').length;
    const kpi = (titulo, valor, extra) => el('div', { class: 'kpi' }, el('span', {}, titulo), el('b', {}, valor), extra || null);
    const porEstado = OPCIONES.estadosTarea.map(e => el('tr', {}, el('td', {}, e), el('td', {}, t.filter(x => x.estado === e).length)));
    const porRol = S.roles.map(r => el('tr', {}, el('td', {}, r), el('td', {}, t.filter(x => x.rol === r).length),
      el('td', {}, t.filter(x => x.rol === r && x.estado === 'Hecho').length)));
    return [
      el('div', { class: 'kpis' },
        kpi('Avance del proyecto', avance + '%', el('div', { class: 'progreso' }, el('i', { style: 'width:' + avance + '%' }))),
        kpi('Tareas hechas', hechas + ' / ' + t.length),
        kpi('Controles implementados', ctrlImpl + ' / ' + S.controles.length),
        kpi('Pruebas aprobadas / fallidas', aprob + ' / ' + fall),
        kpi('Riesgos residuales', S.riesgos.length)),
      el('div', { class: 'rejilla' },
        el('div', {}, el('h3', {}, 'Tareas por estado'), el('div', { class: 'tabla' }, el('table', {}, el('thead', {}, el('tr', {}, el('th', {}, 'Estado'), el('th', {}, 'Tareas'))), el('tbody', {}, porEstado)))),
        el('div', {}, el('h3', {}, 'Tareas por rol'), el('div', { class: 'tabla' }, el('table', {}, el('thead', {}, el('tr', {}, el('th', {}, 'Rol'), el('th', {}, 'Tareas'), el('th', {}, 'Hechas'))), el('tbody', {}, porRol)))))
    ];
  }

  function vistaPlanificacion() {
    return [
      el('h3', {}, 'Hitos'),
      tabla(S.hitos, [
        { k: 'id', l: 'ID', w: 60 }, { k: 'nombre', l: 'Hito', w: 220 }, { k: 'fecha', l: 'Fecha', t: 'date' }
      ], () => ({ id: siguienteId(S.hitos, 'H', 1), nombre: '', fecha: '' }), 'Agregar hito'),
      el('h3', {}, 'Tareas'),
      tabla(S.tareas, [
        { k: 'id', l: 'ID', w: 60 },
        { k: 'hito', l: 'Hito', t: 'sel', o: () => S.hitos.map(h => h.id) },
        { k: 'nombre', l: 'Tarea', t: 'area', w: 220 },
        { k: 'rol', l: 'Rol', t: 'sel', o: roles },
        { k: 'responsable', l: 'Responsable', t: 'area', w: 150 },
        { k: 'inicio', l: 'Inicio', t: 'date' },
        { k: 'termino', l: 'Término', t: 'date' },
        { k: 'dependeDe', l: 'Depende de', w: 80 },
        { k: 'estado', l: 'Estado', t: 'sel', o: OPCIONES.estadosTarea }
      ], () => ({ id: siguienteId(S.tareas, 'T'), hito: '', nombre: '', rol: '', responsable: S.proyecto.estudiante, inicio: '', termino: '', dependeDe: '', estado: 'Pendiente' }), 'Agregar tarea')
    ];
  }

  function vistaProblematica() {
    const p = S.problematica;
    return [
      el('h3', {}, 'Contexto'),
      campoTexto(S.proyecto, 'tematica', 'Temática de la aplicación del caso'),
      campoTexto(p, 'contexto', 'Descripción del contexto', true),
      el('h3', {}, 'Actores y procesos'),
      el('div', { class: 'rejilla dos' }, campoLista(p, 'actores', 'Actores'), campoLista(p, 'procesos', 'Procesos afectados')),
      el('h3', {}, 'Necesidades y características'),
      el('div', { class: 'rejilla dos' }, campoLista(p, 'necesidades', 'Necesidades críticas'), campoLista(p, 'caracteristicas', 'Características clave (3 a 5)')),
      el('h3', {}, 'Dependencias y limitaciones'),
      el('div', { class: 'rejilla dos' }, campoLista(p, 'dependencias', 'Dependencias'), campoLista(p, 'limitaciones', 'Limitaciones')),
      el('h3', {}, 'Requerimientos'),
      tabla(S.requerimientos, [
        { k: 'id', l: 'ID', w: 90 },
        { k: 'tipo', l: 'Tipo', t: 'sel', o: OPCIONES.tiposReq, w: 160 },
        { k: 'descripcion', l: 'Descripción', t: 'area', w: 320 },
        { k: 'prioridad', l: 'Prioridad', t: 'sel', o: OPCIONES.prioridades, w: 120 }
      ], () => ({ id: siguienteId(S.requerimientos, 'RF-'), tipo: 'Funcional', descripcion: '', prioridad: '' }), 'Agregar requerimiento'),
      el('p', { class: 'ayuda', style: 'margin-top:8px' }, 'Usa RF-XX para funcionales y RNF-XX para no funcionales; puedes editar el ID.')
    ];
  }

  function vistaCloud() {
    const s = S.seleccion;
    return [
      el('h3', {}, 'Alternativas evaluadas'),
      tabla(S.alternativas, [
        { k: 'proveedor', l: 'Proveedor', w: 100 },
        { k: 'servicio', l: 'Servicio equivalente', t: 'area', w: 160 },
        { k: 'seguridad', l: 'Seguridad', t: 'area', w: 180 },
        { k: 'disponibilidad', l: 'Disponibilidad', t: 'area', w: 160 },
        { k: 'costoMensualUSD', l: 'USD/mes', t: 'num', w: 80 },
        { k: 'fuenteCosto', l: 'Fuente del costo', w: 160 },
        { k: 'beneficios', l: 'Beneficios', t: 'area', w: 180 },
        { k: 'limitaciones', l: 'Limitaciones', t: 'area', w: 180 },
        { k: 'riesgos', l: 'Riesgos', t: 'area', w: 180 }
      ], () => ({ proveedor: '', servicio: '', seguridad: '', disponibilidad: '', costoMensualUSD: '', fuenteCosto: '', beneficios: '', limitaciones: '', riesgos: '' }), 'Agregar alternativa'),
      el('h3', {}, 'Selección'),
      campoTexto(s, 'proveedor', 'Proveedor seleccionado'),
      campoTexto(s, 'justificacion', 'Justificación (contra RF/RNF y Gobierno TI)', true),
      campoLista(s, 'requerimientos', 'Requerimientos que cubre (IDs)')
    ];
  }

  function vistaNist() {
    return [
      el('h3', {}, 'Componentes con control de acceso'),
      tabla(S.componentes, [
        { k: 'nombre', l: 'Componente', t: 'area', w: 190 },
        { k: 'tipo', l: 'Tipo', t: 'sel', o: OPCIONES.tiposComponente },
        { k: 'controlAcceso', l: 'Cómo se controla el acceso', t: 'area', w: 260 },
        { k: 'controles', l: 'Controles NIST', t: 'area', w: 140 }
      ], () => ({ nombre: '', tipo: '', controlAcceso: '', controles: '' }), 'Agregar componente'),
      el('h3', {}, 'Controles NIST SP 800-53 Rev. 5'),
      tabla(S.controles, [
        { k: 'codigo', l: 'Código', w: 80 },
        { k: 'nombre', l: 'Nombre', t: 'area', w: 160 },
        { k: 'riesgo', l: 'Riesgo mitigado', t: 'area', w: 200 },
        { k: 'punto', l: 'Punto de aplicación', t: 'area', w: 170 },
        { k: 'capa', l: 'Capa', t: 'sel', o: OPCIONES.capas },
        { k: 'requerimiento', l: 'Req.', t: 'area', w: 110 },
        { k: 'estado', l: 'Estado', t: 'sel', o: OPCIONES.estadosControl }
      ], () => ({ codigo: '', nombre: '', riesgo: '', punto: '', capa: '', requerimiento: '', estado: 'Planificado' }), 'Agregar control')
    ];
  }

  function vistaImplementacion() {
    const inf = S.infraestructura;
    return [
      el('h3', {}, 'Topología'),
      el('div', { class: 'rejilla' },
        campoTexto(inf, 'region', 'Región'),
        campoTexto(inf, 'zonaDisponibilidad', 'Zona de disponibilidad'),
        campoTexto(inf.vpc, 'nombre', 'VPC'),
        campoTexto(inf.vpc, 'cidr', 'CIDR de la VPC')),
      campoTexto(inf, 'justificacionZona', 'Justificación de la zona', true),
      el('h3', {}, 'Subredes'),
      tabla(inf.subredes, [
        { k: 'nombre', l: 'Nombre', w: 150 }, { k: 'cidr', l: 'CIDR', w: 110 },
        { k: 'tipo', l: 'Tipo', t: 'sel', o: ['Pública', 'Privada'] }, { k: 'rutas', l: 'Rutas', w: 200 }
      ], () => ({ nombre: '', cidr: '', tipo: '', rutas: '' }), 'Agregar subred'),
      el('h3', {}, 'Instancias'),
      tabla(inf.instancias, [
        { k: 'nombre', l: 'Nombre', w: 90 }, { k: 'subred', l: 'Subred', w: 150 },
        { k: 'ipPrivada', l: 'IP privada', w: 110 }, { k: 'funcion', l: 'Función', w: 160 }
      ], () => ({ nombre: '', subred: '', ipPrivada: '', funcion: '' }), 'Agregar instancia'),
      el('h3', {}, 'Security Groups'),
      tabla(inf.securityGroups, [
        { k: 'grupo', l: 'Grupo', w: 100 }, { k: 'puerto', l: 'Puerto', w: 70 },
        { k: 'origen', l: 'Origen', w: 160 }, { k: 'motivo', l: 'Motivo', w: 200 }
      ], () => ({ grupo: '', puerto: '', origen: '', motivo: '' }), 'Agregar regla'),
      el('h3', {}, 'Evidencias'),
      el('p', { class: 'ayuda' }, 'No subas llaves privadas, secretos o códigos QR de MFA ni códigos de emergencia. Puedes ocultar parte de las IP públicas.'),
      tabla(S.evidencias, [
        { k: 'id', l: 'ID', w: 60 }, { k: 'titulo', l: 'Título', t: 'area', w: 180 },
        { k: 'descripcion', l: 'Descripción', t: 'area', w: 240 },
        { k: 'referencia', l: 'Tarea o control', t: 'area', w: 130 },
        { k: 'imagen', l: 'Captura', t: 'img', w: 150 }
      ], () => ({ id: siguienteId(S.evidencias, 'E'), titulo: '', descripcion: '', referencia: '', imagen: '' }), 'Agregar evidencia'),
      el('h3', {}, 'Bitácora de implementación'),
      tabla(S.bitacora, [
        { k: 'fecha', l: 'Fecha', t: 'date' },
        { k: 'configuracion', l: 'Configuración', t: 'area', w: 200 },
        { k: 'responsable', l: 'Responsable', t: 'sel', o: roles },
        { k: 'comando', l: 'Comando o archivo', t: 'area', w: 220 },
        { k: 'justificacion', l: 'Justificación', t: 'area', w: 200 },
        { k: 'tarea', l: 'Tarea', w: 60 }, { k: 'control', l: 'Control', w: 80 },
        { k: 'evidencia', l: 'Evidencia', w: 70 }
      ], () => ({ fecha: hoy(), configuracion: '', responsable: '', comando: '', justificacion: '', tarea: '', control: '', evidencia: '' }), 'Agregar registro')
    ];
  }

  function vistaValidacion() {
    return [
      el('h3', {}, 'Pruebas'),
      tabla(S.pruebas, [
        { k: 'id', l: 'ID', w: 50 }, { k: 'objetivo', l: 'Objetivo', t: 'area', w: 200 },
        { k: 'comando', l: 'Comando', t: 'area', w: 200 }, { k: 'esperado', l: 'Esperado', t: 'area', w: 150 },
        { k: 'obtenido', l: 'Obtenido', t: 'area', w: 150 },
        { k: 'resultado', l: 'Resultado', t: 'sel', o: OPCIONES.resultados },
        { k: 'evidencia', l: 'Evidencia', w: 70 }, { k: 'control', l: 'Control', w: 80 }
      ], () => ({ id: siguienteId(S.pruebas, 'P', 1), objetivo: '', comando: '', esperado: '', obtenido: '', resultado: 'Pendiente', evidencia: '', control: '' }), 'Agregar prueba'),
      el('h3', {}, 'Hallazgos'),
      tabla(S.hallazgos, [
        { k: 'id', l: 'ID', w: 60 }, { k: 'descripcion', l: 'Descripción', t: 'area', w: 220 },
        { k: 'tipo', l: 'Tipo', t: 'sel', o: OPCIONES.tiposHallazgo },
        { k: 'requerimiento', l: 'Req.', w: 70 }, { k: 'control', l: 'Control', w: 80 },
        { k: 'correccion', l: 'Corrección o mejora', t: 'area', w: 200 }
      ], () => ({ id: siguienteId(S.hallazgos, 'HZ-'), descripcion: '', tipo: '', requerimiento: '', control: '', correccion: '' }), 'Agregar hallazgo'),
      el('h3', {}, 'Análisis CIA'),
      tabla(S.cia, [
        { k: 'dimension', l: 'Dimensión', w: 120 }, { k: 'controles', l: 'Controles que la protegen', t: 'area', w: 240 },
        { k: 'verificacion', l: 'Cómo se verificó', t: 'area', w: 240 }
      ], () => ({ dimension: '', controles: '', verificacion: '' }), 'Agregar fila'),
      el('h3', {}, 'Riesgos residuales y mejoras'),
      tabla(S.riesgos, [
        { k: 'id', l: 'ID', w: 60 }, { k: 'descripcion', l: 'Riesgo residual', t: 'area', w: 220 },
        { k: 'impacto', l: 'Impacto', t: 'sel', o: OPCIONES.impactos },
        { k: 'mejora', l: 'Acción de mejora', t: 'area', w: 220 }, { k: 'control', l: 'Control', w: 80 }
      ], () => ({ id: siguienteId(S.riesgos, 'R'), descripcion: '', impacto: '', mejora: '', control: '' }), 'Agregar riesgo'),
      el('h3', {}, 'Coherencia con Gobierno TI'),
      tabla(S.gobierno, [
        { k: 'area', l: 'Área', w: 120 }, { k: 'descripcion', l: 'Cómo se cumple', t: 'area', w: 420 }
      ], () => ({ area: '', descripcion: '' }), 'Agregar área')
    ];
  }

  function vistaDocumento() {
    const filas = [
      ['0', 'Portada', 'Datos del proyecto'], ['1', 'Planificación y gestión', S.tareas.length + ' tareas'],
      ['2', 'Problemática y requerimientos', S.requerimientos.length + ' requerimientos'],
      ['3', 'Alternativas cloud', S.alternativas.length + ' alternativas'],
      ['4', 'Controles NIST', S.controles.length + ' controles'],
      ['5', 'Implementación', S.bitacora.length + ' registros · ' + S.evidencias.length + ' evidencias'],
      ['6', 'Validación', S.pruebas.length + ' pruebas · ' + S.hallazgos.length + ' hallazgos'],
      ['7', 'Evaluación final', S.riesgos.length + ' riesgos residuales']
    ];
    return [
      el('div', { class: 'tabla' }, el('table', {},
        el('thead', {}, el('tr', {}, el('th', {}, 'N°'), el('th', {}, 'Sección'), el('th', {}, 'Contenido registrado'))),
        el('tbody', {}, filas.map(f => el('tr', {}, f.map(x => el('td', {}, x))))))),
      el('p', { class: 'ayuda', style: 'margin-top:14px' }, 'El PDF se arma en tu navegador con los datos actuales (incluidas las capturas de evidencia) y se descarga como informe-ti3062-16.pdf.'),
      el('button', { type: 'button', class: 'boton', onclick: e => generarPDF(e.currentTarget) }, 'Generar PDF')
    ];
  }

  // Genera el informe (secciones 0 a 7) con informe.js; jsPDF se carga recién al usarlo.
  async function generarPDF(boton) {
    if (BLOQUEADO) return mostrarBloqueo('Informe PDF');
    const texto = boton?.textContent;
    if (boton) { boton.disabled = true; boton.textContent = 'Generando…'; }
    try {
      const { generarInforme } = await import('./informe.js');
      const r = await generarInforme(S);
      estado('PDF generado: ' + r.paginas + ' páginas');
    } catch (e) {
      console.error(e);
      estado('No se pudo generar el PDF');
    } finally {
      if (boton) { boton.disabled = false; boton.textContent = texto; }
    }
  }

  const MODULOS = [
    { id: 'proyecto', titulo: 'Mi proyecto', ayuda: 'Datos generales del proyecto y de la portada.', vista: vistaProyecto, ancho: 640, alto: 480 },
    { id: 'resumen', titulo: 'Resumen', ayuda: 'Indicadores calculados automáticamente desde los datos.', vista: vistaResumen, ancho: 760, alto: 520 },
    { id: 'planificacion', titulo: 'Planificación', ayuda: 'Hitos y tareas con rol, fechas, dependencia y estado.', vista: vistaPlanificacion },
    { id: 'problematica', titulo: 'Problemática', ayuda: 'Contexto, actores, procesos, necesidades, características, dependencias, limitaciones y requerimientos.', vista: vistaProblematica },
    { id: 'cloud', titulo: 'Análisis cloud', ayuda: 'Alternativas comparadas y selección justificada.', vista: vistaCloud },
    { id: 'nist', titulo: 'Controles NIST', ayuda: 'Componentes con control de acceso y controles con riesgo, punto, capa y requerimiento.', vista: vistaNist },
    { id: 'implementacion', titulo: 'Implementación', ayuda: 'Topología, Security Groups, evidencias y bitácora por fecha.', vista: vistaImplementacion },
    { id: 'validacion', titulo: 'Validación', ayuda: 'Pruebas, hallazgos, análisis CIA, riesgos residuales, Gobierno TI y mejoras.', vista: vistaValidacion },
    { id: 'documento', titulo: 'Informe PDF', ayuda: 'Genera el informe técnico en PDF desde los datos registrados.', vista: vistaDocumento, ancho: 620, alto: 480 }
  ];
  const modulo = id => MODULOS.find(m => m.id === id);

  // ---------- Ventanas ----------
  const ventanas = {};
  let zSuperior = 10, contadorVentanas = 0;

  function dibujar(id) {
    const v = ventanas[id], m = modulo(id);
    const scroll = v.cuerpo.scrollTop;
    moduloEnRender = id;
    v.cuerpo.replaceChildren(el('h2', {}, m.titulo), el('p', { class: 'ayuda' }, m.ayuda), ...[].concat(m.vista()));
    moduloEnRender = null;
    ajustarTodo(v.cuerpo);
    indiceSecciones(v.cuerpo);
    v.cuerpo.scrollTop = scroll;
  }

  // Accesos rápidos a cada sección de la ventana (si tiene dos o más subtítulos).
  function indiceSecciones(cuerpo) {
    const titulos = [...cuerpo.querySelectorAll('h3')];
    if (titulos.length < 2) return;
    const ir = t => cuerpo.scrollTo({ top: t.offsetTop - 10, behavior: 'smooth' });
    const barra = el('nav', { class: 'indice', 'aria-label': 'Secciones' },
      titulos.map(t => el('button', { type: 'button', class: 'boton', onclick: () => ir(t) }, '▸ ' + t.textContent)));
    cuerpo.querySelector('.ayuda').after(barra);
  }
  function refrescar(id) { if (id && ventanas[id]) dibujar(id); }

  // Los cuadros de texto crecen según su contenido, sin cortarlo.
  function ajustar(t) { t.style.height = 'auto'; t.style.height = (t.scrollHeight + 2) + 'px'; }
  function ajustarTodo(raiz) { raiz.querySelectorAll('textarea').forEach(ajustar); }
  const observadorAncho = new ResizeObserver(entradas => entradas.forEach(e => ajustarTodo(e.target)));

  function enfocar(id) {
    for (const [k, v] of Object.entries(ventanas)) {
      const activa = k === id;
      v.el.classList.toggle('inactiva', !activa);
      v.tarea.classList.toggle('activa', activa && !v.el.hidden);
    }
    if (ventanas[id]) ventanas[id].el.style.zIndex = ++zSuperior;
  }

  function abrir(id) {
    const m = modulo(id); if (!m) return;
    if (BLOQUEADO) { cerrarMenu(); mostrarBloqueo(m.titulo); return; }
    cerrarMenu();
    if (esHoja()) Object.keys(ventanas).forEach(k => { if (k !== id) minimizar(k); }); // un módulo a la vez
    if (ventanas[id]) { ventanas[id].el.hidden = false; enfocar(id); return; }
    const n = contadorVentanas++ % 7;
    const ancho = Math.min(m.ancho || 900, innerWidth - 120), alto = Math.min(m.alto || 600, innerHeight - 90);
    const cuerpo = el('div', { class: 'cuerpo' });
    const win = el('section', { class: 'ventana', role: 'dialog', 'aria-label': m.titulo,
      style: `left:${100 + n * 28}px;top:${14 + n * 26}px;width:${ancho}px;height:${alto}px`,
      onpointerdown: () => enfocar(id) },
      el('div', { class: 'titulo' }, icono(id), el('span', { class: 't' }, m.titulo + ' — TI3062-16'),
        el('div', { class: 'botones' },
          el('button', { type: 'button', title: 'Minimizar', 'aria-label': 'Minimizar', onclick: e => { e.stopPropagation(); minimizar(id); } }, '–'),
          el('button', { type: 'button', title: 'Maximizar', 'aria-label': 'Maximizar', onclick: e => { e.stopPropagation(); win.classList.toggle('max'); } }, '□'),
          el('button', { type: 'button', class: 'cerrar', title: 'Cerrar', 'aria-label': 'Cerrar', onclick: e => { e.stopPropagation(); cerrar(id); } }, '✕'))),
      barraMenus(id, () => win), cuerpo);
    const tarea = el('button', { type: 'button', class: 'tarea', title: m.titulo, onclick: () => {
      const v = ventanas[id];
      if (v.el.hidden) { v.el.hidden = false; enfocar(id); }
      else if (v.tarea.classList.contains('activa')) minimizar(id);
      else enfocar(id);
    } }, icono(id), el('span', {}, m.titulo));
    ventanas[id] = { el: win, cuerpo, tarea };
    document.body.append(win);
    document.getElementById('tareas').append(tarea);
    const subir = el('button', { type: 'button', class: 'boton subir', title: 'Volver arriba', 'aria-label': 'Volver arriba', hidden: '',
      onclick: () => cuerpo.scrollTo({ top: 0, behavior: 'smooth' }) }, '▲');
    win.append(subir);
    cuerpo.addEventListener('scroll', () => { subir.hidden = cuerpo.scrollTop < 250; });
    arrastrable(win, win.querySelector('.titulo'));
    observadorAncho.observe(cuerpo);
    dibujar(id);
    enfocar(id);
  }
  // Barra de menús de cada ventana: solo "Ver" (exportar e importar siguen en el menú de la habitación)
  function barraMenus(id, ventana) {
    const m = modulo(id);
    const item = (texto, accion) => el('button', { type: 'button', onclick: e => { e.stopPropagation(); cerrarMenusVentana(); accion(); } }, texto);
    const menu = (letra, resto, items) => {
      const caja = el('div', {}, el('button', { type: 'button', onclick: e => {
        e.stopPropagation(); const abierto = caja.classList.contains('abierto'); cerrarMenusVentana(); if (!abierto) caja.classList.add('abierto');
      } }, el('u', {}, letra), resto), el('div', { class: 'desplegable' }, items));
      return caja;
    };
    return el('div', { class: 'menubar' },
      menu('V', 'er', [item('Actualizar', () => refrescar(id)), item('Ir al inicio de la hoja', () => ventana().querySelector('.cuerpo')?.scrollTo({ top: 0, behavior: 'smooth' })),
        el('hr'), item('Volver a la habitación', () => cerrar(id))]));
  }
  function cerrarMenusVentana() { document.querySelectorAll('.menubar .abierto').forEach(x => x.classList.remove('abierto')); }

  // ---------- Modo oscuro (funciona con ambos temas) ----------
  function aplicarOscuro(activo) {
    document.body.classList.toggle('oscuro', !!activo);
    document.getElementById('miOscuro').textContent = activo ? 'Modo claro' : 'Modo oscuro';
  }
  async function alternarOscuro() {
    cerrarMenu();
    const activo = !document.body.classList.contains('oscuro');
    aplicarOscuro(activo);
    try { await guardarLocal(activo, 'oscuro'); } catch (e) { /* sin guardado */ }
    renovarMenus();
  }
  function renovarMenus() {
    for (const [id, v] of Object.entries(ventanas)) v.el.querySelector('.menubar').replaceWith(barraMenus(id, () => v.el));
  }

  // ---------- Tema visual: Vista (predeterminado), XP o clásico ----------
  // el sistema queda solo con la Habitación 3D (los otros temas se retiraron del selector)
  const TEMAS = [['habitacion', 'Habitación 3D']];
  let temaActual = 'habitacion';
  function aplicarTema(tema) {
    if (!TEMAS.some(t => t[0] === tema)) tema = 'habitacion';
    temaActual = tema;
    document.body.classList.toggle('clasico', tema === 'clasico');
    document.body.classList.toggle('vista', tema === 'vista');
    document.body.classList.toggle('retro', tema === 'retro');
    document.body.classList.toggle('galeria', tema === 'galeria' || tema === 'habitacion'); // la habitación usa las hojas de la galería
    document.body.classList.toggle('habitacion', tema === 'habitacion');
    if (tema === 'habitacion') iniciarSala(); else sala.motor?.activar(false);
    document.getElementById('miTemas').replaceChildren(); // ya no hay selector de temas
    repintarIconos();
  }
  async function elegirTema(tema) {
    cerrarMenu();
    aplicarTema(tema);
    try { await guardarLocal(tema, 'tema'); await guardarLocal(true, 'tema5'); } catch (e) { /* sin guardado */ }
    renovarMenus();
  }

  function minimizar(id) { const v = ventanas[id]; v.el.hidden = true; v.tarea.classList.remove('activa'); }
  function cerrar(id) { const v = ventanas[id]; v.el.remove(); v.tarea.remove(); delete ventanas[id]; }

  function arrastrable(win, barra) {
    let x0, y0, l0, t0, activo = false;
    barra.addEventListener('dblclick', e => { if (!e.target.closest('button')) win.classList.toggle('max'); });
    barra.addEventListener('pointerdown', e => {
      if (e.target.closest('button') || win.classList.contains('max') || innerWidth <= 760 || esHoja()) return;
      activo = true; x0 = e.clientX; y0 = e.clientY; l0 = win.offsetLeft; t0 = win.offsetTop;
      barra.setPointerCapture(e.pointerId);
    });
    barra.addEventListener('pointermove', e => {
      if (!activo) return;
      const l = Math.min(Math.max(l0 + e.clientX - x0, 60 - win.offsetWidth), innerWidth - 60);
      const t = Math.min(Math.max(t0 + e.clientY - y0, 0), innerHeight - 80);
      win.style.left = l + 'px'; win.style.top = t + 'px';
    });
    barra.addEventListener('pointerup', () => { activo = false; });
  }


  // =====================================================================================
  // ---------- Tema Galería: paisajes pixel art, carrusel 3D de módulos y línea de tiempo ----------
  // =====================================================================================

  // Generador de paisajes pixel art: se dibuja en baja resolución y el navegador lo agranda sin suavizar.
  // Cada módulo tiene su propia escena (hora del día y paleta); se dibujan una sola vez al cargar.
  const ESCENAS = {
    atardecer:   { cielo: ['#6d84d4', '#8c8ee0', '#b58ad6', '#e48aa0'], sol: null, nubes: ['#ffd08a', '#f58c55', '#d8583f'], nube: { x: .55, y: .42, ancho: .55, alto: .42 }, lejos: '#8a74b4', medio: '#4f4a80', arboles: ['#1e3428', '#2f5432', '#5f8238', '#c9a23c'], suelo: ['#3e5a24', '#5a7428'], estrellas: true },
    amanecer:    { cielo: ['#6c5fae', '#a87ab8', '#e89ab0', '#f6c29a'], sol: { x: .3, y: .62, r: .09, c: '#fff1c4' }, nubes: ['#ffe2d2', '#f2a8a8', '#c47a98'], nube: { x: .7, y: .3, ancho: .35, alto: .2 }, lejos: '#a888c0', medio: '#6a5a8a', arboles: ['#262040', '#383656', '#55557a', '#7a6a9a'], suelo: ['#3a3456', '#4a4466'] },
    manana:      { cielo: ['#4a8ee2', '#6eaaee', '#a6d2f6', '#dff2ff'], sol: { x: .8, y: .2, r: .07, c: '#fff6c0' }, nubes: ['#ffffff', '#dde8f4', '#b2c4da'], nube: { x: .35, y: .32, ancho: .4, alto: .22 }, lejos: '#8ab4dc', medio: '#5e8e78', arboles: ['#173e24', '#2a6632', '#4f913a', '#86b844'], suelo: ['#3e7a2a', '#5a9a34'] },
    tormenta:    { cielo: ['#1f1a32', '#352a52', '#5a3458', '#7a3a46'], sol: null, nubes: ['#8a7aa2', '#5a4a74', '#372b4e'], nube: { x: .5, y: .3, ancho: .85, alto: .38 }, lejos: '#3a2e52', medio: '#272040', arboles: ['#111020', '#1c1c34', '#2c2a48', '#3e3658'], suelo: ['#1c1c2c', '#262638'], rayo: true },
    nublado:     { cielo: ['#3c7fd8', '#62a2ea', '#98c8f4', '#cfe8ff'], sol: { x: .15, y: .2, r: .06, c: '#fffbe0' }, nubes: ['#ffffff', '#e2ecf6', '#b8cbe0'], nube: { x: .62, y: .4, ancho: .7, alto: .45 }, lejos: '#86aed6', medio: '#5a8a8a', arboles: ['#18402a', '#2c6a3a', '#4e9444', '#7cb64a'], suelo: ['#3c7230', '#548c36'] },
    noche:       { cielo: ['#0b1028', '#16224c', '#26386e', '#3a4c88'], sol: { x: .78, y: .22, r: .075, c: '#f4efd2', luna: true }, nubes: ['#4a5a96', '#344278', '#262f5c'], nube: { x: .3, y: .36, ancho: .4, alto: .16 }, lejos: '#28346a', medio: '#1a244c', arboles: ['#080d1a', '#111a30', '#1c2a4a', '#2c3e64'], suelo: ['#101830', '#16203a'], estrellas: true },
    crepusculo:  { cielo: ['#0f3242', '#235e68', '#5e8a7c', '#e8a35e'], sol: { x: .5, y: .74, r: .11, c: '#ffd27a' }, nubes: ['#f2b274', '#c27a5a', '#7a4a4c'], nube: { x: .25, y: .38, ancho: .38, alto: .18 }, lejos: '#3e6266', medio: '#244448', arboles: ['#0c1c1c', '#173432', '#24503f', '#3a6a4e'], suelo: ['#16302a', '#1e3c32'] },
    primavera:   { cielo: ['#6ab6e6', '#94d0ee', '#c4e8f2', '#f0f8e2'], sol: { x: .2, y: .22, r: .07, c: '#fffbd0' }, nubes: ['#ffffff', '#e4f0f2', '#bdd4de'], nube: { x: .65, y: .28, ancho: .42, alto: .2 }, lejos: '#9cc8d8', medio: '#7ab08a', arboles: ['#22501a', '#3c7e26', '#6aae34', '#a8d24a'], suelo: ['#4e9a2e', '#6cb43a'], flores: true },
    dorada:      { cielo: ['#d9824a', '#eba45c', '#f4c878', '#fbe6ac'], sol: { x: .62, y: .6, r: .13, c: '#fff2b8' }, nubes: ['#fff0c8', '#f2c07e', '#d08a50'], nube: { x: .28, y: .3, ancho: .4, alto: .2 }, lejos: '#c98a5a', medio: '#8a5a38', arboles: ['#33240f', '#52391a', '#7c5a24', '#b08a34'], suelo: ['#6a4a1c', '#8a6424'] }
  };
  const ESCENA_MODULO = { proyecto: 'atardecer', resumen: 'amanecer', planificacion: 'manana', problematica: 'tormenta', cloud: 'nublado',
    nist: 'noche', implementacion: 'crepusculo', validacion: 'primavera', documento: 'dorada' };

  function azar(semilla) { // generador pseudoaleatorio reproducible (mulberry32)
    return () => { semilla |= 0; semilla = semilla + 0x6D2B79F5 | 0; let t = Math.imul(semilla ^ semilla >>> 15, 1 | semilla);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
  function paisaje(lienzo, ancho, alto, e, semilla) {
    lienzo.width = ancho; lienzo.height = alto;
    const c = lienzo.getContext('2d'), rnd = azar(semilla);
    const px = (x, y, col) => { c.fillStyle = col; c.fillRect(x, y, 1, 1); };
    const umbral = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
    const horizonte = Math.round(alto * .7);
    // cielo en franjas con trama (dithering ordenado)
    for (let y = 0; y < horizonte; y++) for (let x = 0; x < ancho; x++) {
      const p = y / horizonte * (e.cielo.length - 1), i = Math.min(Math.floor(p), e.cielo.length - 2);
      px(x, y, (p - i) > umbral(x, y) ? e.cielo[i + 1] : e.cielo[i]);
    }
    if (e.estrellas) for (let k = 0; k < ancho * alto / 170; k++) {
      const x = Math.floor(rnd() * ancho), y = Math.floor(rnd() * horizonte * .38);
      px(x, y, rnd() > .8 ? '#ffffff' : 'rgba(255,255,255,.55)');
    }
    if (e.sol) { // sol o luna con halo tramado
      const sx = e.sol.x * ancho, sy = e.sol.y * alto, r = e.sol.r * alto;
      for (let y = Math.floor(sy - r * 2.2); y < sy + r * 2.2; y++) for (let x = Math.floor(sx - r * 2.2); x < sx + r * 2.2; x++) {
        const d = Math.hypot(x - sx, y - sy);
        if (d < r) px(x, y, e.sol.c);
        else if (d < r * 1.6 && umbral(x, y) < .35 && !e.sol.luna) px(x, y, e.sol.c);
      }
      if (e.sol.luna) for (let y = Math.floor(sy - r); y < sy + r; y++) for (let x = Math.floor(sx - r); x < sx + r; x++)
        if (Math.hypot(x - sx - r * .45, y - sy + r * .25) < r * .85 && Math.hypot(x - sx, y - sy) < r) px(x, y, e.cielo[0]);
    }
    if (e.nubes) { // cúmulo hecho de bolas, con luz desde arriba a la izquierda
      const n = e.nube, cx = n.x * ancho, cy = n.y * alto, an = n.ancho * ancho, al = n.alto * alto, bolas = [];
      for (let k = 0; k < 16; k++) {
        const t = rnd(), bx = cx + (t - .5) * an * .85, arco = 1 - Math.pow((t - .5) * 2, 2);
        const r = al * (.22 + .34 * arco * rnd() + .12);
        bolas.push([bx, cy + al * .25 - r * .6 - arco * al * .28 * rnd(), r]);
      }
      const base = cy + al * .38;
      for (let y = Math.floor(cy - al); y < base; y++) for (let x = Math.floor(cx - an * .6); x < cx + an * .6; x++) {
        let mejor = -1;
        for (const [bx, by, r] of bolas) {
          const d = Math.hypot(x - bx, y - by);
          if (d < r) mejor = Math.max(mejor, ((bx - x) * .55 + (by - y) * .85) / r);
        }
        if (mejor < -0.99) continue;
        const v = mejor + (umbral(x, y) - .5) * .35;
        px(x, y, v > .3 ? e.nubes[0] : v > -.15 ? e.nubes[1] : e.nubes[2]);
      }
    }
    if (e.rayo) { let x = Math.floor(ancho * .62), y = Math.floor(alto * .42);
      while (y < horizonte - 4) { px(x, y, '#ffe98a'); px(x + 1, y, '#fff6c8'); y++; if (rnd() > .6) x += rnd() > .5 ? 1 : -1; } }
    // cerros lejanos y cercanos
    const cerro = (col, base, amp, frec, fase) => { for (let x = 0; x < ancho; x++) {
      const h = base - amp * (Math.sin(x * frec + fase) * .6 + Math.sin(x * frec * 2.7 + fase * 3) * .3 + Math.sin(x * frec * 6.1 + fase) * .1);
      for (let y = Math.floor(h); y < alto; y++) px(x, y, col);
    } };
    cerro(e.lejos, horizonte - alto * .08, alto * .1, .045, rnd() * 6);
    cerro(e.medio, horizonte - alto * .01, alto * .06, .07, rnd() * 6);
    // suelo con franjas tramadas
    for (let y = horizonte; y < alto; y++) for (let x = 0; x < ancho; x++) px(x, y, ((y - horizonte) / (alto - horizonte)) > umbral(x, y) ? e.suelo[1] : e.suelo[0]);
    if (e.flores) for (let k = 0; k < ancho / 4; k++) px(Math.floor(rnd() * ancho), horizonte + 2 + Math.floor(rnd() * (alto - horizonte - 3)), rnd() > .5 ? '#ffb0c8' : '#fff4a0');
    // pinos: de atrás hacia adelante, más grandes y oscuros adelante
    const pino = (x0, base, altura, capa) => {
      const [osc, med, cla, luz] = e.arboles, tronco = Math.max(1, Math.round(altura * .06));
      for (let y = 0; y < altura * .12; y++) for (let x = -Math.floor(tronco / 2); x <= Math.floor(tronco / 2); x++) px(x0 + x, base - y, osc);
      for (let y = Math.floor(altura * .1); y < altura; y++) {
        const t = (y - altura * .1) / (altura * .9), escalon = ((altura - y) % 5) / 5;
        const mitad = Math.max(1, Math.round((1 - t) * altura * .32 * (.75 + escalon * .35)));
        for (let x = -mitad; x <= mitad; x++) {
          const lado = x / mitad; let col = lado < -.35 ? cla : lado < .25 ? med : osc;
          if (lado < -.6 && umbral(x0 + x, base - y) < .3 && capa > 0) col = luz;
          px(x0 + x, base - y, col);
        }
      }
    };
    for (let capa = 0; capa < 3; capa++) {
      const cantidad = Math.round(ancho / (capa === 2 ? 14 : 9));
      for (let k = 0; k < cantidad; k++) {
        const x = Math.floor(rnd() * ancho), lejos = 2 - capa;
        if (capa === 2 && Math.abs(x - ancho / 2) < ancho * .22 && rnd() > .25) continue; // deja aire al centro
        pino(x, horizonte + 1 + capa * Math.round(alto * .07) + Math.floor(rnd() * 2), alto * (.16 + capa * .1 + rnd() * .1) * (1 - lejos * .05), capa);
      }
    }
  }

  // Datos que muestra cada tarjeta
  function datoModulo(id) {
    const t = S.tareas, hechas = t.filter(x => x.estado === 'Hecho').length;
    const ctrl = S.controles.filter(c => c.estado === 'Implementado' || c.estado === 'Verificado').length;
    return ({
      proyecto: 'Grupo ' + S.proyecto.nn,
      resumen: (t.length ? Math.round(hechas / t.length * 100) : 0) + '% de avance',
      planificacion: hechas + ' / ' + t.length + ' tareas',
      problematica: S.requerimientos.length + ' requerimientos',
      cloud: S.alternativas.length + ' proveedores',
      nist: ctrl + ' / ' + S.controles.length + ' controles',
      implementacion: S.evidencias.length + ' evidencias',
      validacion: S.pruebas.filter(p => p.resultado === 'Aprobada').length + ' / ' + S.pruebas.length + ' pruebas',
      documento: 'secciones 0–7'
    })[id] || '';
  }

  // ---------- Carrusel 3D ----------
  // Ángulo en grados; la tarjeta i está en i·paso. Animación solo con transform y opacidad (60 fps).
  const carrusel = { angulo: 0, vel: 0, destino: null, arrastre: null, ultimaAccion: -1e9, pausado: false, encima: false, frente: -1, cuadro: 0, tarjetas: [] };
  const movimientoReducido = matchMedia('(prefers-reduced-motion: reduce)');
  const GIRO_AUTO = 7; // grados por segundo
  const paso = () => 360 / MODULOS.length;
  const normal = a => ((a % 360) + 540) % 360 - 180;
  function radio() { const ancho = document.getElementById('gAnillo')?.offsetWidth || 300; return Math.round(ancho / 2 / Math.tan(Math.PI / MODULOS.length) + ancho * .12); }
  function irA(indice, avisar = true) {
    const actual = carrusel.destino ?? carrusel.angulo;
    carrusel.destino = actual - normal(indice * paso() + actual);
    carrusel.vel = 0; carrusel.ultimaAccion = performance.now();
    if (avisar) anunciar(indice);
  }
  function anunciar(i) {
    const m = MODULOS[i];
    document.getElementById('gVivo').textContent = `Módulo ${i + 1} de ${MODULOS.length}: ${m.titulo}`;
  }
  function animarCarrusel(ahora) {
    const c = carrusel, dt = Math.min(.05, (ahora - (c.cuadro || ahora)) / 1000); c.cuadro = ahora;
    if (temaActual === 'galeria' && !document.getElementById('galeria').hidden) {
      const hojaAbierta = Object.values(ventanas).some(v => !v.el.hidden);
      if (c.arrastre) { /* el ángulo lo mueve el puntero */ }
      else if (c.destino !== null) {
        const k = movimientoReducido.matches ? 1 : 1 - Math.pow(.0009, dt);
        c.angulo += (c.destino - c.angulo) * k;
        if (Math.abs(c.destino - c.angulo) < .02) { c.angulo = c.destino; c.destino = null; }
      } else if (Math.abs(c.vel) > 6) {
        c.angulo += c.vel * dt; c.vel *= Math.pow(.06, dt);
      } else if (c.vel !== 0) {
        c.vel = 0; const i = Math.round(-c.angulo / paso()); irA(((i % MODULOS.length) + MODULOS.length) % MODULOS.length, false);
      } else if (!c.pausado && !c.encima && !hojaAbierta && !movimientoReducido.matches && ahora - c.ultimaAccion > 3500) {
        c.angulo -= GIRO_AUTO * dt;
      }
      pintarCarrusel();
    }
    requestAnimationFrame(animarCarrusel);
  }
  function pintarCarrusel() {
    const c = carrusel, r = radio(), n = MODULOS.length;
    document.getElementById('gAnillo').style.transform = `translateZ(${-r}px) rotateY(${c.angulo}deg)`;
    let frente = 0, mejor = 999;
    c.tarjetas.forEach((t, i) => {
      const rel = Math.abs(normal(i * paso() + c.angulo));
      if (rel < mejor) { mejor = rel; frente = i; }
      const cerca = Math.max(0, Math.cos(rel * Math.PI / 180)); // 1 al frente, 0 de costado
      t.style.transform = `rotateY(${i * paso()}deg) translateZ(${r}px)`;
      t.style.setProperty('--sombra', (0.72 * (1 - cerca)).toFixed(3));
      t.style.opacity = rel > 100 ? 0 : 1;
      t.style.visibility = rel > 100 ? 'hidden' : 'visible';
    });
    if (frente !== c.frente) {
      c.frente = frente;
      c.tarjetas.forEach((t, i) => { t.classList.toggle('frente', i === frente); t.tabIndex = i === frente ? 0 : -1; });
      document.querySelectorAll('.g-punto').forEach((p, i) => { p.classList.toggle('on', i === frente); p.setAttribute('aria-current', i === frente ? 'true' : 'false'); });
      const m = MODULOS[frente];
      document.getElementById('gTitular').replaceChildren(el('b', {}, String(frente + 1).padStart(2, '0')), m.titulo);
    }
  }

  function crearGaleria() {
    const raiz = document.getElementById('galeria');
    const anillo = el('div', { class: 'g-anillo', id: 'gAnillo' });
    carrusel.tarjetas = MODULOS.map((m, i) => {
      const lienzo = el('canvas', { 'aria-hidden': 'true' });
      paisaje(lienzo, 100, 75, ESCENAS[ESCENA_MODULO[m.id]] || ESCENAS.manana, 7 + i * 31);
      const t = el('button', { type: 'button', class: 'g-tarjeta', 'data-id': m.id, 'aria-label': `${m.titulo}, módulo ${i + 1} de ${MODULOS.length}. Abrir.`,
        onclick: () => {
          if (carrusel.movido) return;
          if (Math.abs(normal(i * paso() + carrusel.angulo)) < paso() / 2) abrir(m.id); else irA(i);
        },
        onfocus: () => { if (carrusel.frente !== i) irA(i); },
        onkeydown: ev => { if (ev.key === 'ArrowRight') { ev.preventDefault(); irA((i + 1) % MODULOS.length); siguienteFoco((i + 1) % MODULOS.length); }
                           if (ev.key === 'ArrowLeft') { ev.preventDefault(); irA((i - 1 + MODULOS.length) % MODULOS.length); siguienteFoco((i - 1 + MODULOS.length) % MODULOS.length); } } },
        el('div', { class: 'g-arte' }, lienzo, el('span', { class: 'g-num' }, String(i + 1).padStart(2, '0')), el('span', { class: 'g-ico' }, icono(m.id))),
        el('div', { class: 'g-info' }, el('b', {}, m.titulo), el('small', {}, m.ayuda),
          el('div', { class: 'g-pie' }, el('span', { class: 'g-dato' }), el('span', { class: 'g-abrir' }, 'abrir →'))));
      anillo.append(t);
      return t;
    });
    const fondo = el('canvas', { class: 'g-paisaje', 'aria-hidden': 'true' });
    paisaje(fondo, 260, 120, ESCENAS.atardecer, 2026);
    const pausa = el('button', { type: 'button', class: 'g-boton', id: 'gPausa', 'aria-pressed': 'false', onclick: () => {
      carrusel.pausado = !carrusel.pausado; pausa.setAttribute('aria-pressed', String(carrusel.pausado));
      pausa.textContent = carrusel.pausado ? '▶ girar' : '❚❚ pausar';
    } }, '❚❚ pausar');
    const escena = el('div', { class: 'g-escena', id: 'gEscena', role: 'region', 'aria-roledescription': 'carrusel', 'aria-label': 'Módulos del proyecto' },
      fondo, el('div', { class: 'g-titular', id: 'gTitular' }), anillo,
      el('div', { class: 'g-controles' },
        el('button', { type: 'button', class: 'g-boton', 'aria-label': 'Módulo anterior', onclick: () => irA((carrusel.frente - 1 + MODULOS.length) % MODULOS.length) }, '←'),
        el('div', { class: 'g-puntos', role: 'group', 'aria-label': 'Elegir módulo' },
          MODULOS.map((m, i) => el('button', { type: 'button', class: 'g-punto', 'aria-label': m.titulo, onclick: () => irA(i) }))),
        el('button', { type: 'button', class: 'g-boton', 'aria-label': 'Módulo siguiente', onclick: () => irA((carrusel.frente + 1) % MODULOS.length) }, '→'),
        pausa),
      el('p', { class: 'g-vh', id: 'gVivo', 'aria-live': 'polite' }));
    // arrastrar con el mouse o el dedo, con inercia
    escena.addEventListener('pointerdown', ev => {
      if (ev.target.closest('.g-controles') || ev.button > 0) return;
      carrusel.arrastre = { x: ev.clientX, a: carrusel.angulo, t: performance.now(), ultX: ev.clientX };
      carrusel.movido = false; carrusel.destino = null; carrusel.vel = 0;
    });
    addEventListener('pointermove', ev => {
      const d = carrusel.arrastre; if (!d) return;
      const dx = ev.clientX - d.x;
      if (Math.abs(dx) > 6 && !carrusel.movido) { carrusel.movido = true; escena.classList.add('arrastrando'); }
      if (!carrusel.movido) return;
      const ahora = performance.now(), dt = Math.max(1, ahora - d.t);
      carrusel.vel = (ev.clientX - d.ultX) * .22 / dt * 1000;
      d.t = ahora; d.ultX = ev.clientX;
      carrusel.angulo = d.a + dx * .22;
    });
    addEventListener('pointerup', () => {
      if (!carrusel.arrastre) return;
      carrusel.arrastre = null; escena.classList.remove('arrastrando'); carrusel.ultimaAccion = performance.now();
      if (carrusel.movido) { if (Math.abs(carrusel.vel) <= 6) carrusel.vel = carrusel.vel || .1; setTimeout(() => { carrusel.movido = false; }, 0); }
    });
    escena.addEventListener('pointerenter', ev => { if (ev.pointerType === 'mouse') carrusel.encima = true; });
    escena.addEventListener('pointerleave', () => { carrusel.encima = false; carrusel.ultimaAccion = performance.now(); });
    escena.addEventListener('focusin', () => { carrusel.encima = true; });
    escena.addEventListener('focusout', () => { carrusel.encima = false; });

    const pildora = el('ul', { class: 'g-pildora', id: 'gPildora', 'aria-label': 'Datos del proyecto' });
    raiz.replaceChildren(el('div', { class: 'g-marco' },
      el('header', { class: 'g-cab' },
        el('button', { type: 'button', class: 'g-menu', id: 'gMenu', 'aria-haspopup': 'true', onclick: ev => { ev.stopPropagation(); alternarMenu(); } }, '☰ menú'),
        el('h1', { class: 'g-titulo' }, el('span', {}, 'Proyecto'), el('span', {}, 'TI3062-' + (S?.proyecto?.nn || '16'))),
        pildora),
      el('div', { class: 'g-desc' }, el('p', { id: 'gDesc' }), el('div')),
      el('section', { class: 'g-seccion', 'aria-labelledby': 'gSecMod' },
        el('h2', { class: 'g-pestana', id: 'gSecMod' }, el('span', {}, 'módulos'), icono('proyecto')),
        escena),
      el('section', { class: 'g-seccion', 'aria-labelledby': 'gSecProc' },
        el('h2', { class: 'g-pestana', id: 'gSecProc' }, el('span', {}, 'proceso del proyecto'), icono('planificacion')),
        el('div', { class: 'g-leyenda' }, el('span', {}, el('i', { class: 'h' }), 'fase terminada'), el('span', {}, el('i', { class: 'c' }), 'en curso (el relleno indica el avance)'), el('span', {}, el('i'), 'pendiente')),
        el('div', { class: 'g-gantt', id: 'gGantt' })),
      el('footer', { class: 'g-final' }, el('span', { id: 'gPie' }), el('span', {}, 'Arrastra el carrusel, usa las flechas o haz clic en una tarjeta para abrir el módulo.'))));
    function siguienteFoco(i) { setTimeout(() => carrusel.tarjetas[i].focus({ preventScroll: true }), 0); }
    refrescarGaleria();
    requestAnimationFrame(animarCarrusel);
  }

  function refrescarGaleria() {
    sala.motor?.refrescar();
    if (!S || !document.getElementById('gPildora')) return;
    const p = S.proyecto, t = S.tareas, hechas = t.filter(x => x.estado === 'Hecho').length, av = t.length ? Math.round(hechas / t.length * 100) : 0;
    const fecha = new Date((p.actualizado || hoy()) + 'T12:00:00');
    const item = (ic, texto) => el('li', {}, icono(ic), el('span', {}, texto));
    document.getElementById('gPildora').replaceChildren(
      item('avatar', p.estudiante || '—'),
      item('planificacion', fecha.toLocaleDateString('es-CL', { month: 'short' }).replace('.', '') + '/' + String(fecha.getFullYear()).slice(2)),
      item('nist', 'Seguridad TI'),
      item('cloud', 'AWS'),
      item('resumen', av + '% avance'));
    document.getElementById('gDesc').textContent = 'Sistema de gestión del proyecto integrador de seguridad en infraestructura cloud y redes. ' +
      (p.tematica ? 'Caso: ' + p.tematica + '. ' : '') + 'Aquí se planifica, se documenta y se valida todo el proyecto, y desde estos mismos datos se genera el informe PDF.';
    carrusel.tarjetas.forEach(tj => { tj.querySelector('.g-dato').textContent = datoModulo(tj.dataset.id); });
    document.getElementById('gPie').textContent = '© ' + fecha.getFullYear() + ' ' + (p.estudiante || '') + ' · ' + (p.asignatura || 'TI3062') + ' · INACAP';
    // línea de tiempo: una píldora por fase, escalonadas como en un diagrama de Gantt
    const hitos = S.hitos.length ? S.hitos : [], cols = Math.max(1, hitos.length);
    const filas = el('div', { class: 'g-filas' });
    hitos.forEach((hi, i) => {
      const tt = t.filter(x => x.hito === hi.id), listas = tt.filter(x => x.estado === 'Hecho').length;
      const pct = tt.length ? Math.round(listas / tt.length * 100) : 0, span = i === cols - 1 ? 1 : 2;
      filas.append(el('button', { type: 'button', class: 'g-fase' + (pct === 100 ? ' hecha' : ''), title: `${hi.nombre}: ${listas} de ${tt.length} tareas`,
        style: `grid-column:${i + 1} / span ${Math.min(span, cols - i)};grid-row:${i + 1};--avance:${pct}%`,
        'aria-label': `Fase ${i + 1}, ${hi.nombre}: ${pct}% terminada. Abrir planificación.`, onclick: () => abrir('planificacion') },
        el('span', {}, hi.nombre)));
    });
    const gantt = document.getElementById('gGantt');
    gantt.style.setProperty('--cols', cols);
    gantt.replaceChildren(el('div', { class: 'g-columnas', 'aria-hidden': 'true' }, Array.from({ length: cols }, () => el('i'))), filas,
      el('div', { class: 'g-numeros', 'aria-hidden': 'true' }, hitos.map((_, i) => el('span', {}, String(i + 1)))));
  }


  // =====================================================================================
  // ---------- Tema Habitación 3D: conexión con la escena (sala3d.js) ----------
  // =====================================================================================
  const sala = { motor: null, cargando: false };
  const esHoja = () => temaActual === 'galeria' || temaActual === 'habitacion'; // temas donde los módulos se abren como hoja
  function datosSala() {
    const t = S?.tareas || [], c = S?.controles || [], p = S?.pruebas || [];
    const hechas = t.filter(x => x.estado === 'Hecho').length;
    return { avance: t.length ? Math.round(hechas / t.length * 100) : 0, hechas, tareas: t.length,
      controles: c.filter(x => x.estado === 'Implementado' || x.estado === 'Verificado').length, totalControles: c.length,
      pruebas: p.filter(x => x.resultado === 'Aprobada').length, totalPruebas: p.length };
  }
  async function iniciarSala() {
    if (sala.motor || sala.cargando) { sala.motor?.activar(true); return; }
    sala.cargando = true;
    try {
      const { crearSala } = await import('./sala3d.js');
      sala.motor = crearSala(document.getElementById('sala'), {
        datos: BLOQUEADO ? () => ({ bloqueado: true, avance: 0, hechas: 0, tareas: 0, controles: 0, totalControles: 0, pruebas: 0, totalPruebas: 0 }) : datosSala, abrir: id => abrir(id), notebook: mostrarNotebook, impresora: mostrarImpresora,
        pausada: () => temaActual !== 'habitacion' || Object.values(ventanas).some(v => !v.el.hidden) || !document.getElementById('sNotebook').hidden || !document.getElementById('sImpresora').hidden
      });
      let son = true; try { son = (await leerLocal('sonido')) !== false; } catch (e) { /* sin preferencia */ }
      ajustarSonido(son);
      document.getElementById('sCargando').remove();
      setTimeout(() => document.getElementById('sPista').classList.add('oculta'), 9000);
    } catch (e) {
      document.getElementById('sCargando').textContent = 'NO SE PUDO CARGAR LA HABITACIÓN 3D (ábrela con Live Server o desde pages.dev)';
      console.error(e);
    }
    sala.cargando = false;
  }
  function ajustarSonido(si) {
    sala.motor?.sonido(si);
    const b = document.getElementById('sSonido'); b.textContent = si ? '🔊 sonido' : '🔇 sin sonido'; b.setAttribute('aria-pressed', String(si));
  }
  function horaSala() {
    const d = new Date(); let h = d.getHours(); const m = String(d.getMinutes()).padStart(2, '0'), am = h < 12 ? 'a.m.' : 'p.m.';
    h = h % 12 || 12; document.getElementById('sHora').textContent = `${h}:${m} ${am}`;
  }
  function cerrarCapa(id) { document.getElementById(id).hidden = true; document.getElementById('sala').querySelector('canvas')?.focus?.(); }
  function ventana98(titulo, cerrarId, ...contenido) {
    return el('div', { class: 's-ventana98' },
      el('div', { class: 's-titulo98' }, el('span', {}, titulo), el('button', { type: 'button', 'aria-label': 'Cerrar', onclick: () => cerrarCapa(cerrarId) }, '✕')),
      el('div', { class: 's-cont98' }, ...contenido));
  }
  // ---------- Sistema bloqueado: la habitación se puede recorrer, pero ningún módulo muestra datos del proyecto ----------
  // Se desbloquea solo en el navegador que abra la página con ?gestion=<llave>. En el código queda el SHA-256
  // de la llave, no la llave. Ojo: esto oculta la interfaz, pero los datos del JSON siguen siendo públicos.
  const HASH_LLAVE = '25d69715a6f10f942b9fdd0e9945954603d5b03aaadec1c2ea18fef7ae93ad28';
  const CLAVE_LLAVE = 'ti3062-16-gestion';
  let BLOQUEADO = true;
  async function revisarLlave() {
    try {
      const url = new URL(location.href);
      const dada = url.searchParams.get('gestion');
      const llave = dada || localStorage.getItem(CLAVE_LLAVE) || '';
      if (!llave || !crypto.subtle) return;
      const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(llave)))]
        .map(b => b.toString(16).padStart(2, '0')).join('');
      if (hash !== HASH_LLAVE) { localStorage.removeItem(CLAVE_LLAVE); return; }
      BLOQUEADO = false;
      localStorage.setItem(CLAVE_LLAVE, llave);
      if (dada) { url.searchParams.delete('gestion'); history.replaceState(null, '', url); } // la llave no queda en la barra
    } catch (e) { /* sin almacenamiento o sin crypto: queda bloqueado */ }
  }
  function mostrarBloqueo(nombre, alCerrar) {
    const capa = document.getElementById('sImpresora');
    const cerrarlo = () => { cerrarCapa('sImpresora'); alCerrar?.(); };
    capa.replaceChildren(el('div', { class: 's-dialogo', role: 'alertdialog', 'aria-modal': 'true', 'aria-label': 'Acceso restringido' },
      el('div', { class: 's-ventana98' },
        el('div', { class: 's-titulo98' }, el('span', {}, 'Acceso restringido'), el('button', { type: 'button', 'aria-label': 'Cerrar', onclick: cerrarlo }, '✕')),
        el('div', { class: 's-cont98' },
          el('div', { 'aria-hidden': 'true', style: 'font-size:34px;text-align:center' }, '🔒'),
          el('div', {}, el('b', {}, nombre), el('br'), 'Este contenido está bloqueado por ahora. El sistema de gestión del proyecto no está disponible desde la habitación.'),
          el('div', { class: 's-botones' }, el('button', { type: 'button', class: 's-boton98', onclick: cerrarlo }, 'Aceptar'))))));
    capa.hidden = false; capa.querySelector('.s-boton98').focus();
  }
  // Créditos de los modelos 3D con licencia de atribución (ver modelos/CREDITOS.md)
  function mostrarCreditos() {
    const capa = document.getElementById('sImpresora');
    const enlace = (texto, url) => el('a', { href: url, target: '_blank', rel: 'noopener' }, texto);
    capa.replaceChildren(el('div', { class: 's-dialogo', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Créditos' }, ventana98('Créditos 3D', 'sImpresora',
      el('div', { 'aria-hidden': 'true', style: 'font-size:32px;text-align:center' }, 'ⓘ'),
      el('div', { class: 's-creditos' },
      el('div', {}, '"', enlace('Retro Style Computer', 'https://skfb.ly/pQB8K'), '" por Matthew Grant Johnson, licencia ',
        enlace('CC BY 4.0', 'http://creativecommons.org/licenses/by/4.0/'), '. Adaptado: escala, orientación y pantalla.'),
      el('div', {}, '"', enlace('PS1 Scene', 'https://skfb.ly/6WCnV'), '" por Fiona Galloway, licencia ',
        enlace('CC BY 4.0', 'http://creativecommons.org/licenses/by/4.0/'), '. Se usan la tele, la consola, el control, el cable y los discos; reubicados sobre el escritorio, tele agrandada y textura reducida.'),
      el('div', {}, '"', enlace('Wall Clock – PS1 Style', 'https://skfb.ly/pPDLG'), '" por Claudjr, licencia ',
        enlace('CC BY 4.0', 'http://creativecommons.org/licenses/by/4.0/'), '. Adaptado: escala y posición.'),
      el('div', {}, '"', enlace('Silent hill ps1 case', 'https://skfb.ly/oSxwz'), '" por pipeeyeta, licencia ',
        enlace('CC BY 4.0', 'http://creativecommons.org/licenses/by/4.0/'), '. Adaptado: escala, posición y textura reducida.'),
      el('div', {}, '"', enlace('Gameboy PS1', 'https://skfb.ly/oZVyJ'), '" por FlexerQ, licencia ',
        enlace('CC BY 4.0', 'http://creativecommons.org/licenses/by/4.0/'), '. Adaptado: escala y posición.'),
      el('div', {}, '"', enlace('Printer- Low Poly', 'https://skfb.ly/6AvpR'), '" por CG Buzz, licencia ',
        enlace('CC BY 4.0', 'http://creativecommons.org/licenses/by/4.0/'), '. Adaptado: escala, posición y textura reducida; se le agregó la hoja que sale al imprimir.'),
      el('div', {}, 'Figuras de colección (fan art; los personajes pertenecen a sus dueños, se usan sin fines comerciales en un proyecto académico): Murloc, personaje de World of Warcraft © Blizzard Entertainment, y James Sunderland, personaje de Silent Hill 2 © Konami. Modelos 3D descargados de Sketchfab ("Murloc" y "James Sunderland HD"), con pose, escala y texturas reducidas para la escena.'),
      el('div', {}, '"', enlace('Classic64 Asset Library', 'https://craigsnedeker.itch.io'), '" por Craig Snedeker, licencia ',
        enlace('CC0', 'https://creativecommons.org/publicdomain/zero/1.0/'), '. Se usan libros, catálogos, hojas de registro, el sobre clasificado, el letrero de no fumar, la bolsa de papas fritas y las texturas de las pinturas, el póster, la alfombra y el cielo falso.'),
      el('div', {}, 'La habitación y la decoración se modelaron para este proyecto; la radio, la planta y otros adornos vienen de paquetes PSX descargados.')),
      el('div', { class: 's-botones' }, el('button', { type: 'button', class: 's-boton98', onclick: () => cerrarCapa('sImpresora') }, 'Cerrar')))));
    capa.hidden = false; capa.querySelector('.s-boton98').focus();
  }
  // Notebook: mini menú con el resumen de todo y acceso a cada módulo
  function mostrarNotebook() {
    if (BLOQUEADO) return mostrarBloqueo('resumen.exe', () => sala.motor?.reiniciarHoja?.());
    const d = datosSala(), capa = document.getElementById('sNotebook');
    const pendientes = (S.tareas || []).filter(t => t.estado !== 'Hecho').slice(0, 5);
    const kpi = (titulo, valor) => el('div', { class: 's-kpi' }, titulo, el('b', {}, valor));
    capa.replaceChildren(el('div', { class: 's-notebook', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Resumen del proyecto' },
      el('div', { class: 's-pantalla' }, ventana98('resumen.exe — TI3062-' + S.proyecto.nn, 'sNotebook',
        el('div', { class: 's-kpis' }, kpi('avance', d.avance + '%'), kpi('tareas', d.hechas + '/' + d.tareas), kpi('controles', d.controles + '/' + d.totalControles), kpi('pruebas', d.pruebas + '/' + d.totalPruebas)),
        el('div', { class: 's-barra98', role: 'progressbar', 'aria-valuenow': d.avance, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': 'Avance del proyecto' }, el('i', { style: 'width:' + d.avance + '%' })),
        el('div', {}, el('h4', {}, 'Lo que sigue'), el('ul', { class: 's-lista' }, pendientes.length ? pendientes.map(t => el('li', {}, el('span', {}, t.id + ' · ' + t.nombre), el('small', {}, t.estado + ' · ' + t.rol))) : el('li', {}, 'Todo listo.'))),
        el('div', {}, el('h4', {}, 'Abrir módulo'), el('div', { class: 's-modulos' },
          MODULOS.map(m => el('button', { type: 'button', onclick: () => { cerrarCapa('sNotebook'); abrir(m.id); } }, icono(m.id), el('span', {}, m.titulo)))))))));
    capa.hidden = false; capa.querySelector('.s-modulos button')?.focus();
  }
  // Impresora: después de imprimir, ofrece pedir el informe en PDF
  function mostrarImpresora() {
    if (BLOQUEADO) return mostrarBloqueo('Impresora · Informe PDF', () => sala.motor?.reiniciarHoja());
    const capa = document.getElementById('sImpresora');
    capa.replaceChildren(el('div', { class: 's-dialogo', role: 'alertdialog', 'aria-modal': 'true', 'aria-label': 'Impresora' }, ventana98('Impresora', 'sImpresora',
      el('div', { 'aria-hidden': 'true', style: 'font-size:36px;text-align:center' }, '🖨'),
      el('div', {}, 'El informe está listo para imprimir. ¿Quieres generar el PDF con los datos actuales?'),
      el('div', { class: 's-botones' },
        el('button', { type: 'button', class: 's-boton98', onclick: () => { cerrarCapa('sImpresora'); sala.motor?.reiniciarHoja(); generarPDF(); } }, 'Imprimir PDF'),
        el('button', { type: 'button', class: 's-boton98', onclick: () => { cerrarCapa('sImpresora'); sala.motor?.reiniciarHoja(); } }, 'Cancelar')))));
    capa.hidden = false; capa.querySelector('.s-boton98').focus();
  }

  // ---------- Escritorio, menú de inicio, reloj ----------
  function crearEscritorio() {
    const esc = document.getElementById('escritorio');
    for (const m of MODULOS) {
      const b = el('button', { type: 'button', class: 'icono', role: 'listitem', title: 'Abrir ' + m.titulo,
        onclick: e => {
          esc.querySelectorAll('.icono').forEach(x => x.classList.remove('sel'));
          b.classList.add('sel');
          if (e.detail === 0 || matchMedia('(pointer: coarse)').matches) abrir(m.id); // teclado o pantalla táctil
        },
        ondblclick: () => abrir(m.id) }, icono(m.id), el('span', {}, m.titulo));
      esc.append(b);
    }
    esc.addEventListener('pointerdown', e => { if (e.target === esc) esc.querySelectorAll('.icono').forEach(x => x.classList.remove('sel')); });

    const lista = document.getElementById('miLista');
    for (const m of MODULOS) lista.append(el('button', { type: 'button', onclick: () => abrir(m.id) }, icono(m.id), el('span', {}, m.titulo)));
    document.getElementById('logoInicio').append(icono('orbe'));
    document.getElementById('avatarMenu').append(icono('avatar'));
    document.getElementById('avatarGrande').append(icono('avatar'));
  }

  function cerrarMenu() { document.getElementById('menuInicio').hidden = true; document.getElementById('orbe').classList.remove('on'); document.getElementById('gMenu')?.classList.remove('on'); document.getElementById('sMenu')?.classList.remove('on'); }
  function alternarMenu() {
    const menu = document.getElementById('menuInicio');
    if (BLOQUEADO) { menu.hidden = true; mostrarBloqueo('Menú del sistema'); return; }
    menu.hidden = !menu.hidden;
    document.getElementById('orbe').classList.toggle('on', !menu.hidden);
    document.getElementById('gMenu')?.classList.toggle('on', !menu.hidden);
    document.getElementById('sMenu')?.classList.toggle('on', !menu.hidden);
  }

  function actualizarUsuario() {
    const nombre = S.proyecto.estudiante || 'Estudiante';
    document.getElementById('nombreMenu').textContent = nombre;
    document.getElementById('nombreBienvenida').textContent = nombre;
  }

  // Gadgets de la barra lateral (tema Vista)
  function gadgets() {
    if (temaActual !== 'vista' || !S) return;
    const d = new Date();
    const ang = (v, max) => v / max * 360;
    const ah = ang(d.getHours() % 12 + d.getMinutes() / 60, 12), am = ang(d.getMinutes() + d.getSeconds() / 60, 60), as = ang(d.getSeconds(), 60);
    let marcas = '';
    for (let i = 0; i < 12; i++) marcas += `<rect x="49" y="7" width="2" height="${i % 3 ? 5 : 9}" rx="1" fill="#fff" opacity="${i % 3 ? .6 : .95}" transform="rotate(${i * 30} 50 50)"/>`;
    document.getElementById('gReloj').innerHTML =
      `<svg viewBox="0 0 100 100"><defs><radialGradient id="gr1" cx=".5" cy=".35" r=".7"><stop offset="0" stop-color="#3f8fd6"/><stop offset="1" stop-color="#0a2c55"/></radialGradient></defs>` +
      `<circle cx="50" cy="50" r="46" fill="url(#gr1)" stroke="rgba(255,255,255,.55)" stroke-width="2"/>${marcas}` +
      `<rect x="48.5" y="25" width="3" height="27" rx="1.5" fill="#fff" transform="rotate(${ah} 50 50)"/>` +
      `<rect x="49.2" y="13" width="1.6" height="39" rx=".8" fill="#e8f4ff" transform="rotate(${am} 50 50)"/>` +
      `<rect x="49.6" y="10" width=".8" height="48" fill="#ff6a4a" transform="rotate(${as} 50 50)"/>` +
      `<circle cx="50" cy="50" r="3" fill="#ff6a4a"/><ellipse cx="50" cy="30" rx="34" ry="20" fill="#fff" opacity=".12"/></svg>`;
    document.getElementById('gFecha').replaceChildren(
      el('div', { class: 'gt' }, d.toLocaleDateString('es-CL', { weekday: 'long' })),
      el('div', { class: 'gv' }, String(d.getDate())),
      el('div', { class: 'gs' }, d.toLocaleDateString('es-CL', { month: 'long', year: 'numeric' })));
    const t = S.tareas, hechas = t.filter(x => x.estado === 'Hecho').length, av = t.length ? Math.round(hechas / t.length * 100) : 0;
    const ctrl = S.controles.filter(c => c.estado === 'Implementado' || c.estado === 'Verificado').length;
    document.getElementById('gAvance').replaceChildren(
      el('div', { class: 'gt' }, 'Avance del proyecto'), el('div', { class: 'gv' }, av + '%'),
      el('div', { class: 'progreso' }, el('i', { style: 'width:' + av + '%' })),
      el('div', { class: 'gs' }, hechas + ' de ' + t.length + ' tareas'),
      el('div', { class: 'gs' }, ctrl + ' de ' + S.controles.length + ' controles listos'));
  }

  function reloj() {
    const d = new Date();
    document.getElementById('reloj').replaceChildren(
      el('div', {}, d.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })),
      el('div', { class: 'fecha' }, d.toLocaleDateString('es-CL')));
  }

  // ---------- Fondo de pantalla personal (solo en este navegador; no se exporta ni se publica) ----------
  function aplicarFondo(dataUrl) {
    const capa = document.getElementById('fondoImagen');
    if (dataUrl && dataUrl.startsWith('data:image/')) { capa.style.backgroundImage = 'url("' + dataUrl + '")'; capa.hidden = false; }
    else { capa.style.backgroundImage = ''; capa.hidden = true; }
  }
  async function cambiarFondo(archivo) {
    try {
      const img = new Image();
      const url = URL.createObjectURL(archivo);
      await new Promise((ok, mal) => { img.onload = ok; img.onerror = () => mal(new Error('imagen no válida')); img.src = url; });
      const f = Math.min(1, 1920 / Math.max(img.width, img.height));
      const c = el('canvas'); c.width = Math.round(img.width * f); c.height = Math.round(img.height * f);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      const dataUrl = c.toDataURL('image/jpeg', 0.85);
      await guardarLocal(dataUrl, 'fondo');
      aplicarFondo(dataUrl);
    } catch (e) { alert('No se pudo cambiar el fondo: ' + e.message); }
  }
  async function fondoOriginal() { cerrarMenu(); await guardarLocal(null, 'fondo'); aplicarFondo(null); }

  function mostrarEscritorio() {
    const todasOcultas = Object.values(ventanas).every(v => v.el.hidden);
    if (todasOcultas) { Object.keys(ventanas).forEach(id => { ventanas[id].el.hidden = false; }); const ids = Object.keys(ventanas); if (ids.length) enfocar(ids[ids.length - 1]); }
    else Object.keys(ventanas).forEach(minimizar);
  }

  function entrar() {
    document.getElementById('bienvenida').classList.add('fuera');
    try { sessionStorage.setItem('ti3062-16-entrada', '1'); } catch (e) { /* sin sessionStorage */ }
  }
  function bloquear() {
    cerrarMenu();
    if (!BLOQUEADO) { try { localStorage.removeItem(CLAVE_LLAVE); } catch (e) { /* sin almacenamiento */ } location.reload(); return; }
    document.getElementById('bienvenida').classList.remove('fuera');
    try { sessionStorage.removeItem('ti3062-16-entrada'); } catch (e) { /* sin sessionStorage */ }
  }

  // ---------- Inicio ----------
  async function iniciar() {
    await revisarLlave();
    crearEscritorio();
    reloj(); setInterval(reloj, 20000); horaSala(); setInterval(horaSala, 15000); setInterval(gadgets, 1000);
    document.getElementById('gAvance').addEventListener('click', () => abrir('resumen'));
    document.getElementById('orbe').addEventListener('click', e => { e.stopPropagation(); alternarMenu(); });
    document.addEventListener('pointerdown', e => { if (!e.target.closest('#menuInicio, #orbe, #gMenu, #sMenu')) cerrarMenu(); });
    document.getElementById('sMenu').addEventListener('click', ev => { ev.stopPropagation(); alternarMenu(); });
    document.getElementById('sCreditos').addEventListener('click', mostrarCreditos);
    document.getElementById('sSonido').addEventListener('click', async () => { const si = document.getElementById('sSonido').getAttribute('aria-pressed') !== 'true'; ajustarSonido(si); try { await guardarLocal(si, 'sonido'); } catch (e) { /* sin guardado */ } });
    ['sNotebook', 'sImpresora'].forEach(id => document.getElementById(id).addEventListener('pointerdown', e => { if (e.target.id === id) { cerrarCapa(id); sala.motor?.reiniciarHoja(); } }));
    document.addEventListener('keydown', e => { // ← → giran la vista en la habitación 3D (si no hay nada abierto encima)
      if (temaActual !== 'habitacion' || !sala.motor || !['ArrowLeft', 'ArrowRight'].includes(e.key) || e.target.closest?.('input, textarea, select, [role="dialog"], .ventana')) return;
      if (Object.values(ventanas).some(v => !v.el.hidden) || !document.getElementById('sNotebook').hidden || !document.getElementById('sImpresora').hidden) return;
      e.preventDefault(); sala.motor.girar(e.key === 'ArrowLeft' ? -1 : 1);
    });
    document.addEventListener('keydown', e => { // Escape cierra el módulo abierto (o el menú) en la Galería
      if (e.key !== 'Escape' || !esHoja()) return;
      for (const capa of ['sImpresora', 'sNotebook']) if (!document.getElementById(capa).hidden) { cerrarCapa(capa); sala.motor?.reiniciarHoja(); return; }
      if (!document.getElementById('menuInicio').hidden) { cerrarMenu(); return; }
      const abierta = Object.entries(ventanas).filter(([, v]) => !v.el.hidden).sort((a, b) => b[1].el.style.zIndex - a[1].el.style.zIndex)[0];
      if (abierta) { cerrar(abierta[0]); if (temaActual === 'galeria') document.querySelector('.g-tarjeta.frente')?.focus({ preventScroll: true }); }
    });
    document.getElementById('miExportar').addEventListener('click', () => { cerrarMenu(); exportar(); });
    document.getElementById('miImportar').addEventListener('click', () => { cerrarMenu(); document.getElementById('archivoImportar').click(); });
    document.getElementById('miBloquear').addEventListener('click', bloquear);
    document.getElementById('miFondo').addEventListener('click', () => { cerrarMenu(); document.getElementById('archivoFondo').click(); });
    document.getElementById('miFondoOriginal').addEventListener('click', fondoOriginal);
    document.getElementById('miRepo').addEventListener('click', cargarRepositorio);
    document.getElementById('archivoFondo').addEventListener('change', e => { if (e.target.files[0]) cambiarFondo(e.target.files[0]); e.target.value = ''; });
    document.getElementById('mostrarEscritorio').addEventListener('click', mostrarEscritorio);
    document.getElementById('miOscuro').addEventListener('click', alternarOscuro);
    try { aplicarOscuro(await leerLocal('oscuro')); } catch (e) { /* modo claro por defecto */ }
    document.addEventListener('pointerdown', e => { if (!e.target.closest('.menubar')) cerrarMenusVentana(); });
    let tema = 'habitacion'; // tema por defecto: Habitación 3D
    // siempre la habitación (si quedó guardado otro tema de antes, se ignora)
    aplicarTema(tema);
    try { aplicarFondo(await leerLocal('fondo')); } catch (e) { /* sin fondo guardado */ }
    document.getElementById('archivoImportar').addEventListener('change', e => {
      if (e.target.files[0]) importar(e.target.files[0]); e.target.value = '';
    });
    document.getElementById('btnEntrar').addEventListener('click', entrar);
    window.addEventListener('hashchange', () => abrir(location.hash.slice(1)));

    let guardado = null;
    try { guardado = await leerLocal(); } catch (e) { /* navegador sin IndexedDB */ }
    // Si el repositorio trae datos más nuevos que la copia del navegador, se ofrece cargarlos.
    let delRepo = null;
    if (!BLOQUEADO) try { // bloqueado no hace falta descargar los datos del proyecto
      const r = await fetch(URL_DATOS, { cache: 'no-store' });
      if (r.ok) delRepo = await r.json();
    } catch (e) { /* sin conexión o abierto como archivo */ }
    const masNuevo = guardado && delRepo && (delRepo.marca || '') > (guardado.marca || '');
    if (masNuevo && confirm('El repositorio tiene datos más nuevos (' + delRepo.marca.slice(0, 16).replace('T', ' ') + ') que los guardados en este navegador.\n\n¿Cargarlos? Si cancelas, sigues con tu copia local.')) {
      S = unir(plantilla(), delRepo);
      await guardarLocal(S);
      estado('Actualizado desde el repositorio');
    } else if (guardado) {
      S = unir(plantilla(), guardado);
      estado('Cargado de este navegador');
    } else if (delRepo) {
      S = unir(plantilla(), delRepo);
      estado('Cargado del repositorio');
    } else {
      S = plantilla();
      estado('Proyecto nuevo');
    }
    actualizarUsuario();
    crearGaleria();
    let yaEntro = false;
    try { yaEntro = sessionStorage.getItem('ti3062-16-entrada') === '1'; } catch (e) { /* sin sessionStorage */ }
    if (yaEntro) entrar();
    if (location.hash.length > 1) abrir(location.hash.slice(1));
  }
  iniciar();

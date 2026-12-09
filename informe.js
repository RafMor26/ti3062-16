// Informe técnico en PDF (secciones 0 a 7) generado en el navegador desde los datos del proyecto.
// Usa jsPDF y jspdf-autotable (vendor/, licencia MIT). No envía nada a ningún servidor.

// Formato INACAP (plantilla carta vertical): banda superior y línea de pie en cada página, márgenes
// laterales de 1,5 cm, Tahoma, títulos en rojo #EE0000 numerados "1 Título" / "1.1 Subtítulo",
// cuerpo de 11 pt justificado con interlineado 1,15 y contraportada institucional.
const ROJO = [238, 0, 0], ROJO_TABLA = [192, 0, 0], LINEA_PORTADA = [255, 0, 0], GRIS = [110, 110, 110], TEXTO = [0, 0, 0];
const MX = 15;                    // márgenes izquierdo y derecho (1,5 cm)
const PT = 0.3528;                // milímetros por punto tipográfico

async function base64De(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('No se pudo cargar ' + url);
  const b = new Uint8Array(await r.arrayBuffer());
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(s);
}
const dataUrl = async (url, tipo) => 'data:' + tipo + ';base64,' + await base64De(url);

function cargarScript(src) {
  return new Promise((ok, mal) => {
    if (document.querySelector(`script[data-src="${src}"]`)) return ok();
    const s = document.createElement('script');
    s.src = src; s.dataset.src = src; s.onload = ok; s.onerror = () => mal(new Error('No se pudo cargar ' + src));
    document.head.append(s);
  });
}

// Las fuentes estándar del PDF usan la codificación WinAnsi: se reemplazan los caracteres que no tiene.
const REEMPLAZOS = { '→': '->', '←': '<-', '≥': '>=', '≤': '<=', '×': 'x', '✔': '', '✖': '', '✓': '', '🏆': '', '…': '...', ' ': ' ', '⏻': '', '◆': '', '·': '·' };
const WINANSI = new Set('€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ');
function limpiar(t) {
  let s = String(t ?? '');
  for (const [a, b] of Object.entries(REEMPLAZOS)) s = s.split(a).join(b);
  return [...s].map(c => (c.charCodeAt(0) <= 255 || WINANSI.has(c)) ? c : '').join('');
}
const lista = v => Array.isArray(v) ? v : (v ? String(v).split('\n').filter(Boolean) : []);

function medidas(url) {
  return new Promise(ok => { const i = new Image(); i.onload = () => ok([i.naturalWidth, i.naturalHeight]); i.onerror = () => ok(null); i.src = url; });
}

export async function generarInforme(S) {
  await cargarScript('vendor/jspdf.umd.min.js');
  await cargarScript('vendor/jspdf.plugin.autotable.min.js');
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'letter' });
  const at = window.jspdfAutoTable;
  const autoTable = (o) => (at?.autoTable || at?.default) ? (at.autoTable || at.default)(doc, o) : doc.autoTable(o);
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), ANCHO = W - 2 * MX;

  // Tipografía: Tahoma (versión libre de Wine) si se puede cargar; si no, Helvetica
  let FUENTE = 'helvetica';
  try {
    doc.addFileToVFS('tahoma.ttf', await base64De('vendor/tahoma-wine/tahoma.ttf'));
    doc.addFileToVFS('tahomabd.ttf', await base64De('vendor/tahoma-wine/tahomabd.ttf'));
    doc.addFont('tahoma.ttf', 'Tahoma', 'normal');
    doc.addFont('tahomabd.ttf', 'Tahoma', 'bold');
    FUENTE = 'Tahoma';
  } catch (x) { /* sin conexión a los archivos de fuente: se usa Helvetica */ }
  const BANDA = await dataUrl('vendor/inacap/banda.jpg', 'image/jpeg');
  const PIE = await dataUrl('vendor/inacap/pie.jpg', 'image/jpeg');
  const CONTRA = await dataUrl('vendor/inacap/contraportada.jpg', 'image/jpeg');
  const BANDA_H = W * 296 / 1582;                 // alto de la banda a todo el ancho (≈ 4 cm)
  const ARRIBA = BANDA_H + 8, ABAJO = H - 14;     // zona de texto: bajo la banda y sobre el pie
  const fuente = (estilo, tam, color = TEXTO) => { doc.setFont(FUENTE, estilo); doc.setFontSize(tam); doc.setTextColor(...color); };
  const interlinea = (tam) => tam * PT * 1.15;

  let y = ARRIBA;
  const secciones = [];
  let nSeccion = 0, nSub = 0, nFigura = 0;
  const espacio = (alto) => { if (y + alto > ABAJO) { doc.addPage(); y = ARRIBA; } };

  // Título de nivel 1: Tahoma 18, rojo, centrado, "1 Título", en página nueva
  const titulo = (n, texto) => {
    doc.addPage(); y = ARRIBA + 2;
    nSeccion = n; nSub = 0;
    secciones.push([n, texto, doc.getNumberOfPages()]);
    fuente('normal', 18, ROJO);
    doc.text(limpiar(`${n} ${texto}`), W / 2, y + 6, { align: 'center' });
    y += 14;
  };
  // Título de nivel 2: Tahoma 14, rojo, a la izquierda, "1.1 Subtítulo"
  const subtitulo = (texto, numerar = true) => {
    espacio(18);
    y += 2;
    fuente('normal', 14, ROJO);
    const t = numerar ? `${nSeccion}.${++nSub} ${texto}` : texto;
    doc.text(limpiar(t), MX, y + 5);
    y += 9;
  };
  // Línea justificada: reparte el espacio sobrante entre las palabras (funciona con cualquier fuente)
  const lineaJustificada = (linea, x, yb, ancho) => {
    const palabras = linea.split(' ').filter(Boolean);
    if (palabras.length < 2) { doc.text(linea, x, yb); return; }
    const anchos = palabras.map(w => doc.getTextWidth(w));
    const hueco = (ancho - anchos.reduce((a, b) => a + b, 0)) / (palabras.length - 1);
    if (hueco > doc.getTextWidth(' ') * 4) { doc.text(linea, x, yb); return; }   // línea muy corta: sin estirar
    let cx = x;
    palabras.forEach((w, i) => { doc.text(w, cx, yb); cx += anchos[i] + hueco; });
  };
  // Cuerpo: Tahoma 11, negro, justificado, interlineado 1,15 y 8 pt después
  const parrafo = (texto, tam = 11, color = TEXTO) => {
    if (!texto) return;
    fuente('normal', tam, color);
    const lineas = doc.splitTextToSize(limpiar(texto), ANCHO);
    const il = interlinea(tam);
    lineas.forEach((l, i) => {
      espacio(il);
      if (i < lineas.length - 1) lineaJustificada(l, MX, y + il * 0.8, ANCHO); else doc.text(l, MX, y + il * 0.8);
      y += il;
    });
    y += 8 * PT;
  };
  // Viñetas como en la plantilla: "- texto", con sangría colgante
  const vinetas = (items, tam = 11) => {
    fuente('normal', tam);
    const il = interlinea(tam);
    for (const it of lista(items)) {
      const lineas = doc.splitTextToSize(limpiar(it), ANCHO - 5);
      lineas.forEach((l, i) => { espacio(il); if (i === 0) doc.text('-', MX, y + il * 0.8); doc.text(l, MX + 5, y + il * 0.8); y += il; });
      y += 1;
    }
    y += 8 * PT;
  };
  // Tablas: Tahoma 9, encabezado #C00000 con texto blanco en negrita, filas alternas #F5F5F5, bordes #BFBFBF,
  // y el encabezado se repite en cada página
  const tabla = (cab, filas, anchos, tam = 9) => {
    if (!filas.length) { parrafo('Sin registros.', 10, GRIS); return; }
    autoTable({
      startY: y, margin: { left: MX, right: MX, top: ARRIBA, bottom: H - ABAJO },
      head: [cab.map(limpiar)], body: filas.map(f => f.map(x => limpiar(x ?? ''))), showHead: 'everyPage',
      styles: { font: FUENTE, fontSize: tam, cellPadding: 1.5, overflow: 'linebreak', textColor: TEXTO, lineColor: [191, 191, 191], lineWidth: 0.15, valign: 'top' },
      headStyles: { fillColor: ROJO_TABLA, textColor: 255, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [245, 245, 245] },
      columnStyles: Object.fromEntries((anchos || []).map((w, i) => [i, w ? { cellWidth: w } : {}])),
    });
    y = doc.lastAutoTable.finalY + 6;
  };
  const p = S.proyecto || {};
  const tareas = S.tareas || [], hechas = tareas.filter(t => t.estado === 'Hecho').length;
  const avance = tareas.length ? Math.round(hechas / tareas.length * 100) : 0;
  const ctrlOk = (S.controles || []).filter(c => c.estado === 'Implementado' || c.estado === 'Verificado').length;
  const ctrlVer = (S.controles || []).filter(c => c.estado === 'Verificado').length;
  const aprob = (S.pruebas || []).filter(x => x.resultado === 'Aprobada').length;

  // ---------- Portada (como la plantilla: líneas rojas, título y subtítulo centrados, bloque de datos) ----------
  const fecha = new Date().toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' });
  doc.setDrawColor(...LINEA_PORTADA); doc.setLineWidth(0.18);
  doc.line(MX, BANDA_H + 1.5, W - MX, BANDA_H + 1.5);
  const [evalNombre, evalTema] = String(p.evaluacion || '').split(/\s+[–-]\s+/);
  fuente('bold', 18, ROJO);
  let ty = 64;
  for (const l of doc.splitTextToSize(limpiar((evalTema || evalNombre || 'Informe técnico').toUpperCase()), ANCHO - 20)) { doc.text(l, W / 2, ty, { align: 'center' }); ty += 18 * PT * 1.2; }
  ty += 5;
  fuente('normal', 12, ROJO);
  for (const l of doc.splitTextToSize(limpiar(`${evalTema ? evalNombre + ' · ' : ''}Informe técnico: ${p.tematica || ''}`), ANCHO - 20)) { doc.text(l, W / 2, ty, { align: 'center' }); ty += 12 * PT * 1.3; }
  const lineaBaja = Math.max(104, ty + 12);
  doc.line(MX, lineaBaja, W - MX, lineaBaja);
  let dy = lineaBaja + 24;
  for (const [et, val] of [['NOMBRE', p.estudiante], ['CARRERA', p.carrera], ['ASIGNATURA', p.asignatura], ['PROFESOR', p.docente],
                           ['SEDE', p.sede], ['N° DE LISTA', p.nn], ['FECHA', fecha]]) {
    fuente('bold', 11); doc.text(et + ':', MX, dy);
    fuente('normal', 11); doc.text(limpiar(val || ''), MX + doc.getTextWidth('N° DE LISTA:  ') + 6, dy);
    dy += 6.2;
  }

  // ---------- 1. Planificación ----------
  titulo(1, 'Planificación y gestión');
  subtitulo('Roles del proyecto');
  vinetas(S.roles || []);
  subtitulo('Hitos');
  tabla(['ID', 'Hito', 'Fecha'], (S.hitos || []).map(h => [h.id, h.nombre, h.fecha]), [16, null, 28]);
  subtitulo('Tareas');
  tabla(['ID', 'Hito', 'Tarea', 'Rol', 'Inicio', 'Término', 'Depende', 'Estado'],
    tareas.map(t => [t.id, t.hito, t.nombre, t.rol, t.inicio, t.termino, t.dependeDe, t.estado]), [11, 11, null, 24, 18, 18, 15, 16], 7.5);

  // ---------- 2. Problemática ----------
  titulo(2, 'Problemática y requerimientos');
  const pr = S.problematica || {};
  subtitulo('Contexto'); parrafo(pr.contexto);
  subtitulo('Actores'); vinetas(pr.actores);
  subtitulo('Procesos afectados'); vinetas(pr.procesos);
  subtitulo('Necesidades críticas'); vinetas(pr.necesidades);
  subtitulo('Características clave'); vinetas(pr.caracteristicas);
  subtitulo('Dependencias'); vinetas(pr.dependencias);
  subtitulo('Limitaciones'); vinetas(pr.limitaciones);
  subtitulo('Requerimientos');
  tabla(['ID', 'Tipo', 'Descripción', 'Prioridad'], (S.requerimientos || []).map(r => [r.id, r.tipo, r.descripcion, r.prioridad]), [16, 26, null, 18]);

  // ---------- 3. Alternativas ----------
  titulo(3, 'Alternativas cloud');
  subtitulo('Costo mensual estimado');
  tabla(['Proveedor', 'Costo mensual (USD)', 'Fuente'], (S.alternativas || []).map(a => [a.proveedor, a.costoMensualUSD, a.fuenteCosto]), [32, 34, null]);
  for (const a of S.alternativas || []) {
    subtitulo('Alternativa: ' + a.proveedor);
    tabla(['Aspecto', 'Detalle'], [['Servicio', a.servicio], ['Seguridad', a.seguridad], ['Disponibilidad', a.disponibilidad],
      ['Beneficios', a.beneficios], ['Limitaciones', a.limitaciones], ['Riesgos', a.riesgos]].map(f => [f[0], Array.isArray(f[1]) ? f[1].join('; ') : f[1] ?? '']), [30, null], 8.5);
  }
  const sel = S.seleccion || {};
  subtitulo('Selección: ' + (sel.proveedor || ''));
  parrafo(sel.justificacion);
  if (lista(sel.requerimientos).length) {
    // Los requerimientos se guardan como códigos: en el informe se muestran con su tipo y descripción
    subtitulo('Requerimientos que cubre');
    const porId = Object.fromEntries((S.requerimientos || []).map(r => [String(r.id).trim(), r]));
    tabla(['ID', 'Tipo', 'Requerimiento'], lista(sel.requerimientos).map(id => {
      const r = porId[String(id).trim()] || {};
      return [id, r.tipo || '', r.descripcion || ''];
    }), [18, 26, null]);
  }

  // ---------- 4. Controles ----------
  titulo(4, 'Controles NIST SP 800-53');
  subtitulo('Componentes con control de acceso');
  tabla(['Componente', 'Tipo', 'Control de acceso', 'Controles'], (S.componentes || []).map(c => [c.nombre, c.tipo, c.controlAcceso, c.controles]), [40, 22, null, 24]);
  subtitulo('Controles aplicados');
  tabla(['Código', 'Control', 'Riesgo que mitiga', 'Punto de aplicación', 'Capa', 'Req.', 'Estado'],
    (S.controles || []).map(c => [c.codigo, c.nombre, c.riesgo, c.punto, c.capa, c.requerimiento, c.estado]), [14, 22, 38, null, 18, 18, 18], 7);

  // ---------- 5. Implementación ----------
  titulo(5, 'Implementación');
  const inf = S.infraestructura || {};
  subtitulo('Topología');
  tabla(['Elemento', 'Valor'], [['Región', inf.region], ['Zona de disponibilidad', inf.zonaDisponibilidad], ['VPC', `${inf.vpc?.nombre || ''} (${inf.vpc?.cidr || ''})`], ['Justificación de la zona', inf.justificacionZona]].map(f => f.map(x => x ?? '')), [45, null], 9);
  subtitulo('Subredes');
  tabla(['Nombre', 'CIDR', 'Tipo', 'Rutas'], (inf.subredes || []).map(s => [s.nombre, s.cidr, s.tipo, s.rutas]));
  subtitulo('Instancias');
  tabla(['Nombre', 'Subred', 'IP privada', 'Función'], (inf.instancias || []).map(s => [s.nombre, s.subred, s.ipPrivada, s.funcion]));
  subtitulo('Security Groups');
  tabla(['Grupo', 'Puerto', 'Origen', 'Motivo'], (inf.securityGroups || []).map(s => [s.grupo, s.puerto, s.origen, s.motivo]));
  subtitulo('Bitácora de implementación');
  tabla(['Fecha', 'Configuración', 'Comando o archivo', 'Justificación', 'Tarea', 'Control', 'Evid.'],
    (S.bitacora || []).map(b => [b.fecha, b.configuracion, b.comando, b.justificacion, b.tarea, b.control, b.evidencia]), [17, 44, 44, null, 12, 15, 14], 6.8);
  subtitulo('Evidencias');
  parrafo('Capturas tomadas durante la implementación y las pruebas, con el hostname o la dirección visibles. No incluyen llaves privadas, códigos QR, secretos MFA ni códigos de emergencia.');
  for (const e of S.evidencias || []) {
    const dim = e.imagen ? await medidas(e.imagen) : null;
    let w = 155, h = 0;                                   // ancho máximo de imagen: 15,5 cm
    if (dim) { h = w * dim[1] / dim[0]; if (h > 100) { h = 100; w = h * dim[0] / dim[1]; } }
    fuente('normal', 9, GRIS);
    const pie = doc.splitTextToSize(limpiar(`Figura ${++nFigura}. ${e.id} – ${e.titulo || ''} [${e.referencia || ''}]`), ANCHO - 10);
    const desc = doc.splitTextToSize(limpiar(e.descripcion || ''), ANCHO - 10);
    espacio(h + 4 + (pie.length + desc.length) * interlinea(9) + 6);
    if (dim) {
      const x = (W - w) / 2, fmt = e.imagen.startsWith('data:image/png') ? 'PNG' : 'JPEG';
      try { doc.addImage(e.imagen, fmt, x, y, w, h, undefined, 'FAST'); } catch (x) { /* imagen no compatible */ }
      doc.setDrawColor(191); doc.setLineWidth(0.2); doc.rect(x, y, w, h);
      y += h + 3;
    }
    fuente('bold', 9, GRIS);
    pie.forEach(l => { doc.text(l, W / 2, y + 3, { align: 'center' }); y += interlinea(9); });
    fuente('normal', 9, GRIS);
    desc.forEach(l => { doc.text(l, W / 2, y + 3, { align: 'center' }); y += interlinea(9); });
    y += 7;
  }

  // ---------- 6. Validación ----------
  titulo(6, 'Validación');
  subtitulo('Pruebas');
  tabla(['ID', 'Objetivo', 'Comando', 'Esperado', 'Obtenido', 'Resultado', 'Evid.', 'Control'],
    (S.pruebas || []).map(x => [x.id, x.objetivo, x.comando, x.esperado, x.obtenido, x.resultado, x.evidencia, x.control]), [10, 28, 36, 22, null, 16, 13, 17], 6.8);
  subtitulo('Hallazgos');
  tabla(['ID', 'Descripción', 'Tipo', 'Req.', 'Control', 'Corrección o mejora'],
    (S.hallazgos || []).map(x => [x.id, x.descripcion, x.tipo, x.requerimiento, x.control, x.correccion]), [13, null, 20, 15, 15, 52], 7.5);

  // ---------- 7. Evaluación final ----------
  titulo(7, 'Evaluación final');
  subtitulo('Análisis CIA');
  tabla(['Dimensión', 'Controles que la protegen', 'Cómo se verificó'], (S.cia || []).map(x => [x.dimension, x.controles, x.verificacion]), [28, null, 62], 8);
  subtitulo('Riesgos residuales y mejoras');
  tabla(['ID', 'Riesgo residual', 'Impacto', 'Acción de mejora', 'Control'], (S.riesgos || []).map(x => [x.id, x.descripcion, x.impacto, x.mejora, x.control]), [11, null, 16, 62, 18], 7.8);
  subtitulo('Coherencia con Gobierno TI');
  tabla(['Área', 'Cómo se cumple'], (S.gobierno || []).map(x => [x.area, x.descripcion]), [28, null], 8.5);
  subtitulo('Conclusión');
  parrafo(`El proyecto implementó ${ctrlOk} de ${(S.controles || []).length} controles NIST SP 800-53 (${ctrlVer} verificados con pruebas) sobre la infraestructura de Arcana Manager en AWS, con ${aprob} de ${(S.pruebas || []).length} pruebas aprobadas. Los riesgos que quedan están identificados con su impacto y una acción de mejora concreta, y se priorizan los de impacto medio: zona única, respaldos dentro de la misma instancia, registros solo locales y parches de bd-16.`);

  // ---------- Contraportada institucional ----------
  doc.addPage();
  const cw = 99.5, ch = cw * 815 / 565;
  doc.addImage(CONTRA, 'JPEG', (W - cw) / 2, BANDA_H + (ABAJO - BANDA_H - ch) / 2, cw, ch, 'inacap-contra', 'FAST');

  // ---------- Página 2: contenido y datos del proyecto ----------
  doc.insertPage(2);
  doc.setPage(2);
  y = ARRIBA + 2;
  fuente('normal', 18, ROJO); doc.text('Contenido', W / 2, y + 6, { align: 'center' }); y += 16;
  for (const [n, t, pag] of secciones) {
    fuente('normal', 11);
    const izq = limpiar(`${n} ${t}`), num = String(pag + 1);
    doc.text(izq, MX, y); doc.text(num, W - MX, y, { align: 'right' });
    // línea de puntos entre el título y el número de página
    const x0 = MX + doc.getTextWidth(izq) + 2, x1 = W - MX - doc.getTextWidth(num) - 2;
    doc.setDrawColor(150); doc.setLineWidth(0.2); doc.setLineDashPattern([0.4, 1.2], 0); doc.line(x0, y, x1, y); doc.setLineDashPattern([], 0);
    y += 7.5;
  }
  y += 6;
  subtitulo('Datos del proyecto', false);
  tabla(['Dato', 'Valor'], [
    ['Evaluación', p.evaluacion], ['Caso', p.tematica], ['Sistema de gestión', p.urlSistema], ['Repositorio', p.urlRepositorio],
    ['Datos actualizados', p.actualizado], ['Informe generado', new Date().toLocaleString('es-CL')],
  ].map(f => f.map(x => x ?? '')), [50, null]);
  subtitulo('Indicadores', false);
  tabla(['Indicador', 'Valor'], [
    ['Avance (tareas hechas)', `${avance}% (${hechas} de ${tareas.length})`],
    ['Controles NIST implementados', `${ctrlOk} de ${(S.controles || []).length} (${ctrlVer} verificados con pruebas)`],
    ['Pruebas aprobadas', `${aprob} de ${(S.pruebas || []).length}`],
    ['Evidencias', String((S.evidencias || []).length)],
    ['Hallazgos / riesgos residuales', `${(S.hallazgos || []).length} / ${(S.riesgos || []).length}`],
  ], [70, null]);

  // ---------- Banda superior y línea de pie en todas las páginas; número de página en las interiores ----------
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    doc.addImage(BANDA, 'JPEG', 0, 0, W, BANDA_H, 'inacap-banda', 'FAST');
    doc.addImage(PIE, 'JPEG', 0, H - 2.2, W, 2.2, 'inacap-pie', 'FAST');
    if (i > 1 && i < total) {
      fuente('normal', 8, GRIS);
      doc.text(limpiar(`${p.asignatura || 'TI3062'} · ${p.estudiante || ''}`), MX, H - 6);
      doc.text(`Página ${i} de ${total}`, W - MX, H - 6, { align: 'right' });
    }
  }
  const nombre = `informe-ti3062-${p.nn || 'NN'}.pdf`;
  doc.save(nombre);
  return { paginas: total, nombre };
}

// Informe técnico en PDF (secciones 0 a 7) generado en el navegador desde los datos del proyecto.
// Usa jsPDF y jspdf-autotable (vendor/, licencia MIT). No envía nada a ningún servidor.

const AZUL = [19, 40, 110], AMBAR = [214, 140, 40], GRIS = [90, 90, 100], TEXTO = [25, 25, 30];
const MARGEN = 18;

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
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), ANCHO = W - 2 * MARGEN;
  let y = MARGEN;
  const secciones = [];

  const espacio = (alto) => { if (y + alto > H - MARGEN - 8) { doc.addPage(); y = MARGEN + 4; } };
  const titulo = (n, texto) => {
    doc.addPage(); y = MARGEN + 4;
    secciones.push([n, texto, doc.getNumberOfPages()]);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(18); doc.setTextColor(...AZUL);
    doc.text(limpiar(`${n}. ${texto}`), MARGEN, y + 6);
    doc.setDrawColor(...AMBAR); doc.setLineWidth(0.8); doc.line(MARGEN, y + 9, MARGEN + 40, y + 9);
    y += 18;
  };
  const subtitulo = (texto) => {
    espacio(14);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(...AZUL);
    doc.text(limpiar(texto), MARGEN, y + 4); y += 9;
  };
  const parrafo = (texto, tam = 10) => {
    if (!texto) return;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(tam); doc.setTextColor(...TEXTO);
    const lineas = doc.splitTextToSize(limpiar(texto), ANCHO);
    for (const l of lineas) { espacio(5.2); doc.text(l, MARGEN, y + 3.6); y += tam * 0.48; }
    y += 2.5;
  };
  const vinetas = (items, tam = 10) => {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(tam); doc.setTextColor(...TEXTO);
    for (const it of lista(items)) {
      const lineas = doc.splitTextToSize(limpiar(it), ANCHO - 6);
      lineas.forEach((l, i) => { espacio(5.2); if (i === 0) doc.text('•', MARGEN + 1, y + 3.6); doc.text(l, MARGEN + 6, y + 3.6); y += tam * 0.48; });
      y += 1;
    }
    y += 2;
  };
  const tabla = (cab, filas, anchos, tam = 8) => {
    if (!filas.length) { parrafo('Sin registros.', 9); return; }
    autoTable({
      startY: y, margin: { left: MARGEN, right: MARGEN, top: MARGEN + 4, bottom: MARGEN + 8 },
      head: [cab.map(limpiar)], body: filas.map(f => f.map(limpiar)),
      styles: { font: 'helvetica', fontSize: tam, cellPadding: 1.6, overflow: 'linebreak', textColor: TEXTO, lineColor: [210, 210, 220], lineWidth: 0.1, valign: 'top' },
      headStyles: { fillColor: AZUL, textColor: 255, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [245, 246, 250] },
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

  // ---------- 0. Portada ----------
  secciones.push([0, 'Portada', 1]);
  doc.setFillColor(...AZUL); doc.rect(0, 0, W, 62, 'F');
  doc.setFillColor(...AMBAR); doc.rect(0, 62, W, 2, 'F');
  doc.setTextColor(255); doc.setFont('helvetica', 'bold'); doc.setFontSize(22);
  doc.text('Informe técnico', MARGEN, 30);
  doc.setFontSize(13); doc.setFont('helvetica', 'normal');
  doc.text(doc.splitTextToSize(limpiar(p.evaluacion || ''), ANCHO), MARGEN, 40);
  y = 78;
  doc.setTextColor(...AZUL); doc.setFont('helvetica', 'bold'); doc.setFontSize(15);
  doc.text(doc.splitTextToSize(limpiar(p.tematica || ''), ANCHO), MARGEN, y); y += 16;
  tabla(['Dato', 'Valor'], [
    ['Estudiante', p.estudiante], ['Número de lista (NN)', p.nn], ['Asignatura', p.asignatura], ['Docente', p.docente], ['Sede', p.sede],
    ['Sistema de gestión', p.urlSistema], ['Repositorio', p.urlRepositorio],
    ['Datos actualizados', p.actualizado], ['Informe generado', new Date().toLocaleString('es-CL')],
  ].map(f => f.map(x => x ?? '')), [55, null], 10);
  subtitulo('Indicadores del proyecto');
  tabla(['Indicador', 'Valor'], [
    ['Avance (tareas hechas)', `${avance}% (${hechas} de ${tareas.length})`],
    ['Controles NIST implementados', `${ctrlOk} de ${(S.controles || []).length} (${ctrlVer} verificados con pruebas)`],
    ['Pruebas aprobadas', `${aprob} de ${(S.pruebas || []).length}`],
    ['Evidencias', String((S.evidencias || []).length)],
    ['Hallazgos / riesgos residuales', `${(S.hallazgos || []).length} / ${(S.riesgos || []).length}`],
  ], [80, null], 10);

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
  if (sel.requerimientos) { subtitulo('Requerimientos que cubre'); vinetas(sel.requerimientos); }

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
  parrafo('Capturas tomadas durante la implementación y las pruebas, con el hostname visible. No incluyen llaves privadas, códigos QR, secretos MFA ni códigos de emergencia.', 9);
  for (const e of S.evidencias || []) {
    const dim = e.imagen ? await medidas(e.imagen) : null;
    let w = ANCHO, h = 0;
    if (dim) { h = w * dim[1] / dim[0]; if (h > 105) { h = 105; w = h * dim[0] / dim[1]; } }
    const desc = doc.splitTextToSize(limpiar(`${e.descripcion || ''}  [${e.referencia || ''}]`), ANCHO);
    espacio(8 + desc.length * 4.2 + h + 6);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(...AZUL);
    doc.text(limpiar(`${e.id} · ${e.titulo || ''}`), MARGEN, y + 4); y += 6.5;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...GRIS);
    doc.text(desc, MARGEN, y + 3); y += desc.length * 4.2 + 1.5;
    if (dim) {
      const fmt = e.imagen.startsWith('data:image/png') ? 'PNG' : 'JPEG';
      try { doc.addImage(e.imagen, fmt, MARGEN, y, w, h, undefined, 'FAST'); } catch (x) { /* imagen no compatible */ }
      doc.setDrawColor(200); doc.setLineWidth(0.2); doc.rect(MARGEN, y, w, h);
      y += h + 7;
    }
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

  // ---------- Índice (página 2) y pie de página ----------
  doc.insertPage(2);
  doc.setPage(2);
  y = MARGEN + 4;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(18); doc.setTextColor(...AZUL); doc.text('Contenido', MARGEN, y + 6);
  doc.setDrawColor(...AMBAR); doc.setLineWidth(0.8); doc.line(MARGEN, y + 9, MARGEN + 40, y + 9);
  y += 20;
  doc.setFontSize(12);
  for (const [n, t, pag] of secciones) {
    const real = pag === 1 ? 1 : pag + 1;
    doc.setFont('helvetica', 'normal'); doc.setTextColor(...TEXTO);
    doc.text(limpiar(`${n}.  ${t}`), MARGEN, y);
    doc.text(String(real), W - MARGEN, y, { align: 'right' });
    doc.setDrawColor(220); doc.setLineWidth(0.2); doc.line(MARGEN, y + 2, W - MARGEN, y + 2);
    y += 10;
  }
  const total = doc.getNumberOfPages();
  for (let i = 2; i <= total; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...GRIS);
    doc.text(limpiar(`${p.asignatura || 'TI3062'} · NN ${p.nn || ''} · ${p.estudiante || ''}`), MARGEN, H - 10);
    doc.text(`Página ${i} de ${total}`, W - MARGEN, H - 10, { align: 'right' });
  }
  const nombre = `informe-ti3062-${p.nn || 'NN'}.pdf`;
  doc.save(nombre);
  return { paginas: total, nombre };
}

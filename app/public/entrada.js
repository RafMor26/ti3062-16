// Arcana Manager · arranque de la pantalla de entrada.
// Si el equipo no soporta WebGL o la escena no carga, se muestra directamente el inicio de sesión.
const cont = document.getElementById('escena3d');
const encender = () => {
  document.body.classList.add('encendido');
  setTimeout(() => document.querySelector('.monitor input[name="usuario"]')?.focus({ preventScroll: true }), 650);
};
const apagar = () => {
  document.activeElement?.blur();
  document.body.classList.remove('encendido');
};
if (cont) {
  document.body.classList.add('con3d');
  let escena = null;
  const boton = cont.querySelector('.entrar-teclado');
  boton?.addEventListener('click', () => (escena ? escena.entrar() : encender()));
  // "Volver al escritorio": la cámara se aleja del monitor con la misma animación de entrada, al revés
  document.querySelector('.volver')?.addEventListener('click', () => escena?.salir());
  addEventListener('keydown', e => {
    if (e.key === 'Enter' && !document.body.classList.contains('encendido')) { e.preventDefault(); boton?.click(); }
    if (e.key === 'Escape' && document.body.classList.contains('encendido')) escena?.salir();
  });
  import('./entrada3d.js')
    .then(m => { escena = m.iniciarEntrada(cont, { alEntrar: encender, alSalir: apagar, saltar: cont.dataset.saltar === '1', apagado: cont.dataset.apagado === '1' }); })
    .catch(e => { console.warn('Sin escena 3D:', e); document.body.classList.add('sin3d'); encender(); });
}

// Arcana Manager · arranque de la pantalla de entrada.
// Si el equipo no soporta WebGL o la escena no carga, se muestra directamente el inicio de sesión.
const cont = document.getElementById('escena3d');
const encender = () => {
  document.body.classList.add('encendido');
  setTimeout(() => document.querySelector('.monitor input[name="usuario"]')?.focus(), 650);
};
if (cont) {
  document.body.classList.add('con3d');
  let escena = null;
  const boton = cont.querySelector('.entrar-teclado');
  boton?.addEventListener('click', () => (escena ? escena.entrar() : encender()));
  addEventListener('keydown', e => {
    if (e.key === 'Enter' && !document.body.classList.contains('encendido')) { e.preventDefault(); boton?.click(); }
  });
  import('./entrada3d.js')
    .then(m => { escena = m.iniciarEntrada(cont, { alEntrar: encender, saltar: cont.dataset.saltar === '1' }); })
    .catch(e => { console.warn('Sin escena 3D:', e); encender(); });
}

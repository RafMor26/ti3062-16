// Arcana Manager · al presionar "Apagar", la pantalla del monitor se apaga como un CRT antes de cerrar la sesión.
// La sesión se cierra en el servidor (por eso la página se recarga); esto solo anima la espera.
const form = document.querySelector('form.salir');
if (form && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  form.addEventListener('submit', e => {
    if (form.dataset.enviando) return;
    e.preventDefault();
    form.dataset.enviando = '1';
    document.body.classList.add('apagando');
    setTimeout(() => form.submit(), 650);
  });
}

// Acciones destructivas (eliminar temporada): piden confirmación antes de enviarse
for (const f of document.querySelectorAll('form[data-confirmar]')) {
  f.addEventListener('submit', e => { if (!confirm(f.dataset.confirmar)) e.preventDefault(); });
}

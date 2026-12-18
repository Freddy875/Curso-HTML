const botonesTema = document.querySelectorAll('.temas__boton');
const raiz = document.documentElement;

botonesTema.forEach((boton) => {
  boton.addEventListener('click', () => {
    const tema = boton.dataset.tema;
    raiz.setAttribute('data-tema', tema);

    botonesTema.forEach((b) => b.classList.remove('temas__boton--activo'));
    boton.classList.add('temas__boton--activo');
  });
});
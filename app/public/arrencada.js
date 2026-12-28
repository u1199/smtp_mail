// S'executa abans de pintar res: fins que no se sap si hi ha sessió, no s'ensenya cap pantalla que després canviaria.
(() => {
  const arrel = document.documentElement.classList, publica = ['', '#inici', '#com', '#usos', '#prudencia', '#dev'].includes(location.hash);
  arrel.add('carregant');
  if (!publica || location.hash === '#dev') arrel.add('carregant-vista');
  setTimeout(() => arrel.remove('carregant', 'carregant-vista'), 5000); // per si alguna cosa no carrega
})();

// S'executa abans de pintar res: fins que no se sap si hi ha sessió, no s'ensenya cap pantalla que després canviaria.
{
  const classes = document.documentElement.classList;
  const portada = ['', '#inici', '#com', '#usos', '#prudencia'].includes(location.hash);
  classes.add('carregant');                         // amaga els botons de la capçalera
  if (!portada) classes.add('carregant-vista');     // i també la pantalla
  setTimeout(() => classes.remove('carregant', 'carregant-vista'), 5000); // per si alguna cosa no carrega
}

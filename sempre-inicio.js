// "Sempre neste site" — document_start, nos domínios que o usuário escolheu (registrado por background.js).
// Em página com cara de matéria (urlTemCaraDeMateria, de sites.js), esconde o original até leitura.js trocar
// a página, para não piscar. Se a leitura nunca chegar (script não rodou), a página reaparece depois de 10 s.
(function () {
  'use strict';
  try {
    if (typeof urlTemCaraDeMateria !== 'function' || !urlTemCaraDeMateria(location)) return;
    var oculta = document.createElement('style');
    oculta.id = 'leitura-oculta';
    oculta.textContent = 'html{background:#FBF8F2}body{opacity:0 !important}';
    document.documentElement.appendChild(oculta);
    setTimeout(function () {
      try {
        var s = document.getElementById('leitura-oculta');
        if (s && s.parentNode) s.parentNode.removeChild(s);
      } catch (e) {}
    }, 10000);
  } catch (e) {}
})();

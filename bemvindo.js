// Boas-vindas: preenche o atalho atual e abre a página de opções. O desenho vive em bemvindo.html e bemvindo.css.
(function () {
  'use strict';

  async function atalho() {
    var texto = '';
    try {
      var cmds = await chrome.commands.getAll();
      for (var i = 0; i < cmds.length; i++) if (cmds[i].name === 'ler-em-silencio') texto = cmds[i].shortcut || '';
    } catch (e) {}
    var els = document.querySelectorAll('[data-campo="atalho"]');
    for (var j = 0; j < els.length; j++) els[j].textContent = texto;
  }

  var gerenciar = document.getElementById('gerenciar');
  if (gerenciar) {
    gerenciar.addEventListener('click', function (ev) {
      ev.preventDefault();
      try { chrome.runtime.openOptionsPage(); } catch (e) { location.href = 'opcoes.html'; }
    });
  }

  atalho();
})();

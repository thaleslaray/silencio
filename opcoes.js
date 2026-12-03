// Página de opções: lista os sites do "Sempre neste site" e deixa remover. O desenho vive em opcoes.html e opcoes.css.
(function () {
  'use strict';

  var lista = document.getElementById('escolhidos');
  var modelo = document.getElementById('modelo-site');

  function desenhar(sites) {
    lista.replaceChildren();
    sites.forEach(function (e) {
      var li = modelo.content.firstElementChild.cloneNode(true);
      li.querySelector('.dominio').textContent = e.dominio;
      li.setAttribute('data-dominio', e.dominio);
      var botao = li.querySelector('.remover');
      botao.addEventListener('click', async function () {
        botao.disabled = true;
        // mesmo caminho do painel: o background tira regra, scripts, entrada da lista e a permissão
        try { await chrome.runtime.sendMessage({ tipo: 'sempre-desligar', dominio: e.dominio }); } catch (err) {}
        carregar();
      });
      lista.appendChild(li);
    });
    document.body.dataset.vazio = sites.length ? 'nao' : 'sim';
  }

  async function carregar() {
    var l = {};
    try { l = await chrome.storage.local.get('sempre'); } catch (e) {}
    desenhar(Array.isArray(l.sempre) ? l.sempre : []);
  }

  async function atalho() {
    var texto = '';
    try {
      var cmds = await chrome.commands.getAll();
      for (var i = 0; i < cmds.length; i++) if (cmds[i].name === 'ler-em-silencio') texto = cmds[i].shortcut || '';
    } catch (e) {}
    var els = document.querySelectorAll('[data-campo="atalho"]');
    for (var j = 0; j < els.length; j++) els[j].textContent = texto;
  }

  var link = document.getElementById('atalhos');
  if (link) {
    link.addEventListener('click', function (ev) {
      ev.preventDefault();
      chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
    });
  }

  try {
    chrome.storage.onChanged.addListener(function (mudancas, area) {
      if (area === 'local' && mudancas.sempre) carregar();
    });
  } catch (e) {}

  carregar();
  atalho();
})();

// Painel do ícone: pede o estado da aba ao background e liga os botões.
// O desenho vive em popup.html e popup.css; aqui só o comportamento.
(function () {
  'use strict';

  var ESTADOS_FINAIS = ['nao-materia', 'proibido', 'falhou'];
  var tabId = 0;

  function campo(nome, valor) {
    var els = document.querySelectorAll('[data-campo="' + nome + '"]');
    for (var i = 0; i < els.length; i++) els[i].textContent = valor;
  }

  function mostrar(estado) {
    document.body.dataset.estado = estado;
  }

  function numero(n) {
    return (Number(n) || 0).toLocaleString('pt-BR');
  }

  async function iniciar() {
    var abas = await chrome.tabs.query({ active: true, currentWindow: true });
    var aba = abas && abas[0];
    if (!aba || !aba.id) { mostrar('proibido'); return; }
    tabId = aba.id;
    var r;
    try {
      r = await chrome.runtime.sendMessage({ tipo: 'estado-aba', tabId: tabId });
    } catch (e) {
      r = null;
    }
    if (!r) { mostrar('proibido'); return; }
    campo('host', r.host || '');
    campo('contagem', numero(r.contagem));
    campo('total', numero(r.total));
    campo('atalho', r.atalho || '');
    mostrar(r.estado || 'outro');
    await iniciarSempre(r);
  }

  // ---------- Sempre neste site ----------
  var PORTAIS = /(^|\.)(uol\.com\.br|globo\.com|nytimes\.com|estadao\.com\.br)$/;
  var chave = document.getElementById('sempre');
  var dominio = '';
  var hostDaAba = '';

  // o domínio e os subdomínios; IP e nome sem ponto (localhost) só o próprio
  function origensDe(d) {
    if (/^[0-9.]+$/.test(d) || d.indexOf('.') === -1) return ['*://' + d + '/*'];
    return ['*://' + d + '/*', '*://*.' + d + '/*'];
  }

  function definirSempre(estado) {
    document.body.dataset.sempre = estado;
    if (chave) chave.checked = estado === 'ligado' || estado === 'pedindo';
  }

  async function iniciarSempre(r) {
    var ocultar = ['proibido', 'portal-materia', 'carregando'].indexOf(r.estado) !== -1 ||
      !r.host || PORTAIS.test(r.host) || !/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/i.test(r.host);
    if (ocultar) { document.body.dataset.sempre = 'oculto'; return; }
    dominio = r.host.toLowerCase();
    hostDaAba = r.hostCompleto || dominio;
    campo('dominio', dominio);
    var ligado = false;
    try {
      var l = await chrome.storage.local.get('sempre');
      var naLista = (l.sempre || []).some(function (e) { return e.dominio === dominio; });
      ligado = naLista && await chrome.permissions.contains({ origins: origensDe(dominio) });
    } catch (e) {}
    definirSempre(ligado ? 'ligado' : 'desligado');
  }

  if (chave) {
    chave.addEventListener('change', function () {
      if (!dominio) return;
      var d = dominio;
      if (chave.checked) {
        // Tudo na mesma volta do clique (gesto do usuário): grava o pendente e pede a permissão.
        // O Chrome pode fechar este painel quando o diálogo abre; quem configura é o background (permissions.onAdded).
        document.body.dataset.sempre = 'pedindo';
        chave.disabled = true;
        try { chrome.storage.session.set({ 'sempre-pendente': d }); } catch (e) {}
        var pedido;
        try { pedido = chrome.permissions.request({ origins: origensDe(d) }); } catch (e) { pedido = Promise.resolve(false); }
        pedido.then(async function (ok) {
          if (ok) {
            // confirma com o background (idempotente: o onAdded pode ter chegado primeiro) e só então mostra "ligado"
            var res = null;
            try { res = await chrome.runtime.sendMessage({ tipo: 'sempre-ligar', dominio: d, host: hostDaAba }); } catch (e) {}
            definirSempre(res && res.ok ? 'ligado' : 'desligado');
          } else {
            try { chrome.storage.session.remove('sempre-pendente'); } catch (e) {}
            definirSempre('desligado');
          }
          chave.disabled = false;
        }, function () {
          try { chrome.storage.session.remove('sempre-pendente'); } catch (e) {}
          definirSempre('desligado');
          chave.disabled = false;
        });
      } else {
        chave.disabled = true;
        chrome.runtime.sendMessage({ tipo: 'sempre-desligar', dominio: d }).catch(function () {}).then(function () {
          definirSempre('desligado');
          chave.disabled = false;
        });
      }
    });
  }

  var gerenciar = document.getElementById('gerenciar');
  if (gerenciar) {
    gerenciar.addEventListener('click', function (ev) {
      ev.preventDefault();
      try { chrome.runtime.openOptionsPage(); } catch (e) { chrome.tabs.create({ url: chrome.runtime.getURL('opcoes.html') }); }
      window.close();
    });
  }

  var ler = document.getElementById('ler');
  if (ler) {
    ler.addEventListener('click', async function () {
      if (document.body.dataset.estado !== 'outro') return; // já verificando
      mostrar('verificando');
      var r;
      try {
        r = await chrome.runtime.sendMessage({ tipo: 'ler-universal', tabId: tabId });
      } catch (e) {
        r = { ok: false, motivo: 'falhou' };
      }
      if (r && r.ok) { window.close(); return; }
      var motivo = r && r.motivo;
      mostrar(ESTADOS_FINAIS.indexOf(motivo) !== -1 ? motivo : 'falhou');
    });
  }

  var original = document.getElementById('original');
  if (original) {
    original.addEventListener('click', async function () {
      try { await chrome.runtime.sendMessage({ tipo: 'ver-original', tabId: tabId }); } catch (e) {}
      window.close();
    });
  }

  iniciar();
})();

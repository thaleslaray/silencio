// Service worker: conta popups bloqueados e atualiza o ícone da extensão.
'use strict';

var VERDE = '#1E8E3E';

var ICONE_VERDE = {
  16: 'icons/verde-16.png',
  32: 'icons/verde-32.png',
  48: 'icons/verde-48.png',
  128: 'icons/verde-128.png'
};
var ICONE_CINZA = {
  16: 'icons/cinza-16.png',
  32: 'icons/cinza-32.png',
  48: 'icons/cinza-48.png',
  128: 'icons/cinza-128.png'
};

function chaveAba(tabId) {
  return 'aba:' + tabId;
}

// Fila para serializar gravações e não perder contagens concorrentes
var fila = Promise.resolve();
function enfileirar(fn) {
  fila = fila.then(fn).catch(function () {});
  return fila;
}

// Lê a contagem da aba (session) e o total acumulado (local)
async function lerContagens(tabId) {
  var contagem = 0;
  var total = 0;
  try {
    var s = await chrome.storage.session.get(chaveAba(tabId));
    contagem = Number(s[chaveAba(tabId)]) || 0;
  } catch (e) {}
  try {
    var l = await chrome.storage.local.get('total');
    total = Number(l.total) || 0;
  } catch (e) {}
  return { contagem: contagem, total: total };
}

// Soma n na aba e no total, depois atualiza o ícone
async function registrarVarios(tabId, n) {
  try {
    n = Math.floor(Number(n)) || 0;
    if (n <= 0) return; // nada removido: não conta e o ícone continua cinza
    var c = await lerContagens(tabId);
    var objSessao = {};
    objSessao[chaveAba(tabId)] = c.contagem + n;
    await chrome.storage.session.set(objSessao);
    await chrome.storage.local.set({ total: c.total + n });
    await atualizarIcone(tabId);
  } catch (e) {}
}

// Soma 1 na aba e no total
async function registrar(tabId) {
  return registrarVarios(tabId, 1);
}

// Cinza sem número = nada bloqueado; verde com número = popups bloqueados na aba
async function atualizarIcone(tabId) {
  try {
    var c = await lerContagens(tabId);
    var contagem = c.contagem;
    var total = c.total;

    if (contagem > 0) {
      await chrome.action.setBadgeText({ tabId: tabId, text: String(contagem) });
      await chrome.action.setBadgeBackgroundColor({ tabId: tabId, color: VERDE });
      try {
        // pode não existir em versões antigas do Chrome
        await chrome.action.setBadgeTextColor({ tabId: tabId, color: '#FFFFFF' });
      } catch (e) {}
      await chrome.action.setIcon({ tabId: tabId, path: ICONE_VERDE });
      await chrome.action.setTitle({
        tabId: tabId,
        title: 'Silêncio — ' + contagem + ' anúncio(s) e popup(s) removido(s) nesta aba · ' + total + ' no total'
      });
    } else {
      await chrome.action.setBadgeText({ tabId: tabId, text: '' });
      await chrome.action.setIcon({ tabId: tabId, path: ICONE_CINZA });
      await chrome.action.setTitle({
        tabId: tabId,
        title: 'Silêncio — nenhum popup nesta aba · ' + total + ' no total'
      });
    }
  } catch (e) {
    // aba pode ter sido fechada; ignorar
  }
}

// Garante que o total exista
async function iniciarTotal() {
  try {
    var l = await chrome.storage.local.get('total');
    if (typeof l.total !== 'number') {
      await chrome.storage.local.set({ total: 0 });
    }
  } catch (e) {}
}

// Aviso do content script: um modal foi removido do DOM
try {
  chrome.runtime.onMessage.addListener(function (msg, sender) {
    try {
      if (msg && msg.tipo === 'popup-removido' && sender && sender.tab && sender.tab.id > 0) {
        enfileirar(function () { return registrar(sender.tab.id); });
      } else if (msg && msg.tipo === 'leitura' && sender && sender.tab && sender.tab.id > 0) {
        var n = Math.floor(Number(msg.removidos)) || 0;
        if (n <= 0) return;
        enfileirar(function () { return registrarVarios(sender.tab.id, n); });
      }
    } catch (e) {}
  });
} catch (e) {}

// URLs de matéria (mesmos critérios de sites.js e das regras 5 e 9)
var URLS_MATERIA = [
  // por extensão de arquivo (igual à regra 5 do rules.json); a leitura decide pelo conteúdo
  /^https:\/\/([a-z0-9-]+\.)*(uol\.com\.br|globo\.com|nytimes\.com)\/([^?#]*\.[gs]?html?|live\/[^?#]+)([?#]|$)/,
  // Estadão: /<seção>/.../<slug>/ com slug de 5 palavras ou mais (mesma alternativa da regra 5)
  /^https:\/\/([a-z0-9-]+\.)*estadao\.com\.br\/([^\/?#]+\/)+[a-z0-9]+(-[a-z0-9]+){4,}\/([?#]|$)/
];

function ehMateria(url) {
  if (!url || /[?&]original=1/.test(url)) return false;
  for (var i = 0; i < URLS_MATERIA.length; i++) if (URLS_MATERIA[i].test(url)) return true;
  return false;
}

// Rede de segurança: quando uma matéria termina de carregar (inclusive vinda de pré-renderização),
// injeta o modo leitura de novo; leitura.js não faz nada se a página já estiver montada.
function garantirLeitura(tabId, url) {
  try {
    if (!chrome.scripting || !ehMateria(url)) return;
    chrome.scripting.executeScript({
      target: { tabId: tabId },
      files: ['sites.js', 'leitura.js']
    }).catch(function () {});
  } catch (e) {}
}

// Hosts dos portais cobertos
var HOSTS_SITES = /(^|\.)(uol\.com\.br|globo\.com|nytimes\.com|estadao\.com\.br)$/;

// Páginas entregues por Service Worker não recebem o cabeçalho CSP da regra de rede.
// sem-sw.js já impede a página de registrar Service Workers novos; então basta apagar os antigos
// (e o cache deles) uma única vez por origem em cada sessão do navegador. As origens já limpas ficam em
// chrome.storage.session (o service worker da extensão dorme e a memória zera); o Set cobre as chamadas
// simultâneas, que chegam antes de a gravação terminar.
var limpezaEmAndamento = new Set();
async function limparServiceWorker(url) {
  var origem = '';
  var dono = false; // só quem marcou a origem como em andamento a desmarca
  try {
    if (!chrome.browsingData || !url) return;
    var u = new URL(url);
    if (!HOSTS_SITES.test(u.hostname)) return;
    origem = u.origin;
    if (limpezaEmAndamento.has(origem)) return;
    limpezaEmAndamento.add(origem);
    dono = true;
    // uma chave por origem: gravações de origens diferentes não se sobrescrevem
    var chave = 'sw-limpa:' + origem;
    var s = await chrome.storage.session.get(chave);
    if (s[chave]) return;
    var marca = {};
    marca[chave] = true;
    await chrome.storage.session.set(marca);
    await chrome.browsingData.remove({ origins: [origem] }, { serviceWorkers: true, cacheStorage: true });
  } catch (e) {}
  finally {
    // origem já gravada em storage.session: não precisa mais do marcador em memória
    if (dono) limpezaEmAndamento.delete(origem);
  }
}

// Navegação nova na aba: zera a contagem (só quando há info.url)
try {
  chrome.tabs.onUpdated.addListener(function (tabId, info, tab) {
    try {
      if (info && info.status === 'complete') {
        garantirLeitura(tabId, tab && tab.url);
      }
      if (info && info.status === 'loading' && info.url) {
        limparServiceWorker(info.url);
        enfileirar(async function () {
          try {
            await chrome.storage.session.remove(chaveAba(tabId));
          } catch (e) {}
          await atualizarIcone(tabId);
        });
      }
    } catch (e) {}
  });
} catch (e) {}

// Aba fechada: limpa o estado
try {
  chrome.tabs.onRemoved.addListener(function (tabId) {
    try {
      chrome.storage.session.remove(chaveAba(tabId)).catch(function () {});
    } catch (e) {}
  });
} catch (e) {}

try {
  chrome.runtime.onInstalled.addListener(function () {
    iniciarTotal().catch(function () {});
    try {
      var origens = ['https://www.globo.com', 'https://g1.globo.com', 'https://ge.globo.com', 'https://oglobo.globo.com',
        'https://gshow.globo.com', 'https://revistaquem.globo.com', 'https://revistamonet.globo.com', 'https://valor.globo.com',
        'https://extra.globo.com', 'https://www.uol.com.br', 'https://noticias.uol.com.br', 'https://www1.folha.uol.com.br', 'https://www.bol.uol.com.br', 'https://www.nytimes.com', 'https://www.estadao.com.br'];
      if (chrome.browsingData) chrome.browsingData.remove({ origins: origens }, { serviceWorkers: true, cacheStorage: true }).catch(function () {});
    } catch (e) {}
  });
  chrome.runtime.onStartup.addListener(function () {
    iniciarTotal().catch(function () {});
  });
} catch (e) {}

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
  // Estadão: /<seção>/.../<slug>/ com slug de 5 palavras ou mais (mesmo critério da regra 16)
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
    if (!HOSTS_SITES.test(u.hostname) && !(await dominioLigado(u.hostname))) return;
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
  chrome.runtime.onInstalled.addListener(function (detalhes) {
    // primeira instalação: abre o passo a passo (bemvindo.html). Atualização não abre nada.
    if (detalhes && detalhes.reason === 'install') {
      try { chrome.tabs.create({ url: chrome.runtime.getURL('bemvindo.html') }).catch(function () {}); } catch (e) {}
    }
    iniciarTotal().catch(function () {});
    reconciliarSempre();
    try {
      var origens = ['https://www.globo.com', 'https://g1.globo.com', 'https://ge.globo.com', 'https://oglobo.globo.com',
        'https://gshow.globo.com', 'https://revistaquem.globo.com', 'https://revistamonet.globo.com', 'https://valor.globo.com',
        'https://extra.globo.com', 'https://www.uol.com.br', 'https://noticias.uol.com.br', 'https://www1.folha.uol.com.br', 'https://www.bol.uol.com.br', 'https://www.nytimes.com', 'https://www.estadao.com.br'];
      if (chrome.browsingData) chrome.browsingData.remove({ origins: origens }, { serviceWorkers: true, cacheStorage: true }).catch(function () {});
    } catch (e) {}
  });
  chrome.runtime.onStartup.addListener(function () {
    iniciarTotal().catch(function () {});
    reconciliarSempre();
  });
} catch (e) {}

// =====================================================================================================
// Modo universal: botão "Ler em silêncio" (painel do ícone ou atalho) em qualquer site http(s).
// Só usa "activeTab": o acesso à aba vale depois do clique ou do atalho, sem permissão de site na instalação.
// Fluxo: foto da página -> regra de sessão (CSP "script-src 'none'" só nesta aba e nesta URL) -> recarrega ->
// injeta Readability + sites.js + leitura.js com window.__silencioUniversal.
// Estado por aba em chrome.storage.session (o service worker dorme e a memória zera):
//   'foto:<tabId>'      foto da página tirada antes de recarregar (html, ou o artigo do Readability se o html passar de ~4 MB)
//   'universal:<tabId>' { url (sem #hash), estado: 'recarregando' | 'carregando' | 'ativo' }
//   'falhou:<tabId>'    a leitura não montou; o painel mostra "falhou" uma vez e apaga
//   'regras'            mapa tabId -> id da regra de sessão (ids a partir de 100000); 'regra-seq' é o último id usado
// =====================================================================================================

var LIMITE_FOTO = 4000000; // caracteres de html guardados na foto; acima disso guarda só o resultado do Readability
var ID_BASE_REGRA = 100000;
var CSP_UNIVERSAL = "script-src 'none'";
var COMANDO_LER = 'ler-em-silencio';

// Tudo que mexe no estado universal passa por esta fila: leituras e gravações de uma aba não se cruzam
var filaUniv = Promise.resolve();
function emFilaUniv(fn) {
  var p = filaUniv.then(fn);
  filaUniv = p.catch(function () {});
  return p;
}

function semHash(url) {
  return String(url || '').replace(/#.*$/, '');
}

// Páginas onde o Chrome não deixa extensão mexer (ou que não fazem sentido): não-http(s), Web Store, PDF
function ehProibida(url) {
  if (!url || !/^https?:\/\//i.test(url)) return true;
  var u;
  try { u = new URL(url); } catch (e) { return true; }
  if (u.hostname === 'chromewebstore.google.com') return true;
  if (u.hostname === 'chrome.google.com' && /^\/webstore/i.test(u.pathname)) return true;
  if (/\.pdf$/i.test(u.pathname)) return true;
  return false;
}

// ---- foto da página (roda dentro da aba; precisa ser autocontida, só usa globais de vendor/ e sites.js) ----
function fotoDaPagina(limite) {
  var r = { pdf: false, leitura: false, html: null, grande: false, url: location.href, removidos: 0, ld: null };
  try {
    if (document.contentType === 'application/pdf') { r.pdf = true; return r; }
  } catch (e) {}
  var ld = null;
  try { ld = metaJsonLd(document); } catch (e) {}
  r.ld = ld;
  // só o que aparece na tela vai na foto e conta para "é matéria": marca com `hidden` o que o CSS esconde, num clone
  // (a página real não muda), porque o html é lido depois num documento inerte, sem CSS (regra do sites.js)
  var clone = null;
  try {
    clone = document.documentElement.cloneNode(true);
    marcarEscondidos(document.documentElement, clone);
  } catch (e) { clone = null; }
  // sinal de matéria: JSON-LD de matéria ou isProbablyReaderable no que aparece (sem nenhum dos dois: não é matéria)
  var sinal = null;
  try { sinal = sinalDeMateria(clone || document); } catch (e) {}
  if (!sinal && ld && ld.ehMateria) sinal = 'ld';
  r.sinal = sinal;
  var leitura = !!sinal;
  r.leitura = leitura;
  if (!leitura) return r;
  try {
    var sel = 'iframe, [id^="google_ads"], .adsbygoogle, [class*="publicidade" i], [data-ad], ins.adsbygoogle';
    var els = document.querySelectorAll(sel);
    var n = 0;
    for (var i = 0; i < els.length; i++) {
      var pai = els[i].parentElement;
      if (pai && pai.closest(sel)) continue; // anúncio dentro de anúncio conta uma vez
      n++;
    }
    r.removidos = n;
  } catch (e) {}
  var html = clone ? clone.outerHTML : document.documentElement.outerHTML;
  if (html.length <= limite) r.html = html;
  else r.grande = true;
  return r;
}

// Roda o Readability na página viva (foto grande demais para guardar o html cru)
function artigoDaPagina() {
  try {
    var copia = document.cloneNode(true);
    marcarEscondidos(document, copia); // só o que aparece na tela entra no Readability
    var a = new Readability(copia, { charThreshold: 500, keepClasses: false }).parse();
    if (!a || !a.content) return null;
    return { content: a.content, title: a.title, byline: a.byline, siteName: a.siteName, publishedTime: a.publishedTime, excerpt: a.excerpt };
  } catch (e) {
    return null;
  }
}

// Marca a própria página viva (a aba acabou de recarregar sem scripts) com `hidden` no que o CSS dela esconde.
// Tem de rodar antes do insertCSS do leitura.css, que esconde o body inteiro: depois dele tudo pareceria escondido.
function marcarPaginaViva() {
  try {
    marcarEscondidos(document, document);
    window.__silencioVivoMarcado = true;
  } catch (e) {}
}

function definirUniversal(arg) {
  window.__silencioUniversal = arg;
}

async function resultadoDe(promessa) {
  var r = await promessa;
  return r && r[0] ? r[0].result : undefined;
}

// Passo 1: tira a foto. Devolve null se a página não pode ser lida pela extensão.
async function tirarFoto(tabId) {
  await chrome.scripting.executeScript({ target: { tabId: tabId }, files: ['vendor/Readability-readerable.js', 'sites.js'] });
  var f = await resultadoDe(chrome.scripting.executeScript({ target: { tabId: tabId }, func: fotoDaPagina, args: [LIMITE_FOTO] }));
  if (!f) return null;
  if (f.pdf) return { pdf: true };
  if (!f.leitura) return { leitura: false };
  var foto = { leitura: true, sinal: f.sinal, tipo: 'html', html: f.html, artigo: null, url: f.url, ld: f.ld, removidos: f.removidos };
  if (f.grande) foto = await fotoComoArtigo(tabId, foto);
  return foto;
}

async function fotoComoArtigo(tabId, foto) {
  await chrome.scripting.executeScript({ target: { tabId: tabId }, files: ['vendor/Readability.js'] });
  var artigo = await resultadoDe(chrome.scripting.executeScript({ target: { tabId: tabId }, func: artigoDaPagina }));
  foto.tipo = 'artigo';
  foto.html = null;
  foto.artigo = artigo || null;
  return foto;
}

async function guardarFoto(tabId, foto) {
  var chave = 'foto:' + tabId;
  var o = {};
  o[chave] = foto;
  try {
    await chrome.storage.session.set(o);
  } catch (e) {
    // cota do storage.session cheia (várias abas com foto grande): guarda só o artigo do Readability
    if (foto.tipo !== 'html') throw e;
    foto = await fotoComoArtigo(tabId, foto);
    o[chave] = foto;
    await chrome.storage.session.set(o);
  }
}

// ---- regra de sessão: um id estável por aba ----
async function idDaRegra(tabId) {
  var s = await chrome.storage.session.get(['regras', 'regra-seq']);
  var mapa = s.regras || {};
  if (mapa[tabId]) return mapa[tabId];
  var seq = Math.max(Number(s['regra-seq']) || 0, ID_BASE_REGRA - 1) + 1;
  mapa[tabId] = seq;
  await chrome.storage.session.set({ regras: mapa, 'regra-seq': seq });
  return seq;
}

// Passo 2: append de CSP "script-src 'none'" só no main_frame desta aba e desta URL exata (RE2)
async function criarRegra(tabId, url) {
  var id = await idDaRegra(tabId);
  var esc = semHash(url).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  await chrome.declarativeNetRequest.updateSessionRules({
    removeRuleIds: [id], // apaga a regra anterior da aba, se houver
    addRules: [{
      id: id,
      // a regra 6 do rules.json (allow, prioridade 3) cobre URLs com ?original=1; aí a nossa precisa passar dela
      priority: /[?&]original=1/.test(url) ? 4 : 1,
      action: {
        type: 'modifyHeaders',
        responseHeaders: [{ header: 'Content-Security-Policy', operation: 'append', value: CSP_UNIVERSAL }]
      },
      condition: { tabIds: [tabId], regexFilter: '^' + esc + '$', resourceTypes: ['main_frame'] }
    }]
  });
}

async function removerRegra(tabId) {
  var s = await chrome.storage.session.get('regras');
  var mapa = s.regras || {};
  var id = mapa[tabId];
  if (!id) return;
  try { await chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: [id] }); } catch (e) {}
  delete mapa[tabId];
  await chrome.storage.session.set({ regras: mapa });
}

// Apaga regra e chaves da aba (a chave 'falhou:' fica: o painel ainda vai mostrá-la)
async function limparUniversal(tabId) {
  try { await removerRegra(tabId); } catch (e) {}
  try { await chrome.storage.session.remove(['foto:' + tabId, 'universal:' + tabId]); } catch (e) {}
}

async function lerEstadoUniversal(tabId) {
  var chave = 'universal:' + tabId;
  var s = await chrome.storage.session.get(chave);
  return s[chave] || null;
}

async function gravarEstadoUniversal(tabId, st) {
  var o = {};
  o['universal:' + tabId] = st;
  await chrome.storage.session.set(o);
}

function recarregar(tabId) {
  return chrome.tabs.reload(tabId, { bypassCache: true }).catch(function () {});
}

// A leitura não montou: tira a regra, volta ao original e deixa o aviso para o painel
async function falhaUniversal(tabId) {
  await limparUniversal(tabId);
  var o = {};
  o['falhou:' + tabId] = true;
  try { await chrome.storage.session.set(o); } catch (e) {}
  await recarregar(tabId);
}

// "Ver original": sem regra, recarrega a URL limpa
async function verOriginal(tabId) {
  var st = await lerEstadoUniversal(tabId);
  if (!st) {
    // leitura automática ("Sempre neste site"): vai para a mesma URL com ?original=1 (a regra 6 deixa os scripts voltarem)
    try {
      var tab = await chrome.tabs.get(tabId);
      var h = new URL(tab.url).hostname;
      if (await dominioLigado(h) && !/[?&]original=1/.test(tab.url)) await irParaOriginal(tabId, tab.url);
    } catch (e) {}
    return;
  }
  // leitura universal: num domínio do "Sempre neste site" os scripts de terceiros só voltam com ?original=1
  // (a regra allowAllRequests do domínio); fora do Sempre, só recarrega a URL limpa
  var vaiParaOriginal = false;
  var urlAba = '';
  try {
    var t = await chrome.tabs.get(tabId);
    urlAba = t.url || '';
    vaiParaOriginal = (await dominioLigado(new URL(urlAba).hostname)) && !/[?&]original=1/.test(urlAba);
  } catch (e) {}
  await limparUniversal(tabId);
  if (vaiParaOriginal) { try { await irParaOriginal(tabId, urlAba); } catch (e) { await recarregar(tabId); } }
  else await recarregar(tabId);
}

// Navega a aba para a mesma URL (sem hash) com ?original=1
async function irParaOriginal(tabId, url) {
  var u = String(url).replace(/#.*$/, '');
  await chrome.tabs.update(tabId, { url: u + (u.indexOf('?') === -1 ? '?' : '&') + 'original=1' });
}

// Função chamada pelo painel e pelo atalho. Devolve {ok, motivo?}:
//  ok:false 'proibido' | 'nao-materia' | 'falhou'; ok:true 'portal-materia' (já é automático) | 'ja-ativo'
async function lerUniversal(tab) {
  var tabId = tab && tab.id;
  var url = tab && tab.url;
  if (!tabId || ehProibida(url)) return { ok: false, motivo: 'proibido' };
  // capa do site (caminho "/", com ou sem query) não é matéria: nem tira foto nem recarrega
  try { if (new URL(url).pathname === '/') return { ok: false, motivo: 'nao-materia' }; } catch (e) {}
  var host = '';
  try { host = new URL(url).hostname; } catch (e) {}
  if (HOSTS_SITES.test(host) && ehMateria(url)) return { ok: true, motivo: 'portal-materia' };
  var atual = await lerEstadoUniversal(tabId);
  if (atual && atual.url === semHash(url)) return { ok: true, motivo: 'ja-ativo' };

  var foto;
  try {
    foto = await tirarFoto(tabId);
  } catch (e) {
    return { ok: false, motivo: 'proibido' }; // o Chrome não deixou injetar (página protegida, erro de carregamento, viewer de PDF)
  }
  if (!foto || foto.pdf) return { ok: false, motivo: 'proibido' };
  if (!foto.leitura) return { ok: false, motivo: 'nao-materia' }; // não recarrega
  try {
    await guardarFoto(tabId, foto);
    await criarRegra(tabId, url);
    await gravarEstadoUniversal(tabId, { url: semHash(url), estado: 'recarregando' });
  } catch (e) {
    await limparUniversal(tabId);
    return { ok: false, motivo: 'falhou' };
  }
  await recarregar(tabId);
  return { ok: true };
}

// Passo 4: a aba recarregou sem scripts; injeta o motor e a leitura
async function injetarUniversal(tabId, st) {
  try {
    var s = await chrome.storage.session.get('foto:' + tabId);
    var foto = s['foto:' + tabId];
    if (!foto) throw new Error('sem foto');
    st.estado = 'ativo';
    await gravarEstadoUniversal(tabId, st);
    await chrome.scripting.executeScript({
      target: { tabId: tabId },
      func: definirUniversal,
      args: [{ foto: foto, removidos: Number(foto.removidos) || 0 }]
    });
    await chrome.scripting.executeScript({ target: { tabId: tabId }, files: ['sites.js'] });
    await chrome.scripting.executeScript({ target: { tabId: tabId }, func: marcarPaginaViva });
    // o CSS entra por insertCSS: a página não precisa liberar recurso da extensão (web_accessible_resources só cobre os portais)
    await chrome.scripting.insertCSS({ target: { tabId: tabId }, files: ['leitura.css'] });
    await chrome.scripting.executeScript({
      target: { tabId: tabId },
      files: ['vendor/Readability.js', 'vendor/Readability-readerable.js', 'sites.js', 'leitura.js']
    });
  } catch (e) {
    await falhaUniversal(tabId);
  }
}

try {
  chrome.tabs.onUpdated.addListener(function (tabId, info, tab) {
    if (!info || (!info.status && !info.url)) return;
    emFilaUniv(async function () {
      var st = await lerEstadoUniversal(tabId);
      if (!st) {
        if (info.url && info.status === 'loading') await chrome.storage.session.remove('falhou:' + tabId);
        return;
      }
      // foi para outra URL (mudança só de #hash não conta): a regra e as chaves saem
      if (info.url && semHash(info.url) !== st.url) { await limparUniversal(tabId); return; }
      if (info.status === 'loading') {
        st.estado = 'carregando';
        await gravarEstadoUniversal(tabId, st);
        // a leitura conta de novo ao montar (recarga ou F5): zera a contagem da aba antes
        enfileirar(async function () {
          try { await chrome.storage.session.remove(chaveAba(tabId)); } catch (e) {}
          await atualizarIcone(tabId);
        });
        return;
      }
      if (info.status === 'complete' && st.estado === 'carregando') {
        if (tab && tab.url && semHash(tab.url) !== st.url) { await limparUniversal(tabId); return; }
        await injetarUniversal(tabId, st);
      }
    }).catch(function () {});
  });

  chrome.tabs.onRemoved.addListener(function (tabId) {
    emFilaUniv(async function () {
      await limparUniversal(tabId);
      try { await chrome.storage.session.remove('falhou:' + tabId); } catch (e) {}
    }).catch(function () {});
  });
} catch (e) {}

// ---- painel e atalho ----

async function atalhoDoComando() {
  try {
    var cmds = await chrome.commands.getAll();
    for (var i = 0; i < cmds.length; i++) if (cmds[i].name === COMANDO_LER) return cmds[i].shortcut || '';
  } catch (e) {}
  return '';
}

async function estadoDaAba(tabId) {
  var tab = await chrome.tabs.get(tabId);
  var url = tab.url || '';
  var host = '';
  var hostCompleto = '';
  try {
    var u = new URL(url);
    if (/^https?:$/.test(u.protocol)) { hostCompleto = u.hostname; host = hostCompleto.replace(/^www\./, ''); }
  } catch (e) {}
  var c = await lerContagens(tabId);
  var s = await chrome.storage.session.get(['falhou:' + tabId, 'universal:' + tabId]);
  var estado;
  if (s['falhou:' + tabId]) {
    estado = 'falhou';
    await chrome.storage.session.remove('falhou:' + tabId); // mostrado uma vez só
  } else if (s['universal:' + tabId]) {
    estado = 'universal-ativo';
  } else if (!ehProibida(url) && !HOSTS_SITES.test(hostCompleto) && await ehLeituraAutomatica(tabId, url, hostCompleto)) {
    estado = 'universal-ativo'; // "Sempre neste site": a leitura montou sozinha
  } else if (ehProibida(url)) {
    estado = 'proibido';
  } else if (HOSTS_SITES.test(hostCompleto) && ehMateria(url)) {
    estado = 'portal-materia';
  } else {
    estado = 'outro';
  }
  return { estado: estado, host: host, hostCompleto: hostCompleto, contagem: c.contagem, total: c.total, atalho: await atalhoDoComando() };
}

// Atalho sem painel: se não der para ler, mostra "?" no ícone por 3 s e volta ao normal
async function piscarInterrogacao(tabId) {
  try {
    await chrome.action.setBadgeText({ tabId: tabId, text: '?' });
    await chrome.action.setBadgeBackgroundColor({ tabId: tabId, color: '#6B6B6B' });
    try { await chrome.action.setBadgeTextColor({ tabId: tabId, color: '#FFFFFF' }); } catch (e) {}
  } catch (e) { return; }
  setTimeout(function () { atualizarIcone(tabId); }, 3000);
}

try {
  chrome.commands.onCommand.addListener(function (comando, tab) {
    if (comando !== COMANDO_LER) return;
    emFilaUniv(async function () {
      var t = tab;
      if (!t || !t.id) t = (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
      if (!t) return;
      var r = await lerUniversal(t);
      if (!r.ok) await piscarInterrogacao(t.id);
    }).catch(function () {});
  });
} catch (e) {}

// Mensagens do painel (popup.js, sem sender.tab) e da leitura universal (leitura.js, com sender.tab)
try {
  chrome.runtime.onMessage.addListener(function (msg, sender, responder) {
    if (!msg || typeof msg.tipo !== 'string') return false;
    var daAba = sender && sender.tab && sender.tab.id > 0 ? sender.tab.id : 0;
    if (msg.tipo === 'estado-aba') {
      estadoDaAba(Number(msg.tabId)).then(responder, function () {
        responder({ estado: 'proibido', host: '', contagem: 0, total: 0, atalho: '' });
      });
      return true;
    }
    if (msg.tipo === 'ler-universal') {
      emFilaUniv(async function () {
        var tab = await chrome.tabs.get(Number(msg.tabId));
        return lerUniversal(tab);
      }).then(responder, function () { responder({ ok: false, motivo: 'proibido' }); });
      return true;
    }
    if (msg.tipo === 'ver-original') {
      var alvo = daAba || Number(msg.tabId);
      if (!alvo) return false;
      emFilaUniv(function () { return verOriginal(alvo); }).then(function () { responder({ ok: true }); }, function () { responder({ ok: false }); });
      return true;
    }
    if (msg.tipo === 'inserir-css' && daAba && sender.id === chrome.runtime.id) {
      // leitura automática: o CSS entra por insertCSS (a página não precisa liberar recurso da extensão)
      chrome.scripting.insertCSS({ target: { tabId: daAba }, files: ['leitura.css'] }).then(
        function () { responder({ ok: true }); }, function () { responder({ ok: false }); });
      return true;
    }
    // painel e página de opções são páginas da extensão (sender.url dentro dela; a de opções abre em aba, então tem sender.tab)
    var daExtensao = !!(sender && sender.id === chrome.runtime.id && sender.url && sender.url.indexOf(chrome.runtime.getURL('')) === 0);
    if (daExtensao && msg.tipo === 'sempre-ligar') {
      emFilaSempre(function () { return ligarSempre(String(msg.dominio || ''), String(msg.host || '')); })
        .then(responder, function () { responder({ ok: false, motivo: 'falhou' }); });
      return true;
    }
    if (daExtensao && msg.tipo === 'sempre-e-ler') {
      // "Ler em silêncio" com a chave marcada: liga o domínio e lê a aba (o onAdded pode chegar junto; ligarELer evita leitura dupla)
      ligarELer(String(msg.dominio || ''), String(msg.host || ''), Number(msg.tabId))
        .then(responder, function () { responder({ ok: false, motivo: 'falhou', sempre: false, lido: false }); });
      return true;
    }
    if (daExtensao && msg.tipo === 'sempre-desligar') {
      // a pessoa desligou ou removeu de propósito: lembra, para o painel não voltar a propor o site
      emFilaSempre(async function () {
        var r = await desligarSempre(String(msg.dominio || ''), true);
        await marcarSempreNao(String(msg.dominio || ''));
        return r;
      }).then(responder, function () { responder({ ok: false }); });
      return true;
    }
    if (daExtensao && msg.tipo === 'sempre-nao') {
      // painel: a pessoa desmarcou a chave proposta (marcar) ou a permissão foi negada
      (msg.marcar === false ? desmarcarSempreNao(String(msg.dominio || '')) : marcarSempreNao(String(msg.dominio || '')))
        .then(function () { responder({ ok: true }); }, function () { responder({ ok: false }); });
      return true;
    }
    if (msg.tipo === 'universal-falhou' && daAba) {
      emFilaUniv(async function () {
        if (await lerEstadoUniversal(daAba)) await falhaUniversal(daAba); // só vale para aba com leitura universal em curso
      }).catch(function () {});
    }
    return false;
  });
} catch (e) {}

// =====================================================================================================
// "Sempre neste site": leitura automática nos domínios que o usuário escolheu.
// Permissão opcional (optional_host_permissions "*://*/*"), pedida só domínio a domínio pelo painel.
// Por domínio, configuramos:
//   - regra dinâmica (ids a partir de 200000) que acrescenta CSP "script-src 'none'" no main_frame das URLs com cara de matéria;
//   - (3.2.0) mais duas: bloqueio de script/quadro/ping de terceiros no site inteiro e allowAllRequests no ?original=1;
//   - 3 scripts registrados: 'sempre:<dominio>:sw' (MAIN, sem-sw.js), ':inicio' (esconde a página) e ':leitura' (Readability + leitura.js);
//   - entrada em chrome.storage.local 'sempre' = [{dominio, desde}] e o id da regra em 'sempre-ids' = {dominio: id}.
// Quem faz a configuração de verdade é o background (ligarSempre), disparado por permissions.onAdded: o painel pode
// fechar quando o diálogo de permissão abre. O painel grava 'sempre-pendente' (storage.session) antes de pedir.
// =====================================================================================================

var ID_BASE_SEMPRE = 200000;
// 3.2.0: cada domínio ganha mais duas regras dinâmicas, com ids derivados do id da regra da CSP
// (sempre-ids[dominio] continua guardando só o id da CSP, no formato da 3.1.0):
//   id + DESLOC_TERCEIROS_SEMPRE = bloqueio de script/quadro/ping de terceiros no site inteiro;
//   id + DESLOC_ORIGINAL_SEMPRE  = allowAllRequests no ?original=1 (Ver original libera tudo, inclusive terceiros).
var DESLOC_TERCEIROS_SEMPRE = 100000;
var DESLOC_ORIGINAL_SEMPRE = 200000;

// Mesmos critérios de urlTemCaraDeMateria (sites.js), em RE2 (sem lookaround), para a regra de rede:
// slug de 4+ palavras com hífen no último segmento | termina em .html/.htm/.shtml/.ghtml | data /AAAA/MM/ no caminho.
// ?original=1 também casa aqui; quem o deixa passar é a regra 6 do rules.json (allow, prioridade 3 > 1).
var REGEX_MATERIA_SEMPRE = '^https?://[^/?#]+/(([^?#]*/)?[^/?#]+(-[^/?#]+){3,}/?([?#]|$)|[^?#]*\\.[gs]?html?([?#]|$)|([^?#]*/)?(19|20)[0-9]{2}/[0-9]{2}/)';

function urlTemCaraDeMateriaSempre(url) {
  try {
    var u = new URL(url);
    if (/[?&]original=1/.test(u.search)) return false;
    var p = u.pathname;
    return /\/[^\/]+(-[^\/]+){3,}\/?$/.test(p) || /\.[gs]?html?$/.test(p) || /\/(19|20)\d{2}\/\d{2}\//.test(p);
  } catch (e) { return false; }
}

var filaSempre = Promise.resolve();
function emFilaSempre(fn) {
  var p = filaSempre.then(fn);
  filaSempre = p.catch(function () {});
  return p;
}

// "www.metropoles.com" -> "metropoles.com"; '' se não for um domínio aceitável
function normalizarDominio(d) {
  d = String(d || '').toLowerCase().replace(/^www\./, '');
  if (!/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/.test(d)) return '';
  if (HOSTS_SITES.test(d)) return ''; // portais cobertos já são automáticos
  return d;
}

// Origens pedidas: o domínio e seus subdomínios. IP e nome sem ponto (localhost) só o próprio.
function origensDe(d) {
  if (/^[0-9.]+$/.test(d) || d.indexOf('.') === -1) return ['*://' + d + '/*'];
  return ['*://' + d + '/*', '*://*.' + d + '/*'];
}

async function listaSempre() {
  try {
    var l = await chrome.storage.local.get('sempre');
    return Array.isArray(l.sempre) ? l.sempre : [];
  } catch (e) { return []; }
}

async function dominioLigado(host) {
  host = String(host || '').toLowerCase();
  var lista = await listaSempre();
  for (var i = 0; i < lista.length; i++) {
    var d = lista[i].dominio;
    if (host === d || host.slice(-(d.length + 1)) === '.' + d) return true;
  }
  return false;
}

// A leitura automática montou nesta aba? (confere a barra de leitura; sem acesso, cai na heurística da URL)
async function ehLeituraAutomatica(tabId, url, host) {
  try {
    if (!(await dominioLigado(host)) || !urlTemCaraDeMateriaSempre(url)) return false;
    try {
      var r = await chrome.scripting.executeScript({ target: { tabId: tabId }, func: function () { return !!document.querySelector('.leitura-barra'); } });
      return !!(r && r[0] && r[0].result);
    } catch (e) { return true; }
  } catch (e) { return false; }
}

async function idsSempre() {
  var s = await chrome.storage.local.get(['sempre-ids', 'sempre-seq']);
  return { ids: s['sempre-ids'] || {}, seq: Number(s['sempre-seq']) || 0 };
}

async function idDaRegraSempre(dominio) {
  var c = await idsSempre();
  if (c.ids[dominio]) return c.ids[dominio];
  var seq = Math.max(c.seq, ID_BASE_SEMPRE - 1) + 1;
  c.ids[dominio] = seq;
  await chrome.storage.local.set({ 'sempre-ids': c.ids, 'sempre-seq': seq });
  return seq;
}

function regraSempre(dominio, id) {
  return {
    id: id,
    priority: 1,
    action: { type: 'modifyHeaders', responseHeaders: [{ header: 'Content-Security-Policy', operation: 'append', value: CSP_UNIVERSAL }] },
    condition: { regexFilter: REGEX_MATERIA_SEMPRE, isUrlFilterCaseSensitive: false, requestDomains: [dominio], resourceTypes: ['main_frame'] }
  };
}

// Bloqueia, no site inteiro, script, quadro e ping que vêm de fora do site (eTLD+1 diferente do de quem pediu).
// Fica de fora xmlhttprequest, imagem e folha de estilo: quebrariam demais a página.
function regraTerceirosSempre(dominio, id) {
  return {
    id: id + DESLOC_TERCEIROS_SEMPRE,
    priority: 2,
    action: { type: 'block' },
    condition: { initiatorDomains: [dominio], domainType: 'thirdParty', resourceTypes: ['script', 'sub_frame', 'ping'] }
  };
}

// Com ?original=1 a prioridade 3 vence o bloqueio de prioridade 2: os terceiros (vídeos, comentários) voltam
function regraOriginalSempre(dominio, id) {
  return {
    id: id + DESLOC_ORIGINAL_SEMPRE,
    priority: 3,
    action: { type: 'allowAllRequests' },
    condition: { regexFilter: '[?&]original=1', requestDomains: [dominio], resourceTypes: ['main_frame'] }
  };
}

// As três regras dinâmicas do domínio, sempre juntas
function regrasSempre(dominio, id) {
  return [regraSempre(dominio, id), regraTerceirosSempre(dominio, id), regraOriginalSempre(dominio, id)];
}

// Ids das três regras do domínio
function idsDasRegrasSempre(id) {
  return [id, id + DESLOC_TERCEIROS_SEMPRE, id + DESLOC_ORIGINAL_SEMPRE];
}

function scriptsSempre(dominio) {
  var matches = origensDe(dominio);
  var base = { matches: matches, allFrames: false, persistAcrossSessions: true };
  function com(extra) { var o = {}; for (var k in base) o[k] = base[k]; for (var j in extra) o[j] = extra[j]; return o; }
  return [
    com({ id: 'sempre:' + dominio + ':sw', js: ['sem-sw.js'], runAt: 'document_start', world: 'MAIN' }),
    com({ id: 'sempre:' + dominio + ':inicio', js: ['sites.js', 'sempre-inicio.js'], runAt: 'document_start' }),
    com({ id: 'sempre:' + dominio + ':leitura', js: ['sempre-flag.js', 'vendor/Readability.js', 'vendor/Readability-readerable.js', 'sites.js', 'leitura.js'], runAt: 'document_end' })
  ];
}

// unregisterContentScripts falha por inteiro se algum id não existir; por isso só pede os que existem
async function removerScriptsSempre(dominio) {
  var ids = scriptsSempre(dominio).map(function (x) { return x.id; });
  var existentes = await chrome.scripting.getRegisteredContentScripts({ ids: ids });
  if (existentes.length) await chrome.scripting.unregisterContentScripts({ ids: existentes.map(function (x) { return x.id; }) });
}

async function registrarScriptsSempre(dominio) {
  await removerScriptsSempre(dominio);
  await chrome.scripting.registerContentScripts(scriptsSempre(dominio));
}

// Apaga o Service Worker e o cache da origem (página entregue por Service Worker não recebe o cabeçalho de CSP)
async function limparOrigensSempre(dominio, extras) {
  try {
    if (!chrome.browsingData) return;
    var origens = [];
    var hosts = [dominio];
    if (dominio.indexOf('.') !== -1 && !/^[0-9.]+$/.test(dominio)) hosts.push('www.' + dominio);
    (extras || []).forEach(function (h) { if (hosts.indexOf(h) === -1) hosts.push(h); });
    hosts.forEach(function (h) { origens.push('https://' + h); origens.push('http://' + h); });
    await chrome.browsingData.remove({ origins: origens }, { serviceWorkers: true, cacheStorage: true });
  } catch (e) {}
}

// Liga o domínio (idempotente). Exige a permissão já concedida. Devolve {ok, motivo?}
async function ligarSempre(dominio, hostDaAba) {
  dominio = normalizarDominio(dominio);
  if (!dominio) return { ok: false, motivo: 'dominio' };
  var origens = origensDe(dominio);
  var tem = false;
  try { tem = await chrome.permissions.contains({ origins: origens }); } catch (e) {}
  if (!tem) return { ok: false, motivo: 'sem-permissao' };
  var lista = await listaSempre();
  var ja = lista.some(function (e) { return e.dominio === dominio; });
  var estado = ja ? await estadoSempre(dominio) : null;
  if (estado && estado.regra && estado.scripts) { await desmarcarSempreNao(dominio); return { ok: true }; } // já está tudo no lugar
  var id = await idDaRegraSempre(dominio);
  await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: idsDasRegrasSempre(id), addRules: regrasSempre(dominio, id) });
  await registrarScriptsSempre(dominio);
  if (!ja) {
    lista.push({ dominio: dominio, desde: new Date().toISOString().slice(0, 10) });
    await chrome.storage.local.set({ sempre: lista });
  }
  await desmarcarSempreNao(dominio);
  await limparOrigensSempre(dominio, hostDaAba ? [hostDaAba] : []);
  return { ok: true };
}

// ---- 3.1.0: "Sempre neste site" vem marcado por padrão ----
// 'sempre-nao' (storage.local) = domínios que a pessoa recusou ou desligou de propósito: o painel não os propõe de novo.
var filaNao = Promise.resolve();
function emFilaNao(fn) {
  var p = filaNao.then(fn);
  filaNao = p.catch(function () {});
  return p;
}

async function listaSempreNao() {
  try {
    var l = await chrome.storage.local.get('sempre-nao');
    return Array.isArray(l['sempre-nao']) ? l['sempre-nao'] : [];
  } catch (e) { return []; }
}

function marcarSempreNao(dominio) {
  var d = normalizarDominio(dominio);
  if (!d) return Promise.resolve();
  return emFilaNao(async function () {
    var lista = await listaSempreNao();
    if (lista.indexOf(d) === -1) { lista.push(d); await chrome.storage.local.set({ 'sempre-nao': lista }); }
  });
}

function desmarcarSempreNao(dominio) {
  var d = normalizarDominio(dominio);
  if (!d) return Promise.resolve();
  return emFilaNao(async function () {
    var lista = await listaSempreNao();
    if (lista.indexOf(d) !== -1) await chrome.storage.local.set({ 'sempre-nao': lista.filter(function (x) { return x !== d; }) });
  });
}

// Leituras em curso a partir de um pendente, por aba e URL: painel e permissions.onAdded chegam quase juntos e dividem a mesma leitura
var lendoPendente = {};

// Liga o domínio e lê a aba. Devolve {ok, motivo?, sempre, lido}:
//   sempre = o domínio ficou ligado; lido = houve tentativa de leitura (aba ainda no domínio).
async function ligarELer(dominio, host, tabId) {
  var d = normalizarDominio(dominio);
  var lig = await emFilaSempre(function () { return ligarSempre(d, host); });
  if (!lig.ok) return { ok: false, motivo: lig.motivo || 'falhou', sempre: false, lido: false };
  try { await chrome.storage.session.remove('sempre-pendente'); } catch (e) {}
  tabId = Number(tabId);
  var semLeitura = { ok: true, motivo: 'sem-leitura', sempre: true, lido: false };
  if (!(tabId > 0)) return semLeitura;
  var tab;
  try { tab = await chrome.tabs.get(tabId); } catch (e) { return semLeitura; }
  var h = '';
  try { h = new URL(tab.url || '').hostname.toLowerCase(); } catch (e) {}
  if (!(h === d || h.slice(-(d.length + 1)) === '.' + d)) return semLeitura; // a aba já foi para outro lugar
  // A chave inclui a URL: a mesma aba lendo outra página (ou outro domínio) é outra leitura.
  // Daqui até o registro no mapa não há await: duas chamadas nunca passam juntas.
  var chaveLeitura = tabId + '|' + semHash(tab.url);
  if (lendoPendente[chaveLeitura]) return lendoPendente[chaveLeitura];
  var p = emFilaUniv(function () { return lerUniversal(tab); }).then(function (r) {
    return { ok: !!(r && r.ok), motivo: r && r.motivo, sempre: true, lido: true };
  });
  lendoPendente[chaveLeitura] = p;
  // a entrada sai logo depois que a leitura termina: quem chega atrasado (painel e onAdded não chegam juntos de verdade) ainda reaproveita a promessa
  var limpar = function () { setTimeout(function () { if (lendoPendente[chaveLeitura] === p) delete lendoPendente[chaveLeitura]; }, 5000); };
  p.then(limpar, limpar);
  return p;
}

// Desliga o domínio (idempotente): regra, scripts, entrada da lista e, se pedido, a permissão
async function desligarSempre(dominio, removerPermissao) {
  dominio = String(dominio || '').toLowerCase();
  if (!dominio) return { ok: false };
  var c = await idsSempre();
  var id = c.ids[dominio];
  if (id) {
    try { await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: idsDasRegrasSempre(id) }); } catch (e) {}
    delete c.ids[dominio];
    await chrome.storage.local.set({ 'sempre-ids': c.ids });
  }
  try { await removerScriptsSempre(dominio); } catch (e) {}
  var lista = (await listaSempre()).filter(function (e) { return e.dominio !== dominio; });
  await chrome.storage.local.set({ sempre: lista });
  if (removerPermissao) {
    try { await chrome.permissions.remove({ origins: origensDe(dominio) }); } catch (e) {}
  }
  return { ok: true };
}

// O que existe de verdade para o domínio: regra dinâmica e scripts registrados
async function estadoSempre(dominio) {
  var r = { regra: false, scripts: false };
  try {
    var c = await idsSempre();
    var id = c.ids[dominio];
    if (id) {
      // 'regra' só é true se as três regras (CSP, terceiros, original) existirem
      var regras = await chrome.declarativeNetRequest.getDynamicRules({ ruleIds: idsDasRegrasSempre(id) });
      r.regra = regras.length === 3;
    }
    var registrados = await chrome.scripting.getRegisteredContentScripts({ ids: scriptsSempre(dominio).map(function (x) { return x.id; }) });
    r.scripts = registrados.length === 3;
  } catch (e) {}
  return r;
}

// Na partida do navegador e na instalação/atualização: recria o que faltar, limpa o que perdeu a permissão
function reconciliarSempre() {
  return emFilaSempre(async function () {
    var lista = await listaSempre();
    var vivos = {};
    for (var i = 0; i < lista.length; i++) {
      var d = lista[i].dominio;
      var tem = false;
      try { tem = await chrome.permissions.contains({ origins: origensDe(d) }); } catch (e) {}
      if (!tem) { await desligarSempre(d, false); continue; }
      vivos[d] = true;
      var st = await estadoSempre(d);
      if (!st.regra || !st.scripts) {
        var id = await idDaRegraSempre(d);
        try { await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: idsDasRegrasSempre(id), addRules: regrasSempre(d, id) }); } catch (e) {}
        try { await registrarScriptsSempre(d); } catch (e) {}
      }
    }
    // sobras: regras e scripts de domínios que não estão mais na lista
    try {
      var c = await idsSempre();
      var orfas = [];
      Object.keys(c.ids).forEach(function (d) { if (!vivos[d]) { orfas = orfas.concat(idsDasRegrasSempre(c.ids[d])); delete c.ids[d]; } });
      if (orfas.length) {
        await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: orfas });
        await chrome.storage.local.set({ 'sempre-ids': c.ids });
      }
      var regs = await chrome.scripting.getRegisteredContentScripts();
      var sobra = regs.map(function (x) { return x.id; }).filter(function (id) {
        var m = /^sempre:(.+):(sw|inicio|leitura)$/.exec(id);
        return m && !vivos[m[1]];
      });
      if (sobra.length) await chrome.scripting.unregisterContentScripts({ ids: sobra });
    } catch (e) {}
  }).catch(function () {});
}

// "*://*.metropoles.com/*" ou "*://metropoles.com/*" -> "metropoles.com"
function dominioDaOrigem(o) {
  var m = /^\*:\/\/(\*\.)?([^\/*]+)\/\*$/.exec(o);
  return m ? m[2] : '';
}

// O painel grava 'sempre-pendente' e pede a permissão; quando o usuário aceita, é aqui que se configura.
// O pendente é o domínio (formato antigo, só liga) ou {dominio, host, ler, quando} (liga e lê a aba 'ler').
var VALIDADE_PENDENTE = 120000;
async function aoAdicionarPermissao(p) {
  var o = (p && p.origins) || [];
  if (!o.length) return;
  var s = await chrome.storage.session.get('sempre-pendente');
  var pend = s['sempre-pendente'];
  if (!pend) return;
  var d, host = '', ler = 0;
  if (typeof pend === 'string') {
    d = pend;
  } else if (typeof pend === 'object') {
    if (!(Date.now() - Number(pend.quando) <= VALIDADE_PENDENTE)) { // velho (ou sem data): ignora e limpa
      await chrome.storage.session.remove('sempre-pendente');
      return;
    }
    d = String(pend.dominio || '');
    host = String(pend.host || '');
    ler = Number(pend.ler) || 0;
  } else {
    return;
  }
  var esperadas = origensDe(d);
  if (!esperadas.some(function (x) { return o.indexOf(x) !== -1; })) return;
  if (ler > 0) {
    ligarELer(d, host, ler).catch(function () {}); // não aguarda: a leitura recarrega a aba e não deve travar a fila do Sempre
    return;
  }
  var r = await ligarSempre(d, host);
  if (r.ok) await chrome.storage.session.remove('sempre-pendente');
}

// Permissão tirada (pelo painel, pelas opções ou em chrome://extensions): limpa tudo do domínio
async function aoRemoverPermissao(p) {
  var o = (p && p.origins) || [];
  var lista = await listaSempre();
  for (var i = 0; i < o.length; i++) {
    var d = dominioDaOrigem(o[i]);
    if (d && lista.some(function (e) { return e.dominio === d; })) await desligarSempre(d, false);
  }
}

try {
  chrome.permissions.onAdded.addListener(function (p) {
    emFilaSempre(function () { return aoAdicionarPermissao(p); }).catch(function () {});
  });
  chrome.permissions.onRemoved.addListener(function (p) {
    emFilaSempre(function () { return aoRemoverPermissao(p); }).catch(function () {});
  });
} catch (e) {}

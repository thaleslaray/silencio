// Configuração por site (UOL, Folha, Globo, NYT, Estadão). Carregado antes de content.js e leitura.js.
// Os dois compartilham o escopo global do mundo isolado, então SITES fica visível neles.

// Qualquer página com cara de arquivo de matéria (.htm, .ghtm, .html, .shtml, .ghtml) ou /live/ do NYT.
// Não descreve URL por site: quem decide se é matéria mesmo é temMateria(), olhando o conteúdo.
var MATERIA_GENERICA = /(\.[gs]?html?$)|(^\/live\/.+)/;

// Estadão não usa extensão de arquivo: a matéria é /<seção>/.../<slug>/, com o slug de pelo menos 5 palavras ligadas por hífen
// e barra no fim. Seção, colunista e home têm slug curto e ficam de fora. Mesmo critério da regra 16 do rules.json e do background.js.
var MATERIA_ESTADAO = /^\/([^\/?#]+\/)+[a-z0-9]+(-[a-z0-9]+){4,}\/$/i;

var SITES = (function () {
  // Os blocos do corpo são montados com o util que o leitura.js passa pra extrair()
  function ehAds(el) {
    var c = el.getAttribute && el.getAttribute('class');
    return !!c && c.indexOf('ads') !== -1;
  }

  // ---------- UOL ----------
  var uol = {
    nome: 'UOL',
    home: 'https://www.uol.com.br/',  // link 'Início' da barra do modo leitura
    host: /(^|\.)uol\.com\.br$/,
    materia: MATERIA_GENERICA,
    temMateria: function (doc) {
      return !!doc.querySelector('article .jupiter-paragraph-fragment p');
    },
    meta: {
      chapeu: '.solar-kicker',
      titulo: 'h1.title',
      subtitulo: '',
      autor: '.solar-author-name',
      origem: '.solar-author-origin',
      data: 'time.date'
    },
    // Espaços de anúncio + 1 se a página tinha a tag de paywall
    contarRemovidos: function (doc) {
      var n = doc.querySelectorAll('.jupiter-ads').length;
      var scripts = doc.querySelectorAll('script:not([src])');
      for (var i = 0; i < scripts.length; i++) {
        if (/\b82370\b/.test(scripts[i].textContent || '')) {
          n += 1;
          break;
        }
      }
      return n;
    },
    // Blocos de texto e figuras, em ordem de documento
    extrair: function (doc, util) {
      var blocos = [];
      // figuras já emitidas pelo laço dos filhos de um fragmento (evita sair duas vezes pelo laço de nível de artigo)
      var emitidas = [];

      // Monta um bloco de figura a partir de um <figure class="solar-photo-content">; null se não for foto de matéria
      function figuraDe(item) {
        // avatar de autor, enquete e cards de recomendação não são foto da matéria
        if (item.closest('aside, .poll-embed, .solar-poll-option, .solar-avatar, [class*="recommend"], [class*="related"], [class*="solar-card"]')) return null;
        var img = item.querySelector('img');
        var srcset = [];
        var fontes = item.querySelectorAll('source[srcset]');
        for (var s = 0; s < fontes.length; s++) srcset.push(fontes[s].getAttribute('srcset') || '');
        var src = util.melhorImagemSrcset(srcset.join(', ')) || (img ? (img.getAttribute('src') || '') : '');
        src = util.urlSegura(src);
        if (!src) return null;
        var cap = item.querySelector('figcaption');
        return {
          tipo: 'figura',
          src: src,
          alt: img ? (img.getAttribute('alt') || '') : '',
          legenda: cap ? (cap.textContent || '').replace(/\s+/g, ' ').trim() : '',
          credito: (item.getAttribute('credit') || '').trim()
        };
      }

      // Há anúncio entre a figura e o fragmento que a contém?
      function dentroDeAnuncio(el, fragmento) {
        for (var p = el.parentElement; p && p !== fragmento; p = p.parentElement) {
          if (ehAds(p)) return true;
        }
        return false;
      }

      var itens = doc.querySelectorAll('article .jupiter-paragraph-fragment, article figure.solar-photo-content');
      for (var i = 0; i < itens.length; i++) {
        var item = itens[i];
        if (item.closest('aside')) continue;

        if (item.tagName.toLowerCase() === 'figure') {
          // figura de dentro de um fragmento: o laço dos filhos já cuidou dela (ou a descartou de propósito)
          if (emitidas.indexOf(item) !== -1) continue;
          var frag = item.closest('.jupiter-paragraph-fragment');
          if (frag && dentroDeAnuncio(item, frag)) continue;
          var bloco = figuraDe(item);
          if (bloco) blocos.push(bloco);
          continue;
        }

        var filhos = item.children;
        for (var k = 0; k < filhos.length; k++) {
          var f = filhos[k];
          var tag = f.tagName.toLowerCase();
          if (ehAds(f)) continue;
          if (tag === 'p' || tag === 'h2' || tag === 'h3' || tag === 'blockquote') {
            if (util.temTexto(f)) blocos.push({ tipo: tag, html: util.sanitizar(f) });
          } else if (tag === 'ul' || tag === 'ol') {
            var lista = util.lista(f);
            if (lista) blocos.push(lista);
          } else {
            // figura direta ou dentro de um wrapper do fragmento, na posição em que aparece
            var figs = (tag === 'figure' && f.classList.contains('solar-photo-content'))
              ? [f]
              : f.querySelectorAll('figure.solar-photo-content');
            for (var g = 0; g < figs.length; g++) {
              if (emitidas.indexOf(figs[g]) !== -1) continue;
              emitidas.push(figs[g]);
              var fb = figuraDe(figs[g]);
              if (fb) blocos.push(fb);
            }
          }
        }
      }
      return blocos;
    }
  };

  // ---------- Globo (globo.com, g1, ge, oglobo, gshow…) ----------
  var globo = {
    nome: 'Globo',
    home: 'https://www.globo.com/',  // link 'Início' da barra do modo leitura
    host: /(^|\.)globo\.com$/,
    materia: MATERIA_GENERICA,
    temMateria: function (doc) {
      return !!doc.querySelector('article .content-text__container');
    },
    meta: {
      chapeu: '.header-title-content',
      titulo: 'h1.content-head__title',
      subtitulo: 'h2.content-head__subtitle',
      autor: '.content-publication-data__from',
      origem: '',
      data: 'time[datetime]'
    },
    // Anúncios distintos (glb-ad + contêineres do tag manager) + 1 se havia script de paywall
    contarRemovidos: function (doc) {
      var vistos = new Set();
      doc.querySelectorAll('glb-ad, .tag-manager-publicidade-container').forEach(function (el) {
        vistos.add(el);
      });
      var n = vistos.size;
      if (doc.querySelector('script[src*="/paywall/"]')) n += 1;
      return n;
    },
    // Percorre os blocos .mc-column do artigo na ordem do documento
    extrair: function (doc, util) {
      var blocos = [];

      // Monta um bloco de figura a partir de um <figure> da Globo (amp-img com srcset ou img com src)
      function figuraDe(fig) {
        if (!fig) return null;
        var amp = fig.querySelector('amp-img[srcset]') || fig.querySelector('img[srcset]');
        var im = fig.querySelector('img[src]') || fig.querySelector('amp-img[src]');
        var src = amp ? util.melhorImagemSrcset(amp.getAttribute('srcset') || '') : '';
        if (!src && im) src = im.getAttribute('src') || '';
        src = util.urlSegura(src);
        if (!src) return null;
        var ref = amp || im;
        var cap = fig.querySelector('figcaption');
        var legenda = cap ? (cap.textContent || '').replace(/\s+/g, ' ').trim().replace(/^\d+ de \d+\s*/, '') : '';
        return { tipo: 'figura', src: src, alt: ref ? (ref.getAttribute('alt') || '') : '', legenda: legenda, credito: '' };
      }

      // Monta um bloco de vídeo (miniatura + título) a partir do contêiner .cxm-block-video; null se não houver miniatura
      function videoDe(col) {
        var im = col.querySelector('img.cxm-block-video__thumb') || col.querySelector('.cxm-block-video__placeholder img') || col.querySelector('img[src]');
        var meta = col.querySelector('meta[itemprop="thumbnailUrl"]');
        var orig = (im ? im.getAttribute('src') : '') || (meta ? meta.getAttribute('content') : '') || '';
        orig = util.urlSegura(orig);
        if (!orig) return null;
        // a miniatura vem pequena (/x240/); o mesmo caminho em /x720/ existe e fica nítido na coluna de leitura.
        // Se a maior falhar ao carregar, o leitura.js volta para a original (srcAlt).
        var grande = orig.replace(/\/x240\/([^\/]+)$/, '/x720/$1');
        var cap = col.querySelector('.codex-caption');
        var nome = col.querySelector('meta[itemprop="name"]');
        var legenda = cap ? (cap.textContent || '').replace(/\s+/g, ' ').trim() : '';
        if (!legenda && nome) legenda = (nome.getAttribute('content') || '').replace(/\s+/g, ' ').trim();
        return {
          tipo: 'figura',
          video: true,
          src: grande,
          srcAlt: grande !== orig ? orig : '',
          alt: im ? (im.getAttribute('alt') || '') : legenda,
          legenda: legenda,
          credito: ''
        };
      }

      // Foto de capa: no O Globo fica fora do <article>, em section.content--header
      var capa = figuraDe(doc.querySelector('.content--header figure.content-featured-figure, figure.content-featured-figure'));
      if (capa) blocos.push(capa);

      var colunas = doc.querySelectorAll('article .mc-column');
      for (var i = 0; i < colunas.length; i++) {
        var col = colunas[i];
        var cl = col.classList;
        // coluna aninhada em outra: o pai já cuida
        if (col.parentElement && col.parentElement.closest('.mc-column')) continue;
        // relacionados (precisam de script)
        if (cl.contains('mc-side-item__container')) continue;
        // vídeo: o player precisa de script, então fica só a miniatura, que leva à página original
        if (cl.contains('cxm-block-video') || col.querySelector('.cxm-block-video')) {
          var vid = videoDe(col);
          if (vid) blocos.push(vid);
          continue;
        }
        // podcast e outras mídias com player (precisam de script)
        if (cl.contains('content-media') && !cl.contains('content-media__container')) continue;

        if (!cl.contains('content-media__container')) {
          // texto, intertítulo, lista ou citação; uma coluna pode misturar vários (ex.: lista + h2 dentro de content-text)
          var partes = col.querySelectorAll('p.content-text__container, h2, h3, ul, ol, blockquote');
          for (var q = 0; q < partes.length; q++) {
            var el = partes[q];
            var tag = el.tagName.toLowerCase();
            // itens já cobertos por uma lista ou citação ancestral
            var pai = el.parentElement && el.parentElement.closest('ul, ol, blockquote');
            if (pai && col.contains(pai)) continue;
            if (tag === 'ul' || tag === 'ol') {
              var lista = util.lista(el);
              if (lista) blocos.push(lista);
            } else if (util.temTexto(el)) {
              blocos.push({ tipo: tag === 'p' ? 'p' : tag, html: util.sanitizar(el) });
            }
          }
        } else if (cl.contains('content-media__container')) {
          var figura = figuraDe(col.querySelector('figure.content-media-figure') || col.querySelector('figure'));
          if (figura) blocos.push(figura);
        }
      }
      return blocos;
    }
  };

  // ---------- New York Times ----------
  var SEL_PAYWALL_NYT = '[data-testid^="Optimistic-"], [data-testid*="Gateway"]:not([data-testid="vi-gateway-container"]), #gateway-content';

  var nyt = {
    nome: 'NYT',
    home: 'https://www.nytimes.com/',  // link 'Início' da barra do modo leitura
    host: /(^|\.)nytimes\.com$/,
    // matéria: /AAAA/MM/DD/<secao>/<slug>.html; blog ao vivo: /live/AAAA/MM/DD/<secao>/<slug>
    materia: MATERIA_GENERICA,
    temMateria: function (doc) {
      return !!doc.querySelector('section[name="articleBody"] p, [data-testid="live-blog-post"], [data-testid="reporter-update"]');
    },
    meta: {
      chapeu: '',
      titulo: 'h1[data-testid="headline"]',
      subtitulo: 'p#article-summary, header[data-testid="FeedLede"] p',
      autor: 'article#story [data-testid="byline"], article#story [class*="byline"]',  // só em matéria; no blog ao vivo cada post tem o seu
      origem: '',
      data: 'time[datetime], time[dateTime]'
    },
    // Anúncios distintos (StandardAd + dfp-ad) + 1 se o NYT cortou a matéria (paywall/gateway)
    contarRemovidos: function (doc) {
      var vistos = new Set();
      doc.querySelectorAll('[data-testid="StandardAd"], [id^="dfp-ad"]').forEach(function (el) {
        vistos.add(el);
      });
      var n = vistos.size;
      if (doc.querySelector(SEL_PAYWALL_NYT)) n += 1;
      return n;
    },
    extrair: function (doc, util) {
      var blocos = [];

      // Vídeo curto (VideoBlock): sem <img>, a imagem é o atributo poster do <video>. Marca video:true.
      function videoPoster(fig) {
        var v = fig.querySelector('video[poster]');
        if (!v) return null;
        var src = util.urlSegura(v.getAttribute('poster') || '');
        if (!src) return null;
        // o figcaption do vídeo traz rótulos escondidos ("Credit", "Credit...") junto do texto; fica só o texto visível
        var partes = [];
        var cap = fig.querySelector('figcaption');
        if (cap) {
          var spans = cap.querySelectorAll('span');
          for (var i = 0; i < spans.length; i++) {
            var sp = spans[i];
            if (sp.querySelector('span')) continue;  // só as folhas
            if (/accessibilityLabel/.test(sp.getAttribute('class') || '')) continue;
            var t = (sp.textContent || '').replace(/\s+/g, ' ').trim();
            if (t && !/^(Credit|Video)$/i.test(t)) partes.push(t);
          }
          if (!spans.length) partes.push((cap.textContent || '').replace(/\s+/g, ' ').trim());
        }
        return { tipo: 'figura', video: true, src: src, alt: v.getAttribute('aria-label') || '', legenda: partes.join(' — '), credito: '' };
      }

      // Monta um bloco de figura a partir de um <figure> do NYT (img com srcset "URL 600w, URL 1024w, …")
      function figuraDe(fig, seletorLegenda) {
        if (!fig) return null;
        var img = fig.querySelector('img[srcset]') || fig.querySelector('img[src]') || fig.querySelector('img');
        if (!img) return videoPoster(fig);
        var src = util.melhorImagemSrcset(img.getAttribute('srcset') || '') || img.getAttribute('src') || '';
        src = util.urlSegura(src);
        if (!src) return null;
        var cap = fig.querySelector(seletorLegenda) || fig.querySelector('figcaption');
        return {
          tipo: 'figura',
          src: src,
          alt: img.getAttribute('alt') || '',
          legenda: cap ? (cap.textContent || '').replace(/\s+/g, ' ').trim() : '',
          credito: ''
        };
      }

      // ---- Blog ao vivo ----
      if (doc.querySelector('[data-testid="live-blog-content"]')) {
        var posts = doc.querySelectorAll('[data-testid="live-blog-post"], [data-testid="reporter-update"]');
        var primeiro = true;
        for (var i = 0; i < posts.length; i++) {
          var post = posts[i];
          // post aninhado em outro: o pai já cuida
          if (post.parentElement && post.parentElement.closest('[data-testid="live-blog-post"], [data-testid="reporter-update"]')) continue;

          var corpoPost = [];
          var titulo = post.querySelector('h3');
          if (titulo && util.temTexto(titulo)) corpoPost.push({ tipo: 'h2', html: util.sanitizar(titulo) });

          // byline do NYT mistura avatar, hora, nome e cargo num bloco só; pega nome e cargo separados
          var byl = post.querySelector('[data-testid="live-blog-byline"]');
          var nomeEl = byl ? (byl.querySelector('a.last-byline') || byl.querySelector('p')) : null;
          var cargoEl = byl ? byl.querySelector('[data-testid="lb-byline-tagline"]') : null;
          var nomeTxt = nomeEl ? (nomeEl.textContent || '').replace(/\s+/g, ' ').trim() : '';
          var cargoTxt = cargoEl ? (cargoEl.textContent || '').replace(/\s+/g, ' ').trim() : '';
          if (!nomeTxt && byl) nomeTxt = (byl.textContent || '').replace(/\s+/g, ' ').trim();
          var bylTxt = nomeTxt + (cargoTxt && cargoTxt !== nomeTxt ? ', ' + cargoTxt : '');
          var hora = post.querySelector('time[datetime], time[dateTime]');
          var horaTxt = hora ? (hora.textContent || '').replace(/\s+/g, ' ').trim() : '';
          var metaTxt = [bylTxt, horaTxt].filter(Boolean).join(' · ');
          if (metaTxt) {
            var tmp = doc.createElement('span');
            tmp.textContent = metaTxt;
            corpoPost.push({ tipo: 'meta', html: util.sanitizar(tmp) });
          }

          var partes = post.querySelectorAll('p.live-blog-post-content, figure');
          for (var q = 0; q < partes.length; q++) {
            var el = partes[q];
            if (el.tagName.toLowerCase() === 'figure') {
              if (el.parentElement && el.parentElement.closest('figure')) continue;
              var fig = figuraDe(el, 'figcaption[data-testid="photoviewer-children-caption"]');
              if (fig) corpoPost.push(fig);
            } else {
              if (el.closest('figure')) continue;
              if (util.temTexto(el)) corpoPost.push({ tipo: 'p', html: util.sanitizar(el) });
            }
          }

          if (!corpoPost.length) continue;
          if (!primeiro) blocos.push({ tipo: 'sep' });
          primeiro = false;
          for (var c = 0; c < corpoPost.length; c++) blocos.push(corpoPost[c]);
        }
        blocos.push({
          tipo: 'nota',
          texto: 'Este blog atualiza ao vivo por scripts. Aqui estão os posts carregados até agora; a página original mostra as atualizações novas.'
        });
        return blocos;
      }

      // ---- Matéria ----
      var figAbertura = doc.querySelector('article#story header figure');
      if (!figAbertura) {
        // sem header: primeira figura do artigo que não esteja dentro do corpo
        var todas = doc.querySelectorAll('article#story figure');
        for (var z = 0; z < todas.length; z++) {
          if (!todas[z].closest('section[name="articleBody"]')) { figAbertura = todas[z]; break; }
        }
      }
      var abertura = figuraDe(figAbertura, 'figcaption[data-testid="photoviewer-children-ImageCaption"]');
      if (abertura) blocos.push(abertura);

      var corpo = doc.querySelector('section[name="articleBody"]');
      if (corpo) {
        var colunas = corpo.children;
        for (var k = 0; k < colunas.length; k++) {
          var col = colunas[k];
          var tid = col.getAttribute('data-testid') || '';
          // texto e fotos (companionColumn) e vídeos curtos (VideoBlock); Dropzone (anúncio), InteractiveBlock, Optimistic/Gateway: ignora
          if (tid.indexOf('companionColumn-') !== 0 && tid.indexOf('VideoBlock-') !== 0) continue;
          var itens = col.querySelectorAll('p, h2, h3, ul, ol, blockquote, figure');
          for (var j = 0; j < itens.length; j++) {
            var it = itens[j];
            var tag = it.tagName.toLowerCase();
            // itens já cobertos por uma lista, citação ou figura ancestral
            var pai = it.parentElement && it.parentElement.closest('ul, ol, blockquote, figure');
            if (pai && col.contains(pai)) continue;
            if (tag === 'figure') {
              var f = figuraDe(it, 'figcaption[data-testid="photoviewer-children-ImageCaption"]');
              if (f) blocos.push(f);
            } else if (tag === 'ul' || tag === 'ol') {
              var lista = util.lista(it);
              if (lista) blocos.push(lista);
            } else if (util.temTexto(it)) {
              blocos.push({ tipo: tag, html: util.sanitizar(it) });
            }
          }
        }
      }

      // O NYT só entrega o início da matéria sem assinatura
      if (doc.querySelector(SEL_PAYWALL_NYT)) {
        blocos.push({
          tipo: 'nota',
          texto: 'O New York Times só entrega o início desta matéria sem assinatura. O restante aparece na página original, com login.'
        });
      }
      return blocos;
    }
  };

  // ---------- Folha de S.Paulo (www1.folha.uol.com.br) ----------
  // Fica ANTES do UOL na lista: o host da Folha também casa a regex do UOL.
  var folha = {
    nome: 'Folha',
    home: 'https://www1.folha.uol.com.br/',
    host: /(^|\.)folha\.uol\.com\.br$/,
    materia: MATERIA_GENERICA,
    temMateria: function (doc) {
      return !!doc.querySelector('.c-news__body p');
    },
    meta: {
      chapeu: '.c-content-head .c-kicker',
      titulo: 'h1.c-content-head__title',
      subtitulo: '',            // os subtítulos são uma lista; viram o primeiro bloco em extrair()
      autor: '.c-signature__author',
      origem: '',
      data: 'time.c-headline__dateline, time[itemprop="datePublished"]'
    },
    contarRemovidos: function (doc) {
      var n = doc.querySelectorAll('.c-advertising').length;
      if (doc.querySelector('script[src*="paywall.folha.uol.com.br"]')) n += 1;
      return n;
    },
    extrair: function (doc, util) {
      var blocos = [];

      // subtítulos (linha fina em lista) como primeiro bloco
      var sub = doc.querySelector('.c-content-head__subtitle--list');
      if (sub) {
        var l = util.lista(sub);
        if (l) blocos.push(l);
      }

      // imagens da Folha carregam preguiçosamente: a URL está em data-srcset / data-src
      function figuraDe(fig) {
        if (!fig) return null;
        var img = fig.querySelector('img');
        if (!img) return null;
        var src = util.melhorImagemSrcset(img.getAttribute('data-srcset') || img.getAttribute('srcset') || '');
        if (!src) src = img.getAttribute('data-src') || img.getAttribute('src') || '';
        src = util.urlSegura(src);
        if (!src) return null;
        var cap = fig.querySelector('figcaption');
        return {
          tipo: 'figura',
          src: src,
          alt: img.getAttribute('alt') || '',
          legenda: cap ? (cap.textContent || '').replace(/\s+/g, ' ').trim() : '',
          credito: ''
        };
      }

      // Galeria de fotos (div.js-gallery-widget). No HTML do servidor só vem a foto de abertura (figure.gallery-widget-pre,
      // com data-src); o carrossel (ol.gallery-widget-carousel__list) é preenchido por script. Pegamos tudo o que existir.
      function galeriaDe(raiz) {
        var fotos = [];
        var lis = raiz.querySelectorAll('.gallery-widget-carousel__list li');
        for (var n = 0; n < lis.length; n++) {
          var fl = figuraDe(lis[n]);
          if (fl) fotos.push(fl);
        }
        if (!fotos.length) {
          var capa = figuraDe(raiz.querySelector('figure.gallery-widget-pre') || raiz.querySelector('figure'));
          if (capa) fotos.push(capa);
        }
        return fotos;
      }

      var corpo = doc.querySelector('.c-news__body');
      if (!corpo) return blocos;
      var srcsVistos = {};
      var filhos = corpo.children;
      for (var i = 0; i < filhos.length; i++) {
        var el = filhos[i];
        var tag = el.tagName.toLowerCase();
        var cls = el.className || '';
        // galeria: o próprio elemento ou o wrapper (div sem classe) que a contém; sem repetir foto
        var gal = /js-gallery-widget/.test(cls) ? el : (tag === 'div' ? el.querySelector('.js-gallery-widget') : null);
        if (gal) {
          var fotos = galeriaDe(gal);
          for (var gi = 0; gi < fotos.length; gi++) {
            if (srcsVistos[fotos[gi].src]) continue;
            srcsVistos[fotos[gi].src] = true;
            blocos.push(fotos[gi]);
          }
          continue;
        }
        if (/c-advertising|player_dynad|widget-twitter|widget-spotify|widget-infographic|rs_skip/.test(cls)) continue;
        if (tag === 'p' || tag === 'h2' || tag === 'h3' || tag === 'blockquote') {
          if (util.temTexto(el)) blocos.push({ tipo: tag, html: util.sanitizar(el) });
        } else if (tag === 'ul' || tag === 'ol') {
          var lst = util.lista(el);
          if (lst) blocos.push(lst);
        } else if (tag === 'figure') {
          var f1 = figuraDe(el);
          if (f1) { srcsVistos[f1.src] = true; blocos.push(f1); }
        } else if (tag === 'div') {
          // contêineres de imagem (div.widget-image > figure) e wrappers sem classe
          var fig = el.querySelector('figure');
          if (fig) {
            var f2 = figuraDe(fig);
            if (f2) { srcsVistos[f2.src] = true; blocos.push(f2); }
          }
        }
      }
      return blocos;
    }
  };

  // ---------- Estadão (www.estadao.com.br) ----------
  // O HTML do servidor já traz o texto inteiro, mesmo nas matérias marcadas como exclusivas para assinantes.
  var estadao = {
    nome: 'Estadão',
    home: 'https://www.estadao.com.br/',  // link 'Início' da barra do modo leitura
    host: /(^|\.)estadao\.com\.br$/,
    materia: MATERIA_ESTADAO,
    temMateria: function (doc) {
      return !!doc.querySelector('p[data-component-name="paragraph"]');
    },
    meta: {
      chapeu: '.breadcrumb-noticia div:last-child > a',  // última migalha: a seção (Brasil, Acervo…)
      titulo: '.container-news-informs h1',
      subtitulo: '.container-news-informs h2',
      autor: '.authors-noticia .names',
      origem: '',
      data: '.authors-noticia .principal-dates time'  // a primeira é a publicação; a segunda, a atualização
    },
    // Espaços de anúncio (.ads-container) + 1 se a página trazia a integração de paywall
    contarRemovidos: function (doc) {
      var n = doc.querySelectorAll('.ads-container').length;
      if (doc.querySelector('[data-paywall-wrapper], script[data-integration="paywallScript"]')) n += 1;
      return n;
    },
    // Percorre o corpo da notícia na ordem do documento
    extrair: function (doc, util) {
      var blocos = [];
      var corpo = doc.querySelector('.news-body') || doc.querySelector('#content');
      if (!corpo) return blocos;

      function limpo(el) {
        return (el.textContent || '').replace(/\s+/g, ' ').trim();
      }

      // As imagens carregam preguiçosamente: a URL boa está em data-srcset (src é um GIF vazio)
      function imagemDe(img) {
        if (!img) return '';
        var src = util.melhorImagemSrcset(img.getAttribute('data-srcset') || img.getAttribute('srcset') || '');
        if (!src) src = img.getAttribute('data-src') || img.getAttribute('src') || '';
        return util.urlSegura(src);
      }

      // Blocos de figura: <figure> com <img> e <figcaption> (texto + <span>Foto: crédito</span>)
      function figuraDe(fig) {
        var img = fig.querySelector('img');
        var src = imagemDe(img);
        if (!src) return null;
        var legenda = '';
        var credito = '';
        var cap = fig.querySelector('figcaption');
        if (cap) {
          var sp = cap.querySelector('span');
          credito = sp ? limpo(sp) : '';
          legenda = limpo(cap);
          if (credito && legenda.slice(-credito.length) === credito) legenda = legenda.slice(0, -credito.length).trim();
        }
        return { tipo: 'figura', src: src, alt: img.getAttribute('alt') || '', legenda: legenda, credito: credito };
      }

      // Vídeo: o player precisa de script, então fica a miniatura (img.thumb) com título e descrição
      function videoDe(bloco) {
        var src = imagemDe(bloco.querySelector('img.thumb') || bloco.querySelector('img'));
        if (!src) return null;
        var tit = bloco.querySelector('.headlines');
        var desc = bloco.querySelector('.description');
        var t = tit ? limpo(tit) : '';
        var d = desc ? limpo(desc) : '';
        var legenda = [t, d].filter(Boolean).join(' — ');
        return { tipo: 'figura', video: true, src: src, alt: t, legenda: legenda, credito: '' };
      }

      // Listas "leia também", anúncios, widgets "em alta", resumo por IA e embeds que precisam de script
      var IGNORAR = /(^|\s)(ads-container|house-ads-container|link-list-wrapper|link-list-title|embed-container-lazy|container-em-alta|news-block)(\s|$)|ResumoDeNoticia/;

      // emMulti: dentro de um multi-paragraph os <p> vêm sem data-component-name
      function percorrer(pai, emMulti) {
        var filhos = pai.children;
        for (var i = 0; i < filhos.length; i++) {
          var el = filhos[i];
          var tag = el.tagName.toLowerCase();
          if (tag === 'script' || tag === 'style' || tag === 'svg' || tag === 'button' || tag === 'iframe') continue;
          var cls = (typeof el.className === 'string') ? el.className : '';
          if (IGNORAR.test(cls)) continue;
          var comp = el.getAttribute('data-component-name') || '';

          if (tag === 'p') {
            if ((comp === 'paragraph' || emMulti) && util.temTexto(el)) blocos.push({ tipo: 'p', html: util.sanitizar(el) });
          } else if (tag === 'h2' || tag === 'h3' || tag === 'blockquote') {
            if (util.temTexto(el)) blocos.push({ tipo: tag, html: util.sanitizar(el) });
          } else if (tag === 'ul' || tag === 'ol') {
            if (el.querySelector('[data-component-name="link-list"]')) continue;
            var lista = util.lista(el);
            if (lista) blocos.push(lista);
          } else if (tag === 'figure') {
            var f = figuraDe(el);
            if (f) blocos.push(f);
          } else if (/(^|\s)container-video-noticia(\s|$)/.test(cls)) {
            var v = videoDe(el);
            if (v) blocos.push(v);
          } else {
            // wrappers (multi-paragraph, .paragraph, intertítulo, lista, uva-container…): desce na mesma ordem
            percorrer(el, emMulti || comp === 'multi-paragraph');
          }
        }
      }

      percorrer(corpo, false);
      return blocos;
    }
  };

  return [folha, uol, globo, nyt, estadao];
})();

// Devolve o site cujo host casa com o endereço atual, ou null
function detectarSite() {
  for (var i = 0; i < SITES.length; i++) {
    if (SITES[i].host.test(location.hostname)) return SITES[i];
  }
  return null;
}

// ---------- Reserva genérica (quando os seletores do site deixam de achar a matéria) ----------
// Só reorganiza o que já está visível no HTML entregue. O JSON-LD é lido apenas para metadados (tipo, título, imagem, autor, data).

var TIPOS_MATERIA_LD = ['Article', 'NewsArticle', 'ReportageNewsArticle', 'BlogPosting', 'LiveBlogPosting', 'AnalysisNewsArticle', 'OpinionNewsArticle'];

// Procura no JSON-LD da página um objeto de matéria (ou, na falta, og:type = article). Devolve {ehMateria, titulo, imagem, autor, data} ou null.
function metaJsonLd(doc) {
  function nomes(v) {
    if (!v) return [];
    if (typeof v === 'string') return [v];
    if (Array.isArray(v)) return v.reduce(function (acc, x) { return acc.concat(nomes(x)); }, []);
    if (typeof v === 'object') return nomes(v.name);
    return [];
  }
  function urlDe(v) {
    if (!v) return '';
    if (typeof v === 'string') return v;
    if (Array.isArray(v)) {
      for (var i = 0; i < v.length; i++) { var u = urlDe(v[i]); if (u) return u; }
      return '';
    }
    if (typeof v === 'object') return urlDe(v.url || v.contentUrl);
    return '';
  }
  function ehTipoMateria(t) {
    var tipos = Array.isArray(t) ? t : [t];
    for (var i = 0; i < tipos.length; i++) if (TIPOS_MATERIA_LD.indexOf(tipos[i]) !== -1) return true;
    return false;
  }
  // todos os objetos, incluindo @graph e arrays, em ordem
  function achatar(no, saida, prof) {
    if (!no || typeof no !== 'object' || prof > 6) return;
    if (Array.isArray(no)) {
      for (var i = 0; i < no.length; i++) achatar(no[i], saida, prof + 1);
      return;
    }
    saida.push(no);
    if (no['@graph']) achatar(no['@graph'], saida, prof + 1);
  }

  var scripts = doc.querySelectorAll('script[type="application/ld+json"]');
  for (var s = 0; s < scripts.length; s++) {
    var json;
    try { json = JSON.parse(scripts[s].textContent || ''); } catch (e) { continue; }
    var objetos = [];
    achatar(json, objetos, 0);
    for (var o = 0; o < objetos.length; o++) {
      var obj = objetos[o];
      if (!ehTipoMateria(obj['@type'])) continue;
      return {
        ehMateria: true,
        titulo: String(obj.headline || obj.name || '').replace(/\s+/g, ' ').trim(),
        imagem: urlDe(obj.image),
        autor: nomes(obj.author).map(function (n) { return String(n).replace(/\s+/g, ' ').trim(); }).filter(Boolean).join(', '),
        data: typeof obj.datePublished === 'string' ? obj.datePublished : ''
      };
    }
  }

  // Sem JSON-LD de matéria (o g1, o ge e o O Globo não trazem): cai nos metadados OpenGraph, que também são só
  // metadados (og:type = article, título, imagem, autor e data publicados no <head>).
  function meta(sel) {
    var m = doc.querySelector(sel);
    return m ? String(m.getAttribute('content') || '').replace(/\s+/g, ' ').trim() : '';
  }
  if (/^article$/i.test(meta('meta[property="og:type"]'))) {
    var autorMeta = meta('meta[name="author"]') || meta('meta[property="article:author"]');
    return {
      ehMateria: true,
      titulo: meta('meta[property="og:title"]'),
      imagem: meta('meta[property="og:image"]'),
      autor: /^https?:/i.test(autorMeta) ? '' : autorMeta,
      data: meta('meta[property="article:published_time"]')
    };
  }
  return null;
}

// "Sempre neste site" (domínios que o usuário escolheu): a URL tem cara de matéria?
// Critérios (os mesmos da regra dinâmica de CSP criada por background.js, regex REGEX_MATERIA_SEMPRE):
// último segmento do caminho com 4+ palavras separadas por hífen, OU termina em .html/.htm/.shtml/.ghtml,
// OU o caminho tem data /AAAA/MM/. Home, seções curtas e ?original=1 não contam. É heurística: o resultado
// final quem decide é o Readability, no leitura.js.
function urlTemCaraDeMateria(loc) {
  if (/[?&]original=1/.test(loc.search || '')) return false;
  var p = loc.pathname || '';
  return /\/[^\/]+(-[^\/]+){3,}\/?$/.test(p) || /\.[gs]?html?$/.test(p) || /\/(19|20)\d{2}\/\d{2}\//.test(p);
}

// Acha o contêiner com mais texto em <p> e devolve os blocos no mesmo formato de site.extrair().
function extrairGenerico(doc, util) {
  var blocos = [];
  var body = doc.body;
  if (!body) return blocos;

  var RUIM_FORTE = /comment|related|recommend|newsletter|share|footer|menu|promo|support|subscri|banner|(^|[^a-z])ads?([^a-z]|$)/i;
  var RUIM_PAYWALL = /paywall/i;
  var TAGS_FORA = /^(header|footer|nav|aside)$/;

  function tamanho(el) { return (el.textContent || '').replace(/\s+/g, ' ').trim().length; }
  function ps80(raiz) {
    var soma = 0;
    var ps = raiz.querySelectorAll('p');
    for (var i = 0; i < ps.length; i++) { var t = tamanho(ps[i]); if (t >= 80) soma += t; }
    return soma;
  }

  // Um wrapper "paywall" que abrange a maior parte do texto é o corpo da matéria (ex.: -paywall-parent), não um aviso
  var totalGeral = -1;
  var maioria = new Map();
  function abrangeMaioria(el) {
    if (totalGeral < 0) totalGeral = ps80(body);
    if (!maioria.has(el)) maioria.set(el, ps80(el) >= totalGeral * 0.5);
    return maioria.get(el);
  }

  var ruimCache = new Map();
  function excluido(el) {
    var visitados = [];
    var res = false;
    for (var a = el; a && a !== body && a.nodeType === 1; a = a.parentElement) {
      if (ruimCache.has(a)) { res = ruimCache.get(a); break; }
      visitados.push(a);
      if (TAGS_FORA.test(a.tagName.toLowerCase())) { res = true; break; }
      var rotulo = (a.getAttribute('class') || '') + ' ' + (a.id || '');
      if (RUIM_FORTE.test(rotulo)) { res = true; break; }
      if (RUIM_PAYWALL.test(rotulo) && !abrangeMaioria(a)) { res = true; break; }
    }
    // o resultado vale para o elemento e para os ancestrais visitados até onde o veredito foi decidido
    for (var v = 0; v < visitados.length; v++) if (res) ruimCache.set(visitados[v], true);
    if (!res && !ruimCache.has(el)) ruimCache.set(el, false);
    return res;
  }

  // 1) pontua os pais dos <p> longos
  var pontos = new Map();
  var todos = body.querySelectorAll('p');
  for (var i = 0; i < todos.length; i++) {
    var p = todos[i];
    var t = tamanho(p);
    if (t < 80 || !p.parentElement || excluido(p)) continue;
    pontos.set(p.parentElement, (pontos.get(p.parentElement) || 0) + t);
  }
  if (!pontos.size) return blocos;

  // 2) para cada pai pontuado, sobe até 2 níveis para juntar irmãos (um <p> por wrapper é comum): escolhe o nível
  //    mais baixo que já tem pelo menos 90% do texto que o nível mais alto alcança. Vence o pai com mais texto.
  function subtotal(raiz) {
    var soma = 0;
    pontos.forEach(function (v, el) { if (raiz.contains(el)) soma += v; });
    return soma;
  }
  var atual = null;
  var atualSoma = 0;
  pontos.forEach(function (v, pai0) {
    var niveis = [pai0];
    for (var nivel = 0; nivel < 2; nivel++) {
      var pai = niveis[niveis.length - 1].parentElement;
      if (!pai || pai === body || pai === doc.documentElement) break;
      if (TAGS_FORA.test(pai.tagName.toLowerCase()) || excluido(pai)) break;
      niveis.push(pai);
    }
    var somas = niveis.map(subtotal);
    var maxSoma = somas[somas.length - 1];
    for (var n = 0; n < niveis.length; n++) {
      if (somas[n] >= maxSoma * 0.9) {
        if (somas[n] > atualSoma) { atual = niveis[n]; atualSoma = somas[n]; }
        break;
      }
    }
  });
  if (!atual) return blocos;
  // o texto da matéria pode estar em vários blocos irmãos dentro de um <article>: se ele traz bem mais texto, usa o <article>
  var art = atual.closest('article');
  if (art && art !== atual && !excluido(art) && subtotal(art) >= atualSoma * 1.15) atual = art;

  // 3) blocos em ordem de documento
  var vistos = {};
  var itens = atual.querySelectorAll('p, h2, h3, blockquote, ul, ol, figure');
  for (var k = 0; k < itens.length; k++) {
    var el = itens[k];
    var tag = el.tagName.toLowerCase();
    // já coberto por uma lista, citação ou figura ancestral
    var cont = el.parentElement && el.parentElement.closest('ul, ol, blockquote, figure');
    if (cont && atual.contains(cont)) continue;
    if (excluido(el)) continue;

    if (tag === 'figure') {
      var img = el.querySelector('img, amp-img');
      var fonte = el.querySelector('source[srcset]');
      var src = '';
      if (img) src = util.melhorImagemSrcset(img.getAttribute('srcset') || img.getAttribute('data-srcset') || '') || img.getAttribute('data-src') || img.getAttribute('src') || '';
      if (!src && fonte) src = util.melhorImagemSrcset(fonte.getAttribute('srcset') || '');
      src = util.urlSegura(src);
      if (!src || vistos[src]) continue;
      vistos[src] = true;
      var cap = el.querySelector('figcaption');
      blocos.push({
        tipo: 'figura',
        src: src,
        alt: img ? (img.getAttribute('alt') || '') : '',
        legenda: cap ? (cap.textContent || '').replace(/\s+/g, ' ').trim() : '',
        credito: ''
      });
    } else if (tag === 'ul' || tag === 'ol') {
      var lst = util.lista(el);
      if (lst) blocos.push(lst);
    } else if (tag === 'p') {
      var txt = tamanho(el);
      if (!txt) continue;
      // rótulo solto ("Publicidade", "Leia mais"): curto e sem pontuação final
      if (txt < 25 && !/[.!?…:”"»)]$/.test((el.textContent || '').trim())) continue;
      blocos.push({ tipo: 'p', html: util.sanitizar(el) });
    } else if (util.temTexto(el)) {
      blocos.push({ tipo: tag, html: util.sanitizar(el) });
    }
  }
  return blocos;
}

// ---------- Reserva com o Mozilla Readability (vendor/Readability.js) ----------
// Roda no HTML que o servidor entregou: o Readability trabalha numa cópia do documento e o resultado é
// convertido nos mesmos blocos de site.extrair(). Nada de ler JSON de script da página nem de reexibir o que a página
// escondeu: só entra no Readability o que aparece na tela (ver marcarEscondidos logo abaixo).
//
// marcarEscondidos(vivo, copia): o Readability trabalha numa cópia sem estilo e só descarta escondido por `style`
// inline, atributo `hidden` e `aria-hidden`; janelas de assinatura e menus escondidos por CSS de classe passariam
// como "o maior bloco de texto". Aqui, todo elemento que na página viva está com display:none ou
// visibility:hidden/collapse ganha o atributo `hidden` na cópia (pareada pela ordem de querySelectorAll('*')).
// "vivo" e "copia" são documentos (ou elementos raiz) com a mesma estrutura. Não mexe na página viva.
// Devolve quantos elementos marcou.
function marcarEscondidos(vivo, copia) {
  var marcados = 0;
  try {
    var doc = vivo.ownerDocument || vivo;
    var janela = doc.defaultView;
    if (!janela) return 0;
    var a = vivo.querySelectorAll('*');
    var b = copia.querySelectorAll('*');
    if (a.length !== b.length) return 0; // estruturas diferentes: não arrisca marcar o elemento errado
    var PULAR = /^(html|head|body|script|style|template|noscript|meta|link|title|base)$/i;
    for (var i = 0; i < a.length; i++) {
      var el = a[i];
      if (PULAR.test(el.tagName)) continue;
      var cs = janela.getComputedStyle(el);
      if (!cs) continue;
      var vis = cs.visibility;
      if (cs.display === 'none' || vis === 'hidden' || vis === 'collapse') {
        b[i].setAttribute('hidden', '');
        marcados++;
      }
    }
  } catch (e) {}
  return marcados;
}

// Sinal de que a página é matéria (modo universal), olhando só o que aparece na tela. "raiz" é o documento ou um
// clone já passado por marcarEscondidos. Devolve 'ld' (JSON-LD com @type de matéria; só metadados), 'readerable'
// (isProbablyReaderable) ou null. O visibilityChecker próprio conta como escondido também quem está DENTRO de um
// pai com `hidden` (o padrão do Readability só olha o próprio nó, e um modal escondido por classe, marcado no
// pai, continuaria contando seus parágrafos).
function sinalDeMateria(raiz) {
  try {
    var ld = metaJsonLd(raiz);
    if (ld && ld.ehMateria) return 'ld';
  } catch (e) {}
  try {
    var visivel = function (n) {
      if (n.style && n.style.display === 'none') return false;
      if (n.closest && n.closest('[hidden]')) return false;
      var aria = n.closest && n.closest('[aria-hidden="true"]');
      if (aria && !/fallback-image/.test(aria.className || '')) return false;
      return true;
    };
    if (isProbablyReaderable(raiz, { visibilityChecker: visivel })) return 'readerable';
  } catch (e) {}
  return null;
}

// Devolve { blocos, titulo, autor, siteName, data, excerpt } ou null se o Readability não achou matéria.
// "pronto" (opcional): artigo já devolvido pelo Readability em outro momento (modo universal, foto grande demais para guardar).
function extrairReadability(doc, util, pronto) {
  var artigo = pronto;
  if (!artigo) {
    var copia = doc.cloneNode(true);
    // documento vivo (tem janela): só o que aparece na tela entra no Readability; o documento inerte da foto
    // já veio marcado de quando a foto foi tirada. No modo universal o background marca a página viva antes de
    // inserir o leitura.css (que esconde o body inteiro): marcar de novo aqui pegaria tudo como escondido.
    if (doc.defaultView && !(typeof window !== 'undefined' && window.__silencioVivoMarcado)) marcarEscondidos(doc, copia);
    artigo = new Readability(copia, { charThreshold: 500, keepClasses: false }).parse();
  }
  if (!artigo || !artigo.content) return null;

  // o HTML do Readability é lido num documento inerte: sem scripts, sem imagens carregando, fora da página viva
  var inerte = doc.implementation.createHTMLDocument('');
  inerte.body.innerHTML = artigo.content;

  var blocos = [];
  var vistos = {};
  var DIVISORES = /^(div|section|article|main|header|footer|aside|details|summary|dl|dd|dt|table|thead|tbody|tfoot|tr|td|th|center|picture|hgroup|body)$/;

  function limpo(el) { return (el.textContent || '').replace(/\s+/g, ' ').trim(); }

  // rótulos de navegação e anúncio que costumam virar parágrafo ("Continua após a publicidade", "VEJA TAMBÉM:")
  var ROTULOS = /^(continua(\s+ap[óo]s)?\s+(a\s+)?publicidade|publicidade|advertisement|veja\s+tamb[ée]m|leia\s+tamb[ée]m|leia\s+mais|saiba\s+mais|assine|siga-nos)\s*[:.!]?$|^siga\s+(a|o|os|as)\s+[^.!?:]{1,40}$/i;
  // linha de data solta (", atualizado 29/11/2026 08:17", "Atualizado em 29/11/2026", "3 de dezembro de 2026")
  var DATA_SOLTA = /^[\s,;·|–—-]*((atualizad[oa]|publicad[oa]|updated|published)\s*(em|:|em:|on)?\s*)?(\d{1,2}[\/.]\d{1,2}[\/.]\d{2,4}|\d{1,2}\s+de\s+[a-zç]+\s+de\s+\d{4})([\s,]*([àa]s\s*)?\d{1,2}(h|:)\d{2}(:\d{2})?(\s*h)?)?[\s.]*$/i;

  // rótulo solto: está na lista, é só uma data, ou é curto e sem pontuação final (mesmo critério do extrairGenerico)
  function rotuloSolto(el) {
    var t = limpo(el);
    return ROTULOS.test(t) || DATA_SOLTA.test(t) || (t.length < 25 && !/[.!?…:”"»)]$/.test(t));
  }

  function imagemDe(img) {
    if (!img) return '';
    var src = util.melhorImagemSrcset(img.getAttribute('srcset') || img.getAttribute('data-srcset') || '') ||
      img.getAttribute('data-src') || img.getAttribute('src') || '';
    if (!src) {
      var pic = img.parentElement;
      var fonte = pic && pic.tagName.toLowerCase() === 'picture' ? pic.querySelector('source[srcset]') : null;
      if (fonte) src = util.melhorImagemSrcset(fonte.getAttribute('srcset') || '');
    }
    return util.urlSegura(src);
  }

  function figuraDe(img, legenda) {
    var src = imagemDe(img);
    if (!src || vistos[src]) return null;
    vistos[src] = true;
    return { tipo: 'figura', src: src, alt: img.getAttribute('alt') || '', legenda: legenda || '', credito: '' };
  }

  // texto corrido solto (nós de texto e tags de linha entre blocos) vira um parágrafo
  function esvaziar(corrida) {
    if (!corrida.length) return;
    var caixa = inerte.createElement('div');
    var imagens = [];
    for (var i = 0; i < corrida.length; i++) {
      var c = corrida[i].cloneNode(true);
      caixa.appendChild(c);
      if (c.nodeType === 1) {
        if (c.tagName.toLowerCase() === 'img') imagens.push(c);
        else Array.prototype.push.apply(imagens, c.querySelectorAll('img'));
      }
    }
    corrida.length = 0;
    if (util.temTexto(caixa)) {
      if (rotuloSolto(caixa)) return;
      blocos.push({ tipo: 'p', html: util.sanitizar(caixa) });
    } else {
      for (var k = 0; k < imagens.length; k++) {
        var f = figuraDe(imagens[k], '');
        if (f) blocos.push(f);
      }
    }
  }

  function percorrer(pai) {
    var corrida = [];
    var filhos = pai.childNodes;
    for (var i = 0; i < filhos.length; i++) {
      var no = filhos[i];
      if (no.nodeType === 3) { corrida.push(no); continue; }
      if (no.nodeType !== 1) continue;
      var tag = no.tagName.toLowerCase();
      if (tag === 'script' || tag === 'style' || tag === 'svg' || tag === 'button' || tag === 'iframe' || tag === 'noscript') continue;

      if (tag === 'p') {
        esvaziar(corrida);
        if (util.temTexto(no)) {
          if (!rotuloSolto(no)) blocos.push({ tipo: 'p', html: util.sanitizar(no) });
        } else {
          var imgs = no.querySelectorAll('img');
          for (var a = 0; a < imgs.length; a++) { var fp = figuraDe(imgs[a], ''); if (fp) blocos.push(fp); }
        }
      } else if (/^h[1-6]$/.test(tag)) {
        esvaziar(corrida);
        if (util.temTexto(no)) blocos.push({ tipo: /^h[12]$/.test(tag) ? 'h2' : 'h3', html: util.sanitizar(no) });
      } else if (tag === 'blockquote') {
        esvaziar(corrida);
        if (util.temTexto(no)) blocos.push({ tipo: 'blockquote', html: util.sanitizar(no) });
      } else if (tag === 'ul' || tag === 'ol') {
        esvaziar(corrida);
        var lst = util.lista(no);
        if (lst) blocos.push(lst);
      } else if (tag === 'pre') {
        esvaziar(corrida);
        if (util.temTexto(no)) blocos.push({ tipo: 'p', html: util.sanitizar(no) });
      } else if (tag === 'figure') {
        esvaziar(corrida);
        var img = no.querySelector('img');
        if (img) {
          var cap = no.querySelector('figcaption');
          var fg = figuraDe(img, cap ? limpo(cap) : '');
          if (fg) blocos.push(fg);
        } else {
          percorrer(no);
        }
      } else if (tag === 'img') {
        esvaziar(corrida);
        var fi = figuraDe(no, '');
        if (fi) blocos.push(fi);
      } else if (DIVISORES.test(tag)) {
        esvaziar(corrida);
        percorrer(no);
      } else {
        corrida.push(no); // span, a, strong, em, br…
      }
    }
    esvaziar(corrida);
  }

  percorrer(inerte.body);
  return {
    blocos: blocos,
    titulo: String(artigo.title || '').replace(/\s+/g, ' ').trim(),
    autor: String(artigo.byline || '').replace(/\s+/g, ' ').trim(),
    siteName: String(artigo.siteName || '').replace(/\s+/g, ' ').trim(),
    data: typeof artigo.publishedTime === 'string' ? artigo.publishedTime : '',
    excerpt: String(artigo.excerpt || '').replace(/\s+/g, ' ').trim()
  };
}

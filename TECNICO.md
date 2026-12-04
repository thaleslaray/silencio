# Silêncio — detalhes técnicos

Este arquivo explica como a extensão funciona por dentro. Se você só quer instalar e usar, leia o [README](README.md).

Extensão do Chrome (Manifest V3) que abre as matérias do **UOL**, da **Folha de S.Paulo**, do **grupo Globo** (globo.com, g1, ge, O Globo, gshow etc.), do **Estadão** e do **New York Times** em um modo leitura, estilo Leitor do Safari: só o texto, sem scripts, anúncios, popups nem paywall.

## Sites cobertos

| Site | Hosts | Como marca as matérias |
| --- | --- | --- |
| UOL | `*.uol.com.br` | `.htm`, `.ghtm`, `.html` |
| Folha de S.Paulo | `*.folha.uol.com.br` | `.shtml` |
| Globo | `*.globo.com` (g1, ge, oglobo, gshow, revistas…) | `.ghtml` |
| New York Times | `*.nytimes.com` | `.html` e blogs ao vivo em `/live/…` |
| Estadão | `*.estadao.com.br` | `/<seção>/…/<slug>/`, com slug de 5 palavras ou mais e barra no fim |

**UOL, Folha, Globo e NYT não têm padrão de URL por site.** Uma regra só: endereço que termina em `.htm`, `.ghtm`, `.html`, `.shtml` ou `.ghtml` (ou `/live/` no NYT) é tratado como possível matéria. Quem decide se é matéria mesmo é o **conteúdo** da página (`temMateria` em `sites.js`): se não houver corpo de texto, a página volta sozinha para a versão original, com scripts. Homes e páginas de seção não terminam assim e ficam de fora. O **Estadão** é a exceção, porque suas URLs não têm extensão: o padrão é `/<seção>/…/<slug>/`, com o slug final de pelo menos 5 palavras separadas por hífen (`sites.js`, `MATERIA_ESTADAO`; a regra 16 do `rules.json` — separada da 5 porque, juntas, o regex passava do limite de 2 KB do Chrome e a regra inteira era ignorada — e o `background.js` usam o mesmo critério). Home, seção e colunista (`/economia/pedro-fernando-nery/`) têm slug curto e não casam; as matérias do Acervo (`/acervo/…`) casam, e é desejado, porque são matérias de texto comum.

A configuração de cada site (seletores de título, chapéu, autor, data, corpo e imagens; contagem de anúncios) fica em `sites.js`. Para cobrir outro site, basta acrescentar um objeto a `SITES` e o domínio em `manifest.json`, `rules.json` e `background.js`.

## O que faz

A extensão trabalha em três camadas:

1. **Modo leitura nas matérias** (`rules.json` + `sites.js` + `content.js` + `leitura.js` + `leitura.css`). Nas páginas com cara de matéria (ver "Sites cobertos"), uma regra de rede acrescenta o cabeçalho `Content-Security-Policy: script-src 'none'`, e o Chrome recusa todo script da página, inline e externo (os scripts da extensão continuam rodando). Em seguida o `leitura.js` troca a página por uma versão limpa, só com título, autor, data, imagens e texto, usando o `leitura.css`. Para ver a página original, acrescente `?original=1` na URL ou clique em **Ver original** (na barra de cima ou no fim da matéria). A barra também tem os botões **A−** e **A+** para o tamanho do texto, que fica salvo. Páginas com nome de arquivo mas sem corpo de matéria (galeria, vídeo, seção) voltam sozinhas para a versão original.
2. **Bloqueio de domínios de anúncio e rastreio** (`rules.json`) em todo o UOL (Folha inclusa), na Globo e no NYT: Google Ads e Analytics, Criteo, Taboola, Outbrain, Permutive, Chartbeat, `ads-library.globo.com`, Pendo, entre outros. Os domínios `glbimg.com` (imagens e CSS da Globo) não são bloqueados. Nas páginas que não são matéria, nada muda além desse bloqueio e do CSS que esconde espaços de anúncio.
3. **Paywall e DOM**, como antes. A rede bloqueia o script do Piano Composer (`cdn.tinypass.com/api/tinypass.min.js`), o Offerwall do Google (`offerwall.js`), o script de paywall do O Globo (`static.infoglobo.com.br/paywall/`), o da Folha (`paywall.folha.uol.com.br/wall.js`), as chamadas ao `experience.tinypass.com` e o iframe de checkout (`buy.tinypass.com/checkout/template/`). Caso algum elemento escape (`div.tp-modal`, `div.tp-backdrop`, `div.barreiraJornada` do O Globo, `.newsletter-g1-modal__overlay` do g1), o `content.js` + `content.css` o escondem e removem do DOM e desfazem a trava de rolagem do `body`. Um observador de mutações monitora a página por 60 segundos e, depois, uma verificação a cada 2 segundos roda por mais 2 minutos.

Dois detalhes de robustez: (a) os portais registram **Service Workers** (`sw.js`) que entregam a página sem passar pela regra de rede, e aí o cabeçalho de segurança não entraria; a regra de rede não consegue barrar o registro (o Chrome busca o script do worker por fora), então `sem-sw.js` roda na própria página (world `MAIN`, `document_start`), nega `navigator.serviceWorker.register` e remove os workers já registrados naquela origem; o service worker da extensão também apaga os da origem ao abrir uma aba do site. (b) Se mesmo assim algum script rodar depois da troca da página, a leitura insere o mesmo cabeçalho por `<meta>`, remove o que for injetado no `body` e esconde por CSS tudo que não for dela.

O texto da matéria já vem completo no HTML do servidor (no NYT, só o trecho liberado a quem não assina); a extensão só tira o que está em volta.

## Fotos, galerias e vídeos

- **Vídeos** (Globo e NYT): como o player precisa de script, a leitura mostra só a miniatura do vídeo, com o selo "▶ Vídeo", e a legenda termina com "Vídeo — assista na página original." A miniatura leva à página original. Na Globo, a miniatura que vem no HTML é pequena (`/x240/`); a leitura pede a versão `/x720/` do mesmo endereço e, se ela não carregar, volta para a original. Podcasts embutidos da Globo e players de áudio continuam ignorados. No UOL, os vídeos que aparecem na página ficam em `aside` (fora do corpo) e por isso não entram.
- **Galerias da Folha** (`js-gallery-widget`): o HTML do servidor só traz a foto de abertura da galeria; as demais são montadas por script e não existem na página sem script. A leitura mostra essa foto, com o título da galeria como legenda, e não repete foto já exibida. Outros widgets (Twitter, Spotify, infográfico, anúncios) continuam ignorados.
- **UOL**: fotos dentro de um bloco de texto (`.jupiter-paragraph-fragment`) saem na posição em que aparecem. Avatares, enquetes e cards de recomendação são ignorados.

## Contador no ícone

O ícone da extensão na barra do Chrome mostra o que foi removido:

- **Cinza**: nada foi removido nesta aba.
- **Verde com número**: quantos anúncios e popups foram removidos nesta aba. Nas matérias, conta os espaços de anúncio da página original mais o paywall, quando a matéria é exclusiva para assinantes (na Globo: `glb-ad` e contêineres do tag manager, mais o script de paywall). Fora das matérias, contam o paywall do Piano, o Offerwall do Google e o script de paywall da Globo; as requisições secundárias (`experience.tinypass.com`, iframe de checkout e domínios de anúncio) não entram na conta.
- **Passar o mouse** sobre o ícone mostra o total acumulado desde a instalação.

A contagem da aba volta a zero quando você navega para outra página. A contagem vem só dos scripts da própria extensão nas páginas (popups e anúncios removidos); as regras de rede não entram na conta.

## Homes

- **UOL** (`www.uol.com.br`): recebe a trava `script-src 'none'`. Manchetes, links e fotos já vêm prontos do servidor, então a home abre inteira, só que sem anúncios, vídeos automáticos, banner de cookies e rastreio. Os espaços reservados aos anúncios (`.cardAd`, `.jupiter-ads` etc.) são escondidos por CSS. O que precisa de script (player ao vivo, carregar mais notícias ao rolar, busca) não funciona; `?original=1` abre a home normal.
- **Folha** (`www1.folha.uol.com.br`): **não** recebe a trava de scripts; só o bloqueio de domínios e o CSS que esconde `.c-advertising`, o paywall flutuante e as chamadas de assinatura.
- **Globo** (`www.globo.com`): **não** recebe a trava de scripts, porque a home é montada em boa parte por script (esqueletos `post--loading` e `banner-skeleton`) e ficaria vazia. Ali só valem o bloqueio de domínios de anúncio e rastreio e o CSS que esconde `glb-ad`, `[id^="banner_"]` e afins.

### New York Times

- **Matérias** (`/AAAA/MM/DD/<secao>/<slug>.html`) e **blogs ao vivo** (`/live/AAAA/MM/DD/<secao>/<slug>`) abrem em modo leitura, com a trava de scripts. Nos blogs ao vivo, cada post vira um trecho com título, autor e hora, separado por uma linha.
- Sem assinatura, o NYT só entrega o **início** das matérias. A leitura mostra o que veio e acrescenta no fim um aviso de que o restante só aparece na página original, com login. Nos blogs ao vivo, um aviso diz que as atualizações novas só aparecem na página original, porque chegam por script.
- Gráficos interativos (`InteractiveBlock`) e espaços de anúncio do corpo da matéria são ignorados. Vídeos curtos (`VideoBlock`) viram a imagem de capa do vídeo (atributo `poster`), com o selo "Vídeo" e link para a página original.
- A **home** (`www.nytimes.com`) e as páginas de seção **não** recebem a trava de scripts (não foi possível confirmar que renderizam sem script). Ali valem só o bloqueio de domínios de anúncio e rastreio (Datadog, Geoedge, media.net etc.) e o CSS que esconde anúncios, o banner de cookies e a parede "Create a free account". `static01.nyt.com` (imagens e CSS) não é bloqueado.

### Estadão

- **Matérias**: o texto sai de `p[data-component-name="paragraph"]` e dos blocos `multi-paragraph` (cujos `<p>` ficam em `div.paragraph`), no contêiner `.news-body`. Entram também intertítulos (`h3`), listas, citações e fotos (`figure`, com a URL boa em `data-srcset`, legenda e crédito `Foto: …`). Ficam de fora anúncios (`.ads-container`), listas "leia também" (`link-list`), widgets "em alta", o resumo por IA, tags, rodapé de compartilhamento e embeds que exigem script. Vídeos viram a miniatura com o selo "Vídeo".
- **Assinantes**: o texto das matérias marcadas como exclusivas já vem completo no HTML; a leitura mostra o que o servidor entregou. A rede bloqueia o script do paywall (`assets.estadao.com.br/pw-zephr/`) e o domínio `zephr.com`.
- **Contador**: espaços de anúncio (`.ads-container`) mais 1 pela integração de paywall.
- A **home** e as páginas de seção **não** recebem a trava de scripts; valem só o bloqueio de domínios de anúncio e rastreio.

## Modo de reserva

Quando o seletor de um site deixa de funcionar (o site mudou o HTML), a leitura não desiste logo. `leitura.js` usa duas funções de `sites.js`:

- `metaJsonLd(doc)`: lê os `script[type="application/ld+json"]` (com `@graph` e arrays) só para **metadados**: se há um objeto do tipo `Article`, `NewsArticle`, `ReportageNewsArticle`, `BlogPosting`, `LiveBlogPosting`, `AnalysisNewsArticle` ou `OpinionNewsArticle`, devolve título, imagem, autor e data. Sem JSON-LD de matéria (o g1, o ge e o O Globo não trazem), cai nos metadados OpenGraph do `<head>` (`og:type` = `article`, título, imagem, autor e data). Não lê o corpo da matéria nem nenhum outro JSON de script da página.
- `extrairGenerico(doc, util)`: acha o contêiner com mais texto em `<p>` (soma os `<p>` de 80 caracteres ou mais, sobe até 2 níveis para juntar irmãos e, se houver um `<article>` com bem mais texto, usa o `<article>`; ignora `header`, `footer`, `nav`, `aside` e elementos cuja classe ou id tenha `comment`, `related`, `recommend`, `newsletter`, `share`, `footer`, `menu`, `ads`, `promo`, `support`, `subscri`, `banner` ou `paywall`; um wrapper de paywall que abrange mais da metade do texto é tratado como o corpo da matéria) e devolve, em ordem, parágrafos, `h2`, `h3`, citações, listas e fotos, no mesmo formato de `site.extrair()`.

- `extrairReadability(doc, util, pronto)` (usada pelo **modo universal**; na reserva dos portais segue desligada): roda o Mozilla Readability numa cópia do documento (`charThreshold: 500`, `keepClasses: false`), lê o HTML devolvido num documento inerte e converte em blocos (`p`, `h2`, `h3`, `blockquote`, listas, figuras), mais título, autor, data e resumo. Descarta rótulos soltos pelo critério do genérico (curto e sem pontuação final) mais uma lista e uma regra próprias: "Continua após a publicidade", "Publicidade", "Advertisement", "Veja também:", "Leia mais", "Assine", "Siga o … no Instagram" e linhas de data soltas (", atualizado 29/11/2026 08:17"). O terceiro argumento, opcional, é um artigo que o Readability já devolveu (foto grande demais para guardar). O `leitura.js` tem o interruptor `MOTOR_RESERVA` (hoje `'generico'`); com `'readability'`, a reserva usa o Readability (e o `isProbablyReaderable` vira um segundo sinal de "é matéria", ao lado do JSON-LD), cai para `extrairGenerico` se o Readability não existir, falhar ou não achar nada, e os metadados dele só preenchem vazios (site > JSON-LD > Readability).

**Motor da reserva hoje: `extrairGenerico`.** O Readability foi comparado com ele em 30 páginas salvas (seletor do site sabotado, extração normal como referência): recall médio de 76% contra 98%, porque o UOL espalha a matéria em vários blocos que o Readability não junta (recall de 0 a 63% em 7 das 8 páginas do UOL) e ele perde figuras da Folha e da Globo. Por isso não foi ligado na reserva e `vendor/` **não** entra nos `content_scripts` do `manifest.json` nem no `garantirLeitura` (são ~90 KB a mais por matéria sem nenhum efeito); o background só os injeta no modo universal. Para ligar: acrescentar `vendor/Readability.js` e `vendor/Readability-readerable.js` antes de `sites.js` no grupo `document_end` do manifest e na lista `files` de `garantirLeitura` (`background.js`), e trocar `MOTOR_RESERVA`.

**`vendor/`** (arquivos originais, sem modificação, para o modo universal):

| Arquivo | Origem | sha256 |
| --- | --- | --- |
| `Readability.js` | `@mozilla/readability` 0.6.0 | `34dcab3d0832d0019f02990eed6b6124e029e8c32b9f0c6f2550544ff8dff174` |
| `Readability-readerable.js` | `@mozilla/readability` 0.6.0 | `a98d28805804c1986ceed470678a3f409f150ee7f1d227f8c8239c005d21de65` |
| `LICENSE` | Apache-2.0 do pacote (Arc90 / Mozilla) | `a5b1e8181751ce05b85b7bfaa832b785e87086250a5148e679d17ca9bdcfa958` |

No navegador, os dois arquivos definem as funções globais `Readability` e `isProbablyReaderable`; o `module.exports` do fim está protegido por `typeof module === "object"`.

Fluxo: se o site acha a matéria, nada muda, exceto quando saem menos de 400 caracteres de texto: aí a reserva é tentada e vence se trouxer pelo menos 400 caracteres e o dobro do texto. Se o site não acha a matéria, a reserva só monta a página quando o JSON-LD diz que é matéria e ela traz pelo menos 800 caracteres em 4 parágrafos ou mais; senão a página volta sozinha para a versão original. Os campos do site (chapéu, título, autor, data) têm prioridade; o JSON-LD só preenche vazios e fornece a imagem de abertura quando a reserva não achou nenhuma foto. Na reserva, um aviso no fim da matéria diz que o layout mudou.

## Modo universal (botão "Ler em silêncio" em qualquer site)

Funciona em qualquer página `http(s)` que a pessoa escolher, sem permissão de site na instalação. Só **`activeTab`** (que vale para a aba depois do clique no ícone ou do atalho), `scripting`, `declarativeNetRequest` e `storage`. Não há `host_permissions` novos; o acesso permanente a um domínio vem do "Sempre neste site" (seção abaixo). Os portais continuam automáticos, com os seletores próprios; `vendor/Readability*.js` não entra nos `content_scripts`.

**Entradas.** O ícone abre `popup.html` (`popup.js` pede `estado-aba` ao background e liga os botões). O atalho `Alt+Shift+S` é o comando `ler-em-silencio`, tratado em `chrome.commands.onCommand` (não é `_execute_action`, que só abriria o painel). Atalho de comando também concede `activeTab`. Sem painel, se a página não for matéria o ícone mostra "?" por 3 s.

**Estado das abas** (`background.js`, tudo em `chrome.storage.session`):

| Chave | Conteúdo |
| --- | --- |
| `foto:<tabId>` | foto da página antes de recarregar: `{tipo:'html', html}` ou, se o HTML passar de ~4 milhões de caracteres (ou a cota da session estourar), `{tipo:'artigo', artigo}` com o resultado do Readability na página viva; sempre com `ld` (`metaJsonLd`) e `removidos` |
| `universal:<tabId>` | `{url (sem #hash), estado: 'recarregando' \| 'carregando' \| 'ativo'}` |
| `falhou:<tabId>` | a leitura não montou; o painel mostra "falhou" uma vez e apaga |
| `regras` / `regra-seq` | mapa `tabId -> id da regra de sessão` (ids a partir de 100000) e último id usado |

**Fluxo de `lerUniversal(tab)`** (tudo serializado pela fila `emFilaUniv`):

1. **Recusa** (`proibido`): URL que não é `http(s)`, Chrome Web Store, URL terminada em `.pdf`, PDF no viewer (`document.contentType`) ou falha ao injetar. Matéria de portal coberto (`HOSTS_SITES` + `ehMateria`): não faz nada, já é automático.
2. **Foto.** Injeta `vendor/Readability-readerable.js` e `sites.js` e roda `fotoDaPagina`: `isProbablyReaderable(document)` ou JSON-LD/`og:type` de matéria; `outerHTML`; nº de anúncios (iframes e `[id^="google_ads"]`, `.adsbygoogle`, `[class*="publicidade" i]`, `[data-ad]`, sem contar duas vezes o que está dentro de outro). Se não for leitura: `nao-materia`, **nada recarrega**.
3. **Regra de sessão** (`updateSessionRules`): `modifyHeaders` com `Content-Security-Policy: script-src 'none'` (append), `tabIds:[tabId]`, `regexFilter` da URL exata sem #hash (escapada para RE2), só `main_frame`, prioridade 1 (4 se a URL tem `?original=1`, para passar da regra 6 do `rules.json`). A anterior da aba sai na mesma chamada.
4. **Recarrega** (`tabs.reload`, `bypassCache`). No `onUpdated` (`loading` e depois `complete` com a mesma URL) o background injeta, nesta ordem: uma função que define `window.__silencioUniversal = {foto, removidos}`, `insertCSS` de `leitura.css` (a página não precisa liberar recurso da extensão, então não há `web_accessible_resources` novo) e os arquivos `vendor/Readability.js`, `vendor/Readability-readerable.js`, `sites.js`, `leitura.js`. F5 na mesma URL remonta (a regra continua valendo; a contagem do ícone é zerada a cada `loading`).
5. **`leitura.js`** (`iniciarUniversal`, só quando `window.__silencioUniversal` existe; nunca chama `location.replace`): `extrairReadability` no documento atual (sem scripts). Se vier menos de 800 caracteres ou menos de 4 parágrafos, extrai da foto num documento inerte (`DOMParser` + `<base href>`; ou o artigo guardado) e fica com o que tiver mais texto. Se nenhum passar, manda `universal-falhou`. Título: Readability (ou o `<h1>` contido no `<title>`) > JSON-LD > `document.title`; autor e data: JSON-LD > Readability; imagem de abertura do JSON-LD se não houver figura. Sem a nota do modo de reserva. A barra tem "Início" (home do site) e "Ver original" (mensagem `ver-original`, sem `?original=1`). Avisa o background com `leitura {removidos}`, e o ícone fica verde com o número da foto.
**Só o que aparece na tela, capa e sinal de matéria (3.2.1).** `marcarEscondidos(vivo, copia)` (`sites.js`) pareia `querySelectorAll('*')` da página viva com o da cópia e põe `hidden` em tudo que está com `display:none` ou `visibility:hidden/collapse` (o Readability, que trabalha numa cópia sem CSS, só descartava `style` inline, `hidden` e `aria-hidden`, e escolhia como matéria janelas de assinatura escondidas por classe). Roda em `extrairReadability` (documento vivo), em `fotoDaPagina` (num clone, antes de serializar, para a foto lida depois num documento inerte) e em `artigoDaPagina`; no modo universal o background marca a página viva (`marcarPaginaViva`) antes do `insertCSS` do `leitura.css`, que esconde o body inteiro, e `window.__silencioVivoMarcado` impede a segunda marcação. "É matéria" no modo universal exige um sinal (`sinalDeMateria`, `sites.js`): JSON-LD com `@type` de matéria (`'ld'`, só metadados) ou `isProbablyReaderable` no que aparece (`'readerable'`, com `visibilityChecker` que também ignora quem está dentro de pai com `hidden`); `fotoDaPagina` calcula o sinal no clone marcado e guarda em `foto.sinal`, sem sinal vira `nao-materia` sem recarregar, e o `leitura.js` exige `foto.sinal` (ou o sinal do documento recarregado) além dos limiares de 800 caracteres e 4 parágrafos. Em `lerUniversal`, URL com caminho `/` (com ou sem query/hash) devolve `{ok:false, motivo:'nao-materia'}` sem foto nem recarga.

6. **Limpeza.** Aba fecha, ou navega para outra URL (`info.url` diferente; só mudança de #hash é ignorada): a regra e as chaves saem. "Ver original" (painel ou barra): remove a regra e recarrega a URL limpa. `universal-falhou`: remove a regra, recarrega o original e grava `falhou:<tabId>`.

**Mensagens.** `estado-aba {tabId}` devolve `{estado: 'proibido' | 'portal-materia' | 'universal-ativo' | 'falhou' | 'outro', host, contagem, total, atalho}`; `ler-universal {tabId}` devolve `{ok, motivo}`; `ver-original {tabId}` (a leitura manda sem tabId e vale a aba que enviou).

**Limites conhecidos.**
- A regra só vale para a URL exata da aba. Se o servidor redireciona o recarregamento para outra URL, a CSP não entra e a página carrega como original (a limpeza apaga a regra).
- Páginas que só montam o texto por script voltam vazias depois do recarregamento; a leitura sai da foto (DOM como estava na tela). A foto é do DOM visível: nunca de JSON escondido em script nem de conteúdo que a página ocultou.
- A foto não vê iframes, e o que o site corta para quem não assina continua cortado.
- O Readability perde texto em páginas que espalham a matéria em muitos blocos (o UOL, por exemplo); por isso a reserva dos portais continua no `extrairGenerico`.
- Páginas com `Content-Security-Policy` própria que bloqueia `insertCSS`/estilos são raras; se acontecer, a leitura sai sem estilo.
- O atalho precisa estar livre: se `Alt+Shift+S` já pertence a outra extensão, o Chrome não o atribui (ver `chrome://extensions/shortcuts`).

## Sempre neste site (leitura automática num domínio escolhido)

A chave do painel liga a leitura automática para o domínio da aba (sem `www.`). Nada roda em site que a pessoa não escolheu.

**Permissões.** `optional_host_permissions: ["*://*/*"]` (sem aviso na instalação) e `options_page: opcoes.html`. O painel pede só as origens do domínio, com `chrome.permissions.request` na própria volta do clique: `["*://dominio/*", "*://*.dominio/*"]` (IP e nome sem ponto, como `localhost`, só a primeira). Portais cobertos (`HOSTS_SITES`) não aparecem na chave nem são aceitos por `ligarSempre`.

**Estado.** `chrome.storage.local`: `sempre` = `[{dominio, desde}]`, `sempre-ids` = `{dominio: id da regra}` e `sempre-seq` (ids a partir de 200000). `chrome.storage.session`: `sempre-pendente` = domínio que o painel está pedindo.

**Ligar** (`ligarSempre`, idempotente, na fila `emFilaSempre`). O painel grava `sempre-pendente` e pede a permissão. Como o painel pode fechar quando o diálogo abre, quem configura de verdade é o background em `permissions.onAdded` (confere o pendente e as origens); se o painel continuar aberto, ele também manda `sempre-ligar` e só então mostra "ligado". `ligarSempre` confere `permissions.contains` e cria:

1. **Regra dinâmica** (`updateDynamicRules`, prioridade 1, só `main_frame`, `requestDomains:[dominio]`): `modifyHeaders` com CSP `script-src 'none'` (append) nas URLs com cara de matéria. Regex (RE2, sem lookaround, `isUrlFilterCaseSensitive:false`, conferida com `isRegexSupported`): último segmento do caminho com 4+ palavras separadas por hífen, OU final `.html`/`.htm`/`.shtml`/`.ghtml`, OU data `/AAAA/MM/` no caminho. Home, seções curtas e busca não casam. `?original=1` casa na regex, mas a regra 6 do `rules.json` (allow, prioridade 3) vence a prioridade 1, e os scripts voltam.
2. **Três scripts registrados** (`registerContentScripts`, `persistAcrossSessions`, `allFrames:false`, nas duas origens): `sempre:<dominio>:sw` (`sem-sw.js`, mundo MAIN, `document_start`), `:inicio` (`sites.js` + `sempre-inicio.js`, `document_start`: esconde a página com o mesmo `<style id="leitura-oculta">` do `content.js`, só se `urlTemCaraDeMateria`; solta sozinho depois de 10 s) e `:leitura` (`document_end`: `sempre-flag.js`, que define `window.__silencioAuto`, `vendor/Readability.js`, `vendor/Readability-readerable.js`, `sites.js`, `leitura.js`).
3. A entrada na lista e a limpeza de Service Worker e cache das origens (`browsingData`), porque página entregue por Service Worker não recebe a CSP (a `sem-sw.js` impede registros novos). Depois a limpeza se repete uma vez por origem e por sessão do navegador, como nos portais (`limparServiceWorker` agora também vale para os domínios da lista).

**Leitura automática** (`leitura.js`, `iniciarAuto`): só se `window.__silencioAuto`, o site não é portal coberto (`detectarSite()` nulo), a URL tem cara de matéria e não tem `?original=1`. Extrai com `extrairReadability` do documento atual (a página já veio sem scripts; não há foto) e monta com a mesma função do modo universal (`montarDeReadability`: título, subtítulo, autor, data, sem a nota da reserva). O CSS entra por mensagem `inserir-css` e `scripting.insertCSS` (sem `web_accessible_resources` novo). Se não passar de 800 caracteres e 4 parágrafos, ou se não for matéria (`isProbablyReaderable` falso e sem JSON-LD/`og:type`), faz `location.replace` para a URL com `?original=1`. URL sem cara de matéria: só revela. "Ver original" é um link normal para `?original=1`; "Início" vai para a origem. O contador usa os iframes e blocos de anúncio do próprio documento (pode ser 0). O painel mostra `universal-ativo` quando a barra de leitura está na aba (mensagem `estado-aba` confere o DOM) e "Ver original" do painel navega para `?original=1`.

**Desligar** (`desligarSempre`, pelo painel ou por "Remover" nas opções, mensagem `sempre-desligar`): remove a regra, os scripts, a entrada da lista e a permissão (`permissions.remove`). `permissions.onRemoved` (inclusive quando a pessoa tira o acesso em `chrome://extensions`) faz a mesma limpeza, sem remover de novo.

**Reconciliação** (`reconciliarSempre`, em `onInstalled` e `onStartup`): para cada domínio da lista, sem permissão: limpa tudo; com permissão: recria a regra e os scripts que faltarem. Apaga regras e scripts de domínios que não estão mais na lista. Serve também para extensão recarregada ou atualizada.

**Opções** (`opcoes.html` + `opcoes.js`): lista `sempre` (atualiza com `storage.onChanged`), "Remover" e o atalho de `commands.getAll`.

**Limites conhecidos.**
- A heurística de URL erra: slug longo de página que não é matéria (lista, tag) ou matéria sem slug longo, sem `.html` e sem data (ex.: `/p/12345`) fica de fora. O custo de um falso positivo é um recarregamento a mais até `?original=1`; o de um falso negativo é a página abrir normal (o painel ainda tem "Ler em silêncio").
- Arquivo mensal de blog (`/2026/12/`) casa na regra de data e volta ao original depois de recarregar.
- `unregisterContentScripts` falha por inteiro se algum id não existir; por isso o código só pede os existentes.
- Página que tem Service Worker de outra origem ou cache próprio pode ignorar a CSP até a limpeza.
- O domínio é o da aba sem `www.`; subdomínios entram na mesma chave. Domínios como `co.uk` ou `com.br` puros não são tratados de forma especial (o painel só oferece o host da aba).

### 3.1.0: Sempre neste site marcado por padrão

Num site novo a chave do painel vem marcada. Estados de `body[data-sempre]`: `oculto`, `proposto` (marcada, permissão ainda não pedida), `desligado`, `ligado`, `pedindo`. Ao abrir (`iniciarSempre`): domínio na lista `sempre` e com permissão é `ligado`; domínio em `chrome.storage.local['sempre-nao']` (array de domínios que a pessoa recusou ou desligou) é `desligado`; senão `proposto`.

- **Chave:** `proposto` para `desligado` só grava em `sempre-nao` (mensagem `sempre-nao`, sem pedir permissão). `desligado` para marcado segue o fluxo antigo. `ligado` para desmarcado chama `sempre-desligar`, que também grava em `sempre-nao`. "Remover" nas opções usa a mesma mensagem, então também grava.
- **"Ler em silêncio" em `proposto`:** na mesma volta do clique o painel grava `sempre-pendente` = `{dominio, host, ler: tabId, quando}` (`storage.session`) e chama `permissions.request`. Aceito: mensagem `sempre-e-ler` (só de página da extensão), que chama `ligarELer` e devolve `{ok, motivo, sempre, lido}`. Negado: grava em `sempre-nao`, apaga o pendente e lê só desta vez (`ler-universal`). Erro no pedido: apaga o pendente, não grava em `sempre-nao` e lê só desta vez.
- **Background:** o Chrome pode fechar o painel quando o diálogo abre, então `permissions.onAdded` (`aoAdicionarPermissao`) também faz "ligar e ler" com o pendente objeto. Pendente string (formato antigo) só liga. Pendente objeto com `quando` mais velho que 120 s é ignorado e apagado.
- **Sem leitura dupla:** `ligarELer(dominio, host, tabId)` liga (`ligarSempre`, idempotente, na fila do Sempre), apaga o pendente e lê a aba só se a URL dela ainda está no domínio. O mapa `lendoPendente`, com chave `tabId|URL sem hash`, guarda a promessa da leitura em curso; a segunda chamada (painel e `onAdded` quase juntos) reaproveita a mesma promessa em vez de chamar `lerUniversal` de novo. A entrada sai 5 s depois de a promessa terminar, para pegar quem chega atrasado; a URL na chave impede que outra página da mesma aba reaproveite a promessa errada. `aoAdicionarPermissao` não aguarda a leitura, para não travar a fila do Sempre durante a recarga.
- `ligarSempre` com sucesso tira o domínio de `sempre-nao` (`marcarSempreNao` e `desmarcarSempreNao`, com fila própria e `normalizarDominio`).
- **Boas-vindas:** `runtime.onInstalled` com `reason === 'install'` abre `bemvindo.html` (passo a passo: fixar o ícone, portais automáticos, um clique no resto, Sempre neste site). Atualização não abre nada. A página também é alcançável pelo link "Como usar" das opções. As figuras são HTML/CSS, não capturas, e seguem o tema claro/escuro.
- O atalho Alt+Shift+S continua lendo sem painel e sem Sempre. `origensDe` não mudou: o domínio sem `www` e os subdomínios dele.

### 3.2.0: terceiros bloqueados no site inteiro

Além da regra da CSP, `ligarSempre` cria mais duas regras dinâmicas por domínio, sempre juntas (`regrasSempre(dominio, id)`):

- **Terceiros** (id = id da CSP + `DESLOC_TERCEIROS_SEMPRE`, 100000; prioridade 2): `block` com `initiatorDomains:[dominio]`, `domainType:'thirdParty'` e `resourceTypes:['script','sub_frame','ping']`. `thirdParty` é relativo ao site (eTLD+1) de quem pediu: `cdn.abril.com.br` conta como do próprio `super.abril.com.br` e passa. Ficam de fora `xmlhttprequest`, imagem e folha de estilo, que quebram a página.
- **Original** (id = id da CSP + `DESLOC_ORIGINAL_SEMPRE`, 200000; prioridade 3): `allowAllRequests` em `main_frame` com `regexFilter:'[?&]original=1'` e `requestDomains:[dominio]`. Com `?original=1` a prioridade 3 vence o bloqueio de prioridade 2, e os scripts de terceiros (vídeos, comentários) voltam. A regex passa em `isRegexSupported`.

`sempre-ids[dominio]` continua sendo só o id da regra da CSP (formato da 3.1.0); os outros dois derivam dele (`idsDasRegrasSempre`). `desligarSempre` e a limpeza de órfãs apagam as três. `estadoSempre.regra` só é true se as três existirem, então `reconciliarSempre` (em `onInstalled`) recria o que faltar: quem tinha domínios ligados na 3.1.0 ganha as regras novas ao atualizar.

"Ver original" do painel na leitura universal, num domínio ligado no Sempre, depois de `limparUniversal` navega para a URL com `?original=1` (como na leitura automática), para os scripts de terceiros voltarem. Fora do Sempre continua só recarregando.

## Aviso

Nas matérias, como nenhum script roda, **vídeos embutidos, comentários e login não funcionam** no modo leitura. Use **Ver original** (ou `?original=1`) para usar esses recursos. Com o script do Piano bloqueado, o login pelo Piano ID (UOL) ou pelo Globo ID também pode não funcionar fora do modo leitura; para isso, desative a extensão temporariamente em `chrome://extensions`.

# Silêncio — detalhes técnicos

Este arquivo explica como a extensão funciona por dentro. Se você só quer instalar e usar, leia o [README](README.md).

Extensão do Chrome (Manifest V3) que abre as matérias do **UOL**, da **Folha de S.Paulo**, do **grupo Globo** (globo.com, g1, ge, O Globo, gshow etc.) e do **New York Times** em um modo leitura, estilo Leitor do Safari: só o texto, sem scripts, anúncios, popups nem paywall.

## Sites cobertos

| Site | Hosts | Como marca as matérias |
| --- | --- | --- |
| UOL | `*.uol.com.br` | `.htm`, `.ghtm`, `.html` |
| Folha de S.Paulo | `*.folha.uol.com.br` | `.shtml` |
| Globo | `*.globo.com` (g1, ge, oglobo, gshow, revistas…) | `.ghtml` |
| New York Times | `*.nytimes.com` | `.html` e blogs ao vivo em `/live/…` |

**Não há padrão de URL por site.** Uma regra só, para todos: endereço que termina em `.htm`, `.ghtm`, `.html`, `.shtml` ou `.ghtml` (ou `/live/` no NYT) é tratado como possível matéria. Quem decide se é matéria mesmo é o **conteúdo** da página (`temMateria` em `sites.js`): se não houver corpo de texto, a página volta sozinha para a versão original, com scripts. Homes e páginas de seção não terminam assim e ficam de fora.

A configuração de cada site (seletores de título, chapéu, autor, data, corpo e imagens; contagem de anúncios) fica em `sites.js`. Para cobrir outro site, basta acrescentar um objeto a `SITES` e o domínio em `manifest.json` e `rules.json`.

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

## Aviso

Nas matérias, como nenhum script roda, **vídeos embutidos, comentários e login não funcionam** no modo leitura. Use **Ver original** (ou `?original=1`) para usar esses recursos. Com o script do Piano bloqueado, o login pelo Piano ID (UOL) ou pelo Globo ID também pode não funcionar fora do modo leitura; para isso, desative a extensão temporariamente em `chrome://extensions`.

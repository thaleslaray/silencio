# Silêncio

Uma extensão pro Chrome que abre notícias **só com o texto**. Sem anúncio, sem popup, sem "assine agora", sem vídeo tocando sozinho.

Basicamente: você clica numa matéria, e em vez daquela confusão, aparece uma página limpa com o título, a foto e o texto. Só isso.

## Pra que serve

- Ler sem distração. Nenhum script do site roda na matéria.
- Ler sem ser rastreado. Os domínios de anúncio e de rastreio são bloqueados.

## Onde funciona

| Site | O que muda |
| --- | --- |
| **UOL** | Matérias e colunas viram leitura limpa. A home abre sem anúncio. |
| **Folha de S.Paulo** | Matérias e colunas viram leitura limpa. |
| **Globo** (g1, ge, O Globo, gshow, revistas) | Matérias e posts de blog viram leitura limpa. A home abre sem anúncio. |
| **Estadão** | Matérias (inclusive as do Acervo) viram leitura limpa. |
| **New York Times** | Matérias e blogs ao vivo viram leitura limpa. A home abre sem anúncio. |

Nos outros sites, dá pra usar o botão da extensão (veja em **Como usar**).

## Como instalar

Leva uns dois minutos e não precisa saber nada de programação.

1. Baixe esta pasta: clique no botão verde **Code** aqui em cima, depois em **Download ZIP**. Abra o ZIP; vai aparecer uma pasta chamada `silencio`. Guarde ela num lugar fixo, tipo Documentos. Se você apagar ou mover essa pasta depois, a extensão para de funcionar.
2. No Chrome, digite na barra de endereço: `chrome://extensions` e aperte Enter.
3. No canto superior direito, ligue a chave **Modo do desenvolvedor**.
4. Arraste a pasta `silencio` pra dentro dessa página do Chrome e solte.
5. Pronto. Vai aparecer o card **Silêncio** na lista.

Dica: clique no ícone de quebra-cabeça do lado da barra de endereço e no alfinete ao lado de "Silêncio", pra deixar o ícone sempre visível.

## Como usar

Nos sites da lista acima, não tem o que ligar. Abra uma matéria e ela já vem limpa.

**Em qualquer outro site**, abra a matéria e faça um destes dois:

- Clique no ícone do Silêncio e aperte **Ler em silêncio**.
- Ou aperte **Alt+Shift+S** no teclado (no Mac, ⌥⇧S).

A página recarrega sem os scripts do site e vira leitura limpa. Se a página não for uma matéria, o painel avisa e nada muda. Com o atalho, o ícone mostra um **?** por uns segundos. Para voltar, clique em **Ver original**, aqui na barra da leitura ou no painel do ícone.

Isso vale só para a aba em que você clicou. Fora dos sites da lista, o Silêncio não lê nada sem você pedir. Para mudar o atalho, digite `chrome://extensions/shortcuts` na barra de endereço.

**Quer que um site sempre abra limpo?** No painel do ícone, a chave **Sempre neste site** já vem marcada. Na primeira vez que você clicar em **Ler em silêncio** num site, o Chrome pergunta se você permite o Silêncio naquele site, e só nele. Se você aceitar, a página abre limpa e as próximas matérias dele abrem limpas sozinhas, sem clicar. Por exemplo: ao ler uma matéria da `super.abril.com.br`, o Chrome pergunta uma vez, e as outras matérias da Superinteressante já abrem limpas. Não quer isso num site? Desmarque a chave antes de ler, ou recuse no Chrome: a página é lida só dessa vez e o painel não propõe de novo. Para ver ou tirar os sites que você escolheu, clique em **Gerenciar sites** no painel.

Nos sites do Sempre, o Silêncio também bloqueia, no site inteiro (capa e seções incluídas), os scripts e quadros que vêm de fora do site: anúncios, popups e rastreadores. Em troca, vídeos embutidos e comentários de outros serviços podem não aparecer fora do modo leitura. **Ver original** libera tudo e traz esses recursos de volta.

Na barra de cima da leitura você tem:

- **Início**: volta pra home do site.
- **A−** e **A+**: diminui ou aumenta a letra. Ele lembra a sua escolha.
- **Modo claro** / **Modo escuro**: troca o fundo. Sem mexer, ele segue o tema do seu sistema.
- **Ver original**: abre a página do jeito que o site mostra, com tudo. Use quando precisar de vídeo, comentários ou login.

O ícone da extensão fica **verde com um número** quando bloqueou algo na página. Passe o mouse em cima pra ver o total desde a instalação.

## Perguntas comuns

**A matéria abriu normal, com anúncio e tudo.**
Vá em `chrome://extensions` e veja se o card Silêncio está ligado. Se tiver mexido na pasta, clique na seta circular do card (recarregar).

**Quero ver o site do jeito normal.**
Clique em **Ver original** na barra de cima.

**Vídeo, comentário ou login não funciona.**
É esperado: na leitura nenhum script roda. O vídeo aparece como uma foto com o selo **▶ Vídeo**; clique nela que abre a página original pra assistir. Comentário e login, só em **Ver original**.

**A galeria de fotos da Folha só mostra uma foto.**
A Folha manda só a primeira foto da galeria; as outras chegam por script, e na leitura script não roda. As demais estão em **Ver original**.

**No New York Times a matéria veio curta.**
Sem assinatura, o NYT só manda o começo. A leitura mostra o que veio e avisa no fim. Isso não tem como mudar, nem é pra ter.

**No fim da matéria apareceu "Leitura montada pelo modo de reserva".**
O site mudou o layout e a extensão não achou o texto no lugar de sempre, então montou a leitura pelo maior bloco de texto da página. Pode faltar algum pedaço ou sobrar um "leia também". Se algo parecer estranho, clique em **Ver original**.

**Uma matéria do Estadão abriu do jeito normal.**
A extensão reconhece matéria do Estadão pelo endereço, e só quando o final dele tem pelo menos cinco palavras (tipo `/brasil/lula-assina-mp-que-recria-o-ministerio/`). Matéria de título bem curto, home, seção e página de colunista abrem como o site mostra.

**Cliquei em Ler em silêncio e veio "Não achei uma matéria nesta página".**
O botão só funciona em páginas de texto, como notícias, artigos e posts. Home, lista de links, loja e e-mail não viram leitura.

**Liguei "Sempre neste site", mas a home do site abre normal.**
É de propósito. Só as páginas com endereço de matéria abrem em modo leitura sozinhas. Para as outras, use o botão. A home abre com o desenho normal, mas sem os anúncios, popups e rastreadores que vêm de fora do site.

**Atualizei os arquivos e nada mudou.**
Toda vez que a pasta muda, clique na seta circular do card em `chrome://extensions`.

**Quero tirar a extensão.**
Em `chrome://extensions`, clique em **Remover** no card. Pode apagar a pasta depois.

## O que mudou na versão 3.2.0

- **Sem anúncios no site inteiro.** Nos sites do Sempre, os scripts e quadros que vêm de fora do site (anúncios, popups, rastreadores) ficam bloqueados também na capa e nas páginas de seção, não só nas matérias.
- **Ver original libera tudo.** Com **Ver original**, os scripts de fora voltam, e com eles vídeos embutidos e comentários de outros serviços. Quem já tinha sites ligados na 3.1.0 ganha o bloqueio sozinho na atualização.

## O que mudou na versão 3.1.0

- **Sempre neste site já vem marcado.** No painel, a chave aparece ligada num site novo. Ao clicar em **Ler em silêncio**, o Chrome pede a permissão uma vez, e o site entra na lista. Se você desmarcar a chave ou recusar a permissão, o site não é proposto de novo.
- **Passo a passo na instalação.** Ao instalar, abre uma página que mostra onde fica o ícone, como fixá-lo na barra e como ler em qualquer site. Para rever depois, abra **Gerenciar sites** e clique em **Como usar**.

## O que mudou na versão 3.0.0

- **Funciona em qualquer site.** Clique no ícone e em **Ler em silêncio**, ou aperte **Alt+Shift+S**. A página recarrega sem os scripts do site e vira leitura limpa.
- **Sempre neste site.** Ligue a chave no painel do ícone e as matérias daquele site passam a abrir limpas sozinhas. Para tirar, use **Gerenciar sites**.
- **Painel novo no ícone.** Mostra o que está acontecendo na aba, quantas coisas foram removidas e o atalho.
- Da 2.9.0: o **Estadão** entrou na lista e o **modo de reserva** monta a leitura quando um site muda o layout.

Na **3.0.1**: as matérias de UOL, Folha, Globo, Estadão e NYT voltaram a abrir sem nenhum script do site. Desde a 2.9.0, o Chrome ignorava a regra que bloqueia os scripts (a leitura aparecia limpa, mas o site rodava por baixo).

Já tinha instalado? Atualize a pasta e clique na seta circular do card em `chrome://extensions`.

## Aviso

É uma extensão de uso pessoal: ela muda o que **você** vê no **seu** navegador, igual ao modo leitura do Safari. Ela não pega nada que o site não tenha mandado pra você.

## Pra quem é técnico

Como funciona por dentro, regras de rede, seletores de cada site e como o modo leitura é montado: [TECNICO.md](TECNICO.md).

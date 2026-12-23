<div align="center">

# Silêncio

**Extensão do Chrome que abre notícias só com o texto, para quem quer ler sem anúncio, popup nem vídeo tocando sozinho.**

[![versão 3.2.1](https://img.shields.io/badge/vers%C3%A3o-3.2.1-blue)](CHANGELOG.md)
[![Chrome Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4)](#instalação-manual)
[![licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-green)](LICENSE)

<img src="docs/fluxo.svg" alt="A matéria de notícia passa pelo Silêncio e aparece só com o texto" width="760">

</div>

<details>
<summary>Sumário</summary>

- [Por que usar](#por-que-usar)
- [Aviso de risco](#aviso-de-risco)
- [Instalar com um prompt](#instalar-com-um-prompt)
- [Uso](#uso)
- [Onde funciona](#onde-funciona)
- [Como é testado](#como-é-testado)
- [Perguntas comuns](#perguntas-comuns)
- [Instalação manual](#instalação-manual)
- [Estrutura do repositório](#estrutura-do-repositório)
- [Limites conhecidos](#limites-conhecidos)
- [Contribuindo](#contribuindo)
- [Licença](#licença)

</details>

## Por que usar

Você clica numa matéria e, em vez daquela confusão, aparece uma página limpa com o título, a foto e o texto.

- Nenhum script do site roda na matéria.
- Os domínios de anúncio e de rastreio das regras da extensão são bloqueados.
- Automática em UOL, Folha, Globo, Estadão e New York Times; nos outros sites, num clique.

## Aviso de risco

> [!IMPORTANT]
> É uma extensão de uso pessoal, instalada no modo do desenvolvedor do Chrome (não está na loja). Ela muda o que **você** vê no **seu** navegador, parecido com o modo leitura do Safari. Com **Sempre neste site**, o Chrome pede permissão para a extensão ler e mudar as páginas daquele site.

## Instalar com um prompt

Abra o **Claude Desktop** na aba **Code** (ou o Claude Code no terminal), cole o texto abaixo e envie:

```text
Instale o Silêncio seguindo o guia
https://raw.githubusercontent.com/thaleslaray/silencio/main/INSTALL.md
Leia o guia inteiro antes de rodar qualquer comando e me diga o que vai fazer.
```

> [!NOTE]
> Precisa do Google Chrome no computador. Alguns cliques na tela de extensões são seus: o Claude não faz por você.

## Uso

Nos sites da lista não tem o que ligar: abra uma matéria e ela já vem limpa. Para pedir ajuda ao Claude:

```text
Atualize a minha pasta do Silêncio para a última versão e me diga onde clicar para recarregar.
```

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

## Onde funciona

| Site | O que muda |
| --- | --- |
| **UOL** | Matérias e colunas viram leitura limpa. A home abre sem anúncio. |
| **Folha de S.Paulo** | Matérias e colunas viram leitura limpa. |
| **Globo** (g1, ge, O Globo, gshow, revistas) | Matérias e posts de blog viram leitura limpa. A home abre sem anúncio. |
| **Estadão** | Matérias (inclusive as do Acervo) viram leitura limpa. |
| **New York Times** | Matérias e blogs ao vivo viram leitura limpa. A home abre sem anúncio. |

Nos outros sites, dá pra usar o botão da extensão (veja em **Como usar**).

## Como é testado

O projeto **não tem testes automáticos**. Cada versão é conferida usando a extensão nos sites; o que isso prova depende de o site não ter mudado desde então.

| Conferência automática | O que prova |
|---|---|
| Release (ao criar a marca `vX.Y.Z`) | A marca bate com a versão do `manifest.json` e os arquivos `.js` têm sintaxe válida |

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

## Instalação manual

1. Clique no botão verde **Code** no topo desta página e em **Download ZIP**. Abra o ZIP e guarde a pasta num lugar fixo (ex.: Documentos). Se apagar ou mover a pasta, a extensão para de funcionar.
2. No Chrome, abra `chrome://extensions` e ligue o **Modo do desenvolvedor**.
3. Arraste a pasta para dentro dessa página. Aparece o card **Silêncio**. Para deixar o ícone visível, clique no quebra-cabeça ao lado da barra de endereço e no alfinete.

## Estrutura do repositório

```text
manifest.json        o que o Chrome lê para instalar
background.js        regras de rede e estado de cada aba
content.js, leitura.js, sites.js   montam o modo leitura
popup.*, opcoes.*, bemvindo.*      telas da extensão
rules.json           regras de bloqueio
vendor/              Readability (Apache 2.0, licença na pasta)
icons/               ícones e o script que os gera
TECNICO.md           como funciona por dentro
INSTALL.md           guia que o agente segue no "Instalar com um prompt"
```

## Limites conhecidos

- A lista de sites depende do layout deles: quando um muda, a leitura pode vir incompleta.
- Na leitura, vídeo, comentário e login não funcionam; use **Ver original**.
- A galeria de fotos da Folha mostra só a primeira foto.
- No New York Times sem assinatura, vem só o começo da matéria.
- O botão só funciona em páginas de texto.
- Não está na Chrome Web Store: atualizar é baixar de novo e recarregar.

## Contribuindo

Veja [CONTRIBUTING.md](CONTRIBUTING.md). Mudanças estão em [CHANGELOG.md](CHANGELOG.md). Para avisar de uma falha de segurança, veja [SECURITY.md](SECURITY.md).

## Licença

[MIT](LICENSE), Thales Laray. A pasta `vendor/` traz o Readability, com [licença própria](vendor/LICENSE).

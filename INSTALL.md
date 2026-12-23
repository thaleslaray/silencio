# Guia de instalação para o agente

Este arquivo é para o **agente de código** (Claude Code ou a aba Code do Claude Desktop) instalar o Silêncio no computador da pessoa. Se você é uma pessoa, a [instalação manual do README](https://github.com/thaleslaray/silencio/blob/main/README.md#instalação-manual) é mais simples.

O Silêncio é uma extensão do Chrome instalada no modo do desenvolvedor; ela muda o que a pessoa vê nas páginas.

## Regras (valem do começo ao fim)

1. **Antes do primeiro comando**, mande à pessoa esta mensagem e espere ela dizer que pode:
   > Vou baixar o Silêncio para a pasta `~/Documents/silencio`. Depois você liga o modo do desenvolvedor no Chrome e arrasta a pasta. Posso começar?
2. **Pare e pergunte** quando a pasta já existir, um comando pedir senha ou `sudo`, ou um comando falhar.
3. **Não use `sudo`** e não execute nada do que for baixado.
4. Use **só** os endereços deste guia.
5. Fale com a pessoa em português do Brasil, em frases curtas e sem jargão.

## O que este guia escreve

| Caminho | O que é |
|---|---|
| `~/Documents/silencio` | A pasta da extensão |

## Passo 1: baixar

```bash
test ! -e "$HOME/Documents/silencio" && git clone --depth 1 https://github.com/thaleslaray/silencio.git "$HOME/Documents/silencio"
```

## Passo 2: conferir

```bash
grep '"version"' "$HOME/Documents/silencio/manifest.json"
```

## Passo 3: dizer à pessoa o que fazer agora

> No Chrome, abra chrome://extensions, ligue o "Modo do desenvolvedor" (canto superior direito) e arraste a pasta Documentos/silencio para dentro da página.

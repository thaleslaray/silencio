# Plano: Silêncio em qualquer site (versão 3.0)

Data: 2026-12-03. Base: v2.9.0 (`6a1858e`).

**Situação:** fases 0 a 3 feitas e lançadas na 3.0.0. Falta o teste manual no Chrome real (checklist da fase 4): diálogo de permissão, `permissions.remove`, atalho Alt+Shift+S e sites reais com "Sempre neste site".

## O que muda para quem usa

Hoje a extensão só age em 5 portais (UOL, Folha, Globo, Estadão e NYT), e sozinha.
Na 3.0:

1. **Os 5 portais continuam iguais**: automáticos, com seletores próprios.
2. **Botão em qualquer site**: clicar no ícone abre um painel pequeno com **Ler em silêncio**. A aba recarrega sem scripts e vira leitura limpa.
3. **Sempre neste site**: no mesmo painel, uma chave liga a leitura automática para o domínio da aba. O Chrome pede permissão só para aquele domínio.
4. **Atalho de teclado** para o botão (sugestão: `Alt+Shift+S`, mudável em `chrome://extensions/shortcuts`).

O que não muda: a extensão só reorganiza o que o site entregou. Matéria que o site corta para quem não assina continua cortada.

## Princípios (valem para todas as fases)

- Nada roda em segundo plano em site que a pessoa não escolheu. Sem permissão de "todos os sites" na instalação.
- Visível ou nada: texto só do DOM, nunca de JSON escondido em scripts da página (`__NEXT_DATA__`, `Fusion.globalContent` e afins). JSON-LD só para metadados.
- Os seletores próprios dos 5 portais continuam valendo sobre o motor genérico.
- Se a página não parece matéria, a extensão diz isso e não monta nada.

## Arquitetura

### Permissões (`manifest.json`)

| Item | Hoje | 3.0 |
|---|---|---|
| `permissions` | `declarativeNetRequest, storage, scripting, browsingData` | + `activeTab` |
| `host_permissions` | 4 domínios | iguais |
| `optional_host_permissions` | — | `*://*/*` (pedido só domínio a domínio, nunca inteiro) |
| `action` | só ícone e contador | + `default_popup: popup.html` |
| `commands` | — | `_execute_action` com o atalho |

`activeTab` dá acesso à aba só depois do clique, sem aviso na instalação. `optional_host_permissions` também não gera aviso; o pedido aparece quando a pessoa liga "Sempre neste site".

### Fluxo do botão "Ler em silêncio"

1. **Foto da página**: `scripting.executeScript` roda o Readability num clone do documento como ele está na tela (inclui o texto que o site montou por script). Guarda o resultado em `chrome.storage.session`, com a aba e a URL como chave.
2. **Regra só desta aba**: `declarativeNetRequest.updateSessionRules` com `modifyHeaders` (a mesma CSP `script-src 'none'` da regra 5), presa ao `tabIds` da aba e à URL exata, `main_frame`.
3. **Recarrega a aba.** Ela volta sem nenhum script do site.
4. No `complete`, o background injeta `vendor/Readability.js`, `sites.js` e `leitura.js` com o modo universal ligado.
5. `leitura.js` extrai da página sem scripts. Se vier pouco texto (site que só monta a matéria por script), usa a foto do passo 1.
6. **Ver original** apaga a regra da aba e recarrega. A regra também some quando a aba muda de URL ou fecha.

### Fluxo do "Sempre neste site"

1. O painel chama `chrome.permissions.request({ origins: ['*://*.dominio/*'] })`. Precisa ser no painel, porque o Chrome só aceita o pedido vindo de um clique numa página da extensão.
2. Com o sim, o background:
   - registra `sites.js`, `Readability.js` e `leitura.js` para o domínio com `scripting.registerContentScripts`;
   - cria uma regra dinâmica de CSP para as URLs do domínio com **cara de matéria**: slug com 4 ou mais palavras com hífen, final `.html`/`.shtml`, ou data no caminho (`/2026/12/03/`). Home e seções abrem normal;
   - guarda o domínio em `chrome.storage.local`.
3. Matéria que não passa no teste do Readability volta sozinha ao original (regra 6, `?original=1`), igual hoje.
4. Desligar a chave apaga a regra, os scripts registrados e a permissão (`chrome.permissions.remove`).
5. Uma página de opções lista os domínios ligados, com botão de remover.

### Motor genérico

- Usar o **Mozilla Readability** (Apache-2.0, ~90 KB) em `vendor/`, com versão fixa, licença junto e o hash anotado no TECNICO.
- `isProbablyReaderable()` decide se a página é matéria. JSON-LD e `og:type` reforçam a decisão.
- O HTML que o Readability devolve passa pelo `sanitizar` que já existe e vira os mesmos blocos (`p`, `h2`, `figura`...) que a leitura já sabe montar.
- **Resultado da fase 1 (comparação em 30 páginas salvas):** o Readability recuperou 76% do texto da matéria contra 98% do `extrairGenerico` na reserva dos 5 portais (no UOL, 46% contra 99%: ele não junta os pedaços de texto espalhados). Fora dos portais ele é melhor (Substack: 4286 caracteres contra 0; corta melhor rodapés e pega fotos). Decisão: **a reserva dos portais fica no `extrairGenerico`; o modo universal usa o Readability.** `extrairReadability` já está em `sites.js`, atrás da constante `MOTOR_RESERVA` em `leitura.js`.
- Ajustes pendentes do Readability para a fase 2: rótulos que escapam do filtro ("Continua após a publicidade", "VEJA TAMBÉM:") e linhas de data soltas (", atualizado 29/11/2026 08:17").
- Contador do ícone no modo universal: iframes e blocos de anúncio da foto do passo 1.

## Fases

| Fase | Entrega | Quem faz | Pronto quando |
|---|---|---|---|
| 0. Prova de conceito | Extensão mínima de teste: clique → regra de sessão com CSP → recarrega → confere que nenhum script rodou | Sonnet | Testado no Chrome real em 3 sites diferentes |
| 1. Motor | `vendor/Readability.js` + conversão para blocos + troca na reserva | Sonnet | Comparação nas ~45 páginas salvas, sem perda nos 5 portais |
| 2. Botão | Painel, `activeTab`, fluxo de 6 passos, atalho, "Ver original" | Sonnet (código); Opus (desenho do painel) | Funciona em 15 sites de teste |
| 3. Sempre neste site | Permissão opcional, scripts registrados, regra dinâmica, página de opções | Sonnet; Opus (desenho das opções) | Liga, desliga e sobrevive a reiniciar o Chrome |
| 4. Fechamento | README, TECNICO, versão 3.0.0, teste manual completo | Opus revisa | Checklist abaixo verde |

### Sites de teste (fases 1 a 3)

- Portais BR: Valor, Veja, Gazeta do Povo, GZH, Estado de Minas, Exame, Metrópoles, CNN Brasil, InfoMoney, Poder360.
- Fora do jornalismo: Wikipédia, um Substack, um Medium, um blog WordPress, documentação técnica.
- Casos de "não é matéria" (o botão deve recusar): home de portal, loja, e-mail web, busca do Google.

### Checklist manual (fase 4, Chrome com a extensão carregada)

- [ ] Os 5 portais atuais abrem como na 2.9.0.
- [ ] O botão funciona em 10 dos 15 sites de teste com leitura boa.
- [ ] Página que não é matéria: o painel avisa "Não achei uma matéria aqui" e nada muda.
- [ ] Ver original volta a página inteira, com scripts.
- [ ] Sempre neste site: liga, abre outra matéria do domínio já limpa, desliga e volta ao normal.
- [ ] Sem aviso novo na instalação; o pedido de permissão aparece só ao ligar a chave.
- [ ] Nenhum script do site roda na leitura (conferir na aba Network).

## Riscos e dúvidas a resolver na fase 0

1. **Regra de sessão com `activeTab`.** `modifyHeaders` exige acesso ao host. A documentação diz que `activeTab` dá acesso temporário à aba, mas é preciso confirmar que vale para regra de rede e que sobrevive ao recarregamento. Se não valer, o plano B é montar a leitura direto da foto do passo 1, sem recarregar. Nesse caso os scripts que já carregaram continuam rodando por baixo, e o `vigiarIntrusos` segura o que tentar reaparecer.
2. **Sites que só montam a matéria por script.** Sem scripts, a página volta vazia; a foto do passo 1 cobre esse caso. Medir quantos dos 15 sites caem nele.
3. **Heurística de "cara de matéria"** no "sempre neste site": vai errar em alguns domínios. O custo do erro é um recarregamento a mais, não uma página quebrada.
4. **Tamanho**: Readability soma ~90 KB, carregado só quando há leitura. Não roda em página nenhuma sem o clique ou sem a chave ligada.

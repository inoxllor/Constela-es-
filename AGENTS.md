# Constelações: contexto para agentes de IA

Dois sites a partir do mesmo código: o das sessões (servidor Node, no Render) e o de prática e curso (estático, no GitHub Pages).
O funcionamento está no `README.md`: procurar lá a secção da tarefa com `grep -n '^##' README.md`, sem o ler inteiro.

O ramo principal chama-se `claude/project-thread-wxlus9`. Não há `main`.

## Regras

- Português de Portugal nos textos do site, comentários, testes e commits. Os nomes no código estão em inglês ou português: seguir o ficheiro.
- Módulos ES, sem passo de compilação e sem dependências no navegador além de `three` e das letras. Evitar dependências novas.
- `public/js/rooms.js` e `objects.js` correm no servidor e no navegador: não usar lá DOM nem módulos do Node.
- O que o cliente envia é validado no servidor. O cliente não vê sugestões, frases nem o cálculo da leitura do campo.
- Dados de clientes: nada em registos, issues, testes ou capturas. Nos testes, só nomes inventados.
- Mudou o texto do consentimento em `public/sessao.html`: mudar também `CONSENT` em `public/js/shared.js`.
- Página ou módulo novo na versão de prática: confirmar que `scripts/site-praticar.js` o inclui e que não chama o servidor.
- Curso: em cada pergunta, a primeira resposta é a certa. Mudou um guião em `audio/`: o áudio tem de ser gerado de novo.
- Estudo citado leva sempre a referência completa e a ligação para o artigo, junto ao texto: `{ study }`, com os dados em `public/js/curso-estudos.js`. Confirmar a referência na fonte.
- Os textos do curso, dos casos e das frases são próprios: não copiar de livros nem de outros sites.
- Nunca escrever chaves ou códigos no repositório. `acesso.json` guarda só a impressão do código.
- Funcionalidade nova leva teste: `test/unit` para regras, `test/e2e` para o que se vê.

## Mapa de ficheiros

| Ficheiro | Conteúdo |
|---|---|
| `lib/app.js` | servidor: páginas, API e ligação em tempo real |
| `lib/contas.js`, `keys.js`, `continuar.js` | contas de terapeuta, chaves dos convites, código para continuar noutro dia |
| `lib/agenda.js`, `marcacoes.js` | horas livres; marcações e emails |
| `lib/privacidade.js`, `ice.js` | página de privacidade; retransmissão de vídeo (TURN) |
| `lib/servicos.js`, `base-dados.js` | liga contas e marcações quando há Postgres e email |
| `public/js/sessao.js` | ecrã da sessão (o ficheiro maior: procurar a função antes de ler) |
| `public/js/rooms.js`, `objects.js`, `shared.js` | regras da sessão, limpeza dos dados, definições comuns |
| `public/js/field.js`, `figures.js`, `mapa.js` | campo 3D, figuras |
| `public/js/call.js`, `media.js`, `net.js` | chamada, câmara e microfone, ligação ao servidor |
| `public/js/leitura.js`, `base.js` | padrões do campo; frases e soluções |
| `public/js/painel.js`, `store.js` | painel do terapeuta e o que fica no aparelho |
| `public/js/agenda*.js`, `marcar.js`, `marcacao.js`, `horas.js` | agenda do terapeuta; marcar e gerir a marcação |
| `public/js/praticar.js`, `pratica*.js`, `casos*.js`, `licoes.js` | praticar, casos fictícios, tutorial |
| `public/js/curso*.js` | curso: `curso-m1.js` a `curso-m10.js` são só conteúdo |
| `scripts/site-praticar.js` | monta a versão do GitHub Pages em `site-praticar/` |
| `test/e2e/apoio.js`, `apoio-pages.js` | abrem uma sessão com dois navegadores; abrem a versão de prática |

## Comandos

```bash
npm ci
npm run lint                               # Biome, só análise: não reformatar ficheiros
npm test                                   # unitários, poucos segundos
npx playwright install chromium            # uma vez
node --test test/e2e/campo.test.js         # só o ficheiro da tarefa; todos: npm run test:e2e
npm run praticar                           # monta site-praticar/
```

## Entregar

- Uma tarefa, um ramo, um PR. Nunca push para o ramo principal: publica logo o site de prática.
- Antes do PR: `npm run lint`, `npm test` e os testes de navegador da parte alterada. Dizer no PR o que se correu.
- O CI (`testes.yml`) corre tudo em cada PR. Depois, o Gemini comenta: são conselhos, a confirmar no código antes de aplicar.
- Quem integra os PRs é o dono do repositório.

## Não ler

`node_modules/`, `package-lock.json`, `public/audio/`. Os módulos do curso só se a tarefa for sobre eles.

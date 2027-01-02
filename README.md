# Constelações

Dois sites a partir do mesmo código:

| Site | Para quê | Onde |
| --- | --- | --- |
| Sessões | Terapeuta com cliente, com áudio, vídeo e contas | Render, https://constelacoes.onrender.com |
| Prática e tutorial | Aprender e treinar, sem servidor nem conta | GitHub Pages, https://inoxllor.github.io/Constela-es-/ |

O tutorial está em `public/js/licoes.js` e o guia de uma sessão em `public/guia.html`.

Sessões de constelação familiar à distância. Terapeuta e cliente entram na mesma sessão, veem-se, ouvem-se e movem os mesmos representantes num campo 3D partilhado em tempo real.

## Marcações

A página inicial é para clientes. Em */agenda*, o terapeuta escreve o nome clínico e a apresentação, escolhe uma fotografia, e define os tipos de sessão com preço, o horário, os dias fechados e os feriados em que trabalha (os outros ficam fechados: `public/js/feriados.js`), as instruções de pagamento e a identificação de quem fatura. Só depois de tudo preenchido e de ligar *Aceitar marcações no site* é que os clientes veem preços e horas.

1. O cliente escolhe a sessão e uma hora livre em */marcar*. Ambos recebem um email. A base de dados impede duas marcações sobrepostas.
2. O terapeuta confirma ou recusa em */agenda*. Ao confirmar, o cliente recebe por email a forma de pagamento e o convite para a sessão. Os dois emails levam o texto escrito em */agenda*, e quem lhes responde escreve para o email de contacto do terapeuta. Os pedidos por responder contam-se num círculo vermelho, no painel e na agenda (`public/js/avisos.js`).
   As marcações veem-se em lista ou num calendário por semana, mês e ano, desde 2026, com as vagas que sobram (`public/js/agenda-calendario.js`). Uma vaga é uma sessão do tipo mais curto que ainda cabe, com o intervalo; os clientes só marcam até 120 dias.
3. O terapeuta marca a sessão como paga à mão. O site não recebe dinheiro nem guarda dados de pagamento.
4. O cliente pode ver e cancelar a marcação pela ligação que recebeu.

O cliente recebe ainda um email de preparação na véspera e um de acompanhamento dois dias depois da sessão. Os textos mudam-se em */agenda*; um texto vazio desliga o email. Como o plano gratuito do Render adormece, `.github/workflows/acordar.yml` visita o site duas vezes por dia para que os emails saiam.

As marcações precisam das mesmas três variáveis das contas (`DATABASE_URL`, `BREVO_API_KEY`, `MAIL_FROM`). Sem elas, o site funciona só com o código do terapeuta e não aceita marcações.

## Painel do terapeuta

Em `/painel`, depois de entrar com o código de terapeuta:

- criar sessões, copiar convites e ver quem está em cada uma;
- autorizar, recusar ou expulsar o cliente, também a partir da própria sessão (um cliente de cada vez);
- pausar e continuar noutro dia, exportar uma sessão para um ficheiro `.json` e importá-la noutro aparelho.

O ficheiro leva o nome da sessão, os representantes e a permissão de movimento. Não leva vídeo, som nem convites, e não está cifrado: guarde-o como guarda outros dados de clientes.

## Frases e soluções

O terapeuta recebe sugestões que mudam com as posições no campo e pode consultar a base completa, na sessão ou em `/frases`. Os textos estão em `public/js/base.js`; as regras que reconhecem os padrões estão em `public/js/leitura.js`. O cliente não as vê, e o cálculo é feito só no aparelho do terapeuta.

As frases que o terapeuta acrescenta ficam no navegador dele, com exportação e importação em ficheiro.

## Praticar sem cliente

Em `/praticar`, o terapeuta treina sozinho, sem chamada e sem convite:

- **Campo livre**: coloca quem quiser e estuda as dinâmicas que o campo mostra. Cada estudo fica guardado com nome e notas.
- **Casos fictícios**: lê a história, diz que dinâmica vê, experimenta movimentos e escreve uma reflexão. Há casos com várias leituras possíveis (`readings`), casos em que o melhor é parar (`decision`) e casos de empresas.
- **Continuar com um código**: no menu *Mais* de um campo livre, um código leva o campo para outro aparelho, outro dia ou uma sessão. Não vai cifrado, porque a prática não tem servidor (`public/js/codigo.js`).
- **Modo silencioso**: as vozes esperam dez segundos e as sugestões só aparecem a pedido.
- **Estudo para comentar**: um estudo exporta-se num ficheiro, com a imagem inicial. Quem acompanha o aluno abre-o em `/praticar`, comenta e devolve-o.

Os representantes dizem o que sentem em cada lugar. São vozes simuladas por regras simples (`public/js/pratica.js`), não uma previsão. Os casos estão em `public/js/casos.js`. Depois de a página abrir, tudo corre no navegador; estudos e notas ficam só nele.

A entrada (`public/js/praticar.js`) tem o campo em movimento (`entrada-campo.js`), os caminhos (o campo livre primeiro) e o que ficou a meio. Os casos têm página própria, `/casos`, com filtros por tema (`theme`) e nível. As miniaturas usam os símbolos do curso (`curso-imagem.js`).

## Curso de introdução

Só na versão do GitHub Pages, em `curso.html`: onze módulos com exemplos comentados, um quiz por módulo, um teste final, glossário e fichas para imprimir. Há mais dois módulos opcionais e uma página sobre a avaliação da prática (`#pratica`).

- **Conteúdo**: um ficheiro por módulo, `public/js/curso-m1.js` a `curso-m10.js`, com a lição, os exemplos, o resumo, os exercícios, as fontes e 20 perguntas ou mais. Os opcionais são `curso-e1.js` e `curso-e2.js`: têm quiz e áudio, mas não contam para o teste final. Numa secção, um bloco é texto ou um destes: `{ list }`, `{ steps }` (passos numerados), `{ avoid }` (a evitar), `{ say }` (frases a dizer), `{ hear }` (uma frase do cliente e três respostas para escolher) e `{ care }` (aviso). `cover` escolhe a imagem do cartão na entrada: `[exemplo, imagem]`. O módulo 7 foi dividido em dois, `curso-m7.js` e `curso-m7b.js`: `ids` guarda o nome antigo de cada pergunta e `curso-progresso.js` reconhece quem já o tinha feito. Uma pergunta nova nesses dois precisa de um nome novo em `ids`. Em cada pergunta, a primeira resposta é a certa; a ordem é sorteada ao mostrar. Os textos são próprios.
- **Exemplos**: em `examples`, cada imagem é uma lista de `[nome, figura, x, z, olhar, postura]`. O olhar é o nome de outra figura ou um ângulo. `public/js/curso-imagem.js` desenha-as e descreve-as em palavras: homem em quadrado, mulher em círculo e quem está em `clients` a amarelo, com contorno duplo, como a pessoa em foco nos genogramas. `think` é a pergunta antes de abrir o resto do exemplo. `after` é o título da secção onde o exemplo aparece. `public/js/curso-movimento.js` leva as figuras de uma imagem à seguinte, sem animação para quem a desligou no sistema.
- **Palavras explicadas na lição**: `public/js/curso-termos.js` diz que termos do glossário se abrem com um toque.
- **Áudio**: cada módulo tem um guião, como `audio/m1.txt`, com uma fala por linha (`A:` pergunta, `B:` explica, `...` é uma pausa maior). `scripts/gerar-audio.py` (por exemplo, `python scripts/gerar-audio.py m1 --vozes …`) cria `public/audio/m1.mp3` e o texto que se lê no site; `audio` no módulo mostra o leitor (`public/js/curso-audio.js`). Mudou o guião, gera-se de novo. São precisos Python, ffmpeg e as vozes sintéticas de [tiny-voca-pt-pt](https://github.com/joseruimemory/tiny-voca-pt-pt) (Apache-2.0): num ambiente à parte, `pip install` dessa pasta e da sua `pronuncia-pt-0.4`, e o ficheiro `tiny-voca-pt-pt-2.1.1.pt` do Hugging Face. Em `SAY` estão os nomes que a voz diria mal.
- **Vídeos**: `public/js/curso-videos.js` diz que vídeos do YouTube aparecem em cada módulo. São ligações simples: a página não carrega nada do YouTube. Só entram vídeos já públicos.
- **Certificado**: quem passa no teste final abre `#certificado` (`public/js/curso-certificado.js`), escreve o nome e imprime ou guarda em PDF. Mostra o melhor teste, com a nota de 0 a 20, e o programa. Módulo novo precisa de uma linha em `PROGRAMME`. O nome fica no navegador e o certificado não se pode confirmar: não há inscrições.
- **Glossário e fichas**: `public/js/curso-glossario.js` e `public/js/curso-fichas.js`. Cada ficha tem de caber numa folha A4 (o teste e2e confirma).
- **Quiz**: 10 perguntas do módulo, com explicação a seguir a cada resposta. Passa com 7.
- **Teste final**: 50 perguntas sorteadas da base dos onze módulos, quatro ou cinco por módulo. Passa com 35. Ao repetir, saem primeiro as que o aluno ainda não viu.
- **Limites**: não há inscrições nem contas. O progresso fica no navegador do aluno, e quem souber abrir os ficheiros do site consegue ver as respostas. Para inscrições e resultados fiáveis, a correção tem de passar para um servidor.

### Versão no GitHub Pages

Em https://inoxllor.github.io/Constela-es-/ fica uma versão só de prática: campo livre, casos e frases, sem servidor, código de entrada, áudio ou vídeo. O processo `.github/workflows/praticar.yml` corre os testes, monta-a a partir de `public/` e publica-a a cada alteração neste ramo. Só é preciso escolher uma vez, em *Settings > Pages > Source*, a opção *GitHub Actions*.

O site instala-se e abre sem rede: `scripts/sem-rede.js` guarda as páginas na primeira visita e usa-as quando a rede falha. O áudio só fica guardado se a pessoa o pedir em cada módulo. As imagens de partilha e os ícones estão em `public/img`.

`npm run praticar` monta a mesma versão em `site-praticar/`, para a ver neste computador. Qualquer pessoa com o endereço pode usá-la. Os estudos ficam no navegador de cada um. Só passam para o site das sessões se alguém levar o campo num código.

## Numa sessão

- **Colocar**: escolher quem entra, tocar no campo e arrastar para dar a direção.
- **Mover e rodar**: arrastar a figura; puxar a esfera branca à frente dela para a rodar.
- **Campo**: cada representante tem um campo próprio, de força ajustável. As linhas de cada um alongam-se para onde ele olha e juntam-se às dos outros quando se aproximam.
- **Pontos cardeais**: o Norte está marcado a dourado na orla do campo.
- **Postura**: de pé, a olhar o chão ou deitado.
- **Ver a partir daqui**: ver o campo pelos olhos de um representante.
- **Chat**: mensagens escritas entre os dois, para quando o som ou o vídeo falham. Ficam só na memória do servidor, até a sessão terminar.
- **Fazer a chamada noutra app**: no menu *Mais*, o terapeuta cola a ligação de uma chamada (Google Meet, WhatsApp, Zoom ou outra) e o cliente recebe um botão para a abrir. O campo e o chat continuam no site.
- **Preciso de parar**: o cliente, ou qualquer pessoa do grupo, avisa o terapeuta com um toque. O campo fica tapado até o terapeuta o voltar a mostrar.
- **Esconder o campo**: o terapeuta tapa o campo aos outros, para conversar ou para acalmar.
- **Imagem inicial e atual**: guarda a primeira imagem, compara-a com a de agora e descarrega as duas.
- **Grupo**: até dez pessoas entram por uma ligação própria, a representar ou a observar. Quem representa move só a sua figura. O vídeo vai diretamente entre todos, por isso um grupo grande pede boas ligações.
- **O cliente pode mover**: o terapeuta liga e desliga no menu *Mais*.
- **Casal**: quem vem com o cliente entra pelo mesmo convite. O terapeuta escolhe *Entram juntos*.
- **Tempo de sessão**: só o terapeuta vê quanto falta. Avisa a dez minutos do fim.
- **Continuar noutro dia**: um código leva o campo dentro dele, cifrado com `SESSION_SECRET`. O site não guarda cópia. O cliente cola-o ao entrar, ou o terapeuta no menu *Mais* ou no painel. Se `SESSION_SECRET` mudar, os códigos antigos deixam de abrir.

No computador: `N` para passar à figura seguinte, `Enter` para pôr no centro quem está a colocar, setas para mover, `Q` e `E` para rodar, `Delete` para retirar, `Ctrl+Z` para anular.

## Correr neste computador

Precisa do Node.js 22 ou mais recente.

```
npm install
npm start
```

Abra http://localhost:3000. A câmara e o microfone só funcionam em `localhost` ou em `https`.

## Pôr online

[Publicar no Render](https://render.com/deploy?repo=https://github.com/inoxllor/Constela-es-) usa o ficheiro `render.yaml` deste repositório.

O terapeuta abre sessões com um código. `npm run codigo` gera um novo, mostra-o uma única vez e guarda só a impressão dele em `acesso.json`. Para usar antes um código seu, defina a variável `ACCESS_CODE` no Render.

### Contas de terapeuta

Com uma base de dados e um serviço de email configurados, cada terapeuta passa a ter a sua conta:

- **Criar conta**: escreve o email e o código de autorização (o código geral acima) e recebe por email um código gerado ao acaso, que passa a ser o seu. O código geral deixa de abrir o painel e serve só para autorizar contas novas.
- **Perdi o código**: recebe um código novo. O anterior e as entradas noutros aparelhos terminam quando o novo é usado.

No Render, em *Environment*, defina:

- `DATABASE_URL`: endereço de uma base Postgres, por exemplo [Neon](https://neon.com). A base gratuita do próprio Render é apagada ao fim de 30 dias.
- `BREVO_API_KEY`: chave de API da [Brevo](https://www.brevo.com), que envia os emails. O plano gratuito do Render não permite SMTP.
- `MAIL_FROM`: o remetente que confirmou na Brevo.

Só uma conta, a de quem gere o site, vê e muda a agenda e as marcações: a que tiver o email de `OWNER_EMAIL` ou, sem essa variável, a primeira que entrou.

Enquanto faltar algum, o site continua a usar só o código geral. A base guarda o email, a impressão do código e as datas de criação e da primeira entrada, e mais nada. As sessões, estudos e frases continuam no navegador, não na conta.

Antes de sessões reais, acrescente também a retransmissão de vídeo (TURN), porque algumas redes, sobretudo de dados móveis, bloqueiam a ligação direta. Crie uma chave TURN em Cloudflare Realtime e, no Render, em *Environment*, defina `CLOUDFLARE_TURN_KEY_ID` e `CLOUDFLARE_TURN_API_TOKEN`.

`SESSION_SECRET` é gerado automaticamente. Em vez da Cloudflare pode usar outro servidor TURN com `TURN_URLS`, `TURN_USERNAME` e `TURN_CREDENTIAL`. Endereços sem `turn:` são aceites e os inválidos ficam de fora, para nunca impedirem a chamada.

No painel, *Testar a ligação de vídeo* confirma se a retransmissão funciona na rede desse aparelho (`public/js/ligacao.js`).

O plano gratuito do Render adormece após 15 minutos sem visitas e demora cerca de um minuto a acordar. Durante uma sessão mantém-se acordado.

O servidor guarda as sessões em memória, por isso deve correr numa única instância.

## Canal do YouTube

**Resumo semanal** (`resumo-youtube.yml`, no GitHub, sem IA): às segundas de manhã abre uma issue com as visualizações e o que mudou, e fecha a anterior. As issues são públicas, por isso leva só totais. Sem chave lê o feed público, com os 15 vídeos mais recentes. Com o segredo opcional `YOUTUBE_API_KEY` conta também os comentários e os vídeos mais antigos.

O GitHub desliga as tarefas marcadas ao fim de 60 dias sem alterações no repositório. Voltam a ligar-se no separador **Actions**.

## Privacidade

- O áudio e o vídeo vão cifrados entre os dois aparelhos (WebRTC). Quando passam por um servidor TURN, este só vê dados cifrados. Nada é gravado.
- Nomes e posições ficam na memória do servidor até a sessão terminar, ou 24 horas depois de ambos saírem.
- O navegador do terapeuta guarda as sessões até serem apagadas no painel. Quem usar esse navegador consegue vê-las.
- O cliente só vê o campo depois de autorizado. O convite expira ao fim de 30 dias, contados a partir da data da sessão quando nasce de uma marcação.
- O código para continuar vai cifrado: quem o tiver não lê os nomes, mas consegue montar o campo numa sessão deste site. O servidor não o guarda.
- O texto da página `/privacidade` muda-se em */agenda*, no separador *Privacidade*, e fica na base de dados. O de origem está em `public/privacidade.html`, entre `<!-- texto -->` e `<!-- fim do texto -->`: depois de o terapeuta guardar um texto seu, mudar esse ficheiro já não muda a página.
- As marcações guardam nome, email, telefone e nota na base de dados. O site apaga-as 12 meses depois da sessão, ou antes, se o terapeuta as apagar na agenda.
- A fotografia do terapeuta é reduzida no navegador (sem os metadados, como o local) e fica na base de dados (tabela `foto_terapeuta`), porque o disco do Render não é permanente. É pública enquanto as marcações estiverem abertas.
- Quem entra por convite dá consentimento explícito antes de entrar; sem ele, o servidor não abre a sessão. Com base de dados, ficam registados o nome, a data e a versão do texto (tabela `consentimentos`), que se veem em */agenda* e se apagam ao fim de 12 meses. Se mudar o texto em `public/sessao.html`, mude também `CONSENT` em `public/js/shared.js`.
- As sessões são só para maiores de 18 anos. Quem marca e quem entra por convite declara-o na mesma caixa; a idade não é verificada.
- O painel apaga do aparelho do terapeuta as sessões sem alterações há mais de 12 meses, quando é aberto. Os ficheiros exportados apagam-se à mão.

## Testes

```
npm run lint       # análise do código (Biome)
npm test           # servidor e regras da sessão
npm run test:e2e   # dois navegadores reais e acessibilidade; antes, uma vez: npx playwright install chromium
```

No GitHub, `testes.yml` corre tudo em cada PR, com uma base Postgres descartável. `lighthouse.yml` mede a versão de prática no telemóvel e só informa.

Com o segredo opcional `GEMINI_API_KEY` (*Settings > Secrets and variables > Actions*), o Gemini comenta cada PR depois dos testes e, depois de cada integração, vê as capturas do campo 3D e escreve no resumo da execução. Só aconselha. Os testes usam apenas nomes inventados.

## Estrutura

- `lib/`: servidor (sessões, entrada do terapeuta, chaves dos convites, TURN)
- `lib/continuar.js`: o código para continuar noutro dia
- `lib/agenda.js` e `lib/marcacoes.js`: horas livres, marcações e emails
- `public/js/field.js` e `figures.js`: o campo 3D
- `public/js/call.js`: a chamada de áudio e vídeo
- `public/js/sessao.js`: o ecrã da sessão
- `public/js/painel.js` e `store.js`: o painel e o que fica guardado no aparelho do terapeuta

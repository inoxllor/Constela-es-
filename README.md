# Constelações

Sessões de constelação familiar à distância. Terapeuta e cliente entram na mesma sessão, veem-se, ouvem-se e movem os mesmos representantes num campo 3D partilhado em tempo real.

## Numa sessão

- **Colocar**: escolher quem entra, tocar no campo e arrastar para dar a direção.
- **Mover e rodar**: arrastar a figura; puxar a esfera branca à frente dela para a rodar.
- **Campo**: cada representante tem um campo próprio, de força ajustável. As linhas de cada um alongam-se para onde ele olha e juntam-se às dos outros quando se aproximam.
- **Postura**: de pé, a olhar o chão ou deitado.
- **Ver a partir daqui**: ver o campo pelos olhos de um representante.
- **O cliente pode mover**: o terapeuta liga e desliga no menu *Mais*.

No computador: setas para mover, `Q` e `E` para rodar, `Delete` para retirar, `Ctrl+Z` para anular.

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

Antes de sessões reais, acrescente também a retransmissão de vídeo (TURN), porque algumas redes, sobretudo de dados móveis, bloqueiam a ligação direta. Crie uma chave TURN em Cloudflare Realtime e, no Render, em *Environment*, defina `CLOUDFLARE_TURN_KEY_ID` e `CLOUDFLARE_TURN_API_TOKEN`.

`SESSION_SECRET` é gerado automaticamente. Em vez da Cloudflare pode usar outro servidor TURN com `TURN_URLS`, `TURN_USERNAME` e `TURN_CREDENTIAL`.

O plano gratuito do Render adormece após 15 minutos sem visitas e demora cerca de um minuto a acordar. Durante uma sessão mantém-se acordado.

O servidor guarda as sessões em memória, por isso deve correr numa única instância.

## Privacidade

- O áudio e o vídeo vão cifrados entre os dois aparelhos (WebRTC). Quando passam por um servidor TURN, este só vê dados cifrados. Nada é gravado.
- Nomes e posições ficam na memória do servidor até a sessão terminar, ou 24 horas depois de ambos saírem.
- O aparelho do terapeuta guarda uma cópia do campo para o repor se o servidor reiniciar. É apagada ao terminar a sessão.
- Quem tiver a ligação do convite pode entrar. Expira ao fim de 30 dias.

## Testes

```
npm test           # servidor e regras da sessão
npm run test:e2e   # dois navegadores reais; requer o Playwright instalado
```

## Estrutura

- `lib/`: servidor (sessões, chaves dos convites, validação, TURN)
- `public/js/field.js` e `figures.js`: o campo 3D
- `public/js/call.js`: a chamada de áudio e vídeo
- `public/js/sessao.js`: o ecrã da sessão

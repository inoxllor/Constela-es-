// Teste da retransmissão de vídeo (TURN), sem cliente e sem câmara: duas pontas neste aparelho
// que só podem falar uma com a outra através do servidor TURN.
const TIMEOUT_MS = 15000;

/** @returns {Promise<string>} o que dizer ao terapeuta */
export async function testRelay(ice) {
  const turn = ice.filter((s) => [].concat(s.urls).some((u) => /^turns?:/i.test(u)));
  if (!turn.length) return 'A retransmissão (TURN) não está configurada, ou falta um dos três dados no Render. As chamadas usam só a ligação direta.';
  const ends = [0, 1].map(() => new RTCPeerConnection({ iceServers: turn, iceTransportPolicy: 'relay' }));
  const [a, b] = ends;
  let relayed = false;
  let refused = false;
  let timer;
  let ready;
  // Os candidatos só se podem entregar depois de as duas pontas se conhecerem.
  const described = new Promise((resolve) => { ready = resolve; });
  try {
    const done = new Promise((resolve) => {
      timer = setTimeout(() => resolve(false), TIMEOUT_MS);
      a.createDataChannel('teste').onopen = () => resolve(true);
    });
    for (const [from, to] of [[a, b], [b, a]]) {
      from.onicecandidate = (e) => {
        if (!e.candidate) return;
        relayed = true;
        described.then(() => to.addIceCandidate(e.candidate)).catch(() => {});
      };
      from.onicecandidateerror = (e) => { if (e.errorCode === 401 || e.errorCode === 403) refused = true; };
    }
    await a.setLocalDescription(await a.createOffer());
    await b.setRemoteDescription(a.localDescription);
    await b.setLocalDescription(await b.createAnswer());
    await a.setRemoteDescription(b.localDescription);
    ready();
    if (await done) return 'A retransmissão funciona nesta rede. Se a ligação direta falhar, a chamada passa por ela.';
    if (relayed) return 'O servidor de retransmissão aceitou os dados, mas o teste não passou por ele. Experimente uma sessão entre dois aparelhos, em redes diferentes.';
    if (refused) return 'O servidor de retransmissão recusou o utilizador ou a palavra-passe. Confirme TURN_USERNAME e TURN_CREDENTIAL no Render.';
    return 'O servidor de retransmissão não respondeu nesta rede. Confirme TURN_URLS no Render, ou experimente noutra rede.';
  } finally {
    clearTimeout(timer);
    for (const pc of ends) pc.close();
  }
}

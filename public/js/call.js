const RETRY_MS = 15000;

// Em grupo, cada pessoa envia a sua imagem a todas as outras: tem de ser pequena.
const GROUP_VIDEO_BPS = 220000;

/**
 * Chamada direta entre os dois navegadores (WebRTC). Só um lado faz a
 * proposta (isHost); o outro responde. Se a ligação falhar, quem propôs recomeça-a.
 */
export function createCall({ isHost, send, onRemote, onState }) {
  let ice = [];
  let peerSid = null;
  let pc = null;
  let callId = null;
  let waiting = [];
  let timer = null;
  let failures = 0;
  const local = { audio: null, video: null };
  let small = false;

  /** Limita ou liberta a imagem enviada, conforme haja ou não grupo. */
  async function fitVideo() {
    const sender = pc?.getTransceivers().find((t) => t.receiver.track.kind === 'video')?.sender;
    const p = sender?.getParameters();
    if (!p?.encodings?.length) return;
    if (small) p.encodings[0].maxBitrate = GROUP_VIDEO_BPS;
    else delete p.encodings[0].maxBitrate;
    await sender.setParameters(p).catch((err) => console.warn('Imagem em grupo:', err.message));
  }

  function drop() {
    clearTimeout(timer);
    if (pc) {
      pc.onicecandidate = pc.ontrack = pc.onconnectionstatechange = null;
      pc.close();
    }
    pc = null;
    callId = null;
    waiting = [];
  }

  function build(id) {
    drop();
    callId = id;
    pc = new RTCPeerConnection({ iceServers: ice });
    const mine = pc;
    const remote = new MediaStream();
    pc.ontrack = (e) => { remote.addTrack(e.track); onRemote(remote); };
    pc.onicecandidate = (e) => { if (e.candidate) send({ call: id, candidate: e.candidate }); };
    pc.onconnectionstatechange = () => {
      if (pc !== mine) return;
      const s = pc.connectionState;
      if (s === 'connected') { clearTimeout(timer); failures = 0; fitVideo(); }
      if (s === 'failed') { failures++; if (isHost) start(); }
      if (s === 'disconnected' && isHost) retryLater();
      onState(s, failures);
    };
  }

  function retryLater() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!peerSid || pc?.connectionState === 'connected') return;
      failures++;
      onState('failed', failures);
      start();
    }, RETRY_MS);
  }

  async function start() {
    build(crypto.randomUUID());
    const mine = pc;
    for (const kind of ['audio', 'video']) {
      const { sender } = pc.addTransceiver(kind, { direction: 'sendrecv' });
      if (local[kind]) sender.replaceTrack(local[kind]);
    }
    onState('connecting', failures);
    retryLater();
    try {
      await mine.setLocalDescription();
      if (pc === mine) send({ call: callId, sdp: mine.localDescription });
    } catch (err) { console.error('Proposta de chamada:', err); }
  }

  async function receive(d) {
    if (!d || typeof d.call !== 'string') return;
    try {
      if (d.sdp?.type === 'offer' && !isHost) {
        build(d.call);
        const mine = pc;
        onState('connecting', failures);
        await mine.setRemoteDescription(d.sdp);
        for (const t of mine.getTransceivers()) {
          t.direction = 'sendrecv';
          await t.sender.replaceTrack(local[t.receiver.track.kind]);
        }
        await mine.setLocalDescription();
        if (pc !== mine) return;
        send({ call: d.call, sdp: mine.localDescription });
        await flush(mine);
      } else if (d.call !== callId) {
        // Sinal de uma tentativa anterior.
      } else if (d.sdp?.type === 'answer' && isHost) {
        const mine = pc;
        await mine.setRemoteDescription(d.sdp);
        await flush(mine);
      } else if (d.candidate) {
        if (pc.remoteDescription) await pc.addIceCandidate(d.candidate);
        else waiting.push(d.candidate);
      }
    } catch (err) { console.error('Sinal de chamada:', err); }
  }

  async function flush(target) {
    const list = waiting;
    waiting = [];
    for (const c of list) if (pc === target) await target.addIceCandidate(c);
  }

  return {
    receive,
    setIce(servers) { ice = servers; },
    setPeer(peer) {
      const sid = peer?.sid ?? null;
      if (sid === peerSid) {
        if (isHost && sid && !['connected', 'connecting', 'new'].includes(pc?.connectionState)) start();
        return;
      }
      peerSid = sid;
      failures = 0;
      drop();
      onRemote(null);
      if (sid && isHost) start();
    },
    /** Troca a faixa sem renegociar a chamada. */
    async setTrack(kind, track) {
      local[kind] = track;
      const t = pc?.getTransceivers().find((x) => x.receiver.track.kind === kind);
      await t?.sender.replaceTrack(track);
    },
    setGroup(on) {
      if (small === on) return;
      small = on;
      fitVideo();
    },
    state: () => pc?.connectionState ?? 'none',
    stop() { peerSid = null; drop(); },
  };
}

const WANTED = {
  audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24 } },
};

/** Câmara e microfone deste aparelho. Desligar a câmara liberta-a mesmo. */
export function createMedia(onChange) {
  const tracks = { audio: null, video: null };
  /** O que o navegador ou o aparelho não deixou ligar. */
  const refused = { audio: false, video: false };
  const preview = new MediaStream();

  function set(kind, track) {
    if (tracks[kind]) { preview.removeTrack(tracks[kind]); tracks[kind].stop(); }
    tracks[kind] = track;
    if (track) {
      preview.addTrack(track);
      track.onended = () => { if (tracks[kind] === track) { set(kind, null); } };
    }
    onChange(kind, track);
  }

  return {
    preview,
    track: (kind) => tracks[kind],
    has: (kind) => !!tracks[kind],
    refused: (kind) => refused[kind],
    async turnOn(kind) {
      if (tracks[kind]) return true;
      if (!navigator.mediaDevices) return false;
      try {
        const s = await navigator.mediaDevices.getUserMedia({ [kind]: WANTED[kind] });
        refused[kind] = false;
        set(kind, s.getTracks()[0]);
        return true;
      } catch (err) {
        refused[kind] = true;
        console.warn(`Sem acesso (${kind}):`, err.name);
        return false;
      }
    },
    turnOff(kind) { if (tracks[kind]) set(kind, null); },
    stop() { for (const k of Object.keys(tracks)) if (tracks[k]) set(k, null); },
  };
}

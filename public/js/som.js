// Sinal sonoro para o terapeuta e medidor do microfone.
let ctx = null;
const audio = () => { ctx ??= new AudioContext(); if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return ctx; };

// O navegador só deixa tocar depois do primeiro toque na página.
for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => { try { audio(); } catch { /* sem som neste aparelho */ } }, { once: true });

/** Dois toques suaves. */
export function chime() {
  try {
    const a = audio();
    for (const [i, hz] of [523, 784].entries()) {
      const at = a.currentTime + 0.05 + i * 0.22;
      const tone = a.createOscillator();
      const gain = a.createGain();
      tone.frequency.value = hz;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.16, at + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.9);
      tone.connect(gain).connect(a.destination);
      tone.start(at);
      tone.stop(at + 1);
    }
  } catch { /* sem som neste aparelho */ }
}

/** Chama onLevel com o volume do microfone, de 0 a 1, até se chamar a função devolvida. */
export function listen(track, onLevel) {
  try {
    const a = audio();
    const source = a.createMediaStreamSource(new MediaStream([track]));
    const meter = a.createAnalyser();
    meter.fftSize = 512;
    source.connect(meter);
    const data = new Float32Array(meter.fftSize);
    const timer = setInterval(() => {
      meter.getFloatTimeDomainData(data);
      onLevel(Math.min(1, Math.sqrt(data.reduce((s, v) => s + v * v, 0) / data.length) * 6));
    }, 100);
    return () => { clearInterval(timer); source.disconnect(); onLevel(0); };
  } catch { return () => {}; }
}

const title = document.title;
const known = new Set();
/** Avisa o terapeuta de quem espera: título do separador e, uma vez por pessoa, um sinal sonoro. */
export function announce(waiting) {
  document.title = waiting.length ? `(${waiting.length}) ${waiting[0].name} quer entrar` : title;
  const news = waiting.filter((p) => !known.has(p.pid));
  known.clear();
  for (const p of waiting) known.add(p.pid);
  if (!news.length) return;
  chime();
  navigator.vibrate?.(200);
}

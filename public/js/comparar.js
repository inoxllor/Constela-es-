// Imagem inicial e imagem atual, lado a lado, para fechar uma sessão ou levar um estudo à supervisão.
import { compass } from './leitura.js';
import { map } from './mapa.js';
import { KINDS } from './shared.js';

const SIZE = 760;
const TOP = 90;
const nameOf = (o) => o.label || KINDS[o.kind].name;

/** O que mudou entre as duas imagens, em factos e sem interpretação. */
export function changes(first, now) {
  const out = [];
  for (const o of now) {
    const old = first.find((p) => p.id === o.id);
    if (!old) { out.push(`${nameOf(o)} entrou.`); continue; }
    const parts = [];
    if (Math.hypot(o.x - old.x, o.z - old.z) > 0.4) parts.push('mudou de lugar');
    if (Math.cos(o.a - old.a) < 0.9) parts.push(`virou-se para ${compass(o.a).name}`);
    if (o.pose !== old.pose) parts.push({ pe: 'levantou-se e olha em frente', baixo: 'olha para o chão', deitado: 'está deitado' }[o.pose]);
    if (parts.length) out.push(`${nameOf(o)} ${parts.join(' e ')}.`);
  }
  for (const o of first) if (!now.some((p) => p.id === o.id)) out.push(`${nameOf(o)} saiu.`);
  return out;
}

/** As duas imagens numa só, em PNG. */
export async function comparePng(first, now, labelOf) {
  const canvas = document.createElement('canvas');
  canvas.width = 2 * SIZE + 60;
  canvas.height = SIZE + TOP + 20;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f7f8f4';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#1d2c2b';
  ctx.font = '700 44px "Alegreya Sans", sans-serif';
  ctx.textAlign = 'center';
  for (const [i, [title, objects]] of [['Imagem inicial', first], ['Imagem atual', now]].entries()) {
    const x = 20 + i * (SIZE + 20);
    ctx.fillText(title, x + SIZE / 2, 60);
    const svg = map(objects, { names: true, labelOf });
    svg.setAttribute('width', SIZE);
    svg.setAttribute('height', SIZE);
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }));
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      ctx.drawImage(img, x, TOP, SIZE, SIZE);
    } finally { URL.revokeObjectURL(url); }
  }
  return new Promise((ok) => canvas.toBlob(ok, 'image/png'));
}

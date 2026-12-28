// Prepara a foto do terapeuta no próprio aparelho: mais pequena, em JPEG e sem os metadados (local, data, modelo).
const SIDE = 800;

export async function reducePhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    try { await img.decode(); } catch { throw new Error('Este aparelho não consegue abrir esta imagem. Escolha uma foto em JPG ou PNG.'); }
    const scale = Math.min(1, SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const c = canvas.getContext('2d');
    // O JPEG não tem transparência: sem isto, o fundo ficava preto.
    c.fillStyle = '#fff';
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.imageSmoothingQuality = 'high';
    c.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.85);
  } finally { URL.revokeObjectURL(url); }
}

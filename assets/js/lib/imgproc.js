// Traitement des images dans le navigateur : redimensionnement + compression (WebP si possible, sinon JPEG), miniature pour les cartes.
let webp = null;
async function canWebp() {
  if (webp != null) return webp;
  const c = document.createElement('canvas');
  c.width = c.height = 1;
  const b = await new Promise((r) => c.toBlob(r, 'image/webp', 0.8));
  webp = !!b && b.type === 'image/webp';
  return webp;
}

export async function processImage(file, { maxFull = 1600, maxThumb = 480, quality = 0.84 } = {}) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => null);
  if (!bmp) throw new Error(`Format d’image non pris en charge : ${file.name} (utilisez PNG, JPEG, WebP ou GIF).`);
  const W = bmp.width, H = bmp.height;
  const encode = async (maxW) => {
    const scale = Math.min(1, maxW / W);
    const w = Math.max(1, Math.round(W * scale)), h = Math.max(1, Math.round(H * scale));
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    const type = (await canWebp()) ? 'image/webp' : 'image/jpeg';
    if (type === 'image/jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); }
    g.drawImage(bmp, 0, 0, w, h);
    const blob = await new Promise((r) => c.toBlob(r, type, quality));
    return { bytes: new Uint8Array(await blob.arrayBuffer()), mime: type, w, h };
  };
  const light = W <= maxFull && file.size <= 250 * 1024 && /^image\/(png|jpeg|webp)$/.test(file.type);
  const full = light ? { bytes: new Uint8Array(await file.arrayBuffer()), mime: file.type, w: W, h: H } : await encode(maxFull);
  const thumb = W > maxThumb * 1.25 ? await encode(maxThumb) : null;
  bmp.close?.();
  return { full, thumb };
}

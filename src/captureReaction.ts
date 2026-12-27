/** Match the preview's object-fit: cover crop. A stalled CDN must never taint or silently omit a layer. */
export function drawReaction(ctx: CanvasRenderingContext2D, stage: HTMLElement, bounds: DOMRect) {
  const box = stage.querySelector<HTMLElement>('.reaction-overlay .media');
  if (!box) return;
  const video = box.querySelector('video.moving');
  const image = box.querySelector('img');
  const source = video instanceof HTMLVideoElement && video.readyState >= 2 ? video : image;
  if (!source || (source instanceof HTMLImageElement && !source.complete)) {
    throw new Error('Reaction still loading. Wait a moment or clear it before taking a photo.');
  }
  const w = source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
  const h = source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;
  const rect = box.getBoundingClientRect();
  if (!w || !h || !rect.width || !rect.height) {
    throw new Error('Reaction still loading. Wait a moment or clear it before taking a photo.');
  }
  const x = rect.left - bounds.left,
    y = rect.top - bounds.top;
  const contain = getComputedStyle(source).objectFit === 'contain';
  const scale = (contain ? Math.min : Math.max)(rect.width / w, rect.height / h);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, rect.width, rect.height, 12);
  ctx.clip();
  ctx.fillStyle = '#202325';
  ctx.fillRect(x, y, rect.width, rect.height);
  ctx.drawImage(
    source,
    x + (rect.width - w * scale) / 2,
    y + (rect.height - h * scale) / 2,
    w * scale,
    h * scale,
  );
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();
  const credit = stage.querySelector<HTMLElement>('.reaction-overlay > div')?.innerText;
  if (credit) {
    ctx.save();
    ctx.fillStyle = '#090a0bdd';
    ctx.beginPath();
    ctx.roundRect(x, y + rect.height - 18, rect.width, 18, [0, 0, 10, 10]);
    ctx.fill();
    ctx.font = '10px system-ui';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.fillText(credit, x + rect.width / 2, y + rect.height - 6, rect.width - 6);
    ctx.restore();
  }
}

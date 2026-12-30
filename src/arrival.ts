// Draw the weave once, then bend thin strips of it as the hems gather.
// The same coordinates run across the bolt on reload and down the curtains on entry.
function textile(length: number, height: number, reload: boolean, side: number) {
  const cloth = document.createElement('canvas');
  cloth.width = Math.ceil(length);
  cloth.height = height;
  const ctx = cloth.getContext('2d')!;
  const pixels = ctx.createImageData(cloth.width, height);
  const pleat = Math.max(78, Math.min(175, length / 4.3));
  const trim = length < 340 ? 14 : 19;
  const hem = reload ? 46 : 0;
  for (let x = 0; x < cloth.width; x++) {
    const u = (x - hem) / pleat;
    const phase = u * 6.28 + Math.sin(u * 3.4 + side) * .65;
    const peak = (Math.sin(phase) + 1) / 2;
    const shine = Math.pow(peak, 5) * (1 + .35 * Math.cos(phase * .47));
    const fold = reload ? 231 + 12 * peak + 6 * shine : 12 + 20 * peak + 29 * shine;
    const roll = reload ? x / hem : 0;
    const value = reload && x < hem
      ? 131 + 115 * Math.sin(Math.PI * Math.pow(roll, .78))
      : fold;
    const edge = x - hem - 8;
    for (let y = 0; y < height; y++) {
      const index = (y * cloth.width + x) * 4;
      // Alternating warp and weft, with a narrow diamond brocade inside each hem.
      const grain = (Math.random() - .5) * 11 + ((x + y) % 4 < 2 ? -2 : 2);
      const diamond = Math.abs(edge - trim / 2) + Math.abs(y % trim - trim / 2);
      const gold = edge === -4 || edge === trim + 4 ||
        (edge >= 0 && edge <= trim && (edge % trim === 0 || diamond < 2 ||
          Math.abs(diamond - trim / 2) < 1.2));
      const light = gold ? 207 + grain * 3 + 25 * Math.sin(x * .4) : value + grain;
      pixels.data[index] = light;
      pixels.data[index + 1] = gold ? light * .79 : light - (reload ? 4 : 0);
      pixels.data[index + 2] = gold ? light * .36 : light + (reload ? -14 : 2);
      pixels.data[index + 3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  return cloth;
}

function openShop(cover: HTMLElement) {
  const canvas = cover.querySelector('canvas')!;
  const label = cover.querySelector<HTMLElement>('.woven-mark')!;
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const reload = document.documentElement.dataset.reload === 'true';
  const root = document.getElementById('root')!;
  const start = performance.now();
  const duration = reload ? 480 : 820;
  const earliest = start + (reload ? 390 : 540);
  let ready = 0;
  let frame = 0;
  let skip = false;
  let length = 0, height = 0;
  let panels: HTMLCanvasElement[] = [];
  let lastDraw = -Infinity;
  const shade = ctx?.createLinearGradient(-30, 0, 0, 0);
  shade?.addColorStop(0, 'rgba(0,0,0,0)');
  shade?.addColorStop(1, 'rgba(0,0,0,.32)');

  function prepare() {
    if (!ctx || reduced.matches) return;
    const density = Math.min(devicePixelRatio, 1.5, 1600 / Math.max(innerWidth, innerHeight));
    const w = Math.ceil(innerWidth * density);
    const h = Math.ceil(innerHeight * density);
    if (panels.length && canvas.width === w && canvas.height === h) return;
    canvas.width = w;
    canvas.height = h;
    length = reload ? canvas.height : Math.ceil(canvas.width / 2);
    height = reload ? canvas.width : canvas.height;
    panels = (reload ? [1] : [-1, 1]).map(side => textile(length, height, reload, side));
  }

  function draw(time: number, progress: number) {
    if (!ctx || !shade || !panels.length || reduced.matches) return;
    // While waiting for the catalogue, only a slow ripple is needed.
    if (!progress && time - lastDraw < 50) return;
    lastDraw = time;
    ctx.resetTransform();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const pull = progress * progress * (3 - 2 * progress);
    const tension = Math.sin(pull * Math.PI);
    panels.forEach((panel, i) => {
      if (reload) ctx.setTransform(0, -1, 1, 0, 0, length);
      else ctx.setTransform(i ? 1 : -1, 0, 0, 1, length, 0);
      ctx.fillStyle = shade;
      for (let y = 0; y < height; y += 2) {
        const t = y / height;
        // Pull at hand height first. The top and trailing hem follow with a lag.
        const bow = reload ? .038 * Math.sin(t * 5) : .16 * Math.cos((t - .54) * 5);
        const edge = Math.round((length + 34) * pull + length * tension * bow);
        const ripple = Math.sin(5 * t + time / 700 + i) * .013;
        const width = Math.max(1, length - edge) * (1.06 + ripple + .04 * t + tension * .18);
        ctx.translate(edge, y);
        ctx.fillRect(-30, 0, 30, 2);
        ctx.drawImage(panel, 0, y, length, 2, 0, 0, width, 2);
        ctx.translate(-edge, -y);
      }
    });
    if (!cover.hasAttribute('data-drawn')) cover.dataset.drawn = '';
    if (progress) label.style.opacity = String(Math.max(0, 1 - progress * 4));
  }

  function finish() {
    cancelAnimationFrame(frame);
    window.removeEventListener('resize', prepare);
    document.removeEventListener('keydown', bypass);
    root.removeEventListener('focusin', bypass);
    cover.remove();
  }
  function bypass() {
    skip = true;
    if (ready) finish();
  }
  function tick(now: number) {
    if (!ready && root.firstElementChild && !root.querySelector('[data-booting]')) ready = now;
    const progress = ready ? Math.max(0, now - Math.max(ready, earliest)) / duration : 0;
    if (ready && (skip || reduced.matches || !ctx || progress >= 1)) return finish();
    draw(now - start, progress);
    frame = requestAnimationFrame(tick);
  }
  cover.addEventListener('pointerdown', bypass);
  document.addEventListener('keydown', bypass);
  root.addEventListener('focusin', bypass);
  window.addEventListener('resize', prepare);
  prepare();
  frame = requestAnimationFrame(tick);
}

const cover = document.getElementById('arrival');
if (cover) openShop(cover);

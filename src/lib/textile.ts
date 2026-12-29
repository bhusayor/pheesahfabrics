export type Product = {
  id: string;
  name: string;
  category: string;
  price: number;
  description: string;
  image: string;
  tone: string;
  featured?: number;
  softenShadows?: boolean;
  texture?: string;
  crop?: Crop;
};

export type Crop = { x: number; y: number; size: number; repeat: number };
export const defaultCrop: Crop = { x: 50, y: 50, size: 100, repeat: 3 };
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// The same square swatch is used by the rail and the garment UVs.
// Mirrored repeats avoid hard seams on photos that aren't seamless tiles.
export async function swatch(src: string, crop = defaultCrop, flatten = false) {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.src = src;
  await image.decode();
  const { naturalWidth: w, naturalHeight: h } = image;
  const size = (Math.min(w, h) * crop.size) / 100;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(
    image,
    ((w - size) * crop.x) / 100,
    ((h - size) * crop.y) / 100,
    size,
    size,
    0,
    0,
    512,
    512,
  );
  if (flatten) {
    // Suppress the broad diagonal shadows in the pleated demo photographs.
    const small = document.createElement('canvas');
    small.width = small.height = 48;
    small.getContext('2d')!.drawImage(canvas, 0, 0, small.width, small.height);
    const surface = ctx.getImageData(0, 0, 512, 512);
    ctx.drawImage(small, 0, 0, 512, 512);
    const low = ctx.getImageData(0, 0, 512, 512).data;
    const light = (i: number) => (low[i] + low[i + 1] * 2 + low[i + 2]) / 4;
    let average = 0;
    for (let i = 0; i < low.length; i += 4) average += light(i) / (512 * 512);
    for (let i = 0; i < low.length; i += 4) {
      const gain = (average * 1.23 + 1) / (light(i) + 1);
      for (let j = i; j < i + 3; j++) surface.data[j] *= gain;
    }
    ctx.putImageData(surface, 0, 0);
  }
  return canvas;
}

// The neutral hanger plates supply the silhouette, weave and lighting.
// Cache a compact per-pixel map so browsing doesn't run the shading pass again.
const width = 480,
  height = 720;
async function hangerPlate(side: boolean) {
  const photo = new Image();
  photo.src = side ? '/images/hanger-side.webp' : '/images/hanger.webp';
  await photo.decode();
  const plate = document.createElement('canvas');
  plate.height = height;
  plate.width = width;
  const ctx = plate.getContext('2d')!;
  // Leave enough of the brass stem above the clips to seat the price tag.
  ctx.drawImage(photo, 0, 0, 1024, 102, 0, 0, width, 48);
  ctx.drawImage(photo, 0, 100, 1024, 4, 0, 47, width, 30);
  ctx.drawImage(photo, 0, 102, 1024, 1434, 0, 76, width, height - 76);
  const { data } = ctx.getImageData(0, 0, width, height);
  const mask = [];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 12) {
      data[i + 3] = 0;
      continue;
    }
    const y = Math.floor(i / 4 / width) / height;
    if (y < 0.152 || (y < 0.23 && data[i] - data[i + 2] > 12)) continue;
    mask.push(i);
  }
  return { data, mask: Uint32Array.from(mask) };
}
const plates = new Map<boolean, ReturnType<typeof hangerPlate>>();
function plateFor(side: boolean) {
  if (!plates.has(side)) plates.set(side, hangerPlate(side));
  return plates.get(side)!;
}

function mirror(n: number) {
  return Math.floor(511 * (1 - Math.abs((Math.abs(n) % 2) - 1)));
}

export async function drape(front: HTMLCanvasElement, side: HTMLCanvasElement, product: Product) {
  const [tile, full, profile] = await Promise.all([
    swatch(product.texture || product.image, product.crop, !!product.softenShadows && !product.texture),
    plateFor(false),
    plateFor(true),
  ]);
  const source = tile.getContext('2d')!.getImageData(0, 0, 512, 512).data;
  const lace = product.category.includes('Lace');
  const size = (product.crop?.repeat ?? 3) / 3;
  for (const canvas of [front, side]) {
    const angled = canvas === side;
    const plate = angled ? profile : full;
    canvas.width = width;
    canvas.height = height;
    const pixels = new ImageData(new Uint8ClampedArray(plate.data), width, height);
    const rgb = pixels.data;
    for (let k = 0; k < plate.mask.length; k++) {
      const i = plate.mask[k];
      const light = (rgb[i] + rgb[i + 1] + rgb[i + 2]) / 3;
      const shade = Math.pow(light / 169, 1.56);
      const gloss = Math.max(0, light - 190) * 0.28;
      const y = Math.floor(i / 4 / width) / height;
      const x = ((i / 4) % width) / width;
      // Follow the perspective of the receding edge and the folds in the plate.
      const u = 0.5 + ((x - 0.5) * (angled ? 2.54 : 1)) / (1 + y * 0.15) + 0.00025 * (light - 170);
      const v = y + (angled ? (x - 0.5) * 0.12 : 0);
      const freq = size * (lace ? 0.68 : 1.52);
      const j = 4 * (mirror((u - 0.5) * freq + 0.5) + 512 * mirror((v - 0.58) * freq * 1.53 + 0.5));
      for (let c = 0; c < 3; c++) {
        rgb[i + c] = source[j + c] * shade + gloss;
      }
    }
    canvas.getContext('2d')!.putImageData(pixels, 0, 0);
  }
}

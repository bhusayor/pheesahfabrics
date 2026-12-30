import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// Store only the static, posed geometry. Materials and GL resources belong to each viewer.
const bodies = new Map<string, Promise<T.BufferGeometry>>();
function anatomy(female: boolean) {
  const key = female ? 'female' : 'male';
  if (!bodies.has(key)) {
    const body = new GLTFLoader()
      .loadAsync('/models/' + key + '.glb')
      .then((asset) => {
        const geometry = (asset.scene.children[0] as T.Mesh).geometry;
        geometry.computeVertexNormals();
        return geometry;
      })
      .catch((error) => {
        bodies.delete(key);
        throw error;
      });
    bodies.set(key, body);
  }
  return bodies.get(key)!;
}

import { swatch, type Crop } from './textile';

// Horizontal sections of the pattern, in garment coordinates.
// Each section defines height, half width, half depth and optional x and z offsets.
type Ring = [number, number, number, number?, number?];
type Shape = (point: T.Vector3, angle: number, height: number) => void;
const tau = 2 * Math.PI;

function panel(rows: Ring[], shape?: Shape) {
  const around = 88,
    vertical = Math.min(92, rows.length * 7);
  const positions: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const path = new T.CatmullRomCurve3(rows.map(([y, w, d]) => new T.Vector3(w, y, d)));
  const offset = new T.CatmullRomCurve3(rows.map(([y, , , x, z]) => new T.Vector3(x || 0, y, z || 0)));
  const circumference = Math.max(...rows.map((r) => r[1])) * 5.4;
  const height = rows[rows.length - 1][0] - rows[0][0];
  for (let j = 0; j <= vertical; j++) {
    const ratio = j / vertical;
    const r = path.getPoint(ratio),
      o = offset.getPoint(ratio);
    for (let i = 0; i <= around; i++) {
      const a = (i / around - 0.5) * tau;
      const point = new T.Vector3(Math.sin(a) * r.x + o.x, r.y, Math.cos(a) * r.z + o.z);
      shape?.(point, a, r.y);
      positions.push(point.x, point.y, point.z);
      uv.push((i / around - 0.5) * circumference + 0.5, r.y - rows[0][0] + (3 - height) * 0.5);
      if (i === around || j === vertical) continue;
      const k = j * (around + 1) + i;
      indices.push(k, k + 1, k + around + 1, k + 1, k + around + 2, k + around + 1);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function mannequin(female: boolean, texture: T.CanvasTexture, figure: T.BufferGeometry) {
  const model = new T.Group();
  const gold = new T.MeshStandardMaterial({ color: 0xc5984b, metalness: 0.48, roughness: 0.27 });
  const black = new T.MeshStandardMaterial({ color: 0x322b28, roughness: 0.41, metalness: 0.17 });
  const cloth = new T.MeshStandardMaterial({
    map: texture,
    bumpMap: texture,
    bumpScale: 0.009,
    roughness: 0.73,
    side: T.DoubleSide,
  });
  const trim = new T.MeshStandardMaterial({
    map: texture,
    color: 0xbdb6ae,
    roughness: 0.6,
    side: T.DoubleSide,
  });
  function part(g: T.BufferGeometry, m: T.Material) {
    const mesh = new T.Mesh(g, m);
    model.add(mesh);
    return mesh;
  }
  function disc(radius: number, h: number, y: number, m: T.Material) {
    const mesh = part(new T.CylinderGeometry(radius, radius, h, 80), m);
    mesh.position.y = y;
    return mesh;
  }
  part(figure.clone(), black);
  const floor = female ? -1.22 : -1.36;
  const leather = new T.MeshStandardMaterial({ color: 0x161414, roughness: 0.37, metalness: 0.08 });
  const base = disc(0.69, 0.032, floor - 0.018, leather);
  base.position.z = 0.12;
  disc(0.69, 0.009, floor - 0.032, gold).position.z = 0.12;
  for (const sign of [-1, 1]) {
    const eye = part(new T.SphereGeometry(0.045, 24, 16), black);
    eye.position.set(sign * (female ? 0.084 : 0.083), female ? 3.536 : 3.636, female ? 0.206 : 0.257);
    const x = sign * (female ? 0.21 : 0.325),
      z = -sign * (female ? 0.085 : 0.056);
    if (female) {
      const arch: Shape = (p) => {
        const u = (p.z - z + 0.13) / 0.68;
        const lift = 1 - Math.max(0, Math.min(1, u * 1.72));
        p.y += 0.13 * lift;
        p.x = x + (p.x - x) * (1 - Math.max(0, u - 0.63) * 0.85);
      };
      part(
        panel(
          [
            [floor, 0.001, 0.001, x, z + 0.2],
            [floor + 0.01, 0.133, 0.344, x, z + 0.2],
            [floor + 0.028, 0.136, 0.355, x, z + 0.2],
            [floor + 0.085, 0.134, 0.345, x, z + 0.19],
            [floor + 0.13, 0.123, 0.293, x, z + 0.143],
            [floor + 0.17, 0.11, 0.179, x, z + 0.047],
            [floor + 0.2, 0.09, 0.107, x, z + 0.011],
          ],
          arch,
        ),
        leather,
      );
      part(
        panel([
          [floor, 0.024, 0.026, x, z - 0.049],
          [floor + 0.047, 0.026, 0.032, x, z - 0.05],
          [floor + 0.129, 0.046, 0.065, x, z - 0.048],
          [floor + 0.185, 0.066, 0.092, x, z - 0.038],
        ]),
        leather,
      );
      part(
        panel([
          [floor + 0.273, 0.092, 0.113, x, z],
          [floor + 0.291, 0.092, 0.113, x, z],
        ]),
        gold,
      );
      const earring = part(new T.TorusGeometry(0.045, 0.008, 10, 40), gold);
      earring.position.set(0.208 * sign, 3.424, 0.079);
      earring.rotation.y = sign * 0.92;
    } else {
      // Low leather loafers with a narrow brass bit.
      part(
        panel([
          [floor - 0.005, 0.124, 0.347, x, z + 0.209],
          [floor + 0.009, 0.157, 0.386, x, z + 0.209],
          [floor + 0.047, 0.157, 0.386, x, z + 0.209],
          [floor + 0.09, 0.156, 0.38, x, z + 0.204],
          [floor + 0.14, 0.151, 0.34, x, z + 0.17],
          [floor + 0.19, 0.129, 0.231, x, z + 0.075],
          [floor + 0.232, 0.119, 0.16, x, z + 0.02],
          [floor + 0.239, 0.078, 0.112, x, z + 0.019],
        ]),
        leather,
      );
      const bar = part(new T.BoxGeometry(0.155, 0.012, 0.026), gold);
      bar.position.set(x, floor + 0.17, z + 0.375);
      // Taper from beneath the tunic to the low cuffs with a little ease at the knee.
      const trouser: Ring[] = [
        [-1.16, 0.158, 0.183, sign * 0.325, z + 0.012],
        [-1.11, 0.155, 0.176, sign * 0.325, z + 0.008],
        [-1.03, 0.162, 0.175, sign * 0.324, z],
        [-0.81, 0.165, 0.178, sign * 0.322, z - 0.025],
        [-0.37, 0.178, 0.185, sign * 0.303, z],
        [0.032, 0.188, 0.208, sign * 0.29, z + 0.043],
        [0.27, 0.21, 0.228, sign * 0.284, z + 0.034],
        [0.72, 0.25, 0.264, sign * 0.26, z * 0.55],
        [1.06, 0.265, 0.277, sign * 0.246, 0],
      ];
      part(
        panel(trouser, (p, a, y) => {
          const crease =
            0.006 * Math.cos(7 * a + y * 1.2) +
            0.005 * Math.sin(5 * a) +
            0.008 * Math.sin(39 * y + 3 * Math.cos(a)) * Math.exp(-((y + 1.03) ** 2) * 70);
          p.x += Math.sin(a) * crease;
          p.z += Math.cos(a) * crease;
        }),
        cloth,
      );
    }
  }
  if (female) {
    // Close the underside of the shoulder at the edge of the garment.
    for (const side of [-1, 1]) {
      const underarm = part(new T.SphereGeometry(1, 24, 16), black);
      underarm.position.set(side * 0.483, 2.625, -0.004);
      underarm.scale.set(0.059, 0.177, 0.121);
    }
    const bodice: Ring[] = [
      [-0.65, 0.76, 0.5],
      [-0.61, 0.747, 0.497],
      [-0.3, 0.69, 0.47],
      [0.246, 0.562, 0.377],
      [0.74, 0.52, 0.349],
      [1.06, 0.502, 0.332],
      [1.25, 0.5, 0.324],
      [1.52, 0.564, 0.355],
      [1.75, 0.55, 0.34],
      [1.96, 0.438, 0.277],
      [2.114, 0.37, 0.238],
      [2.24, 0.371, 0.244],
      [2.46, 0.461, 0.305, 0, 0.028],
      [2.625, 0.487, 0.326, 0, 0.031],
      [2.717, 0.493, 0.295, 0, 0.03],
    ];
    const dress: Shape = (p, a, y) => {
      const skirt = Math.max(0, 1.6 - y);
      const folds =
        0.018 * skirt * (Math.sin(12 * a + y * 0.64) + 0.47 * Math.cos(22 * a - y * 1.07)) +
        0.004 * Math.sin(8 * a + 10 * y);
      p.x += Math.sin(a) * folds;
      p.z += Math.cos(a) * folds;
      p.y += Math.max(0, y - 2.45) * (0.26 * Math.sin(a) - 0.19 * Math.cos(5 * a));
      p.y += skirt * 0.011 * Math.sin(13 * a);
    };
    part(panel(bodice, dress), cloth);
    part(
      panel(
        [
          [2.56, 0.5, 0.34, 0, 0.023],
          [2.59, 0.507, 0.343, 0, 0.023],
          [2.747, 0.519, 0.314, 0, 0.023],
          [2.768, 0.507, 0.307, 0, 0.024],
        ],
        (p, a) => {
          p.y += 0.098 * Math.sin(a) - 0.022 * Math.cos(a * 4);
        },
      ),
      trim,
    );
    part(
      panel([
        [2.106, 0.378, 0.248],
        [2.164, 0.372, 0.246],
        [2.226, 0.379, 0.253],
      ]),
      trim,
    );
    for (const y of [2.113, 2.219])
      part(
        panel([
          [y, 0.38, 0.256],
          [y + 0.008, 0.38, 0.256],
        ]),
        gold,
      );
    const clasp = part(new T.TorusGeometry(0.062, 0.011, 12, 48), gold);
    clasp.position.set(0, 2.166, 0.266);
    clasp.scale.x = 1.53;
  } else {
    const body: Ring[] = [
      [0.625, 0.645, 0.386],
      [0.669, 0.641, 0.385],
      [0.99, 0.623, 0.38],
      [1.42, 0.593, 0.36],
      [1.91, 0.549, 0.332],
      [2.19, 0.557, 0.338],
      [2.48, 0.608, 0.355],
      [2.76, 0.633, 0.349],
      [2.935, 0.62, 0.304],
      [2.997, 0.483, 0.266],
      [3.076, 0.215, 0.209],
    ];
    part(
      panel(body, (p, a, y) => {
        const amount = Math.max(0, 2.45 - y) * 0.011 + 0.003;
        const folds = amount * (Math.sin(11 * a + 0.73 * y) + 0.54 * Math.sin(19 * a - y * 1.3));
        p.z += Math.cos(a) * folds;
        p.x += Math.sin(a) * folds;
        p.y += Math.max(0, 1 - y) * (0.29 * Math.pow(Math.sin(a), 8) + 0.02 * Math.sin(16 * a));
      }),
      cloth,
    );
    for (const sign of [-1, 1]) {
      const sleeve: Ring[] = [
        [1.25, 0.135, 0.14, 0.797 * sign, 0.04],
        [1.49, 0.142, 0.157, 0.785 * sign, 0.022],
        [1.8, 0.156, 0.171, 0.763 * sign, -0.029],
        [2.036, 0.168, 0.173, 0.74 * sign, -0.045],
        [2.52, 0.178, 0.214, 0.679 * sign],
        [2.74, 0.178, 0.209, 0.638 * sign],
        [2.89, 0.122, 0.161, 0.606 * sign],
        [2.944, 0.017, 0.076, 0.575 * sign],
      ];
      part(
        panel(sleeve, (p, a, y) => {
          const wrinkle = 0.016 * Math.exp(-((y - 1.95) ** 2) * 14) * Math.sin(31 * y + 2 * Math.sin(a));
          p.x += wrinkle * Math.sin(a);
          p.z += wrinkle * Math.cos(a);
        }),
        cloth,
      );
      const cuff = disc(0.149, 0.152, 1.295, trim);
      cuff.position.set(0.796 * sign, 1.296, 0.042);
      cuff.rotation.z = sign * 0.056;
      const pin = part(new T.SphereGeometry(0.019, 16, 12), gold);
      pin.position.set(0.851 * sign, 1.292, 0.186);
    }
    part(
      panel([
        [3.054, 0.226, 0.22],
        [3.097, 0.217, 0.219],
        [3.163, 0.21, 0.214],
      ]),
      trim,
    );
    const placket: Ring[] = [
      [2.38, 0.048, 0.006, 0, 0.358],
      [2.48, 0.048, 0.009, 0, 0.36],
      [2.76, 0.048, 0.009, 0, 0.354],
      [2.935, 0.048, 0.009, 0, 0.31],
      [2.997, 0.048, 0.009, 0, 0.272],
      [3.064, 0.048, 0.009, 0, 0.224],
    ];
    part(panel(placket), trim);
    for (const [y, z] of [
      [2.46, 0.367],
      [2.65, 0.365],
      [2.84, 0.35],
      [2.99, 0.287],
    ]) {
      part(new T.SphereGeometry(0.02, 20, 14), gold).position.set(0, y, z);
    }
    const pocket = part(new T.BoxGeometry(0.216, 0.026, 0.018), trim);
    pocket.position.set(0.326, 2.615, 0.304);
    pocket.rotation.y = 0.33;
    const accent = part(new T.BoxGeometry(0.165, 0.007, 0.012), gold);
    accent.position.set(0.326, 2.624, 0.314);
    accent.rotation.y = 0.33;
  }
  return model;
}

function neutralCloth() {
  const cloth = document.createElement('canvas');
  cloth.width = cloth.height = 8;
  const ctx = cloth.getContext('2d')!;
  ctx.fillStyle = '#e4dfd5';
  ctx.fillRect(0, 0, 8, 8);
  return cloth;
}

export async function mountForm(
  canvas: HTMLCanvasElement,
  flatten: boolean,
  female: boolean,
  photo: string,
  crop: Crop,
  signal: AbortSignal,
) {
  const [image, figure] = await Promise.all([
    photo ? swatch(photo, crop, flatten) : neutralCloth(),
    anatomy(female),
  ]);
  signal.throwIfAborted();
  const texture = new T.CanvasTexture(image);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.MirroredRepeatWrapping;
  texture.repeat.setScalar(crop.repeat / 3);
  texture.anisotropy = 4;
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  camera.position.set(0, 1.58, 8);
  camera.lookAt(0, 1.29, 0);
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(Math.max(1.4, window.devicePixelRatio), 2));
  const model = mannequin(female, texture, figure);
  scene.add(model, new T.HemisphereLight(0xfffaf4, 0xffebd9, 1.23));
  for (const [x, y, z, intensity] of [
    [-3, 6, 3, 2.33],
    [2, 3.4, 2, 0.66],
    [2, 4, -3, 3.2],
  ]) {
    const light = new T.DirectionalLight(0xfffcf8, intensity);
    light.position.set(x, y, z);
    scene.add(light);
  }
  function render() {
    renderer.render(scene, camera);
  }
  const observer = new ResizeObserver(() => {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.top = Math.max(female ? 2.72 : 2.84, (1.08 * h) / w);
    camera.bottom = -camera.top;
    camera.right = (camera.top * w) / h;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    render();
  });
  observer.observe(canvas);
  const rotate = (degrees: number) => {
    model.rotation.y = (degrees * Math.PI) / 180;
    render();
  };
  signal.addEventListener(
    'abort',
    () => {
      observer.disconnect();
      model.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          o.material.dispose();
        }
      });
      texture.dispose();
      renderer.dispose();
    },
    { once: true },
  );
  return rotate;
}

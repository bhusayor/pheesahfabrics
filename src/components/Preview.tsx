import { useEffect, useRef, useState } from 'react';
import { RotateCcw, RotateCw, Upload } from 'lucide-react';
import { defaultCrop, type Product, swatch } from '../lib/textile';

export const studio = new URLSearchParams(location.search).get('studio') === '1';

export default function Preview({ product }: { product: Product }) {
  const [female, setFemale] = useState(product.category.includes('Lace'));
  const [angle, setAngle] = useState(-12);
  const [file, setFile] = useState('');
  const [error, setError] = useState('');
  const [studioCrop, setCrop] = useState(product.crop || defaultCrop);
  const crop = studio ? studioCrop : product.crop || defaultCrop;
  const [loading, setLoading] = useState(true);
  const ref = useRef<HTMLCanvasElement>(null);
  const tileRef = useRef<HTMLCanvasElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const drag = useRef<{ x: number; angle: number } | null>(null);
  const rotate = useRef<((degrees: number) => void) | null>(null);
  const current = useRef(angle);
  const photo = file || product.image;
  const flatten = !file && !!product.softenShadows;
  useEffect(() => {
    if (studio) setCrop(product.crop || defaultCrop);
  }, [product.crop]);
  useEffect(
    () => () => {
      if (file) URL.revokeObjectURL(file);
    },
    [file],
  );
  useEffect(() => {
    const cancel = new AbortController();
    const canvas = ref.current!;
    setError('');
    setLoading(true);
    if (studio)
      swatch(photo, crop)
        .then((tile) => {
          if (!cancel.signal.aborted) tileRef.current?.getContext('2d')?.drawImage(tile, 0, 0);
        })
        .catch(() => {
          tileRef.current?.getContext('2d')?.clearRect(0, 0, 512, 512);
        });
    const timer = setTimeout(
      async () => {
        try {
          const { mountForm } = await import('../lib/tailor');
          if (cancel.signal.aborted) return;
          const draw = await mountForm(canvas, flatten, female, photo, crop, cancel.signal);
          if (!cancel.signal.aborted) {
            rotate.current = draw;
            draw(current.current);
            setLoading(false);
          }
        } catch (e) {
          if (!cancel.signal.aborted) {
            setError(
              e instanceof DOMException && e.name === 'EncodingError'
                ? 'This photo could not be read. Choose a different JPEG or PNG.'
                : '3D preview needs WebGL. You can still inspect the fabric here.',
            );
            setLoading(false);
          }
        }
      },
      file || photo.startsWith('blob:') ? 120 : 0,
    );
    return () => {
      clearTimeout(timer);
      cancel.abort();
      rotate.current = null;
    };
  }, [flatten, female, photo, crop, file]);
  function turn(value: number) {
    const next = ((((value + 180) % 360) + 360) % 360) - 180;
    current.current = next;
    setAngle(next);
    rotate.current?.(next);
  }
  return (
    <section className="preview" aria-label="Garment preview">
      <div className="turntable" aria-busy={loading}>
        <div className="styles" role="group" aria-label="Garment style">
          {['Male', 'Female'].map((label, i) => (
            <button type="button" key={label} aria-pressed={female === !!i} onClick={() => setFemale(!!i)}>
              {label}
            </button>
          ))}
        </div>
        {loading && (
          <span className="loading" role="status">
            Dressing the mannequin…
          </span>
        )}
        <canvas
          hidden={!!error}
          ref={ref}
          aria-label={
            (!photo ? 'Neutral fabric' : file ? 'Uploaded photo' : product.name) +
            ' on a ' +
            (female ? 'female' : 'male') +
            ' mannequin. Drag or use arrow keys to rotate.'
          }
          role="slider"
          aria-valuemin={-180}
          aria-valuemax={180}
          aria-valuenow={Math.round(angle)}
          aria-valuetext={Math.round(angle) + ' degrees'}
          tabIndex={error ? -1 : 0}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX, angle };
          }}
          onPointerMove={(e) => {
            if (drag.current && e.currentTarget.hasPointerCapture(e.pointerId))
              turn(
                drag.current.angle + ((e.clientX - drag.current.x) * 360) / e.currentTarget.clientWidth,
              );
          }}
          onLostPointerCapture={() => {
            drag.current = null;
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
              e.preventDefault();
              turn(angle + 15);
            }
            if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
              e.preventDefault();
              turn(angle - 15);
            }
            if (e.key === 'Home') {
              e.preventDefault();
              turn(0);
            }
          }}
        />
        {error ? (
          <div className="fallback">
            {photo && <img src={photo} alt={product.name} />}
            <p>{photo ? error : 'Enable WebGL to preview the mannequin.'}</p>
          </div>
        ) : (
          <div className="rotate-controls">
            <button type="button" aria-label="Rotate left" onClick={() => turn(angle - 45)}>
              <RotateCcw size={17} />
            </button>
            <button type="button" aria-label="Reset rotation" title="Reset rotation" onClick={() => turn(0)}>
              Drag to rotate · 360°
            </button>
            <button type="button" aria-label="Rotate right" onClick={() => turn(angle + 45)}>
              <RotateCw size={17} />
            </button>
          </div>
        )}
      </div>
      {studio && (
        <div className="studio-tools">
          <h1>Fabric preview</h1>
          <canvas width="512" height="512" aria-label="Cropped swatch" ref={tileRef} />
          <label className="file">
            <Upload size={16} />
            Test a fabric photo
            <input
              ref={input}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  setFile(URL.createObjectURL(f));
                  setCrop(defaultCrop);
                }
              }}
            />
          </label>
          <small>Local preview only. Use a flat, evenly lit close-up of the fabric.</small>
          {file && (
            <>
              {(['size', 'x', 'y', 'repeat'] as const).map((k) => (
                <label key={k}>
                  {
                    {
                      size: 'Crop size',
                      x: 'Horizontal position',
                      y: 'Vertical position',
                      repeat: 'Pattern repeats',
                    }[k]
                  }
                  <input
                    type="range"
                    min={k === 'repeat' ? 1 : k === 'size' ? 10 : 0}
                    max={k === 'repeat' ? 10 : 100}
                    value={crop[k]}
                    onChange={(e) => setCrop({ ...crop, [k]: +e.target.value })}
                  />
                </label>
              ))}
              <button type="button"
                onClick={() => {
                  setFile('');
                  setCrop(product.crop || defaultCrop);
                  if (input.current) input.current.value = '';
                }}
              >
                Restore sample
              </button>
              {!error && (
                <button type="button"
                  onClick={async () => {
                    const tile = await swatch(file, crop);
                    const a = document.createElement('a');
                    a.download = 'fabric-swatch.png';
                    a.href = tile.toDataURL();
                    a.click();
                  }}
                >
                  Download swatch
                </button>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}

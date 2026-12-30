import { useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ZoomIn, ZoomOut } from 'lucide-react';

export default function PhotoViewer({ name, image, close }: { name: string; image: string; close: () => void }) {
  const frame = useRef<HTMLDivElement>(null);
  const [ratio, setRatio] = useState(1);
  const [scale, setScale] = useState(1);
  const center = useRef({ x: .5, y: .5 });
  const drag = useRef<{ x: number; y: number } | null>(null);

  function resize(next: number) {
    const el = frame.current!;
    center.current = {
      x: (el.scrollLeft + el.clientWidth / 2) / el.scrollWidth,
      y: (el.scrollTop + el.clientHeight / 2) / el.scrollHeight,
    };
    setScale(next);
  }
  useLayoutEffect(() => {
    const el = frame.current!;
    el.scrollLeft = el.scrollWidth * center.current.x - el.clientWidth / 2;
    el.scrollTop = el.scrollHeight * center.current.y - el.clientHeight / 2;
  }, [scale, ratio]);
  return <>
    <h2>{name}</h2>
    <div className="photo-window" ref={frame} tabIndex={0} role="region" aria-label="Fabric photo"
      onPointerDown={e => {
        if (e.pointerType !== 'mouse' || e.button !== 0 || scale === 1) return;
        const el = e.currentTarget;
        el.setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX + el.scrollLeft, y: e.clientY + el.scrollTop };
      }}
      onPointerMove={e => {
        if (!drag.current) return;
        e.currentTarget.scrollLeft = drag.current.x - e.clientX;
        e.currentTarget.scrollTop = drag.current.y - e.clientY;
      }}
      onLostPointerCapture={() => { drag.current = null; }}>
      <img draggable={false} src={image} alt={name + ' fabric close-up'}
        onLoad={e => setRatio(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)}
        style={{ width: 'calc(min(100cqw, ' + (100 * ratio) + 'cqh) * ' + scale + ')', cursor: scale > 1 ? 'grab' : 'auto' }} />
    </div>
    <div className="photo-controls">
      <button onClick={close}><ArrowLeft size={17} /> Back to fabric</button>
      <button aria-label="Zoom out" disabled={scale === 1} onClick={() => resize(scale - 1)}><ZoomOut size={19} /></button>
      <output>{scale}×</output>
      <button aria-label="Zoom in" disabled={scale === 4} onClick={() => resize(scale + 1)}><ZoomIn size={19} /></button>
    </div>
  </>;
}

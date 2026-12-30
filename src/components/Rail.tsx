import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowDown, ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react';
import gsap from 'gsap';
import { drape, reduced, type Product } from '../lib/textile';
import { money } from '../lib/shop.mjs';

function Bolt({ p }: { p: Product }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const profile = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  useEffect(() => {
    let cancelled = false;
    const el = canvas.current!;
    const frame = requestAnimationFrame(() => {
      drape(el, profile.current!, p).then(
        () => { if (!cancelled) setState('ready'); },
        () => { if (!cancelled) setState('failed'); },
      );
    });
    return () => {
      cancelAnimationFrame(frame);
      cancelled = true;
    };
  }, [p]);
  return (
    <>
      <div className={'hanger ' + state}>
        {state === 'failed' ? (
          <img className="plain-swatch" src={p.image} alt="" />
        ) : (
          <>
            <canvas aria-hidden="true" ref={canvas} className="face-on" />
            <canvas aria-hidden="true" ref={profile} className="in-profile" />
          </>
        )}
      </div>
      <span className="price-tag">{money(p.price)}</span>
    </>
  );
}
export default function Rail({
  open,
  shop,
  products,
}: {
  open: (p: Product) => void;
  shop: () => void;
  products: Product[];
}) {
  const featured = products
    .filter((p) => p.featured != null)
    .sort((a, b) => a.featured! - b.featured!)
    .slice(0, 9);
  const items = featured.length ? featured : products.slice(0, 9);
  const [index, setIndex] = useState(Math.floor(items.length / 2));
  const visibleIndex = Math.min(index, Math.max(items.length - 1, 0));
  const active = items[visibleIndex];
  const intro = useRef<HTMLElement>(null);
  const rack = useRef<HTMLDivElement>(null);
  const start = useRef(0);
  const swiped = useRef(false);
  const lastX = useRef(-1);
  useEffect(() => {
    setIndex(Math.floor(items.length / 2));
  }, [products]);
  const step = (dir: number) => setIndex((i) => (i + dir + items.length) % items.length);
  useLayoutEffect(() => {
    if (reduced()) return;
    const ctx = gsap.context(() => {
      gsap.from('.caption', {
        opacity: 0.25,
        y: 9,
        duration: 0.32,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });
    }, intro);
    return () => ctx.revert();
  }, [active]);
  useEffect(() => {
    const el = intro.current!;
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    function scroll() {
      const amount = media.matches
        ? 0
        : Math.min(1, Math.max(0, -el.getBoundingClientRect().top / el.offsetHeight));
      el.style.setProperty('--scroll', String(amount));
    }
    scroll();
    window.addEventListener('scroll', scroll, { passive: true });
    media.addEventListener('change', scroll);
    return () => {
      window.removeEventListener('scroll', scroll);
      media.removeEventListener('change', scroll);
    };
  }, []);
  return (
    <section ref={intro} className="showcase" aria-labelledby="railTitle">
      <div className="rail-heading">
        <p className="kicker">
          <i />
          {items.length === 1 ? 'Explore the fabric' : <>
            <span className="desktop-tip">Glide over a fabric to explore</span>
            <span className="mobile-tip">Swipe to explore the collection</span>
          </>}
          <i />
        </p>
        <h1 id="railTitle" tabIndex={-1}>The Fabric Rail</h1>
      </div>
      <div className="installation">
        <div className="brass">
          <i />
          <i />
        </div>
        <div
          className="rail"
          ref={rack}
          style={{ '--count': items.length, '--current': visibleIndex } as CSSProperties}

          onKeyDown={(e) => {
            if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
            e.preventDefault();
            const next = (index + (e.key === 'ArrowLeft' ? -1 : 1) + items.length) % items.length;
            setIndex(next);
            (rack.current!.children[next] as HTMLElement).focus({ preventScroll: true });
          }}
        >
          {items.map((p, i) => (
            <button
              key={p.id}
              className={'slot ' + (visibleIndex === i ? 'front' : i < visibleIndex ? 'before' : 'after')}
              aria-label={'View ' + p.name + ', ' + money(p.price) + ' per yard'}
              aria-pressed={visibleIndex === i}
              onPointerDown={(e) => {
                if (!e.isPrimary || e.button !== 0) return;
                swiped.current = false;
                start.current = e.clientX;
                e.currentTarget.dataset.dragging = 'true';
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                if (!e.isPrimary) return;
                if (visibleIndex === i && !reduced()) {
                  const slot = e.currentTarget;
                  const box = slot.getBoundingClientRect();
                  const delta = e.buttons ? e.clientX - start.current : e.clientX - box.left - box.width / 2;
                  const tilt = Math.max(-1, Math.min(1, delta * 2 / box.width));
                  slot.style.setProperty('--tilt', -tilt * (e.buttons ? 10 : 5) + 'deg');
                }
                if (
                  e.pointerType !== 'mouse' ||
                  e.clientX === lastX.current ||
                  e.buttons ||
                  matchMedia('(max-width:850px)').matches
                )
                  return;
                lastX.current = e.clientX;
                if (visibleIndex !== i) setIndex(i);
              }}
              onPointerLeave={(e) => e.currentTarget.style.removeProperty('--tilt')}
              onLostPointerCapture={(e) => {
                delete e.currentTarget.dataset.dragging;
                e.currentTarget.style.removeProperty('--tilt');
              }}
              onFocus={(e) => {
                if (e.currentTarget.matches(':focus-visible')) setIndex(i);
              }}
              onPointerUp={(e) => {
                if (!e.isPrimary || e.button !== 0) return;
                const distance = e.clientX - start.current;
                swiped.current = Math.abs(distance) > 40;
                if (swiped.current) step(distance < 0 ? 1 : -1);
              }}
              onClick={(e) => {
                if (e.detail && swiped.current) return;
                if (visibleIndex === i || !e.detail) open(p);
                else setIndex(i);
              }}
            >
              <div className="bolt" style={{ '--arrival': Math.abs(i - Math.floor(items.length / 2)) * 48 + 'ms' } as CSSProperties}>
                <Bolt p={p} />
              </div>
            </button>
          ))}
        </div>
      </div>
      <div className="rail-bottom">
        <button className="arrow" aria-label="Previous fabric" disabled={items.length === 1} onClick={() => step(-1)}>
          <ChevronLeft size={20} />
        </button>
        <div className="caption" aria-live="polite" aria-atomic="true">
          <p>
            {String(visibleIndex + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')} <span>·</span>{' '}
            {money(active.price)} / yard
          </p>
          <h2>{active.name}</h2>
          <div>{active.description}</div>
        </div>
        <button className="arrow" aria-label="Next fabric" disabled={items.length === 1} onClick={() => step(1)}>
          <ChevronRight size={20} />
        </button>
        <div className="rail-actions">
          <button className="primary" onClick={() => open(active)}>
            View fabric <ArrowUpRight size={16} />
          </button>
          <button className="bordered" onClick={shop}>
            Shop all fabrics <ArrowDown size={15} />
          </button>
        </div>
      </div>
    </section>
  );
}

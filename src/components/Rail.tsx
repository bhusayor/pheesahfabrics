import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowDown, ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react';
import gsap from 'gsap';
import products from '../data/products.json';
import { drape, reduced, type Product } from '../lib/textile';
import { money } from '../lib/shop.mjs';

const featured = products
  .filter((p) => p.featured)
  .sort((a, b) => a.featured! - b.featured!)
  .slice(0, 9);
const groups = [
  { title: 'Featured', items: featured.length ? featured : products.slice(0, 9) },
  { title: 'Senator', items: products.filter((p) => p.category.includes('Senator')).slice(0, 9) },
  { title: 'Lace', items: products.filter((p) => p.category.includes('Lace')).slice(0, 9) },
].filter((g) => g.items.length);
function Bolt({ p }: { p: Product }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const profile = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const el = canvas.current!;
    const frame = requestAnimationFrame(() => {
      drape(el, profile.current!, p).catch(() => {
        if (!cancelled) setFailed(true);
      });
    });
    return () => {
      cancelAnimationFrame(frame);
      cancelled = true;
    };
  }, [p]);
  return (
    <>
      <div className="hanger">
        {failed ? (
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
export default function Rail({ open, shop }: { open: (p: Product) => void; shop: () => void }) {
  const [group, setGroup] = useState(0);
  const [index, setIndex] = useState(Math.floor(groups[0].items.length / 2));
  const items = groups[group].items,
    active = items[index];
  const intro = useRef<HTMLElement>(null);
  const rack = useRef<HTMLDivElement>(null);
  const start = useRef(0);
  const lastX = useRef(-1);
  const step = (dir: number) => setIndex((i) => (i + dir + items.length) % items.length);
  useLayoutEffect(() => {
    if (reduced()) return;
    const ctx = gsap.context(() => {
      gsap.from('.bolt', {
        opacity: 0,
        y: -24,
        rotation: -5,
        stagger: { each: 0.048, from: 'center' },
        duration: 0.76,
        ease: 'back.out(1.3)',
        clearProps: 'transform,opacity',
      });
    }, rack);
    return () => ctx.revert();
  }, [group]);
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
          <span className="desktop-tip">Glide over a fabric to explore</span>
          <span className="mobile-tip">Swipe to explore the collection</span>
          <i />
        </p>
        <h1 id="railTitle">The Fabric Rail</h1>
        <div className="tabs" role="group" aria-label="Rail collection">
          {groups.map((g, i) => (
            <button
              key={g.title}
              aria-pressed={i === group}
              onClick={() => {
                setGroup(i);
                setIndex(Math.floor(g.items.length / 2));
              }}
            >
              {g.title}
            </button>
          ))}
        </div>
      </div>
      <div className="installation">
        <div className="brass">
          <i />
          <i />
        </div>
        <div
          className="rail"
          ref={rack}
          style={{ '--count': items.length, '--current': index } as CSSProperties}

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
              className={'slot ' + (index === i ? 'front' : i < index ? 'before' : 'after')}
              aria-label={'View ' + p.name + ', ' + money(p.price) + ' per yard'}
              aria-pressed={index === i}
              onPointerDown={(e) => {
                start.current = e.clientX;
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                if (
                  e.pointerType !== 'mouse' ||
                  e.clientX === lastX.current ||
                  e.buttons ||
                  matchMedia('(max-width:850px)').matches
                )
                  return;
                lastX.current = e.clientX;
                if (index !== i) setIndex(i);
              }}
              onFocus={(e) => {
                if (e.currentTarget.matches(':focus-visible')) setIndex(i);
              }}
              onClick={(e) => {
                const distance = e.clientX - start.current;
                if (e.detail && Math.abs(distance) > 40) {
                  step(distance < 0 ? 1 : -1);
                  return;
                }
                if (index === i || !e.detail) open(p);
                else setIndex(i);
              }}
            >
              <div className="bolt">
                <Bolt p={p} />
              </div>
            </button>
          ))}
        </div>
      </div>
      <div className="rail-bottom">
        <button className="arrow" aria-label="Previous fabric" onClick={() => step(-1)}>
          <ChevronLeft size={20} />
        </button>
        <div className="caption" aria-live="polite" aria-atomic="true">
          <p>
            {String(index + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')} <span>·</span>{' '}
            {money(active.price)} / yard
          </p>
          <h2>{active.name}</h2>
          <div>{active.description}</div>
        </div>
        <button className="arrow" aria-label="Next fabric" onClick={() => step(1)}>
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

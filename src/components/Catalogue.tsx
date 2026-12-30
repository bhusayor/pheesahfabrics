import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, ArrowDownWideNarrow, ArrowUpNarrowWide, Layers, Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import Dialog from './Dialog';
import Dropdown from './Dropdown';
import EmptyState from './EmptyState';
import { money } from '../lib/shop.mjs';
import { type Product, reduced } from '../lib/textile';

export type CardsProps = {
  open: (p: Product) => void;
  like: (p: Product) => ReactNode;
  compare: string[];
  compareItem: (id: string) => void;
  add: (p: Product) => void;
};
export function Cards({
  items,
  open,
  like,
  compare,
  compareItem,
  add,
  remove = false,
}: CardsProps & { items: Product[]; remove?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (reduced() || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(
      (entries) => {
        let n = 0;
        for (const entry of entries)
          if (entry.isIntersecting) {
            entry.target.animate(
              [
                { opacity: 0.1, transform: 'translateY(42px)' },
                { opacity: 1, transform: 'none' },
              ],
              {
                duration: 580,
                delay: (n++ % 3) * 60,
                fill: 'backwards',
                easing: 'cubic-bezier(.19,.85,.24,1)',
              },
            );
            observer.unobserve(entry.target);
          }
      },
      { threshold: 0.04 },
    );
    for (const el of ref.current!.children) observer.observe(el);
    return () => observer.disconnect();
  }, [items.map((p) => p.id).join()]);
  return (
    <div className="catalogue" ref={ref}>
      {items.map((p) => (
        <article key={p.id}>
          <button className="card" aria-label={'View ' + p.name} onClick={() => open(p)}>
            <div className="card-image">
              <img src={p.image} alt="" loading="lazy" />
            </div>
            <small>{p.category}</small>
            <h3>{p.name}</h3>
            {money(p.price)} <span>/ yard</span>
          </button>
          {like(p)}
          <div className="card-options">
            <button
              aria-pressed={compare.includes(p.id)}
              aria-label={(compare.includes(p.id) ? 'Remove from comparison ' : 'Compare ') + p.name}
              onClick={() => compareItem(p.id)}
            >
              {compare.includes(p.id) ? <Check size={15} /> : <Layers size={15} />}
              {remove ? 'Remove' : compare.includes(p.id) ? 'Selected' : 'Compare'}
            </button>
            <button aria-label={'Add one yard of ' + p.name} onClick={() => add(p)}>
              <Plus size={16} />1 yd
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}

export default function Catalogue({
  initialCategory,
  query,
  setQuery,
  viewComparison,
  products,
  ...cards
}: CardsProps & {
  initialCategory: string;
  query: string;
  setQuery: (s: string) => void;
  viewComparison: () => void;
  products: Product[];
}) {
  const categories = [...new Set(products.map((p) => p.category))];
  const minimum = Math.min(...products.map((p) => p.price));
  const top = Math.max(...products.map((p) => p.price));
  const [mobile, setMobile] = useState(() => matchMedia('(max-width: 850px)').matches);
  const [snapshot, setSnapshot] = useState<{ types: string[]; colors: string[]; min: string; max: string; query: string }>();
  const [sort, setSort] = useState('low');
  const [types, setTypes] = useState<string[]>(initialCategory ? [initialCategory] : []);
  const tones = [...new Map(products.map(p => [p.tone.toLowerCase(), p])).values()];
  const [min, setMin] = useState('');
  const [max, setMax] = useState('');
  const lower = min === '' ? 0 : Number(min);
  const upper = max === '' ? Infinity : Number(max);
  const invalidPrice = lower > upper;
  const [colors, setColors] = useState<string[]>([]);
  const count = types.length + colors.length + Number(!!(min || max));
  useEffect(() => {
    const mq = matchMedia('(max-width: 850px)');
    const update = () => {
      setMobile(mq.matches);
      setSnapshot(undefined);
    };
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  function cancel() {
    if (!snapshot) return;
    setTypes(snapshot.types);
    setColors(snapshot.colors);
    setMin(snapshot.min);
    setMax(snapshot.max);
    setQuery(snapshot.query);
    setSnapshot(undefined);
  }
  const list = products.filter(
    (p) =>
      (!types.length || types.includes(p.category)) &&
      (!colors.length || colors.includes(p.tone.toLowerCase())) &&
      p.price >= lower && p.price <= upper &&
      [p.name, p.id, p.category, p.description]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  list.sort((a, b) => (a.price - b.price) * (sort === 'low' ? 1 : -1));
  function reset() {
    setQuery('');
    setTypes([]);
    setColors([]);
    setMin('');
    setMax('');
  }
  function toggleColour(tone: string) {
    const key = tone.toLowerCase();
    setColors(old => old.includes(key) ? old.filter(c => c !== key) : [...old, key]);
  }
  const refine = (
    <div className="refine">
      <div className="filter-head">
        Filters<button onClick={reset}>Clear all</button>
      </div>
      <fieldset>
        <legend>Category</legend>
        {categories.map((type) => (
          <label key={type}>
            <input
              type="checkbox"
              checked={types.includes(type)}
              onChange={(e) =>
                setTypes(e.target.checked ? [...types, type] : types.filter((t) => t !== type))
              }
            />
            {type}
            <small>{products.filter((p) => p.category === type).length}</small>
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend>Colour</legend>
        <div className="colors">
          {tones.map((p) => (
            <button
              key={p.tone}
              style={{ background: p.tone }}
              title={p.name}
              aria-label={'Filter by ' + p.name}
              aria-pressed={colors.includes(p.tone.toLowerCase())}
              onClick={() => toggleColour(p.tone)}
            />
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Price per yard</legend>
        <div className="price-fields">
          {(['Minimum', 'Maximum'] as const).map((label) => (
            <label key={label}>
              {label}
              <span>
                <span aria-hidden="true">₦</span>
                <input
                  aria-label={label + ' price per yard'}
                  inputMode="numeric"
                  placeholder="Any"
                  value={label === 'Minimum' ? min : max}
                  aria-invalid={invalidPrice}
                  aria-describedby={invalidPrice ? 'price-error' : undefined}
                  onChange={(e) => {
                    const value = e.target.value.replace(/[₦,\s]/g, '');
                    if (/^\d{0,10}$/.test(value)) {
                      if (label === 'Minimum') setMin(value);
                      else setMax(value);
                    }
                  }}
                />
              </span>
            </label>
          ))}
        </div>
        {invalidPrice && <p id="price-error" role="alert">Maximum must be at least {money(lower)}.</p>}
        {minimum < top && <>
          <input
            type="range"
            min={minimum}
            max={top}
            step="1"
            value={Math.max(minimum, Math.min(top, upper))}
            aria-label="Adjust maximum price per yard"
            onChange={(e) => setMax(e.target.value)}
          />
          <div className="bounds">
            <span>{money(minimum)}</span>
            <span>{money(top)}</span>
          </div>
        </>}
      </fieldset>
    </div>
  );
  return (
    <section id="collection" aria-labelledby="all" className="collection">
      {mobile ? <Dialog className="panel filters" title="Filters" open={!!snapshot} onClose={cancel}>
        {refine}
        <button className="apply-filters" disabled={invalidPrice} onClick={() => setSnapshot(undefined)}>
          Show {list.length} {list.length === 1 ? 'fabric' : 'fabrics'}
        </button>
      </Dialog> : <aside aria-label="Filter fabrics">{refine}</aside>}
      <div className="results">
        <div className="collection-head">
          <h2 id="all" tabIndex={-1}>
            {types.length === 1 ? types[0] : 'All fabrics'}
          </h2>
          <small>{list.length} {list.length === 1 ? 'piece' : 'pieces'}</small>
          <button
            className="filter-switch"
            aria-haspopup="dialog"
            aria-expanded={!!snapshot}
            aria-label="Filters"
            onClick={() => setSnapshot({ types, colors, min, max, query })}
          >
            <SlidersHorizontal size={16} />
            Filters {count > 0 && <b>{count}</b>}
          </button>
          <label className="find">
            <Search size={16} />
            <input
              type="search"
              id="find"
              placeholder="Search fabrics"
              aria-label="Search by name or fabric code"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <Dropdown label="Sort fabrics" value={sort} onChange={setSort}
            options={[
              { value: 'low', label: 'Lowest price', icon: ArrowUpNarrowWide },
              { value: 'high', label: 'Highest price', icon: ArrowDownWideNarrow },
            ]} />
        </div>
        <Cards {...cards} items={list} />
        {!list.length && (
          <EmptyState title="No matching fabrics" action={<button onClick={reset}><X size={15} />Clear filters</button>}>
            Try a different name, colour or price.
          </EmptyState>
        )}
        {cards.compare.length > 0 && (
          <div className="tray">
            <button className="primary" onClick={viewComparison}>
              View comparison ({cards.compare.length})
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

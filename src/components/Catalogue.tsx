import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Layers, Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import products from '../data/products.json';
import { money } from '../lib/shop.mjs';
import { type Product, reduced } from '../lib/textile';

const categories = [...new Set(products.map((p) => p.category))];
const minimum = Math.min(...products.map((p) => p.price));
const top = Math.max(...products.map((p) => p.price));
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
  query,
  setQuery,
  viewComparison,
  ...cards
}: CardsProps & { query: string; setQuery: (s: string) => void; viewComparison: () => void }) {
  const [filters, setFilters] = useState(false);
  const [sort, setSort] = useState('featured');
  const [types, setTypes] = useState<string[]>([]);
  const [max, setMax] = useState(top);
  const [colors, setColors] = useState<string[]>([]);
  const list = products.filter(
    (p) =>
      (!types.length || types.includes(p.category)) &&
      (!colors.length || colors.includes(p.id)) &&
      p.price <= max &&
      [p.name, p.id, p.category, p.description]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  if (sort !== 'featured') list.sort((a, b) => (a.price - b.price) * (sort === 'low' ? 1 : -1));
  function reset() {
    setQuery('');
    setTypes([]);
    setColors([]);
    setMax(top);
  }
  return (
    <section
      id="collection"
      aria-labelledby="all"
      className={'collection ' + (filters ? 'filtering' : '')}
    >
      <aside className="refine">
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
            {products.map((p) => (
              <button
                key={p.id}
                style={{ background: p.tone }}
                title={p.name}
                aria-label={'Filter by ' + p.name}
                aria-pressed={colors.includes(p.id)}
                onClick={() =>
                  setColors(colors.includes(p.id) ? colors.filter((c) => c !== p.id) : [...colors, p.id])
                }
              />
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Price per yard</legend>
          <input
            type="range"
            min={minimum}
            max={top}
            step="100"
            value={max}
            aria-label="Maximum price per yard"
            onChange={(e) => setMax(+e.target.value)}
          />
          <div className="bounds">
            <span>{money(minimum)}</span>
            <span>{money(max)}</span>
          </div>
        </fieldset>
        <button className="filter-switch primary" onClick={() => setFilters(false)}>
          Show {list.length} fabrics
        </button>
      </aside>
      <div className="results">
        <div className="collection-head">
          <h2 id="all" tabIndex={-1}>
            All fabrics
          </h2>
          <small>{list.length} pieces</small>
          <button
            className="filter-switch"
            aria-expanded={filters}
            onClick={() => {
              setFilters(!filters);
              requestAnimationFrame(() => document.getElementById('collection')?.scrollIntoView());
            }}
          >
            <SlidersHorizontal size={16} />
            Filters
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
          <select aria-label="Sort fabrics" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="featured">Featured</option>
            <option value="low">Lowest price</option>
            <option value="high">Highest price</option>
          </select>
        </div>
        <Cards {...cards} items={list} />
        {!list.length && (
          <div className="empty">
            No matching fabrics.{' '}
            <button onClick={reset}>
              <X size={15} />
              Clear filters
            </button>
          </div>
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

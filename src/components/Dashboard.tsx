import { useState } from 'react';
import { ArrowUpRight, ChevronRight, Eye, FilePenLine, Images, Layers3, Plus } from 'lucide-react';
import type { Fabric } from './Admin';
import { publicProductImage } from '../lib/catalogue';
import { money } from '../lib/shop.mjs';
import EmptyState from './EmptyState';
import Activity from './Activity';
import './dashboard.css';

type Group = { name: string; fabrics: Fabric[] };
const colours = ['#168371', '#f4bc33', '#8070ca', '#d16a58', '#5d80b3'];

function Mix({ groups, total }: { groups: Group[]; total: number }) {
  const [hovered, setHovered] = useState<number>();
  const [pinned, setPinned] = useState<number>();
  const highlight = hovered ?? pinned;
  const sorted = groups.filter(group => group.fabrics.length)
    .sort((a, b) => b.fabrics.length - a.fabrics.length);
  const slices = sorted.slice(0, sorted.length > 5 ? 4 : 5)
    .map(group => ({ name: group.name, count: group.fabrics.length }));
  if (sorted.length > 5) slices.push({
    name: 'Remaining categories',
    count: sorted.slice(4).reduce((sum, group) => sum + group.fabrics.length, 0),
  });
  const selected = highlight === undefined ? undefined : slices[highlight];
  let start = 0;
  return <section className="board-card mix">
    <h2>Fabrics by category</h2>
    {!total ? <EmptyState title="No fabric data yet">Your chart will appear when you add your first fabric.</EmptyState> :
      <div className="mix-body">
        <div className="mix-chart" aria-hidden="true">
          <svg viewBox="0 0 120 120">
            {slices.map((slice, i) => {
              const length = slice.count / total * 100;
              const offset = start;
              start += length;
              return <circle key={i} cx="60" cy="60" r="50" pathLength="100" stroke={colours[i]}
                opacity={selected && i !== highlight ? 0.3 : 1}
                strokeDasharray={(length - (length === 100 ? 0 : Math.min(.6, length * .1))) + ' 100'}
                strokeDashoffset={-offset} />;
            })}
          </svg>
          <strong>{selected ? Math.round(selected.count / total * 100) + '%' : total}</strong>
          <small>{selected ? 'of total' : total === 1 ? 'fabric' : 'fabrics'}</small>
        </div>
        <div className="mix-key" onMouseLeave={() => setHovered(undefined)}>
          {slices.map(({ name, count }, i) =>
            <button key={i} aria-pressed={pinned === i}
              aria-label={name + ', ' + count + ' of ' + total + ' fabrics'}
              onPointerEnter={e => { if (e.pointerType === 'mouse') setHovered(i); }}
              onClick={() => {
                setHovered(undefined);
                setPinned(pinned === i ? undefined : i);
              }}>
              <i style={{ backgroundColor: colours[i] }} />{name}<b>{count}</b>
            </button>)}
        </div>
      </div>}
  </section>;
}

export default function Dashboard({ items, categories, onFilter, onCreate, onEdit }: {
  items: Fabric[];
  categories: string[];
  onFilter: (status: string, category?: string) => void;
  onCreate: () => void;
  onEdit: (item: Fabric) => void;
}) {
  const groups = categories.map(name => ({ name, fabrics: items.filter(p => p.category === name) }));
  const published = items.filter(p => p.published).length;
  const metrics = [
    { title: 'All fabrics', filter: 'All', count: items.length, icon: Layers3 },
    { title: 'Published', filter: 'Published', count: published, icon: Eye },
    { title: 'Drafts', filter: 'Draft', count: items.length - published, icon: FilePenLine },
  ];
  return <div className="board">
    <div className="stock-cards">
      {metrics.map(({ title, filter, count, icon: Icon }) =>
        <button key={title} onClick={() => onFilter(filter)}>
          <span><Icon size={19} />{title}</span>
          <strong>{count.toLocaleString()}</strong>
          <ArrowUpRight size={18} />
          <svg aria-hidden="true" className="threads" viewBox="0 0 160 96" fill="none">
            {Array.from({length: 25}, (_, i) => <path key={i} stroke="currentColor"
              d={'M' + i * 4 + ' 105 C80 ' + (114 - i * 3) + ' 105 ' + (8 + i * 5) + ' 170 ' + (i * 3 - 8)} />)}
          </svg>
        </button>)}
    </div>
    <div className="board-pair">
      <Activity />
      <Mix groups={groups} total={items.length} />
    </div>
    <div className="board-pair board-lists">
      <section className="board-card">
        <div className="desk-sheet-title">
          <h2>Categories</h2>
          <button onClick={onCreate}><Plus size={16} />New category</button>
        </div>
        {!groups.length && <EmptyState title="No categories yet">Create a category to group related fabrics.</EmptyState>}
        <div className="desk-categories">
          {groups.map(({name, fabrics}) => {
            const photos = fabrics.filter(f => f.image_path).slice(0, 3);
            return <button key={name} onClick={() => onFilter('All', name)}>
              <span className="category-cover">
                {photos.length ? photos.map(p => <img key={p.id} src={publicProductImage(p.image_path)} alt="" />) : <Images size={21} />}
              </span>
              <span><strong>{name}</strong><small>{fabrics.length} {fabrics.length === 1 ? 'fabric' : 'fabrics'}</small></span>
              <ChevronRight size={17} />
            </button>;
          })}
        </div>
      </section>
      <section className="board-card">
        <div className="desk-sheet-title">
          <h2>Recently updated</h2>
          <button onClick={() => onFilter('All')}>View CMS <ArrowUpRight size={16} /></button>
        </div>
        {!items.length && <EmptyState title="Your catalogue is empty">Add a fabric to start your catalogue.</EmptyState>}
        {items.slice(0, 5).map(item => <button className="recent-item desk-item" key={item.id}
          aria-label={'Edit ' + item.name} onClick={() => onEdit(item)}>
          <img src={publicProductImage(item.image_path)} alt="" />
          <span><strong>{item.name}</strong><small>{money(item.price)} / yard</small></span>
          <span className={item.published ? 'published' : 'draft'}>{item.published ? 'Published' : 'Draft'}</span>
          <ChevronRight size={17} />
        </button>)}
      </section>
    </div>
  </div>;
}

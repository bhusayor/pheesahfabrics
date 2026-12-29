import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  Heart,
  Layers,
  Menu,
  MessageCircle,
  Search,
  ShoppingBag,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import products from './data/products.json';
import Dialog from './components/Dialog';
import Quantity from './components/Quantity';
import Measure from './components/Measure';
import Rail from './components/Rail';
import Catalogue, { Cards } from './components/Catalogue';
import Preview, { studio } from './components/Preview';

import type { Product } from './lib/textile';
import {
  cleanSelection,
  enquiryMessage,
  money,
  productPath,
  selectionTotal,
  whatsappLink,
  wholeYards,
} from './lib/shop.mjs';
import { shop } from './config';

type Selection = Record<string, number>;
type Panel = 'product' | 'saved' | 'compare' | 'bag' | 'menu' | 'guide' | null;
function stored(key: string) {
  try {
    return JSON.parse(localStorage.getItem('pheesah-' + key) || 'null');
  } catch {
    return null;
  }
}
const linkedProduct = () => products.find((p) => productPath(p.id) === location.pathname);
const labels = {
  product: 'Fabric details',

  saved: 'Saved fabrics',
  bag: 'My selection',
  compare: 'Viewing table',
  menu: 'Menu',
  guide: 'How to order',
};

const greeting = whatsappLink(
  shop.whatsappNumber,
  'Hello Pheesah Fabrics! Please help me choose a fabric.',
);
function WhatsApp({
  items,
  note = '',
  children,
}: {
  items: Selection;
  note?: string;
  children: string;
}) {
  const href = whatsappLink(shop.whatsappNumber, enquiryMessage(items, products, note, shop.demo));
  return href ? (
    <a className="gold whatsapp" target="_blank" rel="noopener noreferrer" href={href}>
      <MessageCircle size={19} />
      {children}
      <ArrowRight size={18} />
    </a>
  ) : (
    <p>WhatsApp is unavailable.</p>
  );
}

export default function App() {
  if (studio)
    return (
      <main className="studio-page">
        <a href="/">
          <ArrowLeft size={17} />
          Back to store
        </a>
        <Preview product={linkedProduct() || products[0]} />
      </main>
    );
  return <Store />;
}

function Store() {
  const [selection, setSelection] = useState<Selection>(() =>
    cleanSelection(stored('selection'), products),
  );
  const [saved, setSaved] = useState<string[]>(() => {
    const value = stored('saved');
    return Array.isArray(value) ? products.filter((p) => value.includes(p.id)).map((p) => p.id) : [];
  });
  const [compare, setCompare] = useState<string[]>([]);
  const [active, setActive] = useState<Product>(() => linkedProduct() || products[0]);
  const [panel, setPanel] = useState<Panel>(() => (linkedProduct() ? 'product' : null));

  const [collectionKey, resetCatalogue] = useState(0);
  const [search, setSearch] = useState('');
  const [qty, setQty] = useState(1);
  const [zoom, setZoom] = useState(false);
  const [note, setNote] = useState('');
  const [notice, setNotice] = useState('');
  const [storageError, setStorageError] = useState(false);

  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const chosen = products.filter((p) => selection[p.id]);
  const total = selectionTotal(selection, products);
  const message = enquiryMessage(selection, products, note, shop.demo);
  useEffect(() => {
    try {
      localStorage.setItem('pheesah-selection', JSON.stringify(selection));
      localStorage.setItem('pheesah-saved', JSON.stringify(saved));
    } catch {
      setStorageError(true);
    }
  }, [selection, saved]);
  useEffect(() => {
    return () => clearTimeout(timer.current);
  }, []);

  useEffect(() => {
    const restore = () => {
      const product = linkedProduct();
      if (product) {
        setActive(product);
        setQty(1);
        setZoom(false);
      }
      setPanel(product ? 'product' : null);
      setNotice('');
    };
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);
  useEffect(() => {
    document.title =
      panel === 'product'
        ? active.name + ' · ' + active.category + ' | Pheesah Fabrics'
        : 'Pheesah Fabrics — Senator fabrics & lace';
  }, [active, panel]);
  function switchPanel(next: Panel) {
    if (panel === 'product' && next !== 'product') history.replaceState(null, '', '/');
    setPanel(next);
    setNotice('');
  }
  function shopAll(focus = false, category = '') {
    resetCatalogue((k) => k + 1);
    setSearch(category);
    switchPanel(null);
    requestAnimationFrame(() => {
      document
        .querySelector('#collection')
        ?.scrollIntoView({
          behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
        });
      document.getElementById(focus ? 'find' : 'all')?.focus({ preventScroll: true });
    });
  }
  function open(p: Product) {
    setActive(p);
    setQty(1);
    setZoom(false);
    switchPanel('product');
    history.pushState({ fromShop: true }, '', productPath(p.id));
  }
  function close() {
    if (panel === 'product' && history.state?.fromShop) history.back();
    else switchPanel(null);
  }
  function notify(text: string) {
    setNotice(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setNotice(''), 2700);
  }
  function add(p: Product, yards = 1) {
    const amount = (selection[p.id] || 0) + yards;
    if (amount > 999) {
      notify('Choose up to 999 yards per fabric.');
      return;
    }
    setSelection((old) => ({ ...old, [p.id]: wholeYards(amount) }));
    notify(p.name + ' added · ' + amount + ' yd in your bag');
  }
  function save(id: string) {
    setSaved((old) => (old.includes(id) ? old.filter((i) => i !== id) : [...old, id]));
  }
  function compareItem(id: string) {
    if (!compare.includes(id) && compare.length >= 3) {
      notify('Remove a fabric from the viewing table to compare another.');
      return;
    }
    setCompare((old) => (old.includes(id) ? old.filter((i) => i !== id) : [...old, id]));
  }
  function like(p: Product) {
    return (
      <button
        className="like"
        aria-label={(saved.includes(p.id) ? 'Unsave ' : 'Save ') + p.name}
        aria-pressed={saved.includes(p.id)}
        onClick={() => save(p.id)}
      >
        <Heart size={19} fill={saved.includes(p.id) ? 'currentColor' : 'none'} />
      </button>
    );
  }
  const heading = panel === 'product' ? active.name : panel ? labels[panel] : '';
  const cards = { open, like, compare, compareItem, add };
  return (
    <>
      <div className="announcement">
        <span lang="yo">Ẹ káàbọ̀ · Pheesah Fabrics</span>
        <span>
          Senator &amp; lace <i /> Sold by the yard
        </span>
        <a href={greeting || undefined} target="_blank" rel="noopener noreferrer">
          <MessageCircle size={14} /> Chat on WhatsApp
        </a>
      </div>
      <header className="mast">
        <nav aria-label="Store">
          <button onClick={() => window.scrollTo({ top: 0 })}>Fabric rail</button>
          <button onClick={() => shopAll()}>Shop all</button>
          <button onClick={() => switchPanel('guide')}>How to order</button>
        </nav>
        <button className="menu-toggle" onClick={() => switchPanel('menu')} aria-label="Menu">
          <Menu />
        </button>
        <a className="wordmark" href="/" aria-label="Pheesah Fabrics home">
          <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}>
            <filter
              id="gold-ink"
              x="0%"
              y="0%"
              width="100%"
              height="100%"
              colorInterpolationFilters="sRGB"
            >
              <feColorMatrix type="matrix" values="0 0 0 0 1 0 0 0 0 .8 0 0 0 0 .38 0 0 -1.28 1.28 0" />
            </filter>
          </svg>
          <img src="/images/logo.png" alt="" />
          <span>
            Pheesah<small>Fabrics</small>
          </span>
        </a>
        <div>
          <button onClick={() => shopAll(true)} aria-label="Search fabrics">
            <Search />
          </button>
          <button aria-label="Saved fabrics" onClick={() => switchPanel('saved')}>
            <Heart />
            {saved.length > 0 && <b>{saved.length}</b>}
          </button>
          <button
            aria-label={'My bag, ' + chosen.length + (chosen.length === 1 ? ' fabric' : ' fabrics')}
            onClick={() => switchPanel('bag')}
          >
            <ShoppingBag />
            <span>Bag</span>
            <b key={chosen.length}>{chosen.length}</b>
          </button>
        </div>
      </header>
      <main>
        <Rail open={open} shop={() => shopAll()} />
        <Catalogue
          key={collectionKey}
          {...cards}
          query={search}
          setQuery={setSearch}
          viewComparison={() => switchPanel('compare')}
        />
      </main>
      {!panel && (
        <div className="notice floating" role="status">
          {notice}
        </div>
      )}
      <footer>
        <span lang="yo">Pheesah Fabrics · Ilé Aṣọ</span>
        <button onClick={() => switchPanel('guide')}>How to order</button>
        <button onClick={() => switchPanel('compare')}>
          Viewing table {compare.length > 0 && '(' + compare.length + ')'}
        </button>
        <a href={greeting || undefined} target="_blank" rel="noopener noreferrer">
          <MessageCircle size={17} />
          Chat on WhatsApp
        </a>
      </footer>
      {panel && (
        <Dialog key={panel} title={heading} onClose={close} className={'panel ' + panel}>
          {panel !== 'product' && <h2>{heading}</h2>}
          {panel === 'menu' && (
            <nav>
              <button onClick={() => shopAll()}>
                All fabrics <ChevronRight />
              </button>
              {[...new Set(products.map((p) => p.category))].map((type) => (
                <button key={type} onClick={() => shopAll(false, type)}>
                  {type}
                  <ChevronRight />
                </button>
              ))}
              <button onClick={() => switchPanel('compare')}>
                Viewing table <ChevronRight />
              </button>
              <button onClick={() => switchPanel('guide')}>
                How to order <ChevronRight />
              </button>
              <a href={greeting || undefined} target="_blank" rel="noopener noreferrer">
                Chat on WhatsApp <MessageCircle />
              </a>
            </nav>
          )}
          {panel === 'guide' && (
            <div className="guide-copy">
              <h3>Ẹ káàbọ̀</h3>
              <p>
                Move across the rail or swipe to explore. Open a fabric to turn the mannequin and preview
                both styles. Colours and tailoring are illustrative. Save favourites with the heart or
                compare up to three pieces on the viewing table.
              </p>
              <h3>Measure your fabric</h3>
              <p>
                Pull the tape or enter the number of whole yards. Add pieces to your bag to enquire about
                several at once.
              </p>
              <h3>Send your enquiry</h3>
              <p>
                Open WhatsApp to review and send the fabric links, yardage and prices. Pheesah will
                confirm stock, delivery and payment with you.
              </p>
              <button className="gold" onClick={() => shopAll()}>
                View all fabrics <ArrowRight />
              </button>
            </div>
          )}
          {panel === 'product' && (
            <div className="details">
              <section className="spec">
                <div className="reference">
                  {active.category} · {active.id}
                </div>
                <h2>{active.name}</h2>
                <p className="rate">
                  {money(active.price)} <small>/ yard</small>
                </p>
                <p>{active.description}</p>
                <button
                  className={'macro ' + (zoom ? 'zoomed' : '')}
                  aria-label={zoom ? 'Zoom out' : 'Zoom in'}
                  aria-pressed={zoom}
                  onPointerMove={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    e.currentTarget.style.setProperty(
                      '--point',
                      ((e.clientX - rect.x) / rect.width) * 100 +
                        '% ' +
                        ((e.clientY - rect.y) / rect.height) * 100 +
                        '%',
                    );
                  }}
                  onClick={() => setZoom(!zoom)}
                >
                  <img src={active.image} alt={active.name + ' ' + active.category} />
                  <span>
                    {zoom ? <ZoomOut size={17} /> : <ZoomIn size={17} />}{' '}
                    {zoom ? 'Close texture' : 'View texture'}
                  </span>
                </button>
                <Measure yards={qty} setYards={setQty} image={active.image} />
                <div className="total" aria-live="polite">
                  {qty} {qty === 1 ? 'yard' : 'yards'} <strong>{money(active.price * qty)}</strong>
                </div>
                <div className="buy">
                  <button className="outline" onClick={() => add(active, qty)}>
                    <ShoppingBag size={17} />
                    Add to bag
                  </button>
                  {like(active)}
                </div>
                <WhatsApp items={{ [active.id]: qty }}>Enquire on WhatsApp</WhatsApp>
                <div className="secondary">
                  {selection[active.id] > 0 && (
                    <button onClick={() => switchPanel('bag')}>
                      View bag ({selection[active.id]} yd) <ArrowRight size={14} />
                    </button>
                  )}
                  <button
                    onClick={() =>
                      compare.includes(active.id) ? switchPanel('compare') : compareItem(active.id)
                    }
                  >
                    <Layers size={16} />
                    {compare.includes(active.id) ? 'View comparison' : 'Compare'}
                  </button>
                </div>
                {shop.demo && <small>Sample fabric and price · Styling preview only</small>}
              </section>
              <Preview product={active} />
            </div>
          )}
          {(panel === 'saved' || panel === 'compare') && (
            <>
              <Cards
                {...cards}
                items={products.filter((p) => (panel === 'saved' ? saved : compare).includes(p.id))}
                remove={panel === 'compare'}
              />
              {panel === 'compare' && !compare.length && (
                <p>Use Compare to see up to three fabrics side by side.</p>
              )}
              {panel === 'saved' && !saved.length && <p>Tap the heart on any fabric to save it here.</p>}
              <div className="tray">
                <button onClick={() => shopAll()}>All fabrics</button>
                {panel !== 'compare' && compare.length > 0 && (
                  <button className="outline" onClick={() => switchPanel('compare')}>
                    View comparison ({compare.length})
                  </button>
                )}
                {chosen.length > 0 && (
                  <button className="gold" onClick={() => switchPanel('bag')}>
                    Bag · {money(total)}
                  </button>
                )}
              </div>
            </>
          )}
          {panel === 'bag' && (
            <>
              {storageError && <p>Your browser cannot keep this selection after you close the page.</p>}
              {!chosen.length ? (
                <p>Pick a fabric on the rail to start your selection.</p>
              ) : (
                <>
                  {chosen.map((p) => (
                    <div className="line-item" key={p.id}>
                      <button onClick={() => open(p)} aria-label={'View ' + p.name}>
                        <img src={p.image} alt="" />
                      </button>
                      <div>
                        <h3>{p.name}</h3>
                        <small>
                          {p.id} · {money(p.price)} / yard
                        </small>
                        <Quantity
                          value={selection[p.id]}
                          onChange={(n) => setSelection((old) => ({ ...old, [p.id]: n }))}
                          label={'Yards of ' + p.name}
                        />
                      </div>
                      <div>
                        <button
                          aria-label={'Remove ' + p.name}
                          onClick={() =>
                            setSelection((old) => {
                              const copy = { ...old };
                              delete copy[p.id];
                              return copy;
                            })
                          }
                        >
                          <Trash2 size={17} />
                        </button>
                        {money(selection[p.id] * p.price)}
                      </div>
                    </div>
                  ))}
                  <label className="order-note">
                    Note to Pheesah (optional)
                    <textarea
                      rows={2}
                      maxLength={500}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                    />
                  </label>
                  <div className="total">
                    Fabric total <strong>{money(total)}</strong>
                  </div>
                  <small>
                    {shop.demo ? 'Sample prices. ' : ''}Delivery and availability confirmed on WhatsApp.
                  </small>
                  <details>
                    <summary>Preview WhatsApp message</summary>
                    <pre>{message}</pre>
                  </details>
                  <WhatsApp items={selection} note={note}>
                    Continue on WhatsApp
                  </WhatsApp>
                </>
              )}
              <button className="back" onClick={() => shopAll()}>
                <ArrowLeft size={16} />
                Browse fabrics
              </button>
            </>
          )}
          <div className="notice" role="status">
            {notice}
          </div>
        </Dialog>
      )}
    </>
  );
}

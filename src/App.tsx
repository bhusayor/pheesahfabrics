import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  Heart,
  Layers,
  Link2,
  Menu,
  MessageCircle,
  Search,
  ShoppingBag,
  Trash2,
  ZoomIn,
} from 'lucide-react';
import { demoProducts, loadPublishedProducts } from './lib/catalogue';
import Dialog from './components/Dialog';
import Quantity from './components/Quantity';
import Measure from './components/Measure';
import Rail from './components/Rail';
import Catalogue, { Cards } from './components/Catalogue';
import Preview, { studio } from './components/Preview';
import PhotoViewer from './components/PhotoViewer';
import Admin from './components/Admin';
import EmptyState from './components/EmptyState';
import { recordActivity, useStoreActivity } from './lib/activity';

import type { Product } from './lib/textile';
import {
  cleanSelection,
  enquiryMessage,
  fabricReference,
  findFabric,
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
const linkedProduct = (items: Product[] = demoProducts): Product | undefined =>
  findFabric(items, location.pathname.match(/^\/fabric\/([^/]+)\/?$/)?.[1]);
const labels = {
  product: 'Fabric details',

  saved: 'Saved fabrics',
  bag: 'My bag',
  compare: 'Viewing table',
  menu: 'Menu',
  guide: 'How to order',
};

const siteUrl = import.meta.env.VITE_SITE_URL || location.origin;
const greeting = whatsappLink(
  shop.whatsappNumber,
  'Hello Pheesah Fabrics! Please help me choose a fabric.',
);
function WhatsApp({
  items,
  products,
  demo,
  note = '',
  children,
}: {
  items: Selection;
  products: Product[];
  demo: boolean;
  note?: string;
  children: string;
}) {
  const href = whatsappLink(shop.whatsappNumber, enquiryMessage(items, products, note, demo, siteUrl));
  return href ? (
    <a className="gold whatsapp" onClick={() => recordActivity('whatsapp')} target="_blank" rel="noopener noreferrer" href={href}>
      <MessageCircle size={19} />
      {children}
      <ArrowRight size={18} />
    </a>
  ) : (
    <p>WhatsApp is unavailable.</p>
  );
}

export default function App() {
  if (location.pathname.startsWith('/admin')) return <Admin />;
  if (studio)
    return (
      <main className="studio-page">
        <a href="/">
          <ArrowLeft size={17} />
          Back to store
        </a>
        <Preview product={linkedProduct() || demoProducts[0]} />
      </main>
    );
  return <Store />;
}

function Store() {
  useStoreActivity();
  const [failed, setFailed] = useState(false);
  const [live, setLive] = useState<Product[] | null>();
  useEffect(() => {
    let alive = true;
    loadPublishedProducts().then((products) => {
      if (alive) setLive(products);
    }).catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, []);
  if (failed) return <main className="store-loading">
    <EmptyState title="We couldn’t load the fabrics"
      action={<button onClick={() => location.reload()}>Try again</button>}>
      Check your connection and try again.
    </EmptyState>
  </main>;
  if (live === undefined) return <main className="store-loading" aria-busy="true"><p role="status">Loading fabrics…</p></main>;
  const products = live ?? (shop.demo ? demoProducts : []);
  if (products.length === 0) return <main className="store-loading">
    <EmptyState title="The rail is empty"
      action={<a className="gold" href={greeting || undefined} onClick={() => recordActivity('whatsapp')}>Chat on WhatsApp</a>}>
      Ask Pheesah about upcoming fabrics on WhatsApp.
    </EmptyState>
  </main>;
  return <Storefront products={products} demoMode={shop.demo && !live} />;
}

function Storefront({ products, demoMode }: { products: Product[]; demoMode: boolean }) {
  const [selection, setSelection] = useState<Selection>(() =>
    cleanSelection(stored('selection'), products),
  );
  const [saved, setSaved] = useState<string[]>(() => {
    const value = stored('saved');
    return Array.isArray(value) ? products.filter((p) => value.includes(p.id)).map((p) => p.id) : [];
  });
  const [compare, setCompare] = useState<string[]>([]);
  const [active, setActive] = useState<Product>(() => linkedProduct(products) || products[0]);
  const [panel, setPanel] = useState<Panel>(() => (linkedProduct(products) ? 'product' : null));

  const [collectionKey, resetCatalogue] = useState(0);
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const pendingNavigation = useRef<(() => void) | null>(null);
  function finishNavigation() {
    const action = pendingNavigation.current;
    pendingNavigation.current = null;
    action?.();
  }
  useEffect(() => {
    if (panel !== 'product') return;
    const timer = setTimeout(() => recordActivity('fabric'), 0);
    return () => clearTimeout(timer);
  }, [panel, active.id]);
  const [qty, setQty] = useState(1);
  const [zoom, setZoom] = useState(false);
  const [showMessage, setShowMessage] = useState(false);
  const [note, setNote] = useState('');
  const [notice, setNotice] = useState('');
  const [storageError, setStorageError] = useState(false);

  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const chosen = products.filter((p) => selection[p.id]);
  const yardCount = chosen.reduce((sum, p) => sum + selection[p.id], 0);
  const total = selectionTotal(selection, products);
  const message = enquiryMessage(selection, products, note, demoMode, siteUrl);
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
      const product = linkedProduct(products);
      setZoom(false);
      setShowMessage(false);
      if (product) {
        setActive(product);
        setQty(1);
      }
      setPanel(product ? 'product' : null);
      setNotice('');
    };
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, [products]);
  useEffect(() => {
    if (panel === 'product' && location.pathname !== productPath(active)) {
      history.replaceState(history.state, '', productPath(active) + location.search + location.hash);
    }
    document.title =
      panel === 'product'
        ? active.name + ' · ' + active.category + ' | Pheesah Fabrics'
        : 'Pheesah Fabrics — Senator fabrics & lace';
  }, [active, panel]);
  function switchPanel(next: Panel) {
    setZoom(false);
    setShowMessage(false);
    if (panel === 'product' && next !== 'product') history.replaceState(null, '', '/');
    setPanel(next);
    setNotice('');
  }
  function navigateTo(target: 'rail' | 'find' | 'all', filter = '') {
    if (target !== 'rail') {
      resetCatalogue(k => k + 1);
      setSearch('');
      setCategory(filter);
    }
    const go = () => requestAnimationFrame(() => {
      const rail = target === 'rail';
      if (rail) window.scrollTo({ top: 0 });
      else document.getElementById('collection')?.scrollIntoView();
      document.getElementById(rail ? 'railTitle' : target)?.focus({ preventScroll: true });
    });
    if (panel) {
      pendingNavigation.current = go;
      switchPanel(null);
    } else go();
  }
  function shopAll(focus = false, filter = '') {
    navigateTo(focus ? 'find' : 'all', filter);
  }
  function open(p: Product) {
    setActive(p);
    setQty(1);
    setZoom(false);
    switchPanel('product');
    history.pushState({ fromShop: true }, '', productPath(p));
  }
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(new URL(productPath(active), siteUrl).href);
      notify('Fabric link copied');
    } catch {
      notify('Copy the link from your browser’s address bar.');
    }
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
          Fabrics sold by the yard
        </span>
        <a href={greeting || undefined} onClick={() => recordActivity('whatsapp')} target="_blank" rel="noopener noreferrer">
          <MessageCircle size={14} /> Chat on WhatsApp
        </a>
      </div>
      <header className="mast">
        <nav aria-label="Store">
          <button onClick={() => window.scrollTo({ top: 0 })}>Fabric rail</button>
          <button onClick={() => shopAll()}>Shop all</button>
          <button onClick={() => switchPanel('guide')}>How to order</button>
        </nav>
        <div className="mobile-tools">
          <button className="menu-toggle" onClick={() => switchPanel('menu')} aria-label="Menu" aria-haspopup="dialog" aria-expanded={panel === 'menu'}>
            <Menu />
          </button>
          <button onClick={() => shopAll(true)} aria-label="Search fabrics"><Search size={20} /></button>
        </div>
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
              <feColorMatrix type="matrix" values="0 0 0 0 .957 0 0 0 0 .737 0 0 0 0 .2 0 0 -1.28 1.28 0" />
            </filter>
          </svg>
          <img src="/images/logo.png" alt="" />
          <span>
            Pheesah<small>Fabrics</small>
          </span>
        </a>
        <div className="mast-actions">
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
        <Rail open={open} shop={() => shopAll()} products={products} />
        <Catalogue
          key={collectionKey}
          {...cards}
          products={products}
          initialCategory={category}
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
        <a href={greeting || undefined} onClick={() => recordActivity('whatsapp')} target="_blank" rel="noopener noreferrer">
          <MessageCircle size={17} />
          Chat on WhatsApp
        </a>
      </footer>
      <Dialog open={!!panel} title={heading} onClose={close} onAfterClose={finishNavigation} className={'panel ' + panel}>
          {panel !== 'product' && <h2>{heading}</h2>}
          {panel === 'menu' && (
            <nav aria-label="Shop menu">
              <button onClick={() => navigateTo('rail')}>Fabric rail <ChevronRight /></button>
              <button onClick={() => shopAll()}>
                All fabrics <ChevronRight />
              </button>
              <div className="menu-categories">
              {[...new Set(products.map((p) => p.category))].map((type) => (
                <button key={type} onClick={() => shopAll(false, type)}>
                  <img src={products.find(p => p.category === type)?.image} alt="" />
                  <span>{type}</span>
                  <ChevronRight />
                </button>
              ))}
              </div>
              <button onClick={() => switchPanel('saved')}>Saved fabrics <ChevronRight /></button>
              <button onClick={() => switchPanel('compare')}>
                Viewing table <ChevronRight />
              </button>
              <button onClick={() => switchPanel('guide')}>
                How to order <ChevronRight />
              </button>
              <a href={greeting || undefined} onClick={() => recordActivity('whatsapp')} target="_blank" rel="noopener noreferrer">
                Chat on WhatsApp <MessageCircle />
              </a>
            </nav>
          )}
          {panel === 'guide' && (
            <div className="guide-copy">
              <h3>Welcome</h3>
              <p>
                Tap a fabric to see the price and rotate the mannequin. Switch between styles to
                preview the fabric. Colours and tailoring are illustrative.
              </p>
              <h3>Measure your fabric</h3>
              <p>
                Drag the tape or type the number of whole yards. Add fabrics to your bag to order them together.
              </p>
              <h3>Send your enquiry</h3>
              <p>
                Review your selection and send it on WhatsApp. Pheesah will confirm stock, delivery and payment.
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
                  {active.category} · {fabricReference(active.id)}
                </div>
                <h2>{active.name}</h2>
                <p className="rate">
                  {money(active.price)} <small>/ yard</small>
                </p>
                <p>{active.description}</p>
                <button
                  className="macro"
                  aria-label="View photo"
                  aria-haspopup="dialog"
                  onClick={() => setZoom(true)}
                >
                  <img src={active.image} alt={active.name + ' ' + active.category} />
                  <span>
                    <ZoomIn size={17} /> View photo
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
                <WhatsApp items={{ [active.id]: qty }} products={products} demo={demoMode}>Enquire on WhatsApp</WhatsApp>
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
                  <button onClick={copyLink}>
                    <Link2 size={16} /> Copy link
                  </button>
                </div>
                {demoMode && <small>Sample fabric and price · Styling preview only</small>}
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
                <EmptyState title="Nothing to compare yet">Choose Compare on up to three fabrics to see them side by side.</EmptyState>
              )}
              {panel === 'saved' && !saved.length && <EmptyState title="No favourites yet">Tap the heart on a fabric to keep it here.</EmptyState>}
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
                <EmptyState title="Your bag is empty">Pick a fabric and add the number of yards you need.</EmptyState>
              ) : (
                <>
                  {chosen.map((p) => (
                    <div className="line-item" key={p.id}>
                      <button onClick={() => open(p)} aria-label={'View ' + p.name}>
                        <img src={p.image} alt="" />
                      </button>
                      <div className="bag-details">
                        <h3>{p.name}</h3>
                        <small>
                          {money(p.price)} / yard
                        </small>
                      </div>
                      <Quantity
                          value={selection[p.id]}
                          onChange={(n) => setSelection((old) => ({ ...old, [p.id]: n }))}
                          label={'Yards of ' + p.name}
                        />
                        <button className="remove-line"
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
                      <strong className="line-total">{money(selection[p.id] * p.price)}</strong>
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
                    {chosen.length} {chosen.length === 1 ? 'fabric' : 'fabrics'} · {yardCount} {yardCount === 1 ? 'yard' : 'yards'} <strong>{money(total)}</strong>
                  </div>
                  <small>
                    {demoMode ? 'Sample prices. ' : ''}Delivery and availability confirmed on WhatsApp.
                  </small>
                  <button className="message-trigger" aria-haspopup="dialog" onClick={() => setShowMessage(true)}>
                    Preview WhatsApp message <ChevronRight size={18} aria-hidden="true" />
                  </button>
                  <WhatsApp items={selection} products={products} demo={demoMode} note={note}>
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
      <Dialog open={zoom} title={active.name + ' photo'} className="panel texture" onClose={() => setZoom(false)}>
        <PhotoViewer name={active.name} image={active.image} close={() => setZoom(false)} />
      </Dialog>
      <Dialog open={showMessage} title="WhatsApp preview" className="panel message" onClose={() => setShowMessage(false)}>
        <h2>WhatsApp preview</h2>
        <pre>{message}</pre>
        <WhatsApp items={selection} products={products} demo={demoMode} note={note}>
          Continue on WhatsApp
        </WhatsApp>
      </Dialog>
    </>
  );
}

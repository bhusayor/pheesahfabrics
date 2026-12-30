import { useEffect, useState, type FormEvent } from 'react';
import { ArrowUpRight, ListFilter, Shapes, Eye, FilePenLine, ChevronRight, Images, LayoutDashboard, LogOut, Plus, RefreshCw, Rows3, Search, Shirt, UserRound, Pencil, Trash2, ImagePlus, ImageUp, Maximize2 } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { publicProductImage, type RemoteProduct } from '../lib/catalogue';
import { deleteFromCatalogue, type DeleteTarget } from '../lib/fabricFiles';
import { money } from '../lib/shop.mjs';
import FabricEditor from './FabricEditor';
import Dialog, { Confirmation } from './Dialog';
import Dashboard from './Dashboard';
import Dropdown from './Dropdown';
import EmptyState from './EmptyState';
import './admin.css';

export type Fabric = RemoteProduct & { updated_at: string };
const sections = {
  Dashboard: LayoutDashboard,
  CMS: Rows3,
  Photos: Images,
  'Fabric rail': Shirt,
  Account: UserRound,
};
type Section = keyof typeof sections;
const brand = <a className="studio-brand" href="/"><img src="/images/logo.png" alt="" />Pheesah Fabrics</a>;
const updatedDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Lagos' });

function Credentials({ user }: { user?: User }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [changed, setChanged] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const password = String(values.get('password'));
    setError('');
    setChanged(false);
    if (user && password !== values.get('confirm')) {
      setError('The passwords must match.');
      return;
    }
    if (!supabase) return;
    setBusy(true);
    const result = user
      ? await supabase.auth.updateUser({ password })
      : await supabase.auth.signInWithPassword({ email: String(values.get('email')).trim(), password });
    setBusy(false);
    if (result.error) setError(result.error.message);
    else if (user) {
      form.reset();
      setChanged(true);
    }
  }
  return <form className="desk-form credentials" onSubmit={submit}>
    {user ? <><h2>Change password</h2><p>{user.email}</p></> :
      <><h1>Admin sign in</h1><label>Email<input name="email" type="email" autoComplete="username" required /></label></>}
    <label>{user ? 'New password' : 'Password'}
      <input type="password" name="password" autoComplete={user ? 'new-password' : 'current-password'} required />
    </label>
    {user && <label>Confirm new password<input type="password" name="confirm" autoComplete="new-password" required /></label>}
    {error && <p role="alert">{error}</p>}
    {changed && <p role="status">Password updated.</p>}
    <button className="desk-primary" disabled={busy}>{busy ? 'Please wait…' : user ? 'Update password' : 'Sign in'}</button>
    {!user && <a href="/">Return to storefront <ArrowUpRight size={17} /></a>}
  </form>;
}

export default function Admin() {
  const [user, setUser] = useState<User | null>();
  const [access, setAccess] = useState<string>();
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    document.title = 'Admin | Pheesah Fabrics';
    const viewport = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    if (viewport) viewport.content = 'width=device-width, initial-scale=1.0, viewport-fit=cover';
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'INITIAL_SESSION' || event === 'SIGNED_OUT' || event === 'SIGNED_IN') {
        setUser(session?.user ?? null);
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    setAccess(undefined);
    if (!user || !supabase) return;
    let active = true;
    supabase.rpc('is_admin').then(({ data, error }) => {
      if (active) setAccess(error ? error.message : data === true ? user.id : 'This account needs administrator access.');
    });
    return () => { active = false; };
  }, [user?.id, retry]);
  if (user && access === user.id) return <Workspace key={user.id} user={user} />;
  return <main className="desk desk-login">
    {brand}
    {!supabase ? <p role="alert">Connect Supabase to use the admin.</p> :
      user === null ? <Credentials /> :
      access ? <section className="desk-form">
        <p role="alert">{access}</p>
        <button onClick={() => setRetry(retry + 1)}>Retry</button>
        <button onClick={() => supabase?.auth.signOut()}>Sign out</button>
      </section> : <p role="status" data-booting>Checking access…</p>}
  </main>;
}

function Workspace({ user }: { user: User }) {
  const [section, setSection] = useState<Section>('Dashboard');
  const [editing, setEditing] = useState<Fabric | 'new' | null>(null);
  const [photosOnly, setPhotosOnly] = useState(false);
  const [removing, setRemoving] = useState<{item: Fabric; target: DeleteTarget} | null>(null);
  const [deleteError, setDeleteError] = useState('');
  const [photo, setPhoto] = useState<Fabric | null>(null);
  const [showTexture, setShowTexture] = useState(false);
  const [confirmation, setConfirmation] = useState<'discard' | 'signout' | null>(null);
  const [items, setItems] = useState<Fabric[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [categoryNames, setCategoryNames] = useState<string[] | null>(null);
  const [pendingCategory, setPendingCategory] = useState('');
  const [creating, setCreating] = useState(false);
  const [categoryError, setCategoryError] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('All');
  const [category, setCategory] = useState('');
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  async function load() {
    setBusy(true);
    setError('');
    const [{ data, error }, names] = await Promise.all([
      supabase!.from('products').select('*').order('updated_at', { ascending: false }),
      supabase!.from('fabric_categories').select('name'),
    ]);
    setCategoryNames(names.data?.map(c => c.name) ?? null);
    if (error) setError(error.message);
    else setItems(data);
    setBusy(false);
  }
  useEffect(() => { void load(); }, []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function navigate(next: Section, edit: typeof editing = null, media = false) {
    if (dirty) {
      setConfirmation('discard');
      return;
    }
    setDirty(false);
    setNotice('');
    setPhotosOnly(media);
    setPhoto(null);
    setEditing(edit);
    setPendingCategory('');
    if (section !== next) {
      setSelected([]);
      setSection(next);
      window.scrollTo(0, 0);
    }
  }

  function done(message: string) {
    setEditing(null);
    setPhoto(null);
    setSaving(false);
    setDirty(false);
    setNotice(message);
    window.scrollTo(0, 0);
    void load();
  }
  function askDelete(item: Fabric, target: DeleteTarget) {
    setDeleteError('');
    setRemoving({ item, target });
  }
  async function remove() {
    if (!removing || saving) return;
    setSaving(true);
    setDeleteError('');
    try {
      const message = await deleteFromCatalogue(removing.item, removing.target);
      setRemoving(null);
      done(message);
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'Could not delete. Try again.');
      setSaving(false);
    }
  }

  async function confirmAction() {
    setConfirmation(null);
    if (confirmation === 'discard') {
      setDirty(false);
      setEditing(null);
      return;
    }
    const { error } = await supabase!.auth.signOut();
    if (error) setError(error.message);
  }

  const published = items.filter(p => p.published);
  const featured = published.filter(p => p.featured !== null).sort((a, b) => a.featured! - b.featured!);
  const available = published.filter(p => p.featured === null);
  const chosen = selected.flatMap(id => available.filter(p => p.id === id));
  const unpin = featured.filter(item => selected.includes(item.id));
  const remaining = 9 - featured.length;
  const categories = [...new Set([...(categoryNames ?? []), ...items.map(p => p.category)])].sort();
  function clearFilters() {
    setCategory('');
    setQuery('');
    setStatus('All');
  }
  async function addCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get('name')).trim();
    if (saving) return;
    if (!name) return setCategoryError('Enter a category name.');
    if (categories.some(c => c.toLowerCase() === name.toLowerCase())) return setCategoryError('This category already exists.');
    if (!categoryNames) {
      setCreating(false);
      navigate(section, 'new');
      setPendingCategory(name);
      return;
    }
    setSaving(true);
    const { error } = await supabase!.from('fabric_categories').insert({ name });
    setSaving(false);
    if (error) return setCategoryError(error.code === '23505' ? 'This category already exists.' : error.message);
    setCategoryNames(names => [...(names ?? []), name]);
    setCreating(false);
    setNotice(name + ' created.');
  }
  const visible = items.filter(p =>
    (status === 'All' || p.published === (status === 'Published')) &&
    (!category || p.category === category) &&
    [p.id, p.name, p.category].join(' ').toLowerCase().includes(query.trim().toLowerCase())
  );
  const dashboard = section === 'Dashboard';
  const rail = section === 'Fabric rail';
  const cms = section === 'CMS';
  const title = editing === 'new' ? 'Add fabric' : photosOnly ? 'Manage photos' : 'Edit fabric';
  const target = removing?.target;
  const deleteAction = target === 'fabric' ? 'Delete fabric' : target === 'texture' ? 'Delete texture' : 'Delete photo';

  async function updateRail(changes: {item: Fabric; position: number | null}[]) {
    setBusy(true);
    setError('');
    setNotice('');
    let updated = 0;
    for (const {item, position} of changes) {
      const { data, error } = await supabase!.from('products').update({ featured: position })
        .eq('id', item.id).eq('updated_at', item.updated_at).select('id').maybeSingle();
      if (error || !data) break;
      updated++;
    }
    setSelected(old => old.filter(id => !changes.slice(0, updated).some(change => change.item.id === id)));
    await load();
    if (updated < changes.length) {
      setError(updated + ' of ' + changes.length + ' saved. Refresh and check the remaining fabrics before retrying.');
    } else setNotice('Fabric rail updated.');
  }

  function actions(item: Fabric) {
    const replace = item.image_path ? 'Replace photo' : 'Add photo';
    const Upload = item.image_path ? ImageUp : ImagePlus;
    const removeLabel = cms ? 'Delete fabric' : 'Delete photo';
    return <div className="item-actions">
      <button title="Edit fabric" aria-label={'Edit ' + item.name} onClick={() => navigate(section, item)}>
        <Pencil size={17} /><span>Edit</span>
      </button>
      <button title={replace} aria-label={replace + ' for ' + item.name} onClick={() => navigate(section, item, true)}>
        <Upload size={18} /><span>{item.image_path ? 'Replace' : 'Add photo'}</span>
      </button>
      {(cms || item.image_path) && <button title={removeLabel} className="danger" aria-label={removeLabel + ' for ' + item.name}
        onClick={() => askDelete(item, cms ? 'fabric' : 'main')}>
        <Trash2 size={17} /><span>Delete</span>
      </button>}
    </div>;
  }
  function row(item: Fabric, position?: number) {
    return <article className={cms ? 'desk-row cms-row' : 'desk-row'} key={item.id}>
      {rail && <label className="rail-select">
        <input type="checkbox" checked={selected.includes(item.id)}
          aria-label={(position === undefined ? 'Select ' : 'Unpin ') + item.name}
          disabled={position === undefined && !selected.includes(item.id) && chosen.length >= remaining}
          onChange={e => setSelected(e.target.checked ? [...selected, item.id] : selected.filter(id => id !== item.id))} />
      </label>}
      <button className="desk-item" onClick={() => navigate(section, item)} aria-label={(cms ? 'Open ' : 'Edit ') + item.name}>
        <img src={publicProductImage(item.image_path)} alt="" />
        <span><strong>{item.name}</strong><small>{item.category} <span aria-hidden="true">·</span> {updatedDate.format(new Date(item.updated_at))}</small></span>
        <span className="desk-price">{money(item.price)} <small>/ yard</small></span>
        {!rail && <span className={item.published ? 'published' : 'draft'}>{item.published ? 'Published' : 'Draft'}</span>}
        {!cms && <ChevronRight size={19} aria-hidden="true" />}
      </button>
      {cms && actions(item)}
      {rail && position !== undefined && position > 0 && <div className="rail-tools">
        <button onClick={() => updateRail([{item, position: featured[0].featured! - 1}])}>Move to front</button>
      </div>}
    </article>;
  }
  return <main className="desk workspace">
    <aside>
      {brand}
      <nav aria-label="Administration">
        {(Object.keys(sections) as Section[]).map(label => {
          const Icon = sections[label];
          return <button key={label} aria-current={section === label ? 'page' : undefined}
            disabled={busy || saving} onClick={() => navigate(label)}>
            <Icon size={20} /><span>{label}</span>
          </button>;
        })}
      </nav>
      <div className="desk-links">
        <a href="/" target="_blank" rel="noopener noreferrer">View store <ArrowUpRight size={17} /></a>
        <button disabled={busy || saving} onClick={() => setConfirmation('signout')}><LogOut size={17} />Sign out</button>
      </div>
    </aside>
    <div className="desk-body">
      <header>
        <h1>{section}</h1>
        {section !== 'Account' &&
          <div className="desk-actions">
            <button disabled={busy} aria-label="Refresh catalogue" title="Refresh catalogue" onClick={() => load()}><RefreshCw size={18} /></button>
            <button className="desk-primary" disabled={busy} aria-haspopup="dialog" onClick={() => navigate(section, 'new')}><Plus size={18} />Add fabric</button>
          </div>}
      </header>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {busy && <p role="status">Loading catalogue…</p>}
      {section === 'Account' ? <Credentials user={user} /> : !busy && <>
        {dashboard && <Dashboard items={items} categories={categories}
          onFilter={(nextStatus, nextCategory = '') => {
            setQuery('');
            setCategory(nextCategory);
            setStatus(nextStatus);
            navigate('CMS');
          }}
          onEdit={item => navigate(section, item)}
          onCreate={() => { setCategoryError(''); setCreating(true); }}
        />}
        {(cms || section === 'Photos') && <div className="desk-filters">
          <label><Search size={18} /><input type="search" aria-label="Search fabrics" placeholder="Search fabrics" value={query} onChange={e => setQuery(e.target.value)} /></label>
          <Dropdown label="Category" value={category} onChange={setCategory}
            options={[{ label: 'All categories', value: '', icon: Shapes },
              ...categories.map(c => ({ label: c, value: c }))]} />
          <Dropdown label="Status" value={status} onChange={setStatus} options={[
            { label: 'All statuses', value: 'All', icon: ListFilter },
            { label: 'Published', value: 'Published', icon: Eye, color: '#168369' },
            { label: 'Draft', value: 'Draft', icon: FilePenLine, color: '#f4bc33' },
          ]} />
        </div>}
        {rail ? <>
          <section className="desk-sheet">
            <h2>Featured fabrics <small>{featured.length} of 9</small></h2>
            {featured.length ? <p>The rail shows these fabrics from left to right.</p> :
              <EmptyState title="No fabrics pinned">{published.length ? 'With no pins, the rail shows up to nine recently updated fabrics.' : 'Publish a fabric to display it on the rail.'}</EmptyState>}
            {unpin.length > 0 && <div className="rail-batch">
              <button className="desk-primary" onClick={() => updateRail(unpin.map(item => ({ item, position: null })))}>
                Remove from rail ({unpin.length})
              </button>
              <button onClick={() => setSelected(chosen.map(item => item.id))}>Clear</button>
            </div>}
            {featured.map((item, index) => row(item, index))}
          </section>
          <section className="desk-sheet">
            <h2>Available to feature</h2>
            {available.length > 0 && <div className="rail-batch">
              {remaining <= 0 && <span>Rail full. Remove a fabric to make space.</span>}
              {chosen.length > 0 && <button onClick={() => setSelected(unpin.map(item => item.id))}>Clear</button>}
              <button className="desk-primary" disabled={!chosen.length || chosen.length > remaining}
                onClick={() => updateRail(chosen.map((item, i) => ({ item, position: (featured.at(-1)?.featured ?? 0) + i + 1 })))}>
                <Plus size={17} /> Add to rail
              </button>
            </div>}
            {available.map(p => row(p))}
            {published.length === featured.length && <EmptyState title={published.length ? 'All fabrics are on the rail' : 'No published fabrics'} action={<button className="desk-primary" onClick={() => navigate(section, 'new')}>Add fabric</button>}>Publish another fabric to add it here.</EmptyState>}
          </section>
        </> : section === 'Photos' ? <div className="desk-photos">
          {visible.map(item => <article key={item.id}>
            <button className="photo-preview" aria-haspopup="dialog" aria-label={'View photos for ' + item.name} onClick={() => {
              setShowTexture(!item.image_path && !!item.texture_path);
              setPhoto(item);
            }}>
              <img src={publicProductImage(item.image_path || item.texture_path || '')} alt="" />
              <strong>{item.name}<Maximize2 size={16} /></strong>
              <small>{!item.image_path ? 'Needs a main photo' : item.texture_path ? 'Main photo · archived texture' : 'Main photo'}</small>
            </button>
            {actions(item)}
          </article>)}
        </div> : cms && <section className="desk-sheet">
          <div className="desk-sheet-title"><h2>Fabrics <small>{visible.length}</small></h2></div>
          {visible.map(p => row(p))}
        </section>}
        {!error && !dashboard && !rail && !visible.length && (
          category && !items.some(item => item.category === category) ? (
            <EmptyState title={'No fabrics in ' + category} action={<button className="desk-primary" onClick={() => navigate(section, 'new')}>Add first fabric</button>}>
              The first photo you add will become the category cover.
            </EmptyState>
          ) : items.length ? <EmptyState title="No matching fabrics" action={<button onClick={clearFilters}>Clear filters</button>}>
            Try a different name, category or status.
          </EmptyState> : <EmptyState title={section === 'Photos' ? 'No photos yet' : 'Your catalogue is empty'}
            action={<button className="desk-primary" onClick={() => navigate(section, 'new')}>Add fabric</button>}>
            Add a photo and the price per yard to start your catalogue.
          </EmptyState>
        )}
      </>}
    </div>
    <Dialog open={creating} className="panel confirmation" title="New category" onClose={() => { if (!saving) setCreating(false); }}>
      <h2>New category</h2>
      <form className="desk-form" onSubmit={addCategory}>
        {!categoryNames && <p>Save the first fabric in this category to add it to your catalogue.</p>}
        <label>Category name<input name="name" required maxLength={50} data-initial-focus disabled={saving} /></label>
        {categoryError && <p role="alert">{categoryError}</p>}
        <button className="desk-primary" disabled={saving}>{saving ? 'Saving…' : categoryNames ? 'Create category' : 'Continue to first fabric'}</button>
      </form>
    </Dialog>
    <Dialog open={!!editing || !!photo} className={photo ? 'panel texture gallery-photo' : photosOnly ? 'panel editor media-editor' : 'panel editor'}
      title={photo?.name || title} onClose={() => {
      if (photo) setPhoto(null);
      else if (!saving) navigate(section);
    }}>
      <h2>{photo?.name || title}</h2>
      {photo && <>
        <img className="texture-image" alt={photo.name + (showTexture ? ' mannequin texture' : ' main photo')}
          src={publicProductImage(showTexture && photo.texture_path ? photo.texture_path : photo.image_path)} />
        <div className="texture-tools">
          {photo.image_path && photo.texture_path && <button onClick={() => setShowTexture(!showTexture)}>
            <Images size={17} />{showTexture ? 'Main photo' : 'View texture'}
          </button>}
          {(showTexture || photo.image_path) && <button className="danger"
            onClick={() => askDelete(photo, showTexture ? 'texture' : 'main')}>
            <Trash2 size={16} />{showTexture ? 'Delete texture' : 'Delete photo'}
          </button>}
          <button onClick={() => navigate(section, photo, true)}><ImageUp size={16} />Manage photos</button>
          <button onClick={() => navigate(section, photo)}><Pencil size={16} />Edit fabric</button>
        </div>
      </>}
      {editing && <FabricEditor
        fabric={editing === 'new' ? undefined : editing}
        categories={categories}
        initialCategory={pendingCategory || (cms || section === 'Photos' ? category : '')}
        featuredCount={featured.length}
        onSaving={setSaving}
        onChange={() => setDirty(true)}
        photosOnly={photosOnly}
        onDelete={() => { if (editing !== 'new') askDelete(editing, 'fabric'); }}
        onDone={done}
      />}
    </Dialog>
    <Confirmation
      title={removing ? deleteAction + '?' : ''}
      image={removing ? publicProductImage(target === 'texture' ? removing.item.texture_path! : removing.item.image_path) : undefined}
      message={target === 'fabric' ? 'Permanently delete ' + removing?.item.name + ' and all its photos? This cannot be undone.' :
        target === 'texture' ? 'Remove the archived texture for ' + removing?.item.name + '? The preview will use the main photo when available.' :
        'Delete the main photo for ' + removing?.item.name + '? This removes the fabric from the store and rail. Its details will stay in Drafts.'}
      action={deleteAction}
      destructive
      error={deleteError}
      busy={saving}
      onClose={() => { if (!saving) setRemoving(null); }}
      onConfirm={remove}
    />
    <Confirmation
      title={confirmation === 'discard' ? 'Discard changes?' : confirmation === 'signout' ? 'Sign out?' : ''}
      message={confirmation === 'discard' ? 'Your unsaved edits to this fabric will be lost.' : 'Sign out of the Pheesah Fabrics admin on this device.'}
      action={confirmation === 'discard' ? 'Discard changes' : 'Sign out'}
      destructive={confirmation === 'discard'}
      onClose={() => setConfirmation(null)}
      onConfirm={confirmAction}
    />
  </main>;
}

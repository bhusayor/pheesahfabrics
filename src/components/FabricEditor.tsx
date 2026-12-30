import { useEffect, useState, type FormEvent } from 'react';
import { ArrowUpRight, Check, ImagePlus, Pipette, Trash2, Plus, Eye, FilePenLine } from 'lucide-react';
import { HexColorPicker } from 'react-colorful';
import type { Fabric } from './Admin';
import { publicProductImage } from '../lib/catalogue';
import { supabase } from '../lib/supabase';
import { productPath } from '../lib/shop.mjs';
import { defaultCrop } from '../lib/textile';
import Preview from './Preview';
import { cleanup } from '../lib/fabricFiles';
import Dropdown from './Dropdown';

function usePhoto(file: File | null, path?: string | null) {
  const [source, setSource] = useState('');
  useEffect(() => {
    if (!file) {
      setSource(path ? publicProductImage(path) : '');
      return;
    }
    const url = URL.createObjectURL(file);
    setSource(url);
    return () => URL.revokeObjectURL(url);
  }, [file, path]);
  return source;
}

const palette = [
  ['Black', '#19191b'], ['Ivory', '#fffaf0'], ['Grey', '#85868c'], ['Gold', '#f4bc33'],
  ['Brown', '#784936'], ['Wine', '#812445'], ['Rose', '#eaa2ab'], ['Purple', '#754d94'],
  ['Navy', '#243558'], ['Green', '#167057'],
];

const formats: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export default function FabricEditor({ fabric, categories, initialCategory, featuredCount, onChange, onDone, onSaving, onDelete, photosOnly }: {
  fabric?: Fabric;
  photosOnly: boolean;
  onDelete: () => void;
  categories: string[];
  initialCategory: string;
  featuredCount: number;
  onChange: () => void;
  onSaving: (saving: boolean) => void;
  onDone: (message: string) => void;
}) {
  const [name, setName] = useState(fabric?.name ?? '');
  const [category, setCategory] = useState(fabric?.category ?? initialCategory);
  const [customCategory, setCustomCategory] = useState(!!category && !categories.includes(category));
  const [price, setPrice] = useState(fabric ? String(fabric.price) : '');
  const [description, setDescription] = useState(fabric?.description ?? '');
  const [tone, setTone] = useState(fabric?.tone || '#f4bc33');
  const [published, setPublished] = useState(fabric?.published ?? true);
  const [image, setImage] = useState<File | null>(null);
  const [picking, setPicking] = useState(false);
  const [hex, setHex] = useState(tone);
  function chooseTone(color: string) {
    setTone(color);
    setHex(color);
    onChange();
  }
  const crop = image ? defaultCrop : fabric?.crop ?? defaultCrop;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const mainPhoto = usePhoto(image, fabric?.image_path);
  const client = supabase!;
  const storage = client.storage.from('product-images');
  const id = fabric?.id ?? '';
  const current = { id, name, category, price: Number(price), description, tone, published, crop,
    image_path: fabric?.image_path ?? '', texture_path: fabric?.texture_path ?? null, featured: fabric?.featured ?? null };
  const product = { id, name: name || 'Main photo', category, crop, image: mainPhoto, description, price: Number(price), tone };

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError('');
    if (!name.trim()) return setError('Enter a fabric name.');
    if (!category.trim()) return setError('Choose a category or create one.');
    if (!mainPhoto && (published || !fabric || !!fabric.image_path)) {
      return setError('Choose a main photo before saving this fabric.');
    }
    const key = id || crypto.randomUUID();
    const uploaded: string[] = [];
    async function upload(file: File, kind: string) {
      const extension = formats[file.type];
      if (!extension || file.size > 10000000) throw new Error('Choose a JPEG, PNG or WebP up to 10 MB.');
      const photo = new Image();
      const url = URL.createObjectURL(file);
      photo.src = url;
      try {
        await photo.decode();
      } catch {
        throw new Error('This photo could not be read. Choose a different file.');
      } finally {
        URL.revokeObjectURL(url);
      }
      const path = key + '/' + kind + '-' + crypto.randomUUID() + '.' + extension;
      const { error } = await storage.upload(path, file, { contentType: file.type, cacheControl: '31536000' });
      if (error) throw error;
      uploaded.push(path);
      return path;
    }
    setBusy(true);
    onSaving(true);
    let writing = false;
    try {
      const record = {
        ...current, id: key, name: name.trim(),
        category: categories.find(c => c.toLowerCase() === category.trim().toLowerCase()) ?? category.trim(),
        image_path: image ? await upload(image, 'main') : current.image_path,
        featured: published ? current.featured : null,
      };
      writing = true;
      const changes = photosOnly
        ? { image_path: record.image_path, crop: record.crop }
        : record;
      const request = fabric
        ? client.from('products').update(changes).eq('id', id).eq('updated_at', fabric.updated_at)
        : client.from('products').insert(record);
      const { data, error } = await request.select('id').maybeSingle();
      if (error || !data) {
        writing = !!error && (!error.code || error.code === 'FETCH_ERROR');
        throw new Error(error?.message || 'This fabric has changed. Reopen it before saving.');
      }
      const oldFiles = [fabric?.image_path, fabric?.texture_path].filter(path =>
        path !== record.image_path && path !== record.texture_path);
      onDone((photosOnly ? 'Photos updated.' : published ? 'Fabric published.' : 'Draft saved.') + await cleanup(oldFiles));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not save the fabric.';
      setError(message + (writing ? ' Check the catalogue before retrying.' : await cleanup(uploaded)));
      setBusy(false);
      onSaving(false);
    }
  }

  return <form className="desk-editor" onSubmit={save} onChange={onChange}>
    <fieldset className="desk-form main-upload" disabled={busy}>
      <label className="photo-picker">
        Main photo
        <span>{mainPhoto && <img src={mainPhoto} alt="" />}
          <strong><ImagePlus size={19} />{mainPhoto ? 'Replace photo' : 'Choose a photo'}</strong>
        </span>
        <input type="file" accept={Object.keys(formats).join(',')} onChange={e => {
          const file = e.target.files?.[0];
          if (file) setImage(file);
        }} />
      </label>
      <small>Use a flat, evenly lit photo. JPEG, PNG or WebP up to 10 MB. All uploads are public, including drafts.</small>
      {photosOnly && fabric && !fabric.image_path && <small>After adding a photo, use Edit to publish this draft.</small>}
    </fieldset>
    <fieldset className="desk-form desk-media" disabled={busy}>
      <h2>Mannequin preview</h2>
      <Preview product={product} />
    </fieldset>
    {!photosOnly && <fieldset disabled={busy} className="desk-form">
      <h2>Fabric details</h2>
      <label>Fabric name<input required value={name} onChange={e => setName(e.target.value)} maxLength={100} /></label>
      <div className="desk-pair">
        <div className="category-entry">
          <Dropdown label="Category" showLabel placeholder="Select…"
            value={customCategory ? '__new__' : category ? 'name:' + category : ''}
            options={[...categories.map(c => ({ label: c, value: 'name:' + c })),
              { label: 'New category', value: '__new__', icon: Plus, color: '#f4bc33' }]}
            onChange={next => {
              setCustomCategory(next === '__new__');
              setCategory(next === '__new__' ? '' : next.slice(5));
              onChange();
            }} />
          {customCategory && <label>New category<input autoFocus required value={category} onChange={e => setCategory(e.target.value)} maxLength={50} /></label>}
        </div>
        <label>Price per yard (₦)<input type="number" inputMode="numeric" required min="0" max="2147483647" step="1" value={price} onChange={e => setPrice(e.target.value)} /></label>
      </div>
      <label>Description<textarea rows={4} value={description} onChange={e => setDescription(e.target.value)} /></label>
      <fieldset className="tone">
        <legend>Colour for the shop filter</legend>
        <div className="tone-options">
          {palette.map(([label, color]) => <button key={color} type="button" title={label}
            aria-label={label} aria-pressed={tone.toLowerCase() === color}
            onClick={() => chooseTone(color)}>
            <span style={{ backgroundColor: color }}>
              {tone.toLowerCase() === color && <Check size={16} />}
            </span>
          </button>)}
        </div>
        <div className="tone-custom">
          <button type="button" aria-expanded={picking} aria-label="Open colour picker" onClick={() => setPicking(!picking)}>
            <span style={{ backgroundColor: tone }} /><Pipette size={17} />
          </button>
          <label>HEX
            <input aria-label="Custom colour" value={hex} required pattern="#?[a-fA-F0-9]{6}"
              autoComplete="off" spellCheck={false} title="Enter six hex digits, for example #F4BC33"
              onChange={e => {
                const value = e.target.value.trim();
                setHex(value);
                if (/^#?[a-f0-9]{6}$/i.test(value)) setTone('#' + value.replace('#', '').toLowerCase());
              }}
              onBlur={() => { if (/^#?[a-f0-9]{6}$/i.test(hex)) setHex(tone); }} />
          </label>
        </div>
        {picking && <HexColorPicker color={tone} onChange={chooseTone} />}
      </fieldset>
      <Dropdown label="Visibility" showLabel value={published ? 'published' : 'draft'}
        options={[
          { value: 'draft', label: 'Draft', icon: FilePenLine, color: '#f4bc33' },
          { value: 'published', label: 'Published', icon: Eye, color: '#168369' },
        ]}
        onChange={next => { setPublished(next === 'published'); onChange(); }} />
      {fabric?.featured != null && !published && <small>Saving as a draft will remove this fabric from the featured rail.</small>}
      {published && featuredCount >= 9 && fabric?.featured == null && <small>The featured rail is full. This fabric will appear in the catalogue.</small>}
    </fieldset>}
    <div className="editor-actions">
      {error && <p role="alert">{error}</p>}
      <button className="desk-primary" type="submit" disabled={busy || (photosOnly && !image)}>{busy ? 'Saving…' : photosOnly ? 'Save photos' : published ? 'Publish fabric' : 'Save draft'}</button>
      {fabric && !photosOnly && <div className="desk-actions">
        <button className="danger" type="button" disabled={busy} aria-haspopup="dialog" onClick={onDelete}><Trash2 size={16} />Delete fabric</button>
        {fabric.published && <a href={productPath(fabric)} target="_blank" rel="noopener noreferrer">View fabric <ArrowUpRight size={16} /></a>}
      </div>}
    </div>
  </form>;
}

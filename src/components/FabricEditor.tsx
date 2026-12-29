import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ArrowUpRight, Check, ChevronDown, ImagePlus, Pipette, Trash2, Plus, Eye, FilePenLine } from 'lucide-react';
import type { Fabric } from './Admin';
import { publicProductImage } from '../lib/catalogue';
import { supabase } from '../lib/supabase';
import { productPath } from '../lib/shop.mjs';
import { defaultCrop, type Crop } from '../lib/textile';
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
  ['Black', '#19191b'], ['Ivory', '#fffaf0'], ['Grey', '#85868c'], ['Gold', '#c9a15a'],
  ['Brown', '#784936'], ['Wine', '#812445'], ['Rose', '#eaa2ab'], ['Purple', '#754d94'],
  ['Navy', '#243558'], ['Green', '#167057'],
];

const formats: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const cropLabels = { size: 'Crop size', x: 'Horizontal position', y: 'Vertical position', repeat: 'Pattern repeats' };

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
  const [tone, setTone] = useState(fabric?.tone || '#c9a15a');
  const [published, setPublished] = useState(fabric?.published ?? false);
  const [image, setImage] = useState<File | null>(null);
  const [texture, setTexture] = useState<File | null>(null);
  const [removeTexture, setRemoveTexture] = useState(false);
  const [crop, setCrop] = useState<Crop>(fabric?.crop ?? defaultCrop);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const mainPhoto = usePhoto(image, fabric?.image_path);
  const closeup = usePhoto(texture, removeTexture ? null : fabric?.texture_path);
  const client = supabase!;
  const storage = client.storage.from('product-images');
  const id = fabric?.id ?? '';
  const current = { id, name, category, price: Number(price), description, tone, published, crop,
    image_path: fabric?.image_path ?? '', texture_path: fabric?.texture_path ?? null, featured: fabric?.featured ?? null };
  const product = useMemo(() => ({
    id, name, category, crop, image: mainPhoto, texture: closeup || undefined,
    description, price: Number(price), tone,
  }), [id, name, category, crop, mainPhoto, closeup, description, price, tone]);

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
        texture_path: texture ? await upload(texture, 'texture') : removeTexture ? null : current.texture_path,
        featured: published ? current.featured : null,
      };
      writing = true;
      const changes = photosOnly
        ? { image_path: record.image_path, texture_path: record.texture_path, crop: record.crop }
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
    {!photosOnly && <fieldset disabled={busy} className="desk-form">
      <h2>Fabric details</h2>
      <label>Fabric name<input required value={name} onChange={e => setName(e.target.value)} maxLength={100} /></label>
      <div className="desk-pair">
        <div className="category-entry">
          <Dropdown label="Category" showLabel placeholder="Select…"
            value={customCategory ? '__new__' : category ? 'name:' + category : ''}
            options={[...categories.map(c => ({ label: c, value: 'name:' + c })),
              { label: 'New category', value: '__new__', icon: Plus, color: '#80591b' }]}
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
            onClick={() => { setTone(color); onChange(); }}>
            <span style={{ backgroundColor: color }}>
              {tone.toLowerCase() === color && <Check size={16} />}
            </span>
          </button>)}
        </div>
        <label className="tone-custom">
          <span style={{ backgroundColor: tone }} /> Custom colour
          <small>{tone.toUpperCase()}</small><Pipette size={17} />
          <input type="color" aria-label="Custom colour" value={/^#[a-f0-9]{6}$/i.test(tone) ? tone : '#c9a15a'} onChange={e => setTone(e.target.value)} />
        </label>
      </fieldset>
      <Dropdown label="Visibility" showLabel value={published ? 'published' : 'draft'}
        options={[
          { value: 'draft', label: 'Draft', icon: FilePenLine, color: '#985721' },
          { value: 'published', label: 'Published', icon: Eye, color: '#168369' },
        ]}
        onChange={next => { setPublished(next === 'published'); onChange(); }} />
      {fabric?.featured != null && !published && <small>Saving as a draft will remove this fabric from the featured rail.</small>}
      {published && featuredCount >= 9 && fabric?.featured == null && <small>The featured rail is full. This fabric will appear in the catalogue.</small>}
    </fieldset>}
    <fieldset className="desk-form desk-media" disabled={busy}>
      <h2>{photosOnly ? fabric?.name : 'Photos'}</h2>
      {photosOnly && fabric && !fabric.image_path && <small>After adding a photo, use Edit to publish this draft.</small>}
      <small>JPEG, PNG or WebP up to 10 MB. Photos use public links, including draft photos.</small>
      <div className="desk-pair">
        {['Main photo', 'Mannequin texture'].map((label, index) => {
          const source = index ? closeup : mainPhoto;
          return <label key={label} className="photo-picker">
            {label}
            <span>{source ? <img src={source} alt="" /> : <ImagePlus size={26} />}</span>
            <input type="file" accept={Object.keys(formats).join(',')} onChange={e => {
              const file = e.target.files?.[0];
              if (!file) return;
              if (index) {
                setTexture(file);
                setRemoveTexture(false);
              } else setImage(file);
            }} />
            <small>{source ? 'Choose a replacement' : index ? 'Optional flat close-up' : 'Choose a photo'}</small>
          </label>;
        })}
      </div>
      {closeup && <button type="button" onClick={() => {
        setTexture(null);
        setRemoveTexture(true);
        onChange();
      }}>Remove texture</button>}
      {mainPhoto && <>
        <button type="button" className="preview-toggle" aria-expanded={preview} onClick={() => setPreview(!preview)}>
          Mannequin preview <ChevronDown size={18} />
        </button>
        {preview && <>
          <Preview product={product} />
          {(Object.keys(cropLabels) as (keyof Crop)[]).map(key =>
            <label className="crop-control" key={key}>{cropLabels[key]} <output>{crop[key]}</output>
              <input type="range" min={key === 'repeat' ? 1 : key === 'size' ? 10 : 0}
                max={key === 'repeat' ? 10 : 100} value={crop[key]}
                onChange={e => setCrop({ ...crop, [key]: Number(e.target.value) })} />
            </label>)}
        </>}
      </>}
    </fieldset>
    <div className="editor-actions">
      {error && <p role="alert">{error}</p>}
      <button className="desk-primary" type="submit" disabled={busy || (photosOnly && !image && !texture && !removeTexture && crop === (fabric?.crop ?? defaultCrop))}>{busy ? 'Saving…' : photosOnly ? 'Save photos' : published ? 'Publish fabric' : 'Save draft'}</button>
      {fabric && !photosOnly && <div className="desk-actions">
        <button className="danger" type="button" disabled={busy} aria-haspopup="dialog" onClick={onDelete}><Trash2 size={16} />Delete fabric</button>
        {fabric.published && <a href={productPath(id)} target="_blank" rel="noopener noreferrer">View fabric <ArrowUpRight size={16} /></a>}
      </div>}
    </div>
  </form>;
}

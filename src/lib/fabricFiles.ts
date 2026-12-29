import type { RemoteProduct } from './catalogue';
import { supabase } from './supabase';

export type DeleteTarget = 'fabric' | 'main' | 'texture';

export async function cleanup(paths: (string | null | undefined)[]) {
  const files = [...new Set(paths.filter((path): path is string => !!path))];
  if (!files.length) return '';
  const { data, error } = await supabase!.storage.from('product-images').remove(files);
  return error || data?.length !== files.length
    ? ' Some old photos may still be in Storage. Check the product-images bucket.' : '';
}

// Update the catalogue before removing any files, and reject edits based on stale data.
export async function deleteFromCatalogue(fabric: RemoteProduct & {updated_at: string}, target: DeleteTarget) {
  const table = supabase!.from('products');
  const request = target === 'fabric' ? table.delete() : table.update(target === 'main'
    ? { image_path: '', published: false, featured: null }
    : { texture_path: null });
  const { data, error } = await request.eq('id', fabric.id).eq('updated_at', fabric.updated_at)
    .select('id').maybeSingle();
  if (error || !data) throw new Error(error?.message || 'This fabric changed. Refresh the catalogue and try again.');
  const paths = target === 'fabric' ? [fabric.image_path, fabric.texture_path] :
    fabric.image_path === fabric.texture_path ? [] : [target === 'main' ? fabric.image_path : fabric.texture_path];
  const result = target === 'fabric' ? 'Fabric deleted.' : target === 'main'
    ? 'Photo deleted. Fabric saved as a draft.' : 'Texture deleted.';
  return result + await cleanup(paths);
}

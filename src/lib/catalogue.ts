import demoProducts from '../data/products.json';
import type { Product } from './textile';
import { supabase } from './supabase';

export type RemoteProduct = {
  id: string;
  name: string;
  category: string;
  price: number;
  description: string;
  image_path: string;
  texture_path: string | null;
  crop: Product['crop'] | null;
  tone: string | null;
  featured: number | null;
  published: boolean;
};

export function publicProductImage(path: string) {
  if (!path) return '/images/photo-needed.svg';
  if (!supabase) return path;
  return supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl;
}

export async function loadPublishedProducts(): Promise<Product[] | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('products')
    .select('id,name,category,price,description,image_path,texture_path,crop,tone,featured,published')
    .eq('published', true)
    .order('featured', { ascending: true, nullsFirst: false })
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return (data as RemoteProduct[]).map(toProduct);
}

export function toProduct(product: RemoteProduct): Product {
  return {
    id: product.id,
    name: product.name,
    category: product.category,
    price: product.price,
    description: product.description,
    image: publicProductImage(product.image_path),
    texture: product.texture_path ? publicProductImage(product.texture_path) : undefined,
    crop: product.crop || undefined,
    tone: product.tone && CSS.supports('color', product.tone) ? product.tone : '#c9a15a',
    featured: product.featured ?? undefined,
  };
}

export { demoProducts };

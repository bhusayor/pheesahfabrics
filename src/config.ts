export const shop = {
  name: 'Pheesah Fabrics',
  whatsappNumber: import.meta.env.VITE_WHATSAPP_NUMBER || '2347066979130',
  // Keep the local preview useful without allowing demo imagery to leak into
  // a production deployment when its Supabase environment is misconfigured.
  demo: import.meta.env.DEV,
};

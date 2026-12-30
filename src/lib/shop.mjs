export const money = (value) =>
  new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: 0,
  }).format(value);

export const wholeYards = (value) => Math.min(999, Math.max(1, Math.floor(Number(value) || 1)));

export function cleanSelection(value, products) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value)
      .filter(
        ([id, qty]) =>
          products.some((product) => product.id === id) &&
          typeof qty === 'number' &&
          Number.isFinite(qty) &&
          qty > 0,
      )
      .map(([id, qty]) => [id, wholeYards(qty)]),
  );
}

export function selectionTotal(selection, products) {
  return products.reduce((total, product) => total + product.price * (selection[product.id] || 0), 0);
}

const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;

export function fabricReference(id) {
  return uuid.test(id) ? id.slice(0, 8) : id;
}

export function productPath({ id, name, category }) {
  const reference = fabricReference(id).toLowerCase();
  // Keep existing catalogue codes (e.g. TS-01). CMS uploads use UUIDs.
  if (!uuid.test(id) && !/^[a-z0-9]+$/i.test(id)) {
    return '/fabric/' + encodeURIComponent(reference) + '/';
  }
  const label = [category, name].filter(Boolean).join('-').normalize('NFKD')
    .replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')
    .slice(0, 64).replace(/^-|-$/g, '');
  return '/fabric/' + (label ? label + '-' : '') + reference + '/';
}

export function findFabric(products, slug) {
  if (!slug) return;
  const key = slug.toLowerCase();
  const exact = products.find(p => p.id.toLowerCase() === key);
  if (exact) return exact;
  // Renames leave the final reference intact. Never guess between matches.
  const matches = products.filter(p => {
    const ref = fabricReference(p.id).toLowerCase();
    return !ref.includes('-') && (key === ref || key.endsWith('-' + ref));
  });
  if (matches.length === 1) return matches[0];
  const canonical = matches.filter(p => productPath(p) === '/fabric/' + key + '/');
  if (canonical.length === 1) return canonical[0];
}

export function enquiryMessage(
  selection,
  products,
  note = '',
  demo = true,
  origin = globalThis.location?.origin,
) {
  const chosen = products.filter((product) => selection[product.id]);
  if (!chosen.length) return '';
  const lines = chosen.map((product) => {
    const { id, name, price } = product;
    const yards = selection[id];
    const link = origin ? '\n' + new URL(productPath(product), origin).href : '';
    const reference = id.length <= 12 || !link ? ' (' + id + ')' : '';
    return name + reference + ' — ' + yards + (yards === 1 ? ' yard' : ' yards') +
      ' · ' + money(price * yards) + link;
  });
  return [
    'Hello Pheesah! Can I order ' + (chosen.length === 1 ? 'this fabric?' : 'these fabrics?'),
    ...lines,
    ...(chosen.length > 1 ? ['Total ' + money(selectionTotal(selection, products))] : []),
    ...(note.trim() ? [note.trim()] : []),
    'Please confirm availability and delivery costs. Thank you!',
  ].join('\n\n');
}

export function whatsappLink(phone, message) {
  const digits = phone.replace(/[^0-9]/g, '');
  if (!/^[1-9][0-9]{7,14}$/.test(digits) || !message) return null;
  return 'https://wa.me/' + digits + '?text=' + encodeURIComponent(message);
}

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

export function productPath(id) {
  return '/fabric/' + encodeURIComponent(id.toLowerCase()) + '/';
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
  const lines = chosen.map(({ id, name, price }) => {
    const yards = selection[id];
    const link = origin ? '\n' + new URL(productPath(id), origin).href : '';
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

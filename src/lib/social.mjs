import { money, productPath } from './shop.mjs';

const escape = value => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
  .replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export function socialPage(html, origin, product) {
  const url = origin + (product ? productPath(product) : '/');
  const title = product
    ? product.name + ' · ' + product.category + ' · ' + money(product.price) + ' per yard | Pheesah Fabrics'
    : 'Pheesah Fabrics — Senator fabrics & lace';
  const description = product
    ? (money(product.price) + ' per yard. ' + (product.description?.trim() || 'Choose your yardage and order on WhatsApp.')).slice(0, 200)
    : 'Explore Senator fabrics and lace by the yard. Preview each fabric on a mannequin and order on WhatsApp.';
  const image = product?.image || '/images/pheesah-share.jpg';
  const alt = product ? product.name + ' · ' + product.category : 'Pheesah Fabrics in gold on black fabric and champagne lace';
  const tags = {
    title, description, url, type: 'website', site_name: 'Pheesah Fabrics',
    image: origin + image, 'image:type': 'image/jpeg', 'image:alt': alt,
    ...(!product || product.image.startsWith('/share/') ? {'image:width':'1200','image:height':'630'} : {}),
  };
  const meta = [
    '<title>' + escape(title) + '</title>',
    '<link rel="canonical" href="' + escape(url) + '">',
    '<meta name="description" content="' + escape(description) + '">',
    ...Object.entries(tags).map(([key,value]) =>
      '<meta property="og:' + key + '" content="' + escape(value) + '">'),
    '<meta name="twitter:card" content="summary_large_image">',
    ...['title','description','image','image:alt'].map(key =>
      '<meta name="twitter:' + key + '" content="' + escape(tags[key]) + '">'),
  ];
  return html.replace(/<!-- social -->[\s\S]*?<!-- end social -->/,
    () => ['<!-- social -->', ...meta, '<!-- end social -->'].join('\n    '));
}

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanSelection,
  enquiryMessage,
  money,
  selectionTotal,
  whatsappLink,
  wholeYards,
} from '../src/lib/shop.mjs';

const products = [
  { id: 'PF-001', name: 'Indigo stories', price: 5500 },
  { id: 'PF-002', name: 'Golden hour', price: 4500 },
];

test('yard quantities remain positive whole numbers', () => {
  assert.equal(wholeYards(3.5), 3);
  assert.equal(wholeYards(-2), 1);
  assert.equal(wholeYards(''), 1);
  assert.equal(wholeYards('invalid'), 1);
  assert.equal(wholeYards(10000), 999);
});

test('stored selections discard unknown, invalid and malformed values', () => {
  assert.deepEqual(cleanSelection({ 'PF-001': 3.5, 'PF-002': -1, unknown: 2 }, products), {
    'PF-001': 3,
  });
  assert.deepEqual(cleanSelection([], products), {});
  assert.deepEqual(cleanSelection({ 'PF-001': '5', 'PF-002': Infinity }, products), {});
  assert.deepEqual(cleanSelection(null, products), {});
});

test('totals account for every selected yard', () => {
  assert.equal(selectionTotal({ 'PF-001': 3, 'PF-002': 2 }, products), 25500);
  assert.equal(selectionTotal({}, products), 0);
});

test('enquiry includes references, quantities, accurate totals and a clean message', () => {
  const message = enquiryMessage(
    { 'PF-001': 3, 'PF-002': 2 },
    products,
    'Can you match this for a wedding?',
  );
  assert.match(message, /PF-001.*3 yards/);
  assert.match(message, /PF-002.*2 yards/);
  assert.ok(message.includes(money(25500)));
  assert.doesNotMatch(message, /DEMO ENQUIRY/);
  assert.match(message, /Can you match this for a wedding\?/);
  assert.match(message, /confirm availability and delivery/);
  assert.equal(enquiryMessage({}, products), '');
});

test('a single yard shows its amount only once and includes a shareable link', () => {
  const text = enquiryMessage({ 'PF-001': 1 }, products, '', false, 'https://example.org');
  assert.equal(text.split(money(5500)).length, 2);
  assert.match(text, /1 yard ·/);
  assert.match(text, /example.org\/fabric\/pf-001\//);
  assert.doesNotMatch(text, /total|×|=/i);
});

test('WhatsApp link uses the intended recipient and safely encodes a message', () => {
  const message = 'Indigo & gold\n3 yards?';
  const url = new URL(whatsappLink('+234 706 697 9130', message));
  assert.equal(url.hostname, 'wa.me');
  assert.equal(url.pathname, '/2347066979130');
  assert.equal(url.searchParams.get('text'), message);
  assert.equal(whatsappLink('', message), null);
  assert.equal(whatsappLink('2347066979130', ''), null);
});
test('every fabric has its own absolute link even in a combined enquiry', () => {
  const message = enquiryMessage(
    { 'PF-001': 2, 'PF-002': 1 },
    products,
    '',
    false,
    'https://example.org',
  );
  assert.ok(message.includes('https://example.org/fabric/pf-001/'));
  assert.ok(message.includes('https://example.org/fabric/pf-002/'));
  assert.ok(!message.includes('DEMO'));
});

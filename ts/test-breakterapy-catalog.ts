import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { validateCatalog, type BreakterapyCatalog } from './breakterapy/catalog.ts';

const valid: BreakterapyCatalog = {
  version: 1,
  products: [
    {
      id: 'reset-kit',
      title: 'Reset Kit',
      description: 'A small ritual for taking a real break.',
      variants: [{ sku: 'reset-kit-black-m', size: 'M', priceCents: 2800, currency: 'USD', available: true }],
      entitlement: 'breakterapy_member',
    },
  ],
};

test('breakterapy catalog: valid catalog is accepted without commerce data', () => {
  const result = validateCatalog(valid);
  assert.deepEqual(result, { kind: 'valid', catalog: valid });
  assert.equal(JSON.stringify(result).includes('secret'), false);
});

test('breakterapy catalog: invalid product data refuses by rule and path', () => {
  const result = validateCatalog({
    ...valid,
    products: [{ ...valid.products[0]!, id: 'Bad ID', variants: [{ ...valid.products[0]!.variants[0]!, sku: 'same', priceCents: 0, size: '' }] }],
  });
  assert.deepEqual(result, { kind: 'refusal', rule: 'catalog_product_id', path: 'products[0].id' });
});

test('breakterapy catalog: duplicate SKUs and unavailable variants are refused', () => {
  const result = validateCatalog({
    ...valid,
    products: [
      valid.products[0]!,
      { ...valid.products[0]!, id: 'travel-kit', variants: [{ ...valid.products[0]!.variants[0]!, available: false }] },
    ],
  });
  assert.deepEqual(result, { kind: 'refusal', rule: 'catalog_duplicate_sku', path: 'products[1].variants[0].sku' });
});

test('breakterapy catalog: size, price, and availability are boundary-validated', () => {
  const variant = valid.products[0]!.variants[0]!;
  assert.deepEqual(validateCatalog({ ...valid, products: [{ ...valid.products[0]!, variants: [{ ...variant, size: 'XXL' }] }] }), {
    kind: 'refusal', rule: 'catalog_variant_size', path: 'products[0].variants[0].size',
  });
  assert.deepEqual(validateCatalog({ ...valid, products: [{ ...valid.products[0]!, variants: [{ ...variant, priceCents: 0 }] }] }), {
    kind: 'refusal', rule: 'catalog_price', path: 'products[0].variants[0].priceCents',
  });
  assert.deepEqual(validateCatalog({ ...valid, products: [{ ...valid.products[0]!, variants: [{ ...variant, available: 'yes' }] }] }), {
    kind: 'refusal', rule: 'catalog_availability', path: 'products[0].variants[0].available',
  });
});

export const BREAKTERAPY_SIZES = ['XS', 'S', 'M', 'L', 'XL'] as const;
export type BreakterapySize = (typeof BREAKTERAPY_SIZES)[number];

export interface BreakterapyVariant {
  readonly sku: string;
  readonly size: BreakterapySize;
  readonly priceCents: number;
  readonly currency: 'USD';
  readonly available: boolean;
}

export interface BreakterapyProduct {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly variants: readonly BreakterapyVariant[];
  readonly entitlement?: string;
}

export interface BreakterapyCatalog {
  readonly version: 1;
  readonly products: readonly BreakterapyProduct[];
}

export type CatalogValidation =
  | { readonly kind: 'valid'; readonly catalog: BreakterapyCatalog }
  | { readonly kind: 'refusal'; readonly rule: string; readonly path: string };

function refusal(rule: string, path: string): CatalogValidation {
  return { kind: 'refusal', rule, path };
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function validateCatalog(input: unknown): CatalogValidation {
  if (!record(input) || input.version !== 1 || !Array.isArray(input.products)) return refusal('catalog_shape', 'catalog');
  const catalog = input as unknown as BreakterapyCatalog;
  if (catalog.version !== 1) return refusal('catalog_version', 'version');
  const ids = new Set<string>();
  const skus = new Set<string>();
  for (const [productIndex, product] of catalog.products.entries()) {
    const productPath = `products[${productIndex}]`;
    if (!record(product) || typeof product.id !== 'string') return refusal('catalog_product_id', `${productPath}.id`);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(product.id)) return refusal('catalog_product_id', `${productPath}.id`);
    if (ids.has(product.id)) return refusal('catalog_duplicate_product_id', `${productPath}.id`);
    ids.add(product.id);
    if (typeof product.title !== 'string' || product.title.trim() === '') return refusal('catalog_product_title', `${productPath}.title`);
    if (!Array.isArray(product.variants)) return refusal('catalog_variants_required', `${productPath}.variants`);
    if (product.variants.length === 0) return refusal('catalog_variants_required', `${productPath}.variants`);
    for (const [variantIndex, variant] of product.variants.entries()) {
      const path = `${productPath}.variants[${variantIndex}]`;
      if (!record(variant) || typeof variant.sku !== 'string') return refusal('catalog_sku', `${path}.sku`);
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(variant.sku)) return refusal('catalog_sku', `${path}.sku`);
      if (skus.has(variant.sku)) return refusal('catalog_duplicate_sku', `${path}.sku`);
      skus.add(variant.sku);
      if (typeof variant.size !== 'string' || !BREAKTERAPY_SIZES.includes(variant.size as BreakterapySize)) return refusal('catalog_variant_size', `${path}.size`);
      if (typeof variant.priceCents !== 'number' || !Number.isInteger(variant.priceCents) || variant.priceCents <= 0) return refusal('catalog_price', `${path}.priceCents`);
      if (variant.currency !== 'USD') return refusal('catalog_currency', `${path}.currency`);
      if (typeof variant.available !== 'boolean') return refusal('catalog_availability', `${path}.available`);
    }
  }
  return { kind: 'valid', catalog };
}

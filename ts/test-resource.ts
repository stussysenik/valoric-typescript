import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { localResourceAdapter, type ResourceSchema } from './resource.ts';

function storage(): Pick<Storage, 'getItem' | 'setItem'> {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

const schema: ResourceSchema = { version: 1, fields: { name: 'string', count: 'number' } };

test('resource snapshot survives through the local adapter and queries offline', () => {
  const backing = storage();
  const first = localResourceAdapter(backing, 'inventory', schema);
  first.write({ schemaVersion: 1, rows: [{ name: 'tokens', count: 3 }] });

  const reopened = localResourceAdapter(backing, 'inventory', schema);
  assert.deepEqual(reopened.read().rows, [{ name: 'tokens', count: 3 }]);
  assert.deepEqual(reopened.query('name', 'tokens'), [{ name: 'tokens', count: 3 }]);
});

test('resource adapter refuses a mismatched schema version or field type', () => {
  const adapter = localResourceAdapter(storage(), 'inventory', schema);
  assert.throws(() => adapter.write({ schemaVersion: 2, rows: [] }), /resource_snapshot_version_or_shape/);
  assert.throws(() => adapter.write({ schemaVersion: 1, rows: [{ name: 'tokens', count: '3' }] }), /resource_field_type:count/);
});

test('resource adapter refuses missing required fields', () => {
  const adapter = localResourceAdapter(storage(), 'inventory', schema);
  assert.throws(() => adapter.write({ schemaVersion: 1, rows: [{ name: 'tokens' }] }), /resource_field_type:count/);
});

test('resource adapter refuses non-finite numbers before JSON can coerce them to null', () => {
  const adapter = localResourceAdapter(storage(), 'inventory', schema);
  assert.throws(() => adapter.write({ schemaVersion: 1, rows: [{ name: 'tokens', count: Number.NaN }] }), /resource_field_type:count/);
  assert.throws(() => adapter.write({ schemaVersion: 1, rows: [{ name: 'tokens', count: Number.POSITIVE_INFINITY }] }), /resource_field_type:count/);
});

test('resource adapter names malformed persisted JSON', () => {
  const backing = storage();
  backing.setItem('valoric:resource:inventory', '{');
  const adapter = localResourceAdapter(backing, 'inventory', schema);
  assert.throws(() => adapter.read(), /resource_snapshot_json/);
});

test('resource adapter permits explicit null cells and queries them', () => {
  const adapter = localResourceAdapter(storage(), 'inventory', schema);
  adapter.write({ schemaVersion: 1, rows: [{ name: null, count: null }] });
  assert.deepEqual(adapter.query('name', null), [{ name: null, count: null }]);
});

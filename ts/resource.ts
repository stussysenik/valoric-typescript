export type ResourceValue = string | number | boolean | null;
export type ResourceFieldType = 'string' | 'number' | 'boolean';

export interface ResourceSchema {
  readonly version: number;
  readonly fields: Readonly<Record<string, ResourceFieldType>>;
}

export interface ResourceSnapshot {
  readonly schemaVersion: number;
  readonly rows: readonly Readonly<Record<string, ResourceValue>>[];
}

export interface ResourceAdapter {
  readonly schema: ResourceSchema;
  read(): ResourceSnapshot;
  write(snapshot: ResourceSnapshot): void;
  query(field: string, value: ResourceValue): readonly Readonly<Record<string, ResourceValue>>[];
}

const prefix = 'valoric:resource:';

export function localResourceAdapter(
  storage: Pick<Storage, 'getItem' | 'setItem'>,
  resourceId: string,
  schema: ResourceSchema,
): ResourceAdapter {
  const key = `${prefix}${resourceId}`;
  let snapshot = emptySnapshot(schema);
  const read = (): ResourceSnapshot => {
    const raw = storage.getItem(key);
    if (raw === null || raw === '') return snapshot;
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new Error('resource_snapshot_json');
    }
    snapshot = parseSnapshot(parsed, schema);
    return snapshot;
  };
  return {
    schema,
    read,
    write: (next) => {
      const valid = parseSnapshot(next, schema);
      snapshot = valid;
      storage.setItem(key, JSON.stringify(valid));
    },
    query: (field, value) => read().rows.filter((row) => row[field] === value),
  };
}

function emptySnapshot(schema: ResourceSchema): ResourceSnapshot {
  return { schemaVersion: schema.version, rows: [] };
}

function parseSnapshot(value: unknown, schema: ResourceSchema): ResourceSnapshot {
  if (!isRecord(value) || value['schemaVersion'] !== schema.version || !Array.isArray(value['rows'])) {
    throw new Error('resource_snapshot_version_or_shape');
  }
  const rows = value['rows'].map((row) => parseRow(row, schema));
  return { schemaVersion: schema.version, rows };
}

function parseRow(value: unknown, schema: ResourceSchema): Readonly<Record<string, ResourceValue>> {
  if (!isRecord(value)) throw new Error('resource_row_shape');
  const row: Record<string, ResourceValue> = {};
  for (const [field, type] of Object.entries(schema.fields)) {
    const cell = value[field];
    if (!isResourceValue(cell, type)) throw new Error(`resource_field_type:${field}`);
    row[field] = cell;
  }
  return row;
}

function isResourceValue(value: unknown, type: ResourceFieldType): value is ResourceValue {
  return value === null || (typeof value === type && (type !== 'number' || Number.isFinite(value)));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

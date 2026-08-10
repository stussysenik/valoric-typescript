//! Canonical refusal rules the IR projection pipeline (`toApp`) can emit. A
//! showcase brief's `refusals` set MUST draw from here — `validateBrief` refuses
//! any rule name not in this list (`brief_unknown_refusal`), so a generation
//! can never silently apply a refusal the pipeline does not implement.

export const REFUSAL_RULES: readonly string[] = [
  'projection_unsupported',
  'projection_unknown_kind',
  'projection:malformed_path',
  'projection:missing_node',
  'projection:kids_mismatch',
  'projection:id_charset',
  'projection:id_collision',
  'projection:cell_type',
  'projection:edge_target',
  'projection:unknown_code',
  'projection:haxe_failure',
  'projection:haxe_refusal',
] as const;

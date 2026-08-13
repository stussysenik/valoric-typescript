//! The feedback loop — the only thing that mutates, and it mutates atomically.
//! Intent → kernel Effect → (success: new state | refusal: inline error) → notify
//! → surface re-renders. One render function of one immutable state, so the face
//! can never drift from the kernel. Robotics-grade: every action gets a
//! deterministic, visible response, and a refusal is data, not an exception.

import { Effect } from "effect";
import type { Op, State } from "./types.ts";
import { Kernel, KernelRefusal } from "./kernel.ts";

/** Editable leaf fields and their integer bounds — the inspector's contract. */
export interface FieldBounds {
  readonly min: number;
  readonly max: number;
}
export const FIELD_BOUNDS: Readonly<Record<string, FieldBounds>> = {
  x: { min: -10000, max: 10000 },
  y: { min: -10000, max: 10000 },
  w: { min: 1, max: 10000 },
  h: { min: 1, max: 10000 },
  at: { min: 0, max: 100000 },
  duration: { min: 1, max: 100000 },
  curve: { min: 0, max: 3 },
  start: { min: -100000, max: 100000 },
  end: { min: -100000, max: 100000 },
};

export type Status = "booting" | "ready" | "error";

export interface AppState {
  readonly status: Status;
  readonly bootError: string | null;
  readonly doc: State;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly branch: ReadonlyArray<readonly [string, string, string]>;
  readonly head: string | null;
  /** The last refusal, shown inline — `null` when the last action succeeded. */
  readonly error: string | null;
  readonly selected: { readonly path: string; readonly field: string } | null;
  readonly fieldValue: string;
}

const emptyDoc = (): State => ({});

const initial = (status: Status, bootError: string | null = null): AppState => ({
  status,
  bootError,
  doc: emptyDoc(),
  canUndo: false,
  canRedo: false,
  branch: [],
  head: null,
  error: null,
  selected: null,
  fieldValue: "",
});

type Listener = (state: AppState) => void;

/** A structured (non-leaf) node owns children and refuses leaf edits. */
function isStructured(doc: State, path: string): boolean {
  for (const other of Object.keys(doc)) {
    if (other.startsWith(`${path}/`)) return true;
  }
  return false;
}

/** Build the one-set op a field edit commits — the same shape commitField uses. */
function buildFieldOp(
  doc: State,
  path: string,
  field: string,
  value: number,
): { op: Op } | { refusal: string } {
  const live = doc[path]?.[field] ?? null;
  if (live === value) return { refusal: "no-change" };
  const op: Op = {
    id: "",
    name: "edit:field",
    fwd: { [path]: { [field]: value } },
    inv: { [path]: { [field]: live } },
    from: 0,
    to: 0,
  };
  return { op };
}

export class Store {
  private state: AppState = initial("booting");
  private readonly listeners = new Set<Listener>();
  constructor(private readonly kernel: Kernel) {}

  /** Subscribe to state changes; returns an unsubscribe fn. The surface uses it. */
  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    fn(this.state);
    return () => this.listeners.delete(fn);
  }

  getState(): AppState {
    return this.state;
  }

  /** Boot the kernel and publish the first ready state (or an error state). */
  boot(): Effect.Effect<void, never> {
    const { kernel } = this;
    const setState = this.setState.bind(this);
    const headOf = this.headOf.bind(this);
    return Effect.gen(function* () {
      const doc = yield* Effect.tryPromise({
        try: () => Promise.resolve(kernel.state()),
        catch: () => new KernelRefusal({ rule: "boot", path: "" }),
      });
      setState({
        status: "ready",
        bootError: null,
        doc,
        selected: null,
        fieldValue: "",
        canUndo: kernel.canUndo(),
        canRedo: kernel.canRedo(),
        branch: kernel.branch(),
        head: headOf(kernel.branch()),
        error: null,
      });
    }).pipe(
      Effect.catchAll((err) =>
        Effect.sync(() => {
          setState(initial("error", err instanceof Error ? err.message : String(err)));
        }),
      ),
    );
  }

  /** Select a leaf field and seed the describe input with its live value. */
  selectField(path: string, field: string): void {
    const doc = this.state.doc;
    if (isStructured(doc, path)) {
      return this.setState({ ...this.state, error: `${path}: structured node — not editable`, selected: null });
    }
    const live = doc[path]?.[field];
    this.setState({
      ...this.state,
      selected: { path, field },
      fieldValue: live === undefined ? "" : String(live),
      error: null,
    });
  }

  /** Parse + bounds-check + commit a field edit. The core feedback action. */
  setField(path: string, field: string, raw: string): Effect.Effect<void, never> {
    const doc = this.state.doc;
    if (isStructured(doc, path)) {
      return Effect.sync(() =>
        this.setState({ ...this.state, error: `${path}: structured node — not editable` }),
      );
    }
    const bounds = FIELD_BOUNDS[field];
    if (!bounds) {
      return Effect.sync(() => this.setState({ ...this.state, error: `field "${field}" is not editable` }));
    }
    const value = Number(raw);
    if (!Number.isFinite(value)) {
      return Effect.sync(() => this.setState({ ...this.state, error: `"${raw}" is not an integer` }));
    }
    const rounded = Math.round(value);
    if (rounded < bounds.min || rounded > bounds.max) {
      return Effect.sync(() =>
        this.setState({ ...this.state, error: `${field} ${rounded} out of [${bounds.min}, ${bounds.max}]` }),
      );
    }
    const built = buildFieldOp(doc, path, field, rounded);
    if ("refusal" in built) {
      return Effect.sync(() => this.setState({ ...this.state, error: null })); // no-change is silent
    }
    const { kernel } = this;
    const setState = this.setState.bind(this);
    const pushKernelState = this.pushKernelState.bind(this);
    return Effect.gen(function* () {
      yield* kernel.commit("edit:field", built.op);
      pushKernelState();
    }).pipe(
      Effect.catchAll((err) =>
        Effect.sync(() =>
          setState({ ...this.state, error: err instanceof Error ? err.message : String(err) }),
        ),
      ),
    );
  }

  undo(): Effect.Effect<void, never> {
    const { kernel } = this;
    const setState = this.setState.bind(this);
    const pushKernelState = this.pushKernelState.bind(this);
    return Effect.gen(function* () {
      yield* kernel.undo();
      pushKernelState();
    }).pipe(
      Effect.catchAll((err) =>
        Effect.sync(() => setState({ ...this.state, error: err instanceof Error ? err.message : String(err) })),
      ),
    );
  }

  redo(): Effect.Effect<void, never> {
    const { kernel } = this;
    const setState = this.setState.bind(this);
    const pushKernelState = this.pushKernelState.bind(this);
    return Effect.gen(function* () {
      yield* kernel.redo();
      pushKernelState();
    }).pipe(
      Effect.catchAll((err) =>
        Effect.sync(() => setState({ ...this.state, error: err instanceof Error ? err.message : String(err) })),
      ),
    );
  }

  /** Jump the head to a prior version (read-only time travel). */
  jump(versionId: string): void {
    const doc = this.kernel.stateAt(versionId);
    this.setState({ ...this.state, doc, head: versionId, error: null });
  }

  clearError(): void {
    if (this.state.error) this.setState({ ...this.state, error: null });
  }

  setFieldValue(v: string): void {
    this.setState({ ...this.state, fieldValue: v });
  }

  private pushKernelState(): void {
    this.setState({
      ...this.statusFields(),
      error: null,
    });
  }

  /** The kernel-derived half of the state — factored so pushKernelState and boot
   *  stay in sync without duplicating the kernel read. */
  private statusFields(): AppState {
    return {
      status: "ready",
      bootError: null,
      doc: this.kernel.state(),
      canUndo: this.kernel.canUndo(),
      canRedo: this.kernel.canRedo(),
      branch: this.kernel.branch(),
      head: this.headOf(this.kernel.branch()),
      error: null,
      selected: this.state.selected,
      fieldValue: this.state.fieldValue,
    };
  }

  private headOf(
    branch: ReadonlyArray<readonly [string, string, string]>,
  ): string | null {
    return branch.length ? branch[branch.length - 1]![0] : null;
  }

  private setState(next: AppState): void {
    this.state = next;
    for (const fn of this.listeners) fn(next);
  }
}

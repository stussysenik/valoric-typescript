//! The feedback loop — the only thing that mutates, and it mutates atomically.
//! Intent → kernel Effect → (success: new state | refusal: inline error) → notify
//! → surface re-renders. One render function of one immutable state, so the face
//! can never drift from the kernel. Robotics-grade: every action gets a
//! deterministic, visible response, and a refusal is data, not an exception.

import { Effect } from "effect";
import type { Op, State } from "./types.ts";
import { Kernel, KernelRefusal } from "./kernel.ts";
import { type Diff, diffStates } from "./diff.ts";
import { getSessionId } from "./session.ts";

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

export type ViewName = "canvas" | "tree" | "history" | "chat" | "settings" | "projects";

export type ChatStatus = "idle" | "sending" | "error" | "config";

export interface ChatMessage {
  readonly id: string;
  readonly role: "user" | "golem" | "system";
  readonly content: string;
  readonly timestamp: number;
  readonly proposal?: Diff;
  readonly aiProject?: AiProject;
}

export interface AiProject {
  readonly name: string;
  readonly description?: string;
  readonly nodes: ReadonlyArray<AiNode>;
}

export type AiNode =
  | { readonly id: string; readonly kind: "text"; readonly content: string }
  | { readonly id: string; readonly kind: "button"; readonly label: string }
  | { readonly id: string; readonly kind: "input"; readonly placeholder: string }
  | { readonly id: string; readonly kind: "img"; readonly src: string; readonly alt: string }
  | { readonly id: string; readonly kind: "stack"; readonly children: ReadonlyArray<AiNode> }
  | { readonly id: string; readonly kind: "grid"; readonly cols: number; readonly children: ReadonlyArray<AiNode> };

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
  /** The current proposed diff, or null when no proposal is active. */
  readonly proposal: Diff | null;
  /** The active view in the main content area. */
  readonly activeView: ViewName;
  /** Chat message history. */
  readonly chatMessages: ReadonlyArray<ChatMessage>;
  /** Current chat input value. */
  readonly chatInput: string;
  /** Chat connection/sending status. */
  readonly chatStatus: ChatStatus;
  /** Projects loaded from the backend for the current session. */
  readonly loadedProjects: ReadonlyArray<{ readonly id: string; readonly name: string; readonly data: unknown; readonly updatedAt: number }>;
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
  proposal: null,
  activeView: "canvas",
  chatMessages: [],
  chatInput: "",
  chatStatus: "idle",
  loadedProjects: [],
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

/** Convert a diff to an op that can be committed to the kernel. */
function diffToOp(diff: Diff): Op {
  const fwd: Record<string, Record<string, number | null>> = {};
  const inv: Record<string, Record<string, number | null>> = {};

  for (const nodeDiff of diff.added) {
    const fwdEntry: Record<string, number | null> = {};
    const invEntry: Record<string, number | null> = {};
    fwd[nodeDiff.path] = fwdEntry;
    inv[nodeDiff.path] = invEntry;
    for (const field of nodeDiff.fields) {
      fwdEntry[field.field] = field.to;
      invEntry[field.field] = null;
    }
  }

  for (const nodeDiff of diff.removed) {
    const fwdEntry: Record<string, number | null> = {};
    const invEntry: Record<string, number | null> = {};
    fwd[nodeDiff.path] = fwdEntry;
    inv[nodeDiff.path] = invEntry;
    for (const field of nodeDiff.fields) {
      fwdEntry[field.field] = null;
      invEntry[field.field] = field.from;
    }
  }

  for (const nodeDiff of diff.changed) {
    const fwdEntry: Record<string, number | null> = {};
    const invEntry: Record<string, number | null> = {};
    fwd[nodeDiff.path] = fwdEntry;
    inv[nodeDiff.path] = invEntry;
    for (const field of nodeDiff.fields) {
      fwdEntry[field.field] = field.to;
      invEntry[field.field] = field.from;
    }
  }

  return { id: "", name: "golem:proposal", fwd, inv, from: 0, to: 0 };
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
        proposal: null,
        activeView: "canvas",
        chatMessages: [],
        chatInput: "",
        chatStatus: "idle",
        loadedProjects: [],
      });
    }).pipe(
      Effect.catchAll((err) =>
        Effect.sync(() => {
          setState(initial("error", err instanceof Error ? err.message : String(err)));
        }),
      ),
    );
  }

  setActiveView(view: ViewName): void {
    this.setState({ ...this.state, activeView: view });
  }

  setChatInput(value: string): void {
    this.setState({ ...this.state, chatInput: value });
  }

  /** Send the current chat input to the AI backend. */
  sendChatMessage(): Effect.Effect<void, never> {
    const content = this.state.chatInput.trim();
    if (!content) return Effect.sync(() => {});

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content,
      timestamp: Date.now(),
    };

    const messages: ChatMessage[] = [...this.state.chatMessages, userMessage];

    this.setState({
      ...this.state,
      chatMessages: messages,
      chatInput: "",
      chatStatus: "sending",
    });

    const setState = this.setState.bind(this);

    // Build history for the backend
    const history = messages.slice(0, -1).map((m) => ({
      role: m.role === "golem" ? "assistant" : m.role,
      content: m.content,
    }));

    return Effect.tryPromise({
      try: () =>
        fetch("http://127.0.0.1:3001/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Session-Id": getSessionId() },
          body: JSON.stringify({
            message: content,
            history,
          }),
        }).then(async (r: Response) => {
          if (!r.ok) {
            const text = await r.text().catch(() => "");
            throw new Error(`AI backend HTTP ${r.status}: ${text.slice(0, 200)}`);
          }
          return r.json();
        }),
      catch: (err) => new Error(String(err)),
    }).pipe(
      Effect.map((response: unknown) => {
        const raw =
          (response as { content?: string })?.content ?? "No response";

        // Try to parse the AI's JSON response as a project structure
        const aiProject: AiProject | undefined = (() => {
          try {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === "object" && "nodes" in parsed) {
              return parsed as AiProject;
            }
          } catch {
            // Not JSON - treat as plain text
          }
          return undefined;
        })();

        const golemMessage: ChatMessage = {
          id: crypto.randomUUID(),
          role: "golem",
          content: raw,
          timestamp: Date.now(),
          ...(aiProject !== undefined ? { aiProject } : {}),
        };

        setState({
          ...this.applyChatUpdate([...messages, golemMessage], "idle"),
          chatStatus: "idle",
        });
      }),
      Effect.catchAll((err) => {
        const errorMessage: ChatMessage = {
          id: crypto.randomUUID(),
          role: "system",
          content: `⚠ ${err.message}`,
          timestamp: Date.now(),
        };
        return Effect.sync(() => {
          setState({
            ...this.applyChatUpdate([...messages, errorMessage], "error"),
            chatStatus: "error",
          });
        });
      }),
    );
  }

  /** Accept a chat proposal — applies the diff to the kernel. */
  acceptChatProposal(messageId: string): Effect.Effect<void, never> {
    const msg = this.state.chatMessages.find((m) => m.id === messageId);
    if (!msg?.proposal) return Effect.sync(() => {});
    const op = diffToOp(msg.proposal);
    const { kernel } = this;
    const pushKernelState = this.pushKernelState.bind(this);
    return Effect.gen(function* () {
      yield* kernel.commit("golem:proposal", op);
      pushKernelState();
    }).pipe(
      Effect.catchAll((err) =>
        Effect.sync(() =>
          this.setState({
            ...this.state,
            error: err instanceof Error ? err.message : String(err),
          }),
        ),
      ),
    );
  }

  private applyChatUpdate(messages: ChatMessage[], status: ChatStatus): AppState {
    return { ...this.state, chatMessages: messages, chatStatus: status };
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

  /** Propose a new state. Computes the diff between current and proposed. */
  proposeState(proposed: State): void {
    const diff = diffStates(this.state.doc, proposed);
    this.setState({ ...this.state, proposal: diff, error: null });
  }

  /** Accept the current proposal — applies the diff as a single op. */
  acceptProposal(): Effect.Effect<void, never> {
    const diff = this.state.proposal;
    if (!diff) return Effect.sync(() => {});
    const op = diffToOp(diff);
    const { kernel } = this;
    const setState = this.setState.bind(this);
    const pushKernelState = this.pushKernelState.bind(this);
    return Effect.gen(function* () {
      yield* kernel.commit("golem:proposal", op);
      pushKernelState();
    }).pipe(
      Effect.catchAll((err) =>
        Effect.sync(() =>
          setState({ ...this.state, error: err instanceof Error ? err.message : String(err), proposal: null }),
        ),
      ),
    );
  }

  /** Reject the current proposal — clears it without applying. */
  rejectProposal(): void {
    this.setState({ ...this.state, proposal: null, error: null });
  }

  clearError(): void {
    if (this.state.error) this.setState({ ...this.state, error: null });
  }

  setFieldValue(v: string): void {
    this.setState({ ...this.state, fieldValue: v });
  }

  /** Save a project to the backend. */
  saveProject(project: { id?: string; name: string; data: unknown }): Effect.Effect<string, Error> {
    const setState = this.setState.bind(this);
    return Effect.tryPromise({
      try: () =>
        fetch("http://127.0.0.1:3001/api/projects", {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Session-Id": getSessionId() },
          body: JSON.stringify(project),
        }).then(async (r: Response) => {
          if (!r.ok) {
            const text = await r.text().catch(() => "");
            throw new Error(`save failed HTTP ${r.status}: ${text.slice(0, 200)}`);
          }
          return r.json();
        }),
      catch: (err) => new Error(String(err)),
    }).pipe(
      Effect.map((response: unknown) => {
        const { id } = response as { id: string };
        return id;
      }),
    );
  }

  /** Load projects from the backend. */
  loadProjects(): Effect.Effect<void, never> {
    const setState = this.setState.bind(this);
    return Effect.tryPromise({
      try: () =>
        fetch("http://127.0.0.1:3001/api/projects", {
          headers: { "X-Session-Id": getSessionId() },
        }).then(async (r: Response) => {
          if (!r.ok) throw new Error(`load failed HTTP ${r.status}`);
          return r.json();
        }),
      catch: (err) => new Error(String(err)),
    }).pipe(
      Effect.map((response: unknown) => {
        const { projects } = response as { projects: Array<{ id: string; name: string; data: unknown; updatedAt: number }> };
        setState({ ...this.state, loadedProjects: projects });
      }),
      Effect.catchAll((err) =>
        Effect.sync(() => setState({ ...this.state, error: err instanceof Error ? err.message : String(err) })),
      ),
    );
  }

  /** Delete a project from the backend. */
  deleteProject(id: string): Effect.Effect<void, never> {
    const setState = this.setState.bind(this);
    return Effect.tryPromise({
      try: () =>
        fetch(`http://127.0.0.1:3001/api/projects/${id}`, {
          method: "DELETE",
          headers: { "X-Session-Id": getSessionId() },
        }).then(async (r: Response) => {
          if (!r.ok) throw new Error(`delete failed HTTP ${r.status}`);
          return r.json();
        }),
      catch: (err) => new Error(String(err)),
    }).pipe(
      Effect.map(() => {
        setState({ ...this.state, loadedProjects: this.state.loadedProjects.filter((p) => p.id !== id) });
      }),
      Effect.catchAll((err) =>
        Effect.sync(() => setState({ ...this.state, error: err instanceof Error ? err.message : String(err) })),
      ),
    );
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
      proposal: null,
      activeView: this.state.activeView,
      chatMessages: this.state.chatMessages,
      chatInput: this.state.chatInput,
      chatStatus: this.state.chatStatus,
      loadedProjects: this.state.loadedProjects,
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

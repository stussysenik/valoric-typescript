//! The shell's named view states (design-system 4.1/4.2, lane 01's DS4
//! slice). A view state is transient UI intention — hover, selected,
//! dragging, pressed, disabled — and it lives in `view_state`, never in a
//! document field. The shell's ephemeral variables (`selection`,
//! `connectSource`, `isDraggingPlayhead`, `gesture`) are instances of these
//! states; the log never sees a view-state name (test-view-state.ts greps
//! every append/journalOp line), and folded rendering is a pure read of the
//! document, needing no view state at all.

/** The one closed set. A new interaction state is a decision, never an
 * addition to a caller's ad-hoc boolean. */
export const VIEW_STATES = ['hover', 'selected', 'dragging', 'pressed', 'disabled'] as const;

export type ViewState = (typeof VIEW_STATES)[number];

/** True iff the word is one of the named view states. */
export function isViewState(word: string): boolean {
  return (VIEW_STATES as readonly string[]).includes(word);
}

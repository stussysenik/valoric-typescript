//! Responsive layout decisions for the treatment workbench.
//!
//! Pure seam: a viewport width in CSS px maps to a layout decision. No DOM,
//! no state ownership. The shell paints the chosen layout during render();
//! this module only decides which one. The three breakpoints mirror the frame
//! tokens (phone 375 / tablet 834 / desktop 1440) and the spec's named widths
//! (320 / 768 / 1440).

export type LayoutRule = 'stacked' | 'side-by-side';

export interface ResponsiveLayout {
  /** Viewport width the decision was computed for (CSS px). */
  width: number;
  /** Named layout rule — the only two valid states (positive space). */
  rule: LayoutRule;
  /** The inspector is reachable (never clips silently). */
  inspectorReachable: boolean;
  /** The primary document action is reachable. */
  actionReachable: boolean;
}

/** Narrow breakpoint: below this the inspector stacks below the board. */
export const NARROW_BP = 768;

/**
 * Decide the workbench layout for a viewport width.
 *
 * Below {@link NARROW_BP} the inspector uses the named `stacked` rule
 * (below the board, per spec); at or above it, `side-by-side`. Both the
 * inspector and the primary action are always reachable — clipping silently
 * is not a representable outcome.
 */
export function responsiveLayout(width: number): ResponsiveLayout {
  const rule: LayoutRule = width < NARROW_BP ? 'stacked' : 'side-by-side';
  return {
    width,
    rule,
    inspectorReachable: true,
    actionReachable: true,
  };
}

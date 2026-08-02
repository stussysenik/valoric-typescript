import type { State } from './binding.ts';
import { renderScene, type Scene } from './render.ts';

/**
 * The one mutable cell: a core engine handle. Structural on purpose — the node
 * leg (tests) and the web leg (the served surface) both satisfy it, so this shell
 * never imports a build artifact.
 */
export interface CoreHandle {
  state(): State;
}

/**
 * Canvas View Shell.
 * Holds exactly one mutable cell: the reference to the core engine handle.
 */
export class CanvasView {
  private coreHandle: CoreHandle;

  constructor(coreHandle: CoreHandle) {
    this.coreHandle = coreHandle;
  }

  /**
   * Reads state from the core engine handle and renders a pure scene projection.
   */
  public render(): Scene {
    const state: State = this.coreHandle.state();
    return renderScene(state);
  }

  /**
   * Replaces the core handle without carrying over any local document state.
   */
  public setCoreHandle(newCoreHandle: CoreHandle): void {
    this.coreHandle = newCoreHandle;
  }
}

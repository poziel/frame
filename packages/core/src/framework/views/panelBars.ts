import {computed, shallowReactive} from 'vue';
import {PanelBar} from './panelBar';
import type {PanelBarState} from './panelBar';
import {
  assertPanelIdentity,
  type PanelBarDefinition,
  type PanelRegistration,
  type PanelBarSource,
} from './panelTypes';

/** Owns the independently configurable selectors of one panel. */
export class PanelBars {

  /** Registered selector instances keyed by local identity. */
  private readonly entries = shallowReactive(new Map<string, PanelBar>());

  /** One panel content controller shared by every selector. */
  private readonly source: PanelBarSource;

  /** Whether registration is still permitted. */
  private disposed = false;

  /** Deferred presentation for selectors registered after layout restoration. */
  private readonly restored = new Map<string, PanelBarState>();

  /** Ordered readonly projection of selector registrations. */
  readonly items = computed(() => Object.freeze([...this.entries.values()]));

  /** Connects selectors to their single content controller. */
  constructor(source: PanelBarSource) {
    this.source = source;
  }

  /** Registers a selector, rejecting duplicate IDs before changing anything. */
  register(definition: PanelBarDefinition): PanelRegistration<PanelBar> {
    assertPanelIdentity(definition.id);
    if (this.disposed || this.entries.has(definition.id))
      throw new Error('Panel bar is disposed or already registered');
    for (const key of ['allowSizeChange', 'allowDisplayChange'] as const)
      if (definition[key] !== undefined && typeof definition[key] !== 'boolean')
        throw new Error(`Invalid panel bar ${key}`);
    if (
      definition.edge !== undefined &&
      !['top', 'bottom', 'left', 'right'].includes(definition.edge)
    )
      throw new Error('Invalid bar edge');
    if (
      definition.display !== undefined &&
      !['icons', 'text', 'both'].includes(definition.display)
    )
      throw new Error('Invalid bar display');
    if (
      definition.size !== undefined &&
      !['default', 'compact'].includes(definition.size)
    )
      throw new Error('Invalid bar size');
    const controller = new PanelBar(definition, this.source);
    const state = this.restored.get(controller.id);
    if (state) controller.restoreState(state);
    this.entries.set(controller.id, controller);
    const remove = () => {
      if (this.entries.get(controller.id) !== controller) return;
      this.entries.delete(controller.id);
      controller.dispose();
    };
    return Object.assign(remove, {controller});
  }

  /** Reads a selector without taking ownership of it. */
  get(id: string): PanelBar | undefined {
    return this.entries.get(id);
  }

  /** Forgets selector overrides for a removed/transferred view registration. */
  forget(id: string): void {
    this.entries.forEach((bar) => bar.forget(id));
  }

  /** Applies validated preferences and retains missing selector identities. */
  restoreState(states: readonly PanelBarState[]): void {
    if (this.disposed) return;
    this.restored.clear();
    for (const state of states) {
      this.restored.set(state.id, structuredClone(state));
      this.entries.get(state.id)?.restoreState(state);
    }
  }

  /** Removes selectors; their panel's items remain caller-owned registrations. */
  dispose(): void {
    this.disposed = true;
    this.entries.forEach((bar) => bar.dispose());
    this.entries.clear();
    this.restored.clear();
  }
}

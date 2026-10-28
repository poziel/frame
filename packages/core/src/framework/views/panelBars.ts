import {computed, shallowReactive} from 'vue';
import {PanelSelector} from './panelSelector';
import {
  assertPanelIdentity,
  type PanelBarDefinition,
  type PanelRegistration,
  type PanelSelectorSource,
} from './panelTypes';

/** Owns the independently configurable selectors of one panel. */
export class PanelBars {

  /** Registered selector instances keyed by local identity. */
  private readonly entries = shallowReactive(new Map<string, PanelSelector>());

  /** One panel content controller shared by every selector. */
  private readonly source: PanelSelectorSource;

  /** Whether registration is still permitted. */
  private disposed = false;

  /** Ordered readonly projection of selector registrations. */
  readonly items = computed(() => Object.freeze([...this.entries.values()]));

  /** Connects selectors to their single content controller. */
  constructor(source: PanelSelectorSource) {
    this.source = source;
  }

  /** Registers a selector, rejecting duplicate IDs before changing anything. */
  register(definition: PanelBarDefinition): PanelRegistration<PanelSelector> {
    assertPanelIdentity(definition.id);
    if (this.disposed || this.entries.has(definition.id))
      throw new Error('Panel bar is disposed or already registered');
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
    const controller = new PanelSelector(definition, this.source);
    this.entries.set(controller.id, controller);
    const remove = () => {
      if (this.entries.get(controller.id) !== controller) return;
      this.entries.delete(controller.id);
      controller.dispose();
    };
    return Object.assign(remove, {controller});
  }

  /** Reads a selector without taking ownership of it. */
  get(id: string): PanelSelector | undefined {
    return this.entries.get(id);
  }

  /** Forgets selector overrides for a removed/transferred view registration. */
  forget(id: string): void {
    this.entries.forEach((bar) => bar.forget(id));
  }

  /** Removes selectors; their panel's views remain caller-owned registrations. */
  dispose(): void {
    this.disposed = true;
    this.entries.forEach((bar) => bar.dispose());
    this.entries.clear();
  }
}

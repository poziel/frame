import {computed, shallowReactive, type ComputedRef} from 'vue';
import type {PlacementLayout} from '../layout/placementLayout';
import type {SurfaceDefinition, SurfaceState} from './surfaceState';

/** Callable exact-registration cleanup with the registered controller attached. */
export type SurfaceRegistration<T> = (() => void) & {readonly controller: T};

/** Owns one kind of retained shell contribution with exact cleanup semantics. */
export class SurfaceRegistry<
  D extends SurfaceDefinition,
  C extends SurfaceState,
> {

  /** Current registrations, isolated to this owning shell. */
  private readonly entries = shallowReactive(new Map<string, C>());

  /** Exact resource cleanup for each current registration. */
  private readonly removers = new Map<string, () => void>();

  /** Shared geometry authority; content registries never duplicate its tree. */
  private readonly placement: PlacementLayout;

  /** Constructs the focused content controller for each registration. */
  private readonly create: (definition: D) => C;

  /** Prevents registration after owner disposal. */
  private disposed = false;

  /** Immutable reactive registration order. */
  readonly items: ComputedRef<readonly C[]>;

  /** Connects one contribution kind to the shared placement owner. */
  constructor(placement: PlacementLayout, create: (definition: D) => C) {
    this.placement = placement;
    this.create = create;
    this.items = computed(() => Object.freeze([...this.entries.values()]));
  }

  /** Resolves current identity without creating content. */
  get(id: string): C | undefined {
    return this.entries.get(id);
  }

  /** Registers content atomically; stale disposers cannot remove replacements. */
  register(definition: D): SurfaceRegistration<C> {
    if (this.disposed) throw new Error('Shell surfaces are disposed');
    if (this.entries.has(definition.id))
      throw new Error(`Duplicate surface: ${definition.id}`);
    const controller = this.create(definition);
    const detach = this.placement.registerSurface(controller.ref, {
      allows: (action) => controller.permissions[action] !== false,
      visible: () => controller.visible.value,
      available: () => controller.available.value,
    });
    try {
      if (definition.placement) {
        const result = this.placement.place(
          controller.ref,
          definition.placement
        );
        if (!result.ok) throw new Error(result.reason);
      }
    } catch (error) {
      detach();
      controller.dispose();
      throw error;
    }
    this.entries.set(controller.id, controller);
    const remove = () => {
      if (this.entries.get(controller.id) !== controller) return;
      this.entries.delete(controller.id);
      this.removers.delete(controller.id);
      detach();
      controller.dispose();
    };
    this.removers.set(controller.id, remove);
    return Object.assign(remove, {controller});
  }

  /** Releases only resources owned by this registry. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    [...this.removers.values()].forEach((remove) => remove());
  }
}

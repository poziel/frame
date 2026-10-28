import {
  computed,
  effectScope,
  shallowReactive,
  watch,
  type ComputedRef,
} from 'vue';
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

  /** Detached ownership keeps feature observers independent of registering views. */
  private readonly scope = effectScope(true);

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
    const stops = this.scope.run(() => [
      watch(
        controller.available,
        (available) => {
          if (!available) controller.hide();
          this.placement.invalidate();
        },
        {flush: 'sync'}
      ),
      watch(controller.visible, () => this.placement.invalidate(), {
        flush: 'sync',
      }),
    ])!;
    try {
      if (definition.placement) {
        const result = this.placement.initialize(
          controller.ref,
          definition.placement
        );
        if (!result.ok) throw new Error(result.reason);
      }
      if (this.disposed || this.entries.has(controller.id))
        throw new Error('Surface registration changed during initialization');
    } catch (error) {
      detach();
      stops.forEach((stop) => stop());
      controller.dispose();
      throw error;
    }
    const remove = () => {
      if (this.entries.get(controller.id) !== controller) return;
      this.entries.delete(controller.id);
      this.removers.delete(controller.id);
      detach();
      stops.forEach((stop) => stop());
      controller.dispose();
    };
    this.removers.set(controller.id, remove);
    this.entries.set(controller.id, controller);
    if (this.disposed || this.entries.get(controller.id) !== controller) {
      remove();
      throw new Error('Surface registration ended during publication');
    }
    return Object.assign(remove, {controller});
  }

  /** Releases only resources owned by this registry. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    [...this.removers.values()].forEach((remove) => remove());
    this.scope.stop();
  }
}

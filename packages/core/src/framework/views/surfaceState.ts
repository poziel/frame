import {computed, shallowReactive, type ComputedRef} from 'vue';
import type {PlacementLayout} from '../layout/placementLayout';
import type {LayoutSurfaceRef} from '../layout/layoutTree';
import type {LayoutAction} from '../layout/placementTypes';

/** Host registration shared by independently placed shell contributions. */
export interface SurfaceDefinition {

  /** Stable host identity within this surface kind. */
  id: string;

  /** Accessible contribution name. */
  label: string;

  /** Initial placement; omission leaves content parked. */
  placement?: Parameters<PlacementLayout['place']>[1];

  /** Initial feature availability, independent of visibility preference. */
  available?: boolean;

  /** Initial visibility preference, retained while unavailable. */
  visible?: boolean;

  /** User interaction grants; host controller calls bypass these grants. */
  permissions?: Readonly<Partial<Record<LayoutAction, boolean>>>;
}

/** Owns lifecycle and presentation without storing shell geometry. */
export class SurfaceState {

  /** Stable typed registration reference. */
  readonly ref: LayoutSurfaceRef;

  /** Effective availability including registration lifetime. */
  readonly available: ComputedRef<boolean>;

  /** Effective presentation; hidden content remains registered. */
  readonly visible: ComputedRef<boolean>;

  /** Placement authority shared by every shell contribution. */
  protected readonly placement: PlacementLayout;

  /** Retained presentation preferences. */
  private readonly state: {
    label: string;
    available: boolean;
    visible: boolean;
    disposed: boolean;
  };

  /** User policy retained independently of trusted host operations. */
  readonly permissions: NonNullable<SurfaceDefinition['permissions']>;

  /** Creates retained presentation state; registration is attached separately. */
  constructor(
    kind: LayoutSurfaceRef['kind'],
    definition: SurfaceDefinition,
    placement: PlacementLayout
  ) {
    if (!definition.id?.trim() || typeof definition.label !== 'string')
      throw new Error('Shell surfaces require an ID and label');
    this.ref = Object.freeze({kind, id: definition.id});
    this.placement = placement;
    this.permissions = Object.freeze({...definition.permissions});
    this.state = shallowReactive({
      label: definition.label,
      available: definition.available !== false,
      visible: definition.visible !== false,
      disposed: false,
    });
    this.available = computed(
      () => !this.state.disposed && this.state.available
    );
    this.visible = computed(() => this.available.value && this.state.visible);
  }

  /** Host identity shared by registration and rendering. */
  get id(): string {
    return this.ref.id;
  }

  /** Current accessible label. */
  get label(): string {
    return this.state.label;
  }

  /** Checks whether this exact controller can still accept mutations. */
  protected get disposed(): boolean {
    return this.state.disposed;
  }

  /** Opens presentation without creating content or changing availability. */
  show(): boolean {
    return this.setVisible(true);
  }

  /** Hides presentation while retaining its placement and content. */
  hide(): boolean {
    return this.setVisible(false);
  }

  /** Changes the retained preference, even while unavailable. */
  setVisible(value: boolean): boolean {
    if (this.disposed) return false;
    this.state.visible = value;
    return true;
  }

  /** Restores feature availability without changing visibility preference. */
  enable(): boolean {
    return this.setAvailable(true);
  }

  /** Temporarily removes effective presentation and interaction. */
  disable(): boolean {
    return this.setAvailable(false);
  }

  /** Changes availability independently of retained presentation. */
  setAvailable(value: boolean): boolean {
    if (this.disposed) return false;
    this.state.available = value;
    return true;
  }

  /** Reads current user grants without restricting trusted host construction. */
  can(action: LayoutAction): boolean {
    return (
      this.available.value &&
      this.permissions[action] !== false &&
      this.placement.can(action, this.placement.nodeFor(this.ref))
    );
  }

  /** Updates presentation metadata without replacing controller identity. */
  protected updateState(
    definition: Partial<
      Pick<SurfaceDefinition, 'label' | 'available' | 'visible'>
    >
  ): boolean {
    if (this.disposed) return false;
    if (definition.label !== undefined) this.state.label = definition.label;
    if (definition.available !== undefined)
      this.state.available = definition.available;
    if (definition.visible !== undefined)
      this.state.visible = definition.visible;
    return true;
  }

  /** Returns plain presentation preferences; placement is exported by layout. */
  snapshot(): {id: string; visible: boolean; available: boolean} {
    return {
      id: this.id,
      visible: this.state.visible,
      available: this.state.available,
    };
  }

  /** Stops presentation mutations; caller-owned components are never disposed. */
  dispose(): void {
    this.state.disposed = true;
  }
}

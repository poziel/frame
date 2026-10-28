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

  /** Initial presentation; an unavailable contribution always starts closed. */
  visible?: boolean;

  /** User interaction grants; host controller calls bypass these grants. */
  permissions?: Readonly<Partial<Record<LayoutAction, boolean>>>;
}

/** Owns lifecycle and presentation without storing shell geometry. */
export class SurfaceState {

  /** Stable typed registration reference. */
  readonly ref: LayoutSurfaceRef;

  /** Stable feature key used by root feature and command services. */
  readonly featureId: string;

  /** Effective availability including registration lifetime. */
  readonly available: ComputedRef<boolean>;

  /** Effective presentation; hidden content remains registered. */
  readonly visible: ComputedRef<boolean>;

  /** Placement authority shared by every shell contribution. */
  protected readonly placement: PlacementLayout;

  /** Host feature availability, separate from the controller's local gate. */
  private readonly sourceAvailable: (ref: LayoutSurfaceRef) => boolean;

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
    placement: PlacementLayout,
    available: (ref: LayoutSurfaceRef) => boolean = () => true
  ) {
    if (!definition.id?.trim() || typeof definition.label !== 'string')
      throw new Error('Shell surfaces require an ID and label');
    this.ref = Object.freeze({kind, id: definition.id});
    this.featureId = `frame.${kind}.${encodeURIComponent(definition.id)}`;
    this.placement = placement;
    this.sourceAvailable = available;
    this.permissions = Object.freeze({...definition.permissions});
    this.state = shallowReactive({
      label: definition.label,
      available: definition.available !== false,
      visible:
        definition.visible !== false &&
        definition.available !== false &&
        available(this.ref),
      disposed: false,
    });
    this.available = computed(
      () =>
        !this.state.disposed &&
        this.state.available &&
        this.sourceAvailable(this.ref)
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

  /** Reveals only available content; hiding always retains intended placement. */
  setVisible(value: boolean): boolean {
    if (
      this.disposed ||
      typeof value !== 'boolean' ||
      (value && !this.available.value)
    )
      return false;
    this.state.visible = value;
    return true;
  }

  /** Restores local feature availability without reopening presentation. */
  enable(): boolean {
    return this.setAvailable(true);
  }

  /** Temporarily removes effective presentation and interaction. */
  disable(): boolean {
    return this.setAvailable(false);
  }

  /** Disabling closes presentation; enabling requires an explicit subsequent show. */
  setAvailable(value: boolean): boolean {
    if (this.disposed || typeof value !== 'boolean') return false;
    this.state.available = value;
    if (!value) this.state.visible = false;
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
    if (
      this.disposed ||
      (definition.label !== undefined &&
        typeof definition.label !== 'string') ||
      (definition.available !== undefined &&
        typeof definition.available !== 'boolean') ||
      (definition.visible !== undefined &&
        typeof definition.visible !== 'boolean')
    )
      return false;
    const nextAvailable =
      (definition.available ?? this.state.available) &&
      this.sourceAvailable(this.ref);
    if (definition.visible === true && !nextAvailable) return false;
    if (definition.label !== undefined) this.state.label = definition.label;
    if (definition.available !== undefined)
      this.state.available = definition.available;
    if (definition.visible !== undefined)
      this.state.visible = definition.visible;
    if (!nextAvailable) this.state.visible = false;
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

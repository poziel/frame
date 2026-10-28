import {markRaw, shallowReactive, type Component} from 'vue';
import type {PlacementLayout} from '../layout/placementLayout';
import type {LayoutSurfaceRef} from '../layout/layoutTree';
import {SurfaceState, type SurfaceDefinition} from './surfaceState';

/** Arbitrary content registration, independent of panels and view selection. */
export interface DockSurfaceDefinition extends SurfaceDefinition {

  /** Stable component retained through placement and presentation changes. */
  component: Component;

  /** Host-owned input values passed to the retained component. */
  props?: Readonly<Record<string, unknown>>;
}

/** Retains arbitrary Vue content while the shared layout owns its location. */
export class DockSurface extends SurfaceState {

  /** Shallow content record preserves component and host input identity. */
  private readonly content: {
    component: Component;
    props: Readonly<Record<string, unknown>>;
  };

  /** Takes ownership of registration metadata without mounting content. */
  constructor(
    definition: DockSurfaceDefinition,
    placement: PlacementLayout,
    available?: (ref: LayoutSurfaceRef) => boolean
  ) {
    super('dock', definition, placement, available);
    if (!definition.component) throw new Error('Docks require a component');
    this.content = shallowReactive({
      component: markRaw(definition.component),
      props: definition.props ?? Object.freeze({}),
    });
  }

  /** Original content identity used by the retained content host. */
  get component(): Component {
    return this.content.component;
  }

  /** Current host component inputs. */
  get props(): Readonly<Record<string, unknown>> {
    return this.content.props;
  }

  /** Updates metadata and inputs without replacing the registered component. */
  update(
    definition: Partial<
      Omit<
        DockSurfaceDefinition,
        'id' | 'component' | 'permissions' | 'placement'
      >
    >
  ): boolean {
    if (!this.updateState(definition)) return false;
    if (definition.props !== undefined) this.content.props = definition.props;
    return true;
  }
}

import type {PlacementLayout} from '../layout/placementLayout';
import type {LayoutSurfaceRef} from '../layout/layoutTree';
import {SurfaceRegistry} from './surfaceRegistry';
import {DockSurface, type DockSurfaceDefinition} from './surfaceDock';
import {
  NavigationBarSurface,
  type NavigationBarSurfaceDefinition,
} from './navigationBarsSurface';
import type {NavigationServices} from './navigationItems';

export type {DockSurfaceDefinition} from './surfaceDock';
export type {NavigationBarSurfaceDefinition} from './navigationBarsSurface';
export type {SurfaceRegistration} from './surfaceRegistry';

/** Coordinates arbitrary docks and independent action bars for one Frame. */
export class ShellSurfaces {

  /** Arbitrary stable components; these do not own panel selections. */
  readonly docks: SurfaceRegistry<DockSurfaceDefinition, DockSurface>;

  /** Independent item trees; contributions never implicitly register views. */
  readonly navigationBars: SurfaceRegistry<
    NavigationBarSurfaceDefinition,
    NavigationBarSurface
  >;

  /** Connects content registries to one shared placement and navigation owner. */
  constructor(
    placement: PlacementLayout,
    services: NavigationServices = {navigate: () => {}, reportError: () => {}},
    available?: (ref: LayoutSurfaceRef) => boolean
  ) {
    this.docks = new SurfaceRegistry(
      placement,
      (definition) => new DockSurface(definition, placement, available)
    );
    this.navigationBars = new SurfaceRegistry(
      placement,
      (definition) =>
        new NavigationBarSurface(definition, placement, services, available)
    );
  }

  /** Releases registered content metadata without disposing caller resources. */
  dispose(): void {
    this.docks.dispose();
    this.navigationBars.dispose();
  }
}

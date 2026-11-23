import type {PlacementLayout} from '../layout/placementLayout';
import type {LayoutSurfaceRef} from '../layout/layoutTree';
import {SurfaceRegistry} from './surfaceRegistry';
import {DockSurface, type DockSurfaceDefinition} from './surfaceDock';
import {MenuSurface, type MenuSurfaceDefinition} from './menuSurface';
import type {MenuServices} from './menuItems';

export type {DockSurfaceDefinition} from './surfaceDock';
export type {MenuSurfaceDefinition} from './menuSurface';
export type {SurfaceRegistration} from './surfaceRegistry';

/** Coordinates arbitrary docks and independent menus for one Frame. */
export class ShellSurfaces {

  /** Arbitrary stable components; these do not own panel selections. */
  readonly docks: SurfaceRegistry<DockSurfaceDefinition, DockSurface>;

  /** Independent item trees; contributions never implicitly register views. */
  readonly menus: SurfaceRegistry<MenuSurfaceDefinition, MenuSurface>;

  /** @deprecated Use menus; both names resolve to the same registry. */
  get navigationBars(): SurfaceRegistry<MenuSurfaceDefinition, MenuSurface> {
    return this.menus;
  }

  /** Connects content registries to one shared placement and navigation owner. */
  constructor(
    placement: PlacementLayout,
    services: MenuServices = {navigate: () => {}, reportError: () => {}},
    available?: (ref: LayoutSurfaceRef) => boolean
  ) {
    this.docks = new SurfaceRegistry(
      placement,
      (definition) => new DockSurface(definition, placement, available)
    );
    this.menus = new SurfaceRegistry(
      placement,
      (definition) =>
        new MenuSurface(definition, placement, services, available)
    );
  }

  /** Releases registered content metadata without disposing caller resources. */
  dispose(): void {
    this.docks.dispose();
    this.menus.dispose();
  }
}

import type {FrameMenuItem} from '../navigation/generalMenu';
import type {Frame} from '../../framework/frame';
import type {LayoutSurfaceRef} from '../../framework/layout/layoutTree';
import type {
  PlacementAnchor,
  PlacementBounds,
  PlacementEdge,
  PlacementOperation,
  PlacementResult,
} from '../../framework/layout/placementTypes';
import type {PlacementLayout} from '../../framework/layout/placementLayout';

/** One independently registered surface whose presentation can move. */
export interface LayoutMoveSource {

  /** Current rendered node identity, including floating and attached nodes. */
  id: string;

  /** Stable registry identity. */
  surface: LayoutSurfaceRef;

  /** Current shell-local bounds used when explicitly floating. */
  bounds: PlacementBounds;
}

/** A visible destination with its supported reserved and attachment identities. */
export interface LayoutMoveTarget {

  /** Stable menu identity. */
  id: string;

  /** Host-facing destination name. */
  label: string;

  /** Relative split destination, omitted for attachment-only anchors. */
  nodeId?: string;

  /** Typed dock attachment destination, omitted for docks. */
  anchor?: PlacementAnchor;
}

/** One opened menu captures immutable operations and their geometry revision. */
export interface LayoutMoveMenu {

  /** Source gate checked again when the user activates an entry. */
  sourceId: string;

  /** Existing Frame menu components render this hierarchy. */
  items: FrameMenuItem[];

  /** Only operations generated for this particular opening are executable. */
  operations: Map<string, PlacementOperation>;

  /** Panel lifecycle commands validate their live capability on activation. */
  presentations?: Map<string, () => boolean>;
}

/** Shared lifecycle choices for context menus and layout customization. */
export function addSurfacePresentation(
  frame: Frame,
  surface: LayoutSurfaceRef,
  menu: LayoutMoveMenu
): LayoutMoveMenu {
  const controller =
    surface.kind === 'panel'
      ? frame.panels.get(surface.id)
      : surface.kind === 'dock'
        ? frame.surfaces.docks.get(surface.id)
        : frame.surfaces.navigationBars.get(surface.id);
  if (!controller) return menu;
  menu.presentations = new Map();
  const action = (id: string, label: string, run: () => boolean) => {
    menu.items.push({id, label, disabled: !controller.available.value});
    menu.presentations!.set(id, () => {
      const current =
        surface.kind === 'panel'
          ? frame.panels.get(surface.id)
          : surface.kind === 'dock'
            ? frame.surfaces.docks.get(surface.id)
            : frame.surfaces.navigationBars.get(surface.id);
      return current === controller && run();
    });
  };
  const panel =
    surface.kind === 'panel' ? frame.panels.get(surface.id) : undefined;
  if (panel && (panel.maximized.value || panel.canMaximize.value))
    action(
      'panel:maximum',
      panel.maximized.value ? 'Restore panel' : 'Maximize panel',
      () => panel.toggleMaximized()
    );
  const hide =
    controller.permissions.hide !== false &&
    frame.placement.can('hide', menu.sourceId);
  const close =
    controller.permissions.close !== false &&
    frame.placement.can('close', menu.sourceId);
  const nextVisible = !controller.visible.value;
  if (hide || close)
    action(
      'surface:visibility',
      controller.visible.value
        ? surface.kind === 'panel'
          ? 'Close panel content'
          : 'Hide'
        : 'Open',
      () =>
        frame.requestPresentation(surface, nextVisible, hide ? 'hide' : 'close')
    );
  return menu;
}

/** Builds destination/direction menus using the actual placement validator. */
export function buildLayoutMoveMenu(
  placement: PlacementLayout,
  source: LayoutMoveSource,
  targets: readonly LayoutMoveTarget[]
): LayoutMoveMenu {
  const menu: LayoutMoveMenu = {
    sourceId: source.id,
    items: [],
    operations: new Map(),
  };
  if (!placement.canInteract('contextMenu', 'move', source.id)) return menu;
  const revision = placement.revision;
  /** Preview and execution share exactly the same revision-bound operation. */
  function action(label: string, operation: PlacementOperation): FrameMenuItem {
    const id = `layout-move:${menu.operations.size}`;
    const captured = {...operation, revision};
    menu.operations.set(id, captured);
    return {
      id,
      label,
      disabled: !placement.preview(captured, {source: 'user'}).ok,
    };
  }
  const directions = [
    {edge: 'left', side: 'before', label: 'Left'},
    {edge: 'top', side: 'above', label: 'Top'},
    {edge: 'right', side: 'after', label: 'Right'},
    {edge: 'bottom', side: 'below', label: 'Bottom'},
  ] as const;
  const isDock = source.surface.kind === 'dock';
  const destinations: FrameMenuItem[] = [];
  for (const target of targets) {
    if (target.nodeId === source.id) continue;
    if (
      target.anchor?.kind === 'titleBar' ||
      target.anchor?.kind === 'statusBar'
    ) {
      const title = target.anchor.kind === 'titleBar';
      const order =
        Math.max(
          -1,
          ...placement.attachments.value
            .filter((entry) => entry.target.kind === target.anchor!.kind)
            .map((entry) => entry.order)
        ) + 1;
      destinations.push(
        action(title ? 'Below title bar' : 'Above status bar', {
          kind: 'place',
          surface: source.surface,
          placement: {
            mode: 'attached',
            target: target.anchor,
            edge: title ? 'bottom' : 'top',
            placement: 'outside',
            order,
          },
        })
      );
      continue;
    }
    const children = directions.map(({edge, side, label}): FrameMenuItem => {
      const split: PlacementOperation = placement.nodeFor(source.surface)
        ? {
            kind: 'move',
            sourceId: source.id,
            targetId: target.nodeId ?? '',
            side,
          }
        : {
            kind: 'place',
            surface: source.surface,
            placement: {
              mode: 'reserved',
              target: {kind: 'node', id: target.nodeId ?? ''},
              side,
            },
          };
      if (!isDock) return action(label, split);
      const behaviors: FrameMenuItem[] = [
        action('Split beside a region', split),
      ];
      for (const behavior of [
        {mode: 'inside', label: 'Attach inside content'},
        {mode: 'outside', label: 'Attach outside content'},
        {mode: 'overlay', label: 'Bound overlay'},
      ] as const) {
        if (!target.anchor) {
          behaviors.push({
            id: `unsupported:${target.id}:${edge}:${behavior.mode}`,
            label: behavior.label,
            disabled: true,
          });
          continue;
        }
        const order =
          Math.max(
            -1,
            ...placement.attachments.value
              .filter(
                (entry) =>
                  JSON.stringify(entry.target) === JSON.stringify(target.anchor)
              )
              .map((entry) => entry.order)
          ) + 1;
        behaviors.push(
          action(behavior.label, {
            kind: 'place',
            surface: source.surface,
            placement: {
              mode: 'attached',
              target: target.anchor,
              edge: edge as PlacementEdge,
              placement: behavior.mode,
              order,
            },
          })
        );
      }
      return {id: `direction:${target.id}:${edge}`, label, children: behaviors};
    });
    if (!isDock && !target.nodeId) continue;
    destinations.push({
      id: `target:${target.id}`,
      label: target.label,
      children,
    });
  }
  menu.items.push({
    id: 'layout-move',
    label: `Move this ${isDock ? 'dock' : source.surface.kind === 'panel' ? 'panel' : 'nav bar'}`,
    children: destinations,
  });
  const floating = placement.floating.value.find(
    (entry) =>
      entry.surface.kind === source.surface.kind &&
      entry.surface.id === source.surface.id
  );
  if (floating)
    menu.items.push(
      action('Return to docked placement', {
        kind: 'place',
        surface: source.surface,
        placement: floating.returnPlacement ?? {edge: 'right'},
      })
    );
  else if (placement.can('float', source.id))
    menu.items.push(
      action('Float', {
        kind: 'place',
        surface: source.surface,
        placement: {
          mode: 'floating',
          bounds: source.bounds,
          returnPlacement: {
            mode: 'reserved',
            target: {kind: 'boundary'},
            side: 'after',
          },
        },
      })
    );
  return menu;
}

/** Executes only captured entries, rechecking method and structural policies. */
export function runLayoutMoveMenu(
  placement: PlacementLayout,
  menu: LayoutMoveMenu,
  id: string
): PlacementResult | undefined {
  const present = menu.presentations?.get(id);
  if (present)
    return present()
      ? {ok: true, revision: placement.revision}
      : {
          ok: false,
          code: 'permission-denied',
          reason: 'Panel presentation is unavailable',
        };
  const operation = menu.operations.get(id);
  if (!operation) return undefined;
  if (!placement.canInteract('contextMenu', 'move', menu.sourceId))
    return {
      ok: false,
      code: 'permission-denied',
      reason: 'Movement context menus are disabled',
    };
  return placement.request(operation);
}

import type {Frame} from '../../framework/frame';
import {layoutMenuPresentation} from './layoutMenuPresentation';
import type {
  LayoutNode,
  LayoutSurfaceRef,
} from '../../framework/layout/layoutTree';
import type {QuickMenuItem} from './quickPick';
import type {FrameMenuItem} from '../navigation/generalMenu';
import {
  addSurfacePresentation,
  buildLayoutMoveMenu,
  runLayoutMoveMenu,
  type LayoutMoveTarget,
} from './layoutMoveMenu';

/** Builds live, searchable-independent choices using the shell's own actions. */
export function layoutChoices(frame: Frame, showSearch = true): QuickMenuItem[] {
  const rows: QuickMenuItem[] = [];
  const action = (
    id: string,
    label: string,
    run: () => unknown,
    selected?: boolean,
    disabled = false
  ): QuickMenuItem => ({
    id,
    label,
    selected,
    disabled,
    run: () => {
      run();
    },
  });
  const group = (
    id: string,
    label: string,
    items: QuickMenuItem[]
  ): QuickMenuItem => ({id, label, items});
  const choices = <T extends string>(
    id: string,
    label: string,
    values: readonly (readonly [T, string])[],
    current: T,
    set: (value: T) => unknown,
    disabled = false
  ) =>
    group(
      id,
      label,
      values.map(([value, name]) =>
        action(
          `${id}:${value}`,
          name,
          () => set(value),
          current === value,
          disabled
        )
      )
    );
  const heading = (label: string) =>
    rows.push({id: `heading:${label}`, label, type: 'heading'});
  heading('Application');
  const shell = frame.shell;
  const web = shell.mode.value === 'web';
  if (shell.switchingAllowed.value) {
    const mode = choices(
      'shell-mode',
      'Shell type',
      [
        ['desktop', 'Desktop'],
        ['web', 'Web'],
      ],
      shell.mode.value,
      shell.setMode
    );
    for (const item of mode.items ?? []) {
      item.disabled = !shell.canSetMode(
        item.id === 'shell-mode:web' ? 'web' : 'desktop'
      );
    }
    rows.push(mode);
  }
  if (showSearch) {
    rows.push(
      action(
        'commandCenterVisible',
        'Command Center',
        () => frame.toolbar.toggle('commandCenter'),
        frame.toolbar.isVisible('commandCenter')
      )
    );
  }
  if (web) {
    const inHeader = shell.navigationPlacement.value === 'header';
    rows.push(
      action(
        'shellHeaderVisible',
        'Header',
        () => shell.setHeaderVisible(!shell.headerVisible.value),
        shell.headerVisible.value,
        inHeader
      ),
      choices(
        'shell-placement',
        'Navigation placement',
        [
          ['header', 'Header'],
          ['left', 'Left'],
          ['right', 'Right'],
        ],
        shell.navigationPlacement.value,
        (placement) => {
          if (placement === 'header') shell.setHeaderVisible(true);
          shell.setNavigationPlacement(placement);
        }
      ),
      inHeader
        ? choices(
            'shell-display',
            'Navigation display',
            [
              ['icons', 'Icons only'],
              ['text', 'Text only'],
              ['both', 'Icons and text'],
            ],
            shell.navigationDisplay.value,
            (display) => shell.setNavigationDisplay(display)
          )
        : action(
            'shellCollapsed',
            'Collapse navigation to icons',
            () =>
              shell.setNavigationCollapsed(!shell.navigationCollapsed.value),
            shell.navigationCollapsed.value
          )
    );
    if (!inHeader && shell.allowSubmenuCustomization) {
      rows.push(
        choices(
          'shell-submenu',
          'Navigation submenus',
          [
            ['popup', 'Popup'],
            ['inline', 'Inline'],
          ],
          shell.navigationSubmenu.value,
          (value) => shell.setNavigationSubmenu(value)
        ),
        choices(
          'shell-submenu-trigger',
          'Open navigation submenus on',
          [
            ['click', 'Click'],
            ['hover', 'Hover'],
          ],
          shell.navigationSubmenuTrigger.value,
          (value) => shell.setNavigationSubmenuTrigger(value)
        )
      );
    }
  }
  for (const [key, feature, label] of [
    ['menuBarVisible', 'menuBar', 'Menu bar'],
    ['statusBarVisible', 'statusBar', web ? 'Footer' : 'Status bar'],
    ['navigationVisible', 'navigation', 'Navigation history'],
    ['bannerVisible', 'banner', 'Workspace banner'],
  ] as const) {
    if (
      frame.features.isAvailable(feature) &&
      (feature !== 'menuBar' || frame.shell.mode.value === 'desktop') &&
      (feature !== 'banner' || frame.workspaceBanner.value)
    )
      rows.push(
        action(
          key,
          label,
          () => {
            frame.layout[key] = !frame.layout[key];
          },
          frame.layout[key]
        )
      );
  }
  rows.push(
    choices(
      'density',
      'Layout density',
      [
        ['default', 'Normal'],
        ['compact', 'Compact'],
        ['comfortable', 'Comfortable'],
      ],
      frame.layout.density,
      (value) => {
        frame.layout.density = value;
      }
    )
  );
  rows.push(
    action(
      'centered',
      'Center workspace',
      () => {
        frame.layout.centered = !frame.layout.centered;
      },
      frame.layout.centered
    )
  );
  const targets: LayoutMoveTarget[] = [];
  function visit(node: LayoutNode): void {
    if (node.kind === 'split') {
      node.children.forEach((track) => visit(track.node));
      return;
    }
    if (node.kind === 'workspace') {
      if (frame.features.isAvailable('workspace'))
        targets.push({
          id: node.id,
          nodeId: node.id,
          label: 'Workspace',
          anchor: {kind: 'workspace'},
        });
    } else if (node.kind === 'surface') {
      const surface = node.surface;
      const controller =
        surface.kind === 'panel'
          ? frame.panels.get(surface.id)
          : surface.kind === 'dock'
            ? frame.surfaces.docks.get(surface.id)
            : frame.surfaces.menus.get(surface.id);
      if (controller?.available.value)
        targets.push({
          id: node.id,
          nodeId: node.id,
          label: controller.label,
          anchor:
            surface.kind === 'dock'
              ? undefined
              : {kind: surface.kind, id: surface.id},
        });
    } else {
      targets.push({
        id: node.id,
        nodeId: node.id,
        label: `${node.panelId} · ${node.barId}`,
        anchor: {kind: 'panelBar', panelId: node.panelId, barId: node.barId},
      });
    }
  }
  visit(frame.placement.root.value);
  targets.push({id: 'title', label: 'Title bar', anchor: {kind: 'titleBar'}});
  if (frame.layout.statusBarVisible)
    targets.push({
      id: 'status',
      label: 'Status bar',
      anchor: {kind: 'statusBar'},
    });
  for (const panel of frame.panels.items.value)
    for (const bar of panel.bars.items.value)
      if (
        panel.available.value &&
        bar.available.value &&
        !targets.some(
          (target) =>
            target.anchor?.kind === 'panelBar' &&
            target.anchor.panelId === panel.id &&
            target.anchor.barId === bar.id
        )
      )
        targets.push({
          id: JSON.stringify([panel.id, bar.id]),
          label: `${panel.label} · ${bar.id}`,
          anchor: {kind: 'panelBar', panelId: panel.id, barId: bar.id},
        });
  function surfaceChoices(surface: LayoutSurfaceRef): QuickMenuItem[] {
    const id =
      frame.placement.nodeFor(surface) ??
      `parked:${surface.kind}:${surface.id}`;
    const floating = frame.placement.floating.value.find(
      (entry) =>
        entry.surface.kind === surface.kind && entry.surface.id === surface.id
    );
    const menu = addSurfacePresentation(
      frame,
      surface,
      buildLayoutMoveMenu(
        frame.placement,
        {
          id,
          surface,
          bounds: floating?.bounds ?? {x: 20, y: 20, width: 320, height: 240},
        },
        targets
      )
    );
    const prefix = JSON.stringify(surface);
    const convert = (items: readonly FrameMenuItem[]): QuickMenuItem[] =>
      items.map((item) =>
        item.type === 'separator'
          ? {id: `${prefix}:${item.id}`, label: '', type: 'separator'}
          : {
              id: `${prefix}:${item.id}`,
              label: item.label,
              disabled: item.disabled,
              selected: item.checked,
              items: item.children ? convert(item.children) : undefined,
              run: () => {
                const result = runLayoutMoveMenu(
                  frame.placement,
                  menu,
                  item.id
                );
                if (result && !result.ok)
                  frame.status.show(result.reason, {severity: 'warning'});
              },
            }
      );
    return convert(menu.items);
  }
  if (frame.panels.items.value.length) heading('Panels');
  for (const panel of frame.panels.items.value) {
    const items = surfaceChoices({kind: 'panel', id: panel.id});
    const canHide =
      panel.available.value &&
      panel.permissions.hide !== false &&
      frame.placement.can(
        'hide',
        frame.placement.nodeFor({kind: 'panel', id: panel.id})
      );
    items.push(
      group(
        `bars:${panel.id}`,
        'Panel bars',
        panel.bars.items.value.map((bar) =>
          group(`bar:${panel.id}:${bar.id}`, bar.id, [
            action(
              `bar:${panel.id}:${bar.id}:visible`,
              'Visible',
              () => bar.setVisible(!bar.visible.value),
              bar.visible.value,
              !canHide || !bar.available.value
            ),
            choices(
              `bar:${panel.id}:${bar.id}:edge`,
              'Position',
              [
                ['left', 'Left'],
                ['top', 'Top'],
                ['right', 'Right'],
                ['bottom', 'Bottom'],
              ],
              bar.edge.value,
              (value) => bar.setEdge(value),
              !panel.available.value
            ),
            choices(
              `bar:${panel.id}:${bar.id}:display`,
              'Display',
              [
                ['icons', 'Icons'],
                ['text', 'Text'],
                ['both', 'Icons and text'],
              ],
              bar.display.value,
              (value) => bar.requestDisplay(value),
              !bar.available.value || !bar.allowDisplayChange
            ),
            choices(
              `bar:${panel.id}:${bar.id}:size`,
              'Size',
              [
                ['default', 'Normal'],
                ['compact', 'Compact'],
              ],
              bar.size.value,
              (value) => bar.requestSize(value),
              !bar.available.value || !bar.allowSizeChange
            ),
          ])
        )
      )
    );
    rows.push({
      ...group(`panel:${panel.id}`, panel.label, items),
      disabled: !panel.available.value,
    });
  }
  if (frame.surfaces.docks.items.value.length) heading('Docks');
  for (const dock of frame.surfaces.docks.items.value)
    rows.push({
      ...group(`dock:${dock.id}`, dock.label, surfaceChoices(dock.ref)),
      disabled: !dock.available.value,
    });
  if (frame.surfaces.menus.items.value.length) heading('Menus');
  for (const bar of frame.surfaces.menus.items.value) {
    const prefix = `navigation:${bar.id}`;
    rows.push({
      ...group(prefix, bar.label, [
        ...surfaceChoices(bar.ref),
        choices(
          `${prefix}:display`,
          'Display',
          [
            ['icons', 'Icons'],
            ['text', 'Text'],
            ['both', 'Icons and text'],
          ],
          bar.display.value,
          (value) => bar.setDisplay(value)
        ),
        choices(
          `${prefix}:size`,
          'Size',
          [
            ['default', 'Normal'],
            ['compact', 'Compact'],
          ],
          bar.size.value,
          (value) => bar.setSize(value)
        ),
        choices(
          `${prefix}:orientation`,
          'Orientation',
          [
            ['auto', 'Follow placement'],
            ['horizontal', 'Horizontal'],
            ['vertical', 'Vertical'],
          ],
          bar.snapshot().orientation,
          (value) => bar.setOrientation(value)
        ),
        choices(
          `${prefix}:alignment`,
          'Alignment',
          [
            ['left', 'Left'],
            ['center', 'Center'],
            ['right', 'Right'],
          ],
          bar.justification.value,
          (value) => bar.setJustification(value)
        ),
        action(
          `${prefix}:collapse`,
          'Collapse to icons',
          () => bar.setCollapsed(!bar.collapsed.value),
          bar.collapsed.value,
          !bar.canCollapse.value
        ),
      ]),
      disabled: !bar.available.value,
    });
  }
  rows.push(
    {id: 'reset-divider', label: '', type: 'separator'},
    action('reset', 'Reset to host layout', () => frame.resetLayout())
  );
  return layoutMenuPresentation(frame, rows);
}

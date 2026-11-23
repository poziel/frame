import type {Frame} from '../../framework/frame';
import type {QuickMenuItem} from './quickPick';
import {UI_ZOOM_LEVELS} from '../../framework/layout/shellAppearance';

/** Presents captioned surface groups with nested presentation choices. */
export function layoutMenuPresentation(
  frame: Frame,
  source: readonly QuickMenuItem[]
): QuickMenuItem[] {
  const rows: QuickMenuItem[] = [];
  const icons: Record<string, string> = {
    menuBarVisible: 'layout-menubar',
    statusBarVisible: 'layout-statusbar',
    navigationVisible: 'arrow-both',
    bannerVisible: 'layout-panel',
    icons: 'layout-activitybar-left',
    text: 'list-flat',
    both: 'layout',
    default: 'layout',
    compact: 'layout',
    left: 'layout-sidebar-left',
    right: 'layout-sidebar-right',
    top: 'layout-panel',
    bottom: 'layout-panel',
    auto: 'layout',
    horizontal: 'split-horizontal',
    vertical: 'split-vertical',
    center: 'layout-centered',
  };
  function group(
    label: string,
    items: readonly QuickMenuItem[],
    icon = 'layout',
    disabled = false
  ): void {
    items.forEach((item, index) =>
      rows.push({
        ...item,
        icon:
          item.icon ??
          icons[item.id.substring(item.id.lastIndexOf(':') + 1)] ??
          icon,
        disabled: disabled || item.disabled,
        separatorBefore: index === 0 && rows.length > 0,
        sectionLabel: index === 0 ? label : undefined,
      })
    );
  }
  const find = (id: string) => source.find((item) => item.id === id);
  function settings(ids: readonly string[]): QuickMenuItem[] {
    return ids.flatMap((id) => {
      const item = find(id);
      if (!item) return [];
      const choices = item.items;
      return [
        {
          ...item,
          detail: choices?.find((choice) => choice.selected)?.label,
          disabled: choices?.length
            ? choices.every((choice) => choice.disabled)
            : item.disabled,
        },
      ];
    });
  }
  group('Shell', settings(['shell-mode']));
  const visibility = [
    'menuBarVisible',
    'commandCenterVisible',
    'bannerVisible',
    'shellHeaderVisible',
    'statusBarVisible',
    'navigationVisible',
  ].flatMap((id) => {
    const item = find(id);
    return item
      ? [
          {
            ...item,
            actions: [
              {
                id: 'visibility',
                icon: item.selected ? 'eye' : 'eye-closed',
                label: `${item.selected ? 'Hide' : 'Show'} ${item.label}`,
                pressed: item.selected,
                visibility: 'active' as const,
                run: item.run!,
              },
            ],
          },
        ]
      : [];
  });
  group('Visibility', visibility);
  const density = find('density');
  if (density?.items) group('Layout density', density.items);
  group(
    'UI zoom',
    UI_ZOOM_LEVELS.map((zoom) => ({
      id: `zoom:${zoom}`,
      label: `${Math.round(zoom * 100)}%`,
      icon: 'zoom-in',
      selected: frame.layout.zoom === zoom,
      run: () => {
        frame.layout.zoom = zoom;
      },
    }))
  );
  group(
    'Quick menu position',
    (['top', 'center'] as const).map((value) => ({
      id: `quick-position:${value}`,
      label: value === 'top' ? 'Top' : 'Center',
      icon: value === 'top' ? 'arrow-up' : 'layout-centered',
      selected: frame.layout.quickInputPosition === value,
      run: () => {
        frame.layout.quickInputPosition = value;
      },
    }))
  );
  const centered = find('centered');
  group('Modes', [
    {
      id: 'fullscreen',
      label: 'Full screen',
      icon: 'screen-full',
      shortcut: frame.commands.get('frame.fullscreen')?.shortcut,
      disabled: !frame.commands.isEnabled('frame.fullscreen'),
      selected: frame.host.window.state.value.fullscreen,
      run: () => frame.commands.execute('frame.fullscreen'),
    },
    {
      id: 'zen',
      label: 'Zen mode',
      icon: 'target',
      selected: frame.layout.zenMode,
      run: () => {
        frame.setZenMode(!frame.layout.zenMode);
      },
    },
    ...(centered ? [{...centered, icon: 'layout-centered'}] : []),
  ]);
  function surface(
    item: QuickMenuItem,
    kind: 'panel' | 'dock' | 'navigationBar'
  ): void {
    const children = item.items ?? [];
    const controller =
      kind === 'panel'
        ? frame.panels.get(item.id.slice(6))
        : kind === 'dock'
          ? frame.surfaces.docks.get(item.id.slice(5))
          : frame.surfaces.menus.get(item.id.slice(11));
    const visible = controller?.visible.value ?? false;
    const visibilityAction = children.find((child) =>
      child.id.endsWith(':surface:visibility')
    );
    const sectionStart = rows.length;
    const barVisibility: QuickMenuItem[] = [];
    group(
      item.label,
      [
        {
          id: `${item.id}:visibility`,
          label:
            kind === 'panel'
              ? 'Panel visibility'
              : kind === 'dock'
                ? 'Dock visibility'
                : 'Menu visibility',
          icon:
            kind === 'panel'
              ? 'layout-sidebar-right'
              : kind === 'dock'
                ? 'tools'
                : 'layout-menubar',
          selected: visible,
          disabled: !visibilityAction || item.disabled,
          shortcut:
            kind === 'panel'
              ? frame.commands.get(
                  `frame.panels.${encodeURIComponent(controller!.id)}.toggle`
                )?.shortcut
              : undefined,
          run: visibilityAction?.run,
          actions: visibilityAction?.run
            ? [
                {
                  id: 'visibility',
                  label: `${visible ? 'Hide' : 'Show'} ${item.label}`,
                  icon: visible ? 'eye' : 'eye-closed',
                  pressed: visible,
                  visibility: 'active',
                  run: visibilityAction.run,
                },
              ]
            : [],
        },
        ...children
          .filter(
            (child) =>
              child.items &&
              (child.label.startsWith('Move this') || child.label === 'Float')
          )
          .map((child) => ({...child, icon: 'move'})),
        ...children
          .filter(
            (child) =>
              !child.items &&
              child.type !== 'separator' &&
              !child.id.endsWith(':surface:visibility')
          )
          .map((child) => ({
            ...child,
            icon: child.id.endsWith('panel:maximum') ? 'screen-full' : 'layout',
          })),
      ],
      'layout',
      item.disabled
    );
    for (const child of children) {
      if (
        !child.items ||
        child.label.startsWith('Move this') ||
        child.label === 'Float'
      )
        continue;
      if (child.label === 'Panel bars')
        for (const bar of child.items)
          for (const setting of bar.items ?? []) {
            if (setting.items)
              rows.push({
                ...setting,
                label:
                  child.items.length === 1
                    ? setting.label
                    : `${bar.label} · ${setting.label}`,
                icon: 'layout',
                disabled: item.disabled || setting.disabled,
                detail: setting.items.find((choice) => choice.selected)?.label,
              });
            else
              barVisibility.push({
                ...setting,
                label:
                  child.items.length === 1
                    ? 'Panel bar visibility'
                    : `${bar.label} · Panel bar visibility`,
                disabled: item.disabled || setting.disabled,
                icon: 'layout-activitybar-left',
                actions: setting.run
                  ? [
                      {
                        id: 'visibility',
                        label: `${setting.selected ? 'Hide' : 'Show'} ${item.label} ${bar.label}`,
                        icon: setting.selected ? 'eye' : 'eye-closed',
                        pressed: setting.selected,
                        visibility: 'active',
                        run: setting.run,
                      },
                    ]
                  : [],
              });
          }
      else
        rows.push({
          ...child,
          icon: 'layout',
          disabled: item.disabled || child.disabled,
          detail: child.items.find((choice) => choice.selected)?.label,
        });
    }
    rows.splice(sectionStart + 1, 0, ...barVisibility);
  }
  group(
    'Navigation',
    settings([
      'shell-placement',
      'shell-display',
      'shellCollapsed',
      'shell-submenu',
      'shell-submenu-trigger',
    ])
  );
  for (const item of source) {
    if (item.id.startsWith('panel:')) surface(item, 'panel');
    else if (item.id.startsWith('dock:')) surface(item, 'dock');
    else if (item.id.startsWith('navigation:')) surface(item, 'navigationBar');
  }
  /** Keeps nested option pages aligned with their owning surface's icon rows. */
  function withIcons(item: QuickMenuItem): QuickMenuItem {
    return {
      ...item,
      icon:
        item.icon ??
        icons[item.id.substring(item.id.lastIndexOf(':') + 1)] ??
        'layout',
      items: item.items?.map(withIcons),
    };
  }
  return rows.map(withIcons);
}

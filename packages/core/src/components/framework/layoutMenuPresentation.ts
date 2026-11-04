import type {Frame} from '../../framework/frame';
import type {QuickMenuItem} from './quickPick';

/** Presents layout choices as flat groups with their caption on the first row. */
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
  const visibility = [
    'menuBarVisible',
    'bannerVisible',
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
          : frame.surfaces.navigationBars.get(item.id.slice(11));
    const visible = controller?.visible.value ?? false;
    const visibilityAction = children.find((child) =>
      child.id.endsWith(':surface:visibility')
    );
    group(
      item.label,
      [
        {
          id: `${item.id}:visibility`,
          label: item.label,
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
            (child) => !child.items && !child.id.endsWith(':surface:visibility')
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
      if (!child.items || child.label.startsWith('Move this')) continue;
      if (child.label === 'Panel bars')
        for (const bar of child.items)
          for (const setting of bar.items ?? []) {
            if (setting.items)
              group(
                `${item.label} · ${bar.label} · ${setting.label}`,
                setting.items,
                'layout',
                item.disabled
              );
            else
              group(
                `${item.label} · ${bar.label}`,
                [
                  {
                    ...setting,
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
                  },
                ],
                'layout',
                item.disabled
              );
          }
      else
        group(
          `${item.label} · ${child.label}`,
          child.items,
          'layout',
          item.disabled
        );
    }
  }
  for (const item of source) {
    if (item.id.startsWith('panel:')) surface(item, 'panel');
    else if (item.id.startsWith('dock:')) surface(item, 'dock');
    else if (item.id.startsWith('navigation:')) surface(item, 'navigationBar');
  }
  return rows;
}

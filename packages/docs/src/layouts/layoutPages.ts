export const layoutPages = [
  {
    id: 'unified-layout',
    title: 'Unified Layout',
    description:
      'Arrange independent panels, tools and navigation in one split tree. Toggle customization and round-trip snapshots.',
  },
  {
    id: 'navigation-bar',
    title: 'Navigation Bar',
    description:
      'Register actions, links, dropdowns, and separators. Try docking and activating items.',
  },
  {
    id: 'primary-sidebar',
    title: 'Left Panel',
    description:
      'Register views in a named left panel and configure its local selectors.',
  },
  {
    id: 'secondary-sidebar',
    title: 'Right Panel',
    description:
      'Register contextual views in a named right panel and configure its local selectors.',
  },
  {
    id: 'panel',
    title: 'Panel',
    description: 'Register a supporting panel and move it to any shell edge.',
  },
  {
    id: 'menu-bar',
    title: 'Menu Bar And Toolbar',
    description: 'Show application menus and register toolbar actions.',
  },
  {
    id: 'status-bar',
    title: 'Status Bar',
    description: 'Add and remove status items and show action feedback.',
  },
  {
    id: 'workspace',
    title: 'Workspace',
    description: 'Split panes and create, move, and close document tabs.',
  },
  {
    id: 'docks',
    title: 'Docks',
    description: 'Attach content to shell edges and explore anchor placement.',
  },
] as const;

export type LayoutPageId = (typeof layoutPages)[number]['id'];

export function isLayoutPageId(id: string): id is LayoutPageId {
  return layoutPages.some((page) => page.id === id);
}

const aliases: Record<string, LayoutPageId> = {
  'primary-view-bar': 'primary-sidebar',
  'secondary-view-bar': 'secondary-sidebar',
  'panel-view-bar': 'panel',
};
export function resolveLayoutPageId(id: string): LayoutPageId | undefined {
  return isLayoutPageId(id)
    ? id
    : Object.prototype.hasOwnProperty.call(aliases, id)
      ? aliases[id]
      : undefined;
}

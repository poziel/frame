/** Compatibility exports; maintained implementation lives in menuItems. */
export {
  MenuItems as NavigationItems,
  navigateBrowserLink,
  normalizeMenuItems as normalizeNavigationItems,
} from './menuItems';
/** @deprecated Use the corresponding Menu* contracts from menuItems. */
export type {
  MenuItem as NavigationItem,
  MenuActionItem as NavigationActionItem,
  MenuLinkItem as NavigationLinkItem,
  MenuDropdownItem as NavigationDropdownItem,
  MenuSeparatorItem as NavigationSeparatorItem,
  MenuServices as NavigationServices,
} from './menuItems';

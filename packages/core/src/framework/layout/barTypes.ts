/** Whether a bar presents icons, text, or both. */
export type BarDisplay = 'icons' | 'text' | 'both';

/** Default or compact bar sizing. */
export type BarSize = 'default' | 'compact';

/** Panel-selector display contract shared with other bars. */
export type PanelBarDisplay = BarDisplay;

/** Panel-selector sizing contract shared with other bars. */
export type PanelBarSize = BarSize;

/** Textual or numeric content displayed on an item badge. */
export type ItemBadge = string | number;

/** @deprecated Use PanelBarDisplay for panel selector presentation. */
export type ViewBarDisplay = PanelBarDisplay;

/** @deprecated Use PanelBarSize for panel selector density. */
export type ViewBarSize = PanelBarSize;

/** @deprecated Use ItemBadge for shared item badge content. */
export type ViewBadge = ItemBadge;

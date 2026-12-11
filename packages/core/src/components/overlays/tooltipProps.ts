import type {TooltipRootProps} from 'reka-ui';

/** How Tooltip interprets its text when there is no content slot. */
export type TooltipFormat = 'auto' | 'text' | 'html' | 'markdown';

/** Public props for the Tooltip component. */
export interface TooltipProps extends TooltipRootProps {

  /** Hover delay before opening the tooltip. @defaultValue 400 */
  delayDuration?: TooltipRootProps['delayDuration'];

  /** Ignores focus that did not originate from keyboard navigation. @defaultValue true */
  ignoreNonKeyboardFocus?: TooltipRootProps['ignoreNonKeyboardFocus'];

  /** Tooltip content used when no content slot is supplied. */
  text?: string;

  /** Interpretation of text. Rich content is sanitized. @defaultValue "auto" */
  format?: TooltipFormat;

  /** Uses the supplied trigger element without adding the normal trigger wrapper. */
  asChild?: boolean;

  /** Keyboard shortcut hint displayed beside tooltip content. */
  shortcut?: string;

  /** Preferred physical side, subject to available space. @defaultValue "top" */
  placement?: 'top' | 'bottom' | 'left' | 'right';

  /** Positions a controlled tooltip against an existing element without wrapping it. */
  reference?: HTMLElement;
}

import type {MenuItem} from '../views/menuItems';

/** Application presentation chosen by the host, independent of native hosting. */
export type ShellMode = 'desktop' | 'web';

/** Required shell-owned menu, independent of movable layout registrations. */
export interface ShellNavigationOptions {

  /** Accessible name; defaults to Application navigation. */
  label?: string;

  /** Initial contributions; an explicit empty array supports later registration. */
  items: readonly MenuItem[];
}

/** Shared initial shell preferences, separate from content placement snapshots. */
interface ShellPresentationOptions {

  /** Initial footer visibility; desktop defaults true and web defaults false. */
  footer?: boolean;
}

/** Desktop compatibility default or an explicitly configured web shell. */
export type FrameShellOptions = ShellPresentationOptions &
  (
    | {mode?: 'desktop'; navigation?: ShellNavigationOptions}
    | {mode: 'web'; navigation: ShellNavigationOptions}
  );

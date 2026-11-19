import {computed, shallowRef, type ComputedRef} from 'vue';
import {MenuItems, type MenuServices} from '../views/menuItems';
import type {FrameShellOptions, ShellMode} from './shellTypes';

/** Validates required shell configuration before Frame allocates other services. */
export function validateShellOptions(options?: FrameShellOptions): void {
  if (options === undefined) return;
  if (
    !options ||
    typeof options !== 'object' ||
    !['desktop', 'web'].includes(options.mode ?? 'desktop')
  ) {
    throw new TypeError('shell.mode must be desktop or web');
  }
  if (options.footer !== undefined && typeof options.footer !== 'boolean')
    throw new TypeError('shell.footer must be boolean');
  if (options.mode === 'web' && !options.navigation)
    throw new TypeError('Web shell requires shell.navigation configuration');
  if (options.navigation !== undefined) {
    if (
      !options.navigation ||
      !Array.isArray(options.navigation.items) ||
      (options.navigation.label !== undefined &&
        (typeof options.navigation.label !== 'string' ||
          !options.navigation.label.trim()))
    ) {
      throw new TypeError(
        'shell.navigation requires items and a nonempty optional label'
      );
    }
    if (
      options.navigation.adapter !== undefined &&
      (!options.navigation.adapter ||
        typeof options.navigation.adapter.navigate !== 'function')
    )
      throw new TypeError('shell.navigation.adapter requires navigate');
    const menu = new MenuItems({navigate() {}, reportError() {}});
    try {
      for (const item of options.navigation.items) menu.register(item);
    } finally {
      menu.dispose();
    }
  }
}

/** Owns the shell identity and protected navigation outside content geometry. */
export class FrameShell {

  /** Immutable construction choice; runtime switching is not implicitly enabled. */
  private readonly currentMode;

  /** Read-only host-selected presentation for this Frame. */
  readonly mode: ComputedRef<ShellMode>;

  /** Shell-owned item tree; it has no move, hide, float or placement reference. */
  readonly navigation: MenuItems;

  /** Accessible shell navigation name, separate from history controls. */
  readonly navigationLabel: string;

  /** Constructs navigation without executing application actions or links. */
  constructor(options: FrameShellOptions | undefined, services: MenuServices) {
    validateShellOptions(options);
    this.currentMode = shallowRef<ShellMode>(options?.mode ?? 'desktop');
    this.mode = computed(() => this.currentMode.value);
    this.navigationLabel =
      options?.navigation?.label ?? 'Application navigation';
    const adapter = options?.navigation?.adapter;
    this.navigation = new MenuItems({
      ...services,
      destination: adapter
        ? (item) => adapter.navigate({id: item.id, href: item.href})
        : services.destination,
    });
    for (const item of options?.navigation?.items ?? [])
      this.navigation.register(item);
  }

  /** Releases registrations; retained controller references cannot reactivate them. */
  dispose(): void {
    this.navigation.dispose();
  }
}

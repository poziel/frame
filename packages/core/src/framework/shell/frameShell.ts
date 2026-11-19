import {computed, shallowRef, type ComputedRef} from 'vue';
import {MenuItems, type MenuServices} from '../views/menuItems';
import type {
  FrameShellOptions,
  ShellMode,
  ShellNavigationPlacement,
} from './shellTypes';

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
  if (options.header !== undefined && typeof options.header !== 'boolean')
    throw new TypeError('shell.header must be boolean');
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
    const placement = options.navigation.placement ?? 'header';
    if (!['header', 'left', 'right'].includes(placement))
      throw new TypeError(
        'shell.navigation.placement must be header, left or right'
      );
    if (
      options.navigation.collapsed !== undefined &&
      typeof options.navigation.collapsed !== 'boolean'
    )
      throw new TypeError('shell.navigation.collapsed must be boolean');
    if (
      options.mode === 'web' &&
      placement === 'header' &&
      options.header === false
    )
      throw new TypeError('Header navigation requires shell.header');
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

  /** Requested header visibility; changes never remove active header navigation. */
  private readonly headerRequested;

  /** Protected shell edge, separate from the content placement tree. */
  private readonly placement;

  /** Retained side presentation preference, including when header navigation is active. */
  private readonly sideCollapsed;

  /** Prevents mutations after the owning Frame releases its shell. */
  private disposed = false;

  /** Effective header presentation for the current shell. */
  readonly headerVisible: ComputedRef<boolean>;

  /** Current protected navigation location. */
  readonly navigationPlacement: ComputedRef<ShellNavigationPlacement>;

  /** Requested collapse preference, retained independently of placement. */
  readonly navigationCollapsed: ComputedRef<boolean>;

  /** Collapse applies only to active web side navigation. */
  readonly effectiveNavigationCollapsed: ComputedRef<boolean>;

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
    this.headerRequested = shallowRef(options?.header ?? true);
    this.placement = shallowRef<ShellNavigationPlacement>(
      options?.navigation?.placement ?? 'header'
    );
    this.sideCollapsed = shallowRef(options?.navigation?.collapsed ?? false);
    this.headerVisible = computed(() => this.headerRequested.value);
    this.navigationPlacement = computed(() => this.placement.value);
    this.navigationCollapsed = computed(() => this.sideCollapsed.value);
    this.effectiveNavigationCollapsed = computed(
      () =>
        this.mode.value === 'web' &&
        this.placement.value !== 'header' &&
        this.sideCollapsed.value
    );
    this.setHeaderVisible = this.setHeaderVisible.bind(this);
    this.setNavigationPlacement = this.setNavigationPlacement.bind(this);
    this.setNavigationCollapsed = this.setNavigationCollapsed.bind(this);
    this.toggleNavigationCollapsed = this.toggleNavigationCollapsed.bind(this);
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

  /** Changes header presentation without stranding required header navigation. */
  setHeaderVisible(visible: boolean): boolean {
    if (
      this.disposed ||
      typeof visible !== 'boolean' ||
      (!visible &&
        this.mode.value === 'web' &&
        this.placement.value === 'header')
    )
      return false;
    this.headerRequested.value = visible;
    return true;
  }

  /** Changes the shell-owned location; invalid combinations leave preferences intact. */
  setNavigationPlacement(placement: ShellNavigationPlacement): boolean {
    if (
      this.disposed ||
      !['header', 'left', 'right'].includes(placement) ||
      (placement === 'header' &&
        this.mode.value === 'web' &&
        !this.headerRequested.value)
    )
      return false;
    this.placement.value = placement;
    return true;
  }

  /** Retains side collapse while leaving header navigation expanded and reachable. */
  setNavigationCollapsed(collapsed: boolean): boolean {
    if (this.disposed || typeof collapsed !== 'boolean') return false;
    this.sideCollapsed.value = collapsed;
    return true;
  }

  /** Uses the same guarded collapse path as host calls. */
  toggleNavigationCollapsed(): boolean {
    return this.setNavigationCollapsed(!this.sideCollapsed.value);
  }

  /** Releases registrations; retained controller references cannot reactivate them. */
  dispose(): void {
    this.disposed = true;
    this.navigation.dispose();
  }
}

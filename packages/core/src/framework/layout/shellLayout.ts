import type {ShellChromeState} from '../shell/shellTypes';
import {reactive, shallowRef} from 'vue';
import type {FrameOptions} from '../frame';
import type {FeatureRegistry} from '../features/featureRegistry';
import type {ModalRegistry} from '../views/modalRegistry';
import type {Status} from '../views/status';
import type {Toolbar} from '../views/toolbar';
import {validAppearance, type LayoutDensity} from './shellAppearance';

/** Common shell chrome preferences; surface geometry belongs to placement. */
export interface ShellLayoutState {

  /** Location of the settings and management affordance. */
  manageButtonPosition: 'top' | 'bottom';

  /** Whether navigation history controls are presented. */
  navigationVisible: boolean;

  /** Whether application menus are presented. */
  menuBarVisible: boolean;

  /** Whether the status bar is presented. */
  statusBarVisible: boolean;

  /** Whether the registered workspace banner is presented. */
  bannerVisible: boolean;

  /** Vertical placement of quick input overlays. */
  quickInputPosition: 'top' | 'center';

  /** Spacing density shared by shell surfaces. */
  density: LayoutDensity;

  /** UI scale multiplier, independent of density; finite values from 0.8 through 1.5. */
  zoom: number;

  /** Whether application workspace content is centered within its pane. */
  centered: boolean;

  /** Preferred centered content width as a proportion of available width. */
  centeredRatio: number;

  /** Whether the shell hides surrounding contributions temporarily. */
  zenMode: boolean;
}

/** Peer services retain their focused registrations and resource ownership. */
export interface ShellLayoutServices {

  /** Shared feature availability gates. */
  readonly features: FeatureRegistry;

  /** Preference dialogs closed when their capability becomes unavailable. */
  readonly modalRegistry: ModalRegistry;

  /** Initial common shell configuration. */
  readonly options: FrameOptions;

  /** Status presentation reset. */
  readonly status: Status;

  /** Toolbar presentation reset. */
  readonly toolbar: Toolbar;
}

/** Coordinates common chrome preferences without owning panel geometry. */
export class ShellLayout {

  /** Connected instance services. */
  private readonly services: ShellLayoutServices;

  /** Feature gates for common chrome visibility. */
  private readonly layoutFeatures = {
    menuBarVisible: 'menuBar',
    statusBarVisible: 'statusBar',
    navigationVisible: 'navigation',
    bannerVisible: 'banner',
  } as const;

  /** Feature-guarded preferences consumed by FrameRoot. */
  readonly layout: ShellLayoutState;

  /** Retained common chrome visibility while Zen Mode is active. */
  private beforeZen: Partial<ShellLayoutState> | undefined;

  /** Releases availability synchronization. */
  private readonly stopFeatures: () => void;

  /** Whether layout customization is presented. */
  readonly layoutCustomizerOpen = shallowRef(false);

  /** Connects chrome state without creating panels or optional resources. */
  constructor(services: ShellLayoutServices) {
    this.services = services;
    this.dispose = this.dispose.bind(this);
    this.setZenMode = this.setZenMode.bind(this);
    this.resetLayout = this.resetLayout.bind(this);
    const owner = this;
    this.layout = reactive(
      new Proxy(this.defaults(), {
        set(target, key, value) {
          if (
            (key === 'density' || key === 'zoom') &&
            !validAppearance(
              key === 'density' ? value : target.density,
              key === 'zoom' ? value : target.zoom
            )
          )
            throw new RangeError(
              'Expected a supported density and UI zoom between 0.8 and 1.5'
            );
          const feature =
            owner.layoutFeatures[key as keyof typeof owner.layoutFeatures];
          return Reflect.set(
            target,
            key,
            feature && !services.features.isAvailable(feature) && value === true
              ? false
              : value
          );
        },
      })
    );
    const synchronize = () => {
      for (const [key, feature] of Object.entries(this.layoutFeatures))
        if (!services.features.isAvailable(feature))
          Reflect.set(this.layout, key, false);
      if (!services.features.settings)
        services.modalRegistry.closeModal('frame.settings');
      if (!services.features.isAvailable('keybindings'))
        services.modalRegistry.closeModal('frame.keybindings');
    };
    this.stopFeatures = services.features.subscribe(synchronize);
    synchronize();
  }

  /** Temporarily hides shell chrome while retaining every panel preference. */
  setZenMode(enabled: boolean): void {
    if (enabled === this.layout.zenMode) return;
    if (enabled) {
      this.beforeZen = {
        menuBarVisible: this.layout.menuBarVisible,
        statusBarVisible: this.layout.statusBarVisible,
        bannerVisible: this.layout.bannerVisible,
      };
      Object.assign(this.layout, {
        menuBarVisible: false,
        statusBarVisible: false,
        bannerVisible: false,
        zenMode: true,
      });
    } else {
      Object.assign(this.layout, this.beforeZen, {zenMode: false});
      this.beforeZen = undefined;
    }
  }

  /** Restores configured chrome defaults independently of surface registrations. */
  resetLayout(): void {
    this.beforeZen = undefined;
    this.services.status.resetPresentation();
    Object.assign(this.layout, this.defaults());
    this.layoutCustomizerOpen.value = false;
    this.services.toolbar.reset();
  }

  /** Releases availability subscriptions. */
  dispose(): void {
    this.stopFeatures();
  }

  /** Configured chrome defaults for this instance's fixed shell mode. */
  private defaultChrome(): ShellChromeState {
    const mode = this.services.options.shell?.mode ?? 'desktop';
    return {
      menuBarVisible: mode === 'desktop',
      statusBarVisible:
        this.services.options.shell?.footer ??
        this.services.options.status?.visible ??
        mode === 'desktop',
    };
  }

  /** Produces fresh default preferences for construction and explicit reset. */
  private defaults(): ShellLayoutState {
    const density = this.services.options.layout?.density ?? 'default';
    const zoom = this.services.options.layout?.zoom ?? 1;
    if (!validAppearance(density, zoom))
      throw new RangeError('Invalid initial shell appearance');
    return {
      manageButtonPosition:
        this.services.options.manageButtonPosition ?? 'bottom',
      navigationVisible: true,
      ...this.defaultChrome(),
      bannerVisible: false,
      quickInputPosition: 'top',
      density,
      zoom,
      centered: false,
      centeredRatio: 0.7,
      zenMode: false,
    };
  }
}

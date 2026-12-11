import type {ComponentSource} from '../../components/shared/componentSource';
import type {IconProps} from '../../components/data-display/Icon.vue';
import type {FrameMenuItem} from '../../components/navigation/generalMenu';

/** Action displayed by a item or shell surface, optionally opening a nested menu. */
export interface PanelAction {

  /** Stable identity used to address this contribution. */
  id: string;

  /** Human-readable name displayed by the owning surface. */
  label: string;

  /** Optional icon rendered beside the contribution. */
  icon?: ComponentSource<IconProps>;

  /** Application callback invoked when the action is activated. */
  run: () => void;

  /** Whether user interaction with this entry is currently blocked. */
  disabled?: boolean;

  /** Optional nested menu displayed by this action. */
  menu?: readonly FrameMenuItem[];

  /** Receives a choice from the action's nested menu. */
  onSelect?: (item: FrameMenuItem) => void;
}

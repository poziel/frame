import type {ComponentSource} from '../shared/componentSource';
import type {IconProps} from '../data-display/Icon.vue';

/** Accessible secondary action independent of the containing menu row. */
export interface QuickMenuAction {

  /** Stable action identity within its row or header. */
  id: string;

  /** Accessible name and hover hint. */
  label: string;

  /** Optional glyph; omission displays the label. */
  icon?: ComponentSource<IconProps>;

  /** Independent action availability, narrowed by the row's disabled state. */
  disabled?: boolean;

  /** Toggle state announced independently of the row's selection. */
  pressed?: boolean;

  /** Controls visual disclosure; keyboard focus always reveals the action. */
  visibility?: 'always' | 'active';

  /** Application-owned effect; never accepts the containing row. */
  run: () => void | Promise<void>;
}

/** One configurable row or nested collection presented by FrameQuickMenu. */
export interface QuickMenuItem {

  /** Draws a separator before this row without introducing a heading row. */
  separatorBefore?: boolean;

  /** Optional live availability for explicit command projections. */
  available?: () => boolean;

  /** Structural rows are not selectable. */
  type?: 'item' | 'separator' | 'heading' | 'submenu';

  /** Inline secondary text. */
  description?: string;

  /** Trailing category annotation. */
  sectionLabel?: string;

  /** Marks the current choice independently of keyboard highlight. */
  selected?: boolean;

  /** Nested choices, opened by the Command Center. */
  items?: readonly QuickMenuItem[];

  /** Whether this nested submenu offers text filtering. */
  searchable?: boolean;

  /** Title and filter hint for this row's nested choices. */
  submenuPresentation?: Pick<QuickPickOptions, 'title' | 'placeholder'>;

  /** Optional local action for non-command choices. */
  run?: () => void | Promise<void>;

  /** Runs the action without dismissing the picker when false. Defaults to true. */
  closeOnAccept?: boolean;

  /** Independently accessible row actions. */
  actions?: readonly QuickMenuAction[];

  /** Stable identity used to address this contribution. */
  id: string;

  /** Optional icon rendered beside the contribution. */
  icon?: ComponentSource<IconProps>;

  /** Human-readable name displayed by the owning surface. */
  label: string;

  /** Optional secondary text retained with this entry. */
  detail?: string;

  /** Shortcut text displayed with this choice. */
  shortcut?: string;

  /** Whether user interaction with this entry is currently blocked. */
  disabled?: boolean;
}

/** Search and selection presentation supplied to a Frame-owned QuickPick request. */
export interface QuickPickOptions {

  /** Controls text filtering; defaults to true. */
  searchable?: boolean;

  /** Restores navigation state when returning to a submenu. */
  initialQuery?: string;

  /** Restores keyboard highlight when returning to a submenu. */
  initialSelectedId?: string;

  /** Reports state to the owning navigation controller. */
  onStateChange?: (state: {query: string; selectedId: string}) => void;

  /** Heading displayed by the owning presentation. */
  title?: string;

  /** Hint displayed when the input or search field is empty. */
  placeholder?: string;
}

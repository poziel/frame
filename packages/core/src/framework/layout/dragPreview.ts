import type {ComponentSource} from '../../components/shared/componentSource';
import type {IconProps} from '../../components/data-display/Icon.vue';
import type {Component} from 'vue';

/** Named contribution represented in a compact drag preview. */
export interface LayoutDragItem {

  /** Stable identity within its collection. */
  id: string;

  /** Human-readable name, captured when dragging starts. */
  label: string;

  /** Optional contributed glyph. */
  icon?: ComponentSource<IconProps>;
}

/** Identity and presentation metadata for a shell drag, never domain data. */
export interface LayoutDragSource extends LayoutDragItem {

  /** Distinguishes surfaces, selector bars and individual contributions. */
  kind:
    | 'panel'
    | 'dock'
    | 'navigationBar'
    | 'panelBar'
    | 'panelItem'
    | 'navigationItem'
    | 'workspaceTab';

  /** Owning workspace pane for a document-tab gesture. */
  paneId?: string;

  /** Owning panel when dragging an item or its bar. */
  panelId?: string;

  /** Owning selector/navigation bar, when applicable. */
  barId?: string;

  /** Visible panel items represented by a surface or panel-bar drag. */
  items?: readonly LayoutDragItem[];
}

/** Source feedback rendered in the owning Frame's theme and injection scope. */
export interface LayoutDragPreview {

  /** Default card text; omission uses the source label. */
  label?: string;

  /** Default card glyph; omission uses the source icon. */
  icon?: ComponentSource<IconProps>;

  /** Optional custom preview content, mounted only during active movement. */
  component?: Component;

  /** Custom content properties; `source` is additionally supplied by Frame. */
  props?: Record<string, unknown>;
}

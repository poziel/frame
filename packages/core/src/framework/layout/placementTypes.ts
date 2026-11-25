import type {LayoutNode, LayoutRegion, LayoutSurfaceRef} from './layoutTree';
import type {LayoutSplitSide} from './layoutTreeMove';
import type {LayoutDragSource, LayoutDragPreview} from './dragPreview';

/** User gestures are locked unless explicitly granted by the host. */
export type LayoutAction =
  'move' | 'resize' | 'float' | 'hide' | 'close' | 'moveItems' | 'reorder';

/** Logical edge within the shell or an attachment anchor. */
export type PlacementEdge = 'left' | 'right' | 'top' | 'bottom';

/** Typed anchors deliberately exclude docks and recursive attachment graphs. */
export type PlacementAnchor =
  | {kind: 'panel' | 'navigationBar'; id: string}
  | {kind: 'workspace' | 'titleBar' | 'statusBar'}
  | {kind: 'panelBar'; panelId: string; barId: string};

/** Logical CSS-pixel bounds, independent from native windows. */
export interface PlacementBounds {

  /** Horizontal offset. */
  x: number;

  /** Vertical offset. */
  y: number;

  /** Positive preferred width. */
  width: number;

  /** Positive preferred height. */
  height: number;
}

/** Host placement input; an edge shorthand is convenient during registration. */
export type PlacementRequest =
  | {mode?: 'edge'; edge: PlacementEdge}
  | {
      mode: 'reserved';
      target: {kind: 'boundary'} | {kind: 'node'; id: string};
      side: LayoutSplitSide;
    }
  | {
      mode: 'attached';
      target: PlacementAnchor;
      edge: PlacementEdge;
      placement: 'inside' | 'outside' | 'overlay';
      order?: number;
    }
  | {
      mode: 'floating';
      bounds: PlacementBounds;
      returnPlacement?: PlacementRequest;
    }
  | {mode: 'parked'};

/** Legacy relative-node move retained for drag consumers. */
export interface PlacementMove {

  /** Operation discriminant. */
  kind: 'move';

  /** Source node identity. */
  sourceId: string;

  /** Target node identity. */
  targetId: string;

  /** Relative destination. */
  side: LayoutSplitSide;

  /** Optional preview revision. */
  revision?: number;
}

/** Geometry mutations supported by the single placement authority. */
export type PlacementOperation =
  | PlacementMove
  | {
      kind: 'floatingBounds';
      surface: LayoutSurfaceRef;
      bounds: PlacementBounds;
      action: 'move' | 'resize';
      revision?: number;
    }
  | {kind: 'resizeReset'; nodeId: string; index: number; revision?: number}
  | {
      kind: 'place';
      surface: LayoutSurfaceRef;
      placement: PlacementRequest;
      revision?: number;
    }
  | {
      kind: 'resize';
      nodeId: string;
      index: number;
      pixels: number;
      /** Combined allocated pixels of this boundary's two tracks, excluding the gutter. */
      pairPixels?: number;
      revision?: number;
    };

/** Denials never publish a partial candidate. */
export type PlacementResult =
  | {ok: true; revision: number}
  | {
      ok: false;
      code:
        | 'disposed'
        | 'stale'
        | 'unknown-id'
        | 'unavailable'
        | 'permission-denied'
        | 'target-rejected'
        | 'invalid-layout';
      reason: string;
    };

/** Attached surfaces remain distinct from free-floating geometry. */
export interface PlacementAttachment {

  /** Docks attach to content; all surface kinds may attach to shell boundaries. */
  surface: LayoutSurfaceRef;

  /** Nonrecursive typed anchor. */
  target: PlacementAnchor;

  /** Edge on anchor. */
  edge: PlacementEdge;

  /** Inside, outside or bounded overlay. */
  placement: 'inside' | 'outside' | 'overlay';

  /** Stable ordering within an edge. */
  order: number;
}

/** Free-floating placement and its optional docking return point. */
export interface PlacementFloating {

  /** Registered surface. */
  surface: LayoutSurfaceRef;

  /** Logical geometry. */
  bounds: PlacementBounds;

  /** Saved docking destination. */
  returnPlacement?: PlacementRequest;
}

/** Portable geometry data; contains no registrations or policy grants. */
export interface PlacementSnapshot {

  /** Schema version, rejected when unsupported. */
  version: 1;

  /** Reserved geometry with dormant references allowed. */
  root: LayoutNode;

  /** Content attachments and inward-facing shell boundary lanes. */
  attachments: PlacementAttachment[];

  /** Free floating surfaces. */
  floating: PlacementFloating[];

  /** Explicitly parked registrations. */
  parked: LayoutSurfaceRef[];
}

/** Registry-owned presentation sources, never serialized. */
export interface PlacementSurfaceState {

  /** Per-surface interaction policy remains authoritative outside reserved space. */
  allows?: (action: LayoutAction) => boolean;

  /** Live visibility without changing preferred geometry. */
  visible?: () => boolean;

  /** Live feature availability. */
  available?: () => boolean;
}

/** Live policies are re-evaluated on every operation. */
export interface PlacementPolicies {

  /** Additional region classes; presentation only, never serialized into layouts. */
  regionClass?: (
    region: Readonly<LayoutRegion>
  ) => string | readonly string[] | undefined;

  /** Custom pointer feedback; undefined uses defaults, false hides the card. */
  dragPreview?: (
    source: Readonly<LayoutDragSource>
  ) => LayoutDragPreview | false | undefined;

  /** Independent movement affordances; omitted methods are enabled. */
  interactions?: {drag?: boolean; contextMenu?: boolean};

  /** Omitted user grants deny. */
  user?: Partial<Record<LayoutAction, boolean>>;

  /** Explicit floating availability. */
  floating?: boolean;

  /** Registry availability by stable node ID. */
  available?: (nodeId: string) => boolean;

  /** Restrictive per-node user policy. */
  allows?: (nodeId: string, action: LayoutAction) => boolean;

  /** Host structural acceptance applies to host and user calls. */
  accepts?: (operation: PlacementOperation) => boolean;
}

/** Validation includes the complete independent candidate for exact previews. */
export type PlacementPreview = PlacementResult & {
  candidate?: PlacementSnapshot;
};

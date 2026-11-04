import {DragClickSuppression} from './dragClickSuppression';
import {acquireDragInteraction} from './dragInteraction';

/** Viewport position delivered to the owner of a pointer gesture. */
export interface DragPoint {

  /** Horizontal viewport coordinate in pixels. */
  x: number;

  /** Vertical viewport coordinate in pixels. */
  y: number;
}

/** Callbacks and workbench ownership for one pointer gesture. */
export interface PointerDragHandlers {

  /** Workbench sharing at most one active pointer session. */
  scope?: HTMLElement;

  /** Optional source feedback; undefined clears it when this session ends. */
  preview?(point: DragPoint | undefined): void;

  /** Updates the preview after activation or viewport movement. */
  move(point: DragPoint): void;

  /** Commits a drop when the initiating pointer is released. */
  drop(point: DragPoint): void;

  /** Clears the owner's preview on completion or cancellation. */
  end(): void;
}

/**
 * Owns one pointer gesture and its window listeners.
 * Movement starts after five pixels; unrelated pointers are ignored. Escape,
 * blur, cancellation, and replacement end the session without a committed drop.
 */
export class PointerDrag {

  /** One session per workbench without retaining detached workbenches. */
  private static readonly owners = new WeakMap<HTMLElement, () => void>();

  /** Cancels only the active pointer session owned by this workbench. */
  static cancelFor(scope: HTMLElement): void {
    PointerDrag.owners.get(scope)?.();
  }

  /** Initiating pointer identity and movement origin. */
  private readonly event: PointerEvent;

  /** Owner callbacks and optional workbench boundary. */
  private readonly handlers: PointerDragHandlers;

  /** Window delivering gesture, keyboard, and viewport events. */
  private readonly bus: Window | undefined;

  /** Whether movement has crossed the activation threshold. */
  private active = false;

  /** Prevents repeated drop or cancellation cleanup. */
  private ended = false;

  /** Latest coordinates reused when the viewport changes. */
  private point: DragPoint;

  /** Releases document-wide selection and interaction isolation. */
  private releaseInteraction: (() => void) | undefined;

  /** Attaches a cancellable gesture for the primary button only. */
  constructor(event: PointerEvent, handlers: PointerDragHandlers) {
    this.event = event;
    this.handlers = handlers;
    this.point = {x: event.clientX, y: event.clientY};
    this.bus = event.button === 0 ? window : undefined;
    this.cancel = this.cancel.bind(this);
    this.update = this.update.bind(this);
    this.finish = this.finish.bind(this);
    this.pointerCancel = this.pointerCancel.bind(this);
    this.key = this.key.bind(this);
    this.refresh = this.refresh.bind(this);
    if (event.button !== 0) {
      this.ended = true;
      return;
    }
    if (handlers.scope) {
      PointerDrag.owners.get(handlers.scope)?.();
      PointerDrag.owners.set(handlers.scope, this.cancel);
    }
    this.bus!.addEventListener('pointermove', this.update, {passive: false});
    this.bus!.addEventListener('pointerup', this.finish);
    this.bus!.addEventListener('pointercancel', this.pointerCancel);
    this.bus!.addEventListener('keydown', this.key, true);
    this.bus!.addEventListener('keyup', this.key, true);
    this.bus!.addEventListener('blur', this.cancel);
    this.bus!.addEventListener('scroll', this.refresh, true);
    this.bus!.addEventListener('resize', this.refresh);
  }

  /** Bound cleanup that cancels the gesture without committing a drop. */
  cancel(): void {
    this.stop(false);
  }

  /** Updates the initiating pointer after crossing the activation threshold. */
  private update(next: PointerEvent): void {
    if (next.pointerId !== this.event.pointerId) return;
    this.point = {x: next.clientX, y: next.clientY};
    if (
      !this.active &&
      Math.hypot(
        this.point.x - this.event.clientX,
        this.point.y - this.event.clientY
      ) < 5
    )
      return;
    if (!this.active) {
      this.active = true;
      this.handlers.scope?.classList?.add('frame-item-dragging');
      const document = this.handlers.scope?.ownerDocument ?? this.bus?.document;
      if (document) {
        const target = this.event.target as Element | null;
        const cursor =
          target?.nodeType === 1
            ? document.defaultView?.getComputedStyle(target).cursor
            : undefined;
        this.releaseInteraction = acquireDragInteraction(
          document,
          this.event.pointerId,
          cursor?.endsWith('-resize') ? cursor : 'grabbing'
        );
      }
    }
    next.preventDefault();
    this.publish();
  }

  /** Refreshes hit testing after scrolling or resizing. */
  private refresh(): void {
    if (this.active) {
      this.publish();
    }
  }

  /** A failing host preview must not strand listeners or selection locks. */
  private publish(): void {
    try {
      this.handlers.preview?.(this.point);
      this.handlers.move(this.point);
    } catch (error) {
      this.cancel();
      throw error;
    }
  }

  /** Commits the final target and always releases session resources. */
  private finish(next: PointerEvent): void {
    if (next.pointerId !== this.event.pointerId) return;
    try {
      if (this.active) {
        this.point = {x: next.clientX, y: next.clientY};
        this.publish();
        this.handlers.drop(this.point);
      }
    } finally {
      this.stop(true);
    }
  }

  /** Isolates keyboard input during movement; Escape ends the gesture. */
  private key(next: KeyboardEvent): void {
    if (!this.active && next.key !== 'Escape') return;
    next.preventDefault();
    next.stopPropagation();
    if (next.key === 'Escape' && next.type === 'keydown') this.cancel();
  }

  /** Handles cancellation only for this session's pointer. */
  private pointerCancel(next: PointerEvent): void {
    if (next.pointerId === this.event.pointerId) this.stop(true);
  }

  /** Releases listeners, click handling, and owner preview exactly once. */
  private stop(released: boolean): void {
    if (this.ended) return;
    this.ended = true;
    if (this.active)
      new DragClickSuppression(this.bus!, this.event.pointerId, released);
    const scope = this.handlers.scope;
    if (scope && PointerDrag.owners.get(scope) === this.cancel) {
      scope.classList?.remove('frame-item-dragging');
      PointerDrag.owners.delete(scope);
    }
    this.bus!.removeEventListener('pointermove', this.update);
    this.bus!.removeEventListener('pointerup', this.finish);
    this.bus!.removeEventListener('pointercancel', this.pointerCancel);
    this.bus!.removeEventListener('keydown', this.key, true);
    this.bus!.removeEventListener('keyup', this.key, true);
    this.bus!.removeEventListener('blur', this.cancel);
    this.bus!.removeEventListener('scroll', this.refresh, true);
    this.bus!.removeEventListener('resize', this.refresh);
    this.releaseInteraction?.();
    this.handlers.preview?.(undefined);
    this.handlers.end();
  }
}

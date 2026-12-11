import {h, render, type AppContext} from 'vue';
import Tooltip from './Tooltip.vue';
import type {TooltipDirectiveOptions} from './tooltipDirective';

let nextId = 0;

/** Owns interactions and the detached Tooltip renderer for one directive target. */
export class TooltipBinding {

  private readonly host: HTMLElement;

  private readonly context: AppContext | null;

  private readonly listeners = new AbortController();

  private readonly observer: MutationObserver;

  private options: TooltipDirectiveOptions = {};

  private visible = false;

  private hovered = false;

  private focused = false;

  private timer?: ReturnType<typeof setTimeout>;

  constructor(
    private readonly element: HTMLElement,
    context: AppContext | null
  ) {
    this.host = element.ownerDocument.createElement('div');
    // Detached Vue roots each start their useId sequence at zero.
    this.context = context && {
      ...context,
      config: Object.create(context.config, {
        idPrefix: {value: `frame-directive-tooltip-${++nextId}`},
      }),
    };
    this.observer = new MutationObserver(this.checkAvailability);
    const options = {signal: this.listeners.signal};
    element.addEventListener('pointerenter', this.onEnter, options);
    element.addEventListener('pointerleave', this.onLeave, options);
    element.addEventListener('focusin', this.onFocus, options);
    element.addEventListener('focusout', this.onBlur, options);
    element.addEventListener('keydown', this.onKeyDown, options);
    element.addEventListener('pointerdown', this.onPointerDown, options);
  }

  update(options: TooltipDirectiveOptions, initial = false) {
    const previousTrigger = this.options.trigger;
    const previousReference = this.options.reference;
    this.options = options;
    if (!this.available) this.reset();
    else if (initial) this.visible = options.defaultOpen ?? false;
    else if (previousTrigger !== options.trigger) {
      this.cancelTimer();
      this.visible = this.wantsOpen;
    }
    if (previousReference !== options.reference) this.observer.disconnect();
    this.paint();
  }

  dispose() {
    this.listeners.abort();
    this.reset();
    render(null, this.host);
  }

  private get available() {
    return (
      !this.options.disabled &&
      !!this.options.text &&
      [this.element, this.options.reference ?? this.element].every(
        (element) =>
          element.isConnected &&
          !element.closest(
            '[inert], [hidden], [data-frame-overlay-owner][data-state="closed"]'
          ) &&
          (element.checkVisibility?.({visibilityProperty: true}) ?? true)
      )
    );
  }

  private get wantsOpen() {
    return (this.hovered && this.options.trigger !== 'focus') || this.hasFocus;
  }

  private get hasFocus() {
    return (
      this.focused &&
      (this.options.trigger === 'both' || this.options.trigger === 'focus')
    );
  }

  private get open() {
    return this.available && (this.options.open ?? this.visible);
  }

  private paint() {
    if (this.open || this.timer !== undefined) this.observeAnchors();
    else this.observer.disconnect();
    if (!this.open) {
      render(null, this.host);
      return;
    }
    const {
      trigger,
      showDelay,
      hideDelay,
      'onUpdate:open': onUpdate,
      ...props
    } = this.options;
    const vnode = h(Tooltip, {
      ...props,
      disableHoverableContent:
        this.hasFocus || (props.disableHoverableContent ?? true),
      reference: props.reference ?? this.element,
      open: true,
      'onUpdate:open': (open) => {
        if (!open) this.setOpen(false);
      },
    });
    vnode.appContext = this.context;
    render(vnode, this.host);
  }

  private observeAnchors() {
    for (const anchor of new Set([this.element, this.options.reference])) {
      for (let node = anchor; node; node = node.parentElement ?? undefined) {
        this.observer.observe(node, {
          attributes: true,
          attributeFilter: ['hidden', 'inert', 'data-state', 'class', 'style'],
          childList: true,
        });
      }
    }
  }

  private readonly checkAvailability = () => {
    if (this.available) return;
    this.reset();
    this.paint();
  };

  private reset() {
    this.cancelTimer();
    this.visible = false;
    this.hovered = false;
    this.focused = false;
    this.observer.disconnect();
  }

  private cancelTimer() {
    clearTimeout(this.timer);
    this.timer = undefined;
  }

  private setOpen(open: boolean) {
    this.cancelTimer();
    const changed = (this.options.open ?? this.visible) !== open;
    this.visible = open;
    if (changed) this.options['onUpdate:open']?.(open);
    this.paint();
  }

  private schedule(open: boolean, delay: number) {
    this.cancelTimer();
    if (!this.available || open === this.open) {
      this.paint();
      return;
    }
    if (delay > 0) {
      this.timer = setTimeout(() => this.setOpen(open), delay);
      this.observeAnchors();
    } else this.setOpen(open);
  }

  private readonly onEnter = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return;
    this.hovered = true;
    if (this.options.trigger !== 'focus')
      this.schedule(
        true,
        this.options.showDelay ?? this.options.delayDuration ?? 400
      );
  };

  private readonly onLeave = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return;
    this.hovered = false;
    if (this.wantsOpen || this.options.trigger === 'focus') return;
    // When explicitly enabled, Reka owns the pointer path into the tooltip.
    if (this.open && this.options.disableHoverableContent === false) return;
    this.schedule(false, this.options.hideDelay ?? 0);
  };

  private readonly onFocus = (event: FocusEvent) => {
    if (
      this.options.ignoreNonKeyboardFocus &&
      !(event.target as Element).matches(':focus-visible')
    )
      return;
    this.focused = true;
    if (this.options.trigger === 'focus' || this.options.trigger === 'both')
      this.schedule(true, this.options.showDelay ?? 0);
  };

  private readonly onBlur = (event: FocusEvent) => {
    if (
      event.relatedTarget instanceof Node &&
      this.element.contains(event.relatedTarget)
    )
      return;
    this.focused = false;
    if (this.options.trigger === 'focus' || this.options.trigger === 'both') {
      if (this.wantsOpen) this.paint();
      else this.schedule(false, this.options.hideDelay ?? 0);
    }
  };

  private readonly onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && !this.open) this.setOpen(false);
  };

  private readonly onPointerDown = () => {
    if (!this.options.disableClosingTrigger) this.setOpen(false);
  };
}

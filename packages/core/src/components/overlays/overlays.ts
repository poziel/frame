import {
  computed,
  inject,
  onBeforeUnmount,
  onMounted,
  provide,
  shallowRef,
  useTemplateRef,
  watch,
  type InjectionKey,
  type Ref,
} from 'vue';
import {uiScaleKey} from './uiScale';

export interface OverlayBounds {

  left: number;

  top: number;

  width: number;

  height: number;
}

/** Vertical exclusions expressed in the same units as an overlay rectangle. */
export interface OverlayInsets {

  /** Space occupied by attachments below the header. */
  top: number;

  /** Space occupied by attachments above the footer. */
  bottom: number;
}

interface OverlayBoundary {

  bounds: Ref<OverlayBounds>;

  target: Ref<HTMLElement | undefined>;
}

const boundaryKey: InjectionKey<OverlayBoundary> = Symbol(
  'frame-overlay-boundary'
);
const overlayActivityKey: InjectionKey<Readonly<Ref<boolean>>> = Symbol(
  'frame-overlay-activity'
);
const overlayOutletKey: InjectionKey<Readonly<Ref<HTMLElement | null>>> =
  Symbol('frame-overlay-outlet');
const overlayOpeners = new WeakMap<HTMLElement, HTMLElement>();

/** Connects a portaled dialog layer to the surface that launched it. */
export function linkOverlayOpener(layer: HTMLElement, opener: HTMLElement) {
  overlayOpeners.set(layer, opener);
  return () => overlayOpeners.delete(layer);
}

/** Tests whether focus in a detached dialog belongs to this surface. */
export function containsOverlayFocus(surface: HTMLElement, target: HTMLElement) {
  let element: HTMLElement | undefined = target;
  while (element) {
    if (surface.contains(element)) return true;
    const layer: HTMLElement | null = element.closest('.frame-general-layer');
    element = layer ? overlayOpeners.get(layer) : undefined;
  }
  return false;
}

/** Keeps floating descendants inside the owner's stacking and focus scope. */
export function provideOverlayOutlet() {
  provide(overlayOutletKey, useTemplateRef<HTMLElement>('outlet'));
}

/** Finds the nearest surface outlet for anchors discovered through the DOM. */
function findOverlayOutlet(anchor?: HTMLElement) {
  return anchor
    ?.closest('[data-frame-overlay-owner]')
    ?.querySelector<HTMLElement>(':scope > .frame-overlay-outlet');
}

/** Scopes transient controls to the active workspace or modal. */
export function provideOverlayActivity(active: Readonly<Ref<boolean>>) {
  provide(overlayActivityKey, active);
}

export function viewportBounds(): OverlayBounds {
  return {
    left: 0,
    top: 0,
    width: typeof window === 'undefined' ? 0 : window.innerWidth,
    height: typeof window === 'undefined' ? 0 : window.innerHeight,
  };
}

export function intersectOverlayBounds(
  a: OverlayBounds,
  b: OverlayBounds
): OverlayBounds {
  const left = Math.max(a.left, b.left),
    top = Math.max(a.top, b.top);
  return {
    left,
    top,
    width: Math.max(0, Math.min(a.left + a.width, b.left + b.width) - left),
    height: Math.max(0, Math.min(a.top + a.height, b.top + b.height) - top),
  };
}

export function insetOverlayBounds(
  bounds: OverlayBounds,
  gap = 6
): OverlayBounds {
  const x = Math.min(gap, bounds.width / 2),
    y = Math.min(gap, bounds.height / 2);
  return {
    left: bounds.left + x,
    top: bounds.top + y,
    width: Math.max(0, bounds.width - x * 2),
    height: Math.max(0, bounds.height - y * 2),
  };
}

export function fitOverlay(
  rect: OverlayBounds,
  bounds: OverlayBounds,
  gap = 6
): OverlayBounds {
  const area = insetOverlayBounds(bounds, gap);
  const width = Math.min(rect.width, area.width),
    height = Math.min(rect.height, area.height);
  return {
    left: Math.max(
      area.left,
      Math.min(rect.left, area.left + area.width - width)
    ),
    top: Math.max(
      area.top,
      Math.min(rect.top, area.top + area.height - height)
    ),
    width,
    height,
  };
}

export function overlayLayerStyle(bounds: OverlayBounds) {
  return {
    '--_frame-overlays-left': `${bounds.left}px`,
    '--_frame-overlays-top': `${bounds.top}px`,
    '--_frame-overlays-width': `${bounds.width}px`,
    '--_frame-overlays-height': `${bounds.height}px`,
  };
}

/** Each shell owns a measured boundary and an external host, outside its inert background. */
export function provideOverlayBoundary(
  body: Ref<HTMLElement | undefined>,
  target: Ref<HTMLElement | undefined>,
  insets?: Ref<OverlayInsets>
) {
  const bounds = shallowRef<OverlayBounds>(viewportBounds());
  provide(boundaryKey, {bounds, target});
  let observer: ResizeObserver | undefined;
  function measure() {
    if (!body.value) return;
    const rect = body.value.getBoundingClientRect();
    const top = Math.min(rect.height, Math.max(0, insets?.value.top ?? 0));
    const bottom = Math.min(
      rect.height - top,
      Math.max(0, insets?.value.bottom ?? 0)
    );
    const next = intersectOverlayBounds(
      {
        left: rect.left,
        top: rect.top + top,
        width: rect.width,
        height: rect.height - top - bottom,
      },
      viewportBounds()
    );
    if (
      next.left !== bounds.value.left ||
      next.top !== bounds.value.top ||
      next.width !== bounds.value.width ||
      next.height !== bounds.value.height
    )
      bounds.value = next;
  }
  function observe() {
    observer?.disconnect();
    if (body.value) observer?.observe(body.value);
    measure();
  }
  onMounted(() => {
    observer = new ResizeObserver(measure);
    observe();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
  });
  watch(body, observe, {flush: 'post'});
  if (insets) watch(insets, measure, {flush: 'post'});
  onBeforeUnmount(() => {
    observer?.disconnect();
    window.removeEventListener('resize', measure);
    window.removeEventListener('scroll', measure, true);
  });
  return {
    bounds,
    target,
    style: computed(() => overlayLayerStyle(bounds.value)),
  };
}

/** Standalone controls fall back to their anchor's shell, then to the browser viewport. */
export function useOverlayBoundary(anchor?: () => HTMLElement | undefined) {
  const active = inject(
    overlayActivityKey,
    computed(() => true)
  );
  const scale = inject(
    uiScaleKey,
    computed(() => 1)
  );
  const boundary = inject(boundaryKey, undefined);
  const outlet = inject(overlayOutletKey, undefined);
  const fallback = shallowRef(viewportBounds());
  let observer: ResizeObserver | undefined;
  function owner() {
    const origin = anchor?.();
    const host = origin?.closest<HTMLElement>('.frame-overlays');
    const shell = origin?.closest<HTMLElement>('.frame-root');
    const id = shell?.dataset.frameOverlayHost;
    const overlayHost =
      host ?? (id ? (document.getElementById(id) ?? undefined) : undefined);
    return {
      area: overlayHost ?? shell?.querySelector<HTMLElement>('.frame-body'),
      host: overlayHost,
    };
  }
  function resolveBounds() {
    const area = owner().area;
    return area
      ? intersectOverlayBounds(area.getBoundingClientRect(), viewportBounds())
      : viewportBounds();
  }
  function updateFallback() {
    const next = resolveBounds(),
      current = fallback.value;
    if (
      next.left !== current.left ||
      next.top !== current.top ||
      next.width !== current.width ||
      next.height !== current.height
    )
      fallback.value = next;
  }
  onMounted(() => {
    if (boundary) return;
    updateFallback();
    window.addEventListener('resize', updateFallback);
    window.addEventListener('scroll', updateFallback, true);
    const area = owner().area;
    if (area) {
      observer = new ResizeObserver(updateFallback);
      observer.observe(area);
    }
  });
  onBeforeUnmount(() => {
    if (!boundary) {
      window.removeEventListener('resize', updateFallback);
      window.removeEventListener('scroll', updateFallback, true);
    }
    observer?.disconnect();
  });
  function getBounds(): OverlayBounds {
    if (boundary) return boundary.bounds.value;
    // Track fallback changes, but read the anchor's current geometry on each placement.
    void fallback.value;
    return resolveBounds();
  }
  const target = computed(() => {
    void fallback.value;
    return boundary?.target.value ?? owner().host ?? 'body';
  });
  return {
    active,
    scale,
    /** Physical boundary expressed in zoomed UI units for surface size limits. */
    layoutBounds: computed(() => {
      const area = getBounds();
      return {
        left: area.left / scale.value,
        top: area.top / scale.value,
        width: area.width / scale.value,
        height: area.height / scale.value,
      };
    }),
    bounds: boundary?.bounds ?? fallback,
    target,
    floatingTarget: computed(
      () => findOverlayOutlet(anchor?.()) ?? outlet?.value ?? target.value
    ),
    getBounds,
  };
}

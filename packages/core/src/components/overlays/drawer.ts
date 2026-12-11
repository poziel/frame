import {computed, ref} from 'vue';

/** Physical edge occupied by a drawer. */
export type DrawerSide = 'left' | 'right' | 'top' | 'bottom';

/** Maps a physical edge to Reka's swipe-to-dismiss direction. */
export const drawerSwipe = {
  left: 'left',
  right: 'right',
  top: 'up',
  bottom: 'down',
} as const;

/** Maps existing Reka drawer directions to physical edges. */
export const drawerSide = {
  left: 'left',
  right: 'right',
  up: 'top',
  down: 'bottom',
} as const;

/** Whether the drawer changes width when resized. */
export function horizontalDrawer(side: DrawerSide) {
  return side === 'left' || side === 'right';
}

/** Fits a preferred drawer size to the available width or height. */
export function useDrawerSize(
  side: () => DrawerSide,
  bounds: () => {width: number; height: number},
  initialSize: () => number | undefined
) {
  const horizontal = computed(() => horizontalDrawer(side()));
  const available = computed(() =>
    horizontal.value ? bounds().width : bounds().height
  );
  const minimum = computed(() =>
    Math.min(available.value, horizontal.value ? 200 : 120)
  );
  const userSize = ref<number>();
  const size = computed({
    get() {
      const preferred =
        userSize.value ?? initialSize() ?? (horizontal.value ? 380 : 320);
      return Math.min(available.value, Math.max(minimum.value, preferred));
    },
    set(value: number) {
      userSize.value = value;
    },
  });
  return {available, horizontal, minimum, size};
}

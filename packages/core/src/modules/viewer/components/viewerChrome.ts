import type {InjectionKey, Ref} from 'vue';

/** Portal destinations for controls owned by the active fullscreen renderer. */
export const viewerChromeKey: InjectionKey<{
  mode: Ref<HTMLElement | undefined>;
  actions: Ref<HTMLElement | undefined>;
  navigation: Ref<HTMLElement | undefined>;
}> = Symbol('viewer chrome');

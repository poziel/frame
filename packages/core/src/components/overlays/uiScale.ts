import type {InjectionKey, Ref} from 'vue';

/** Physical scale shared with owned portals; nested shells compose their own zoom. */
export const uiScaleKey: InjectionKey<Readonly<Ref<number>>> =
  Symbol('frame-ui-scale');

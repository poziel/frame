import {shallowReactive} from 'vue';

/** Retains one custom component while its presentation moves into overflow. */
export class MenuCustomPool {

  /** Current visible outlet, keyed by the original registration. */
  readonly targets = shallowReactive(new Map<string, HTMLElement>());

  /** Components mount lazily, then survive subsequent presentation changes. */
  readonly initialized = shallowReactive(new Set<string>());

  /** Claims an outlet and releases only that exact claim when it disappears. */
  attach(id: string, element: HTMLElement): () => void {
    this.initialized.add(id);
    this.targets.set(id, element);
    return () => {
      if (this.targets.get(id) === element) this.targets.delete(id);
    };
  }
}

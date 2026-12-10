import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  ViewContainerRef,
} from '@angular/core';
import { DialogOutletRegistry } from '../dialog-outlet-registry.service';

/**
 * Single application-level anchor where `DialogService` dynamically mounts
 * `DialogHostComponent` instances. Place `<app-dialog-outlet />` once near the root
 * of the application (e.g. `app.html`).
 */
@Component({
  selector: 'app-dialog-outlet',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DialogOutletComponent {
  readonly #vcr = inject(ViewContainerRef);
  readonly #outletRegistry = inject(DialogOutletRegistry);
  readonly #destroyRef = inject(DestroyRef);

  constructor() {
    this.#outletRegistry.register(this.#vcr);
    this.#destroyRef.onDestroy(() => {
      this.#outletRegistry.unregister(this.#vcr);
    });
  }
}

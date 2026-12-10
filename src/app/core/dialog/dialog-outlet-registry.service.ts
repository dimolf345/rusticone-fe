import { Service, ViewContainerRef } from '@angular/core';

/**
 * Internal registry holding the single root-level `ViewContainerRef` provided by
 * `DialogOutletComponent`. Kept separate from `DialogService` so the public service API
 * stays clean and free of outlet-registration plumbing.
 */
@Service()
export class DialogOutletRegistry {
  #outletVcr: ViewContainerRef | null = null;

  register(vcr: ViewContainerRef): void {
    this.#outletVcr = vcr;
  }

  unregister(vcr: ViewContainerRef): void {
    if (this.#outletVcr === vcr) {
      this.#outletVcr = null;
    }
  }

  getOutlet(): ViewContainerRef {
    if (!this.#outletVcr) {
      throw new Error(
        'DialogService: No DialogOutletComponent is mounted. Place <app-dialog-outlet /> once near the root of the application.',
      );
    }
    return this.#outletVcr;
  }
}

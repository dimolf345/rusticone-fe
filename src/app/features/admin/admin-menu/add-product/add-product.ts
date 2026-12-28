import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { AlertService, APP_PATHS, IProduct } from '@core';
import { ProductsService } from '@core/services/products.service';
import { catchError, EMPTY, finalize, Observable, take, tap } from 'rxjs';
import { ProductForm } from '../product-form/product-form';

@Component({
  selector: 'app-add-product',
  imports: [ProductForm],
  templateUrl: './add-product.html',
  styles: `
    :host {
      display: block;
      width: 100%;
      height: 100%;
      overflow: hidden;
    }
  `,

  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class AddProduct {
  // #region DEPENDENCIES
  #router = inject(Router);
  #productsService = inject(ProductsService);
  #alertService = inject(AlertService);
  #destroyRef = inject(DestroyRef);
  // #endregion

  readonly isSubmitting = signal(false);

  onSaveProduct(productPayload: IProduct): void {
    this.createProductRequest(productPayload)
      .pipe(takeUntilDestroyed(this.#destroyRef))
      .subscribe();
  }

  createProductRequest(request: IProduct): Observable<unknown> {
    this.isSubmitting.set(true);
    return this.#productsService.createProduct(request).pipe(
      take(1),
      tap(() => {
        this.#alertService.success('Prodotto creato con successo!');
        this.#router.navigate([APP_PATHS.DASHBOARD.ADMIN_MENU]);
      }),
      catchError(() => EMPTY),
      finalize(() => {
        this.isSubmitting.set(false);
      }),
    );
  }
}

export { AddProduct };

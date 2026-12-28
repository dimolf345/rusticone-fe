import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { AlertService, APP_PATHS, IProduct } from '@core';
import { ProductsService } from '@core/services/products.service';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { heroArrowLeft, heroArrowPath, heroExclamationTriangle } from '@ng-icons/heroicons/outline';
import { catchError, EMPTY, finalize, Observable, take, tap } from 'rxjs';
import { ProductForm } from '../product-form/product-form';

@Component({
  selector: 'app-edit-product',
  imports: [ProductForm, RouterLink, NgIcon],
  templateUrl: './edit-product.html',
  styleUrl: './edit-product.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    provideIcons({
      heroArrowLeft,
      heroArrowPath,
      heroExclamationTriangle,
    }),
  ],
})
export default class EditProduct {
  // #region DEPENDENCIES
  #router = inject(Router);
  #productsService = inject(ProductsService);
  #alertService = inject(AlertService);
  #destroyRef = inject(DestroyRef);
  // #endregion

  readonly productId = input<string>();

  readonly paths = APP_PATHS;
  readonly isSubmitting = signal(false);

  readonly productResource = rxResource({
    params: () => this.productId() || undefined,
    stream: ({ params: id }) => this.#productsService.getProductById(id),
  });

  retryLoad(): void {
    this.productResource.reload();
  }

  onSaveProduct(productPayload: IProduct): void {
    const id = this.productId();
    if (!id) return;

    this.updateProductRequest(id, productPayload)
      .pipe(takeUntilDestroyed(this.#destroyRef))
      .subscribe();
  }

  updateProductRequest(productId: string, request: IProduct): Observable<unknown> {
    this.isSubmitting.set(true);
    return this.#productsService.updateProduct(productId, request).pipe(
      take(1),
      tap(() => {
        this.#alertService.success('Prodotto aggiornato con successo!');
        this.#router.navigate([APP_PATHS.DASHBOARD.ADMIN_MENU]);
      }),
      catchError(() => EMPTY),
      finalize(() => {
        this.isSubmitting.set(false);
      }),
    );
  }
}

export { EditProduct };

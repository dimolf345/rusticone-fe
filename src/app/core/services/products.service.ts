import {
  HttpClient,
  HttpClientCommonOptions,
  HttpErrorResponse,
  httpResource,
  type HttpResourceRef,
} from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { API_ENDPOINTS } from '@core/constants/api-endpoints.constant';
import { IProduct } from '@core/models/product.model';
import { Product, ProductListSchema } from '@core/models/product.schema';
import { environment } from '@env/environment';
import { catchError, Observable, of, retry, switchMap, throwError } from 'rxjs';
import { ProductErrorHandlerService } from './product-error-handler.service';

@Service()
export class ProductsService {
  #http = inject(HttpClient);
  #productErrorHandler = inject(ProductErrorHandlerService);
  #httpOptions = {
    withCredentials: true,
  };

  get baseUrl(): string {
    return `${environment.apiUrl}${API_ENDPOINTS.PRODUCTS.ROOT}`;
  }

  uploadProductImages(images: File[]) {
    const url = `${environment.apiUrl}${API_ENDPOINTS.UPLOADS.UPLOAD_PRODUCT_IMAGE}`;
    const formData = new FormData();
    images.forEach((image) => formData.append('images', image));

    const httpOptions: HttpClientCommonOptions = {
      ...this.#httpOptions,
      observe: 'events',
    };

    return this.#http.post(url, formData, httpOptions);
  }

  getProductsResource(): HttpResourceRef<Product[]> {
    const url = `${environment.apiUrl}${API_ENDPOINTS.PRODUCTS.ROOT}`;
    return httpResource<Product[]>(() => url, {
      parse: ProductListSchema.parse,
      defaultValue: [],
    });
  }

  createProduct(product: IProduct) {
    const httpOptions = { ...this.#httpOptions };
    return this.#http.post(this.baseUrl, product, httpOptions).pipe(
      catchError((err: HttpErrorResponse) => {
        this.#productErrorHandler.handle(err);
        return throwError(() => err);
      }),
    );
  }

  deleteProduct(productId: string, productName?: string): Observable<void> {
    const httpOptions = { ...this.#httpOptions };
    const url = `${this.baseUrl}/${productId}`;

    return this.#http.delete<void>(url, httpOptions).pipe(
      retry({
        delay: (err: HttpErrorResponse) =>
          this.#productErrorHandler
            .handleAsync<boolean>(err, {
              retryable: true,
              dialog: productName ? { entityName: productName } : undefined,
            })
            .pipe(switchMap((shouldRetry) => (shouldRetry ? of(true) : throwError(() => err)))),
      }),
    );
  }
}

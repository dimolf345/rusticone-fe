import {
  HttpClient,
  HttpErrorResponse,
  HttpEvent,
  httpResource,
  type HttpResourceRef,
} from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { API_ENDPOINTS } from '@core/constants/api-endpoints.constant';
import { IProduct, IUploadResult } from '@core/models/product.model';
import { Product, ProductListSchema, SingleProductSchema } from '@core/models/product.schema';
import { environment } from '@env/environment';
import { catchError, map, Observable, of, retry, switchMap, throwError } from 'rxjs';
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

  uploadProductImages(images: File[]): Observable<HttpEvent<IUploadResult>> {
    const url = `${environment.apiUrl}${API_ENDPOINTS.UPLOADS.UPLOAD_PRODUCT_IMAGE}`;
    const formData = new FormData();
    images.forEach((image) => formData.append('images', image));

    return this.#http.post<IUploadResult>(url, formData, {
      ...this.#httpOptions,
      observe: 'events',
      reportProgress: true,
    });
  }

  getProductsResource(): HttpResourceRef<Product[]> {
    const url = `${environment.apiUrl}${API_ENDPOINTS.PRODUCTS.ROOT}`;
    return httpResource<Product[]>(() => url, {
      parse: ProductListSchema.parse,
      defaultValue: [],
    });
  }

  getProductById(productId: string): Observable<Product> {
    const httpOptions = { ...this.#httpOptions };
    const url = `${this.baseUrl}/${productId}`;

    return this.#http.get<unknown>(url, httpOptions).pipe(
      map((res) => SingleProductSchema.parse(res)),
      catchError((err: HttpErrorResponse) => {
        this.#productErrorHandler.handle(err);
        return throwError(() => err);
      }),
    );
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

  updateProduct(productId: string, product: Partial<IProduct>): Observable<Product> {
    const httpOptions = { ...this.#httpOptions };
    const url = `${this.baseUrl}/${productId}`;

    return this.#http.patch<Product>(url, product, httpOptions).pipe(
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

import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { API_ENDPOINTS } from '@core/constants/api-endpoints.constant';
import { ICreateQuotePayload, IQuote, IUpdateQuotePayload } from '@core/models/quote.model';
import { environment } from '@env/environment';
import { Observable } from 'rxjs';

/**
 * Service managing quote creation and partial updates against `/api/quotes`.
 */
@Service()
export class QuotesService {
  readonly #http = inject(HttpClient);
  readonly #httpOptions = {
    withCredentials: true,
  };

  get baseUrl(): string {
    return `${environment.apiUrl}${API_ENDPOINTS.QUOTES.ROOT}`;
  }

  /**
   * Creates a new buffet quote (`POST /api/quotes`).
   */
  createQuote(payload: ICreateQuotePayload): Observable<IQuote> {
    const httpOptions = { ...this.#httpOptions };
    return this.#http.post<IQuote>(this.baseUrl, payload, httpOptions);
  }

  /**
   * Updates an existing buffet quote (`PATCH /api/quotes/:quoteId`).
   */
  updateQuote(quoteId: string, payload: IUpdateQuotePayload): Observable<IQuote> {
    const httpOptions = { ...this.#httpOptions };
    const url = `${this.baseUrl}/${quoteId}`;
    return this.#http.patch<IQuote>(url, payload, httpOptions);
  }
}

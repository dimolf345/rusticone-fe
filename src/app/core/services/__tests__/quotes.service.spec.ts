import { HttpErrorResponse, HttpStatusCode, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '@env/environment';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_ENDPOINTS } from '../../constants/api-endpoints.constant';
import { ICreateQuotePayload, IQuote, IUpdateQuotePayload } from '../../models/quote.model';
import { QuotesService } from '../quotes.service';

describe('QuotesService', () => {
  let service: QuotesService;
  let httpMock: HttpTestingController;

  const baseUrl = `${environment.apiUrl}${API_ENDPOINTS.QUOTES.ROOT}`;

  const mockQuotePayload: ICreateQuotePayload = {
    userId: 'user-123',
    requestedPeople: 25,
    dietaryNotes: 'Due ospiti celiaci',
    products: [{ productId: 'p1', quantity: 5, size: 6 }],
    deliveryAddress: {
      street: 'Via Roma 42',
      unit: 'Scala B',
      city: 'Lecce',
      zipCode: '73100',
      notes: 'Citofono Rossi',
    },
    deliveryDate: '2027-05-20T19:00:00.000Z',
    initialPrice: 300,
    finalPrice: 300,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [QuotesService, provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(QuotesService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created with /api/quotes base URL', () => {
    expect(service).toBeTruthy();
    expect(service.baseUrl).toBe(baseUrl);
    expect(service.baseUrl.endsWith('/api/quotes')).toBe(true);
  });

  describe('createQuote', () => {
    it('should perform POST request to /api/quotes with credentials and quote payload', () => {
      const nextSpy = vi.fn();
      const createdQuote: IQuote = {
        id: 'quote-1',
        ...mockQuotePayload,
      };

      service.createQuote(mockQuotePayload).subscribe({ next: nextSpy });

      const req = httpMock.expectOne(baseUrl);
      expect(req.request.method).toBe('POST');
      expect(req.request.withCredentials).toBe(true);
      expect(req.request.body).toEqual(mockQuotePayload);
      req.flush(createdQuote);

      expect(nextSpy).toHaveBeenCalledWith(createdQuote);
    });

    it('should propagate HTTP errors when createQuote fails', () => {
      const errorSpy = vi.fn();

      service.createQuote(mockQuotePayload).subscribe({ error: errorSpy });

      const req = httpMock.expectOne(baseUrl);
      expect(req.request.method).toBe('POST');
      req.flush(
        { message: 'Validazione preventivo fallita' },
        { status: HttpStatusCode.BadRequest, statusText: 'Bad Request' },
      );

      expect(errorSpy).toHaveBeenCalledTimes(1);
      expect(errorSpy.mock.calls[0][0]).toBeInstanceOf(HttpErrorResponse);
    });
  });

  describe('updateQuote', () => {
    it('should perform PATCH request to /api/quotes/:quoteId with credentials and partial payload', () => {
      const nextSpy = vi.fn();
      const updatePayload: IUpdateQuotePayload = {
        requestedPeople: 30,
        deliveryAddress: {
          street: 'Via Libertini 10',
          city: 'Lecce',
          zipCode: '73100',
        },
      };
      const updatedQuote: IQuote = {
        id: 'quote-1',
        ...mockQuotePayload,
        ...updatePayload,
      };

      service.updateQuote('quote-1', updatePayload).subscribe({ next: nextSpy });

      const req = httpMock.expectOne(`${baseUrl}/quote-1`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.withCredentials).toBe(true);
      expect(req.request.body).toEqual(updatePayload);
      req.flush(updatedQuote);

      expect(nextSpy).toHaveBeenCalledWith(updatedQuote);
    });

    it('should propagate HTTP errors when updateQuote fails', () => {
      const errorSpy = vi.fn();

      service.updateQuote('quote-1', { requestedPeople: 40 }).subscribe({ error: errorSpy });

      const req = httpMock.expectOne(`${baseUrl}/quote-1`);
      expect(req.request.method).toBe('PATCH');
      req.flush(
        { message: 'Preventivo non trovato' },
        { status: HttpStatusCode.NotFound, statusText: 'Not Found' },
      );

      expect(errorSpy).toHaveBeenCalledTimes(1);
      expect(errorSpy.mock.calls[0][0]).toBeInstanceOf(HttpErrorResponse);
    });
  });
});

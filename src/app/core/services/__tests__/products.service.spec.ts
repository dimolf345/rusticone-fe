import { HttpErrorResponse, HttpStatusCode, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '@env/environment';
import { createMockAlertService, MockAlertService } from '@mocks';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_ENDPOINTS } from '../../constants/api-endpoints.constant';
import { ConfirmDialogComponent, DialogService } from '../../dialog';
import { IProduct } from '../../models/product.model';
import { AlertService } from '../alert.service';
import { ProductErrorHandlerService } from '../product-error-handler.service';
import { ProductsService } from '../products.service';

describe('ProductsService', () => {
  let service: ProductsService;
  let httpMock: HttpTestingController;
  let dialogService: DialogService;
  let mockAlertService: MockAlertService;

  const baseUrl = `${environment.apiUrl}${API_ENDPOINTS.PRODUCTS.ROOT}`;

  beforeEach(() => {
    mockAlertService = createMockAlertService();

    TestBed.configureTestingModule({
      providers: [
        ProductsService,
        ProductErrorHandlerService,
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AlertService, useValue: mockAlertService },
      ],
    });

    service = TestBed.inject(ProductsService);
    httpMock = TestBed.inject(HttpTestingController);
    dialogService = TestBed.inject(DialogService);
  });

  afterEach(() => {
    dialogService.closeAll();
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
    expect(service.baseUrl).toBe(baseUrl);
  });

  describe('deleteProduct', () => {
    it('should perform DELETE request with credentials and complete on success', () => {
      const nextSpy = vi.fn();
      const completeSpy = vi.fn();

      service.deleteProduct('p1', 'Pizza Margherita').subscribe({
        next: nextSpy,
        complete: completeSpy,
      });

      const req = httpMock.expectOne(`${baseUrl}/p1`);
      expect(req.request.method).toBe('DELETE');
      expect(req.request.withCredentials).toBe(true);
      req.flush(null);

      expect(nextSpy).toHaveBeenCalledTimes(1);
      expect(completeSpy).toHaveBeenCalledTimes(1);
    });

    it('should open the pre-defined retry modal on failure and retry DELETE when confirmed', () => {
      const nextSpy = vi.fn();
      const errorSpy = vi.fn();
      const completeSpy = vi.fn();

      service.deleteProduct('p1', 'Pizza Margherita').subscribe({
        next: nextSpy,
        error: errorSpy,
        complete: completeSpy,
      });

      // 1st attempt fails
      const firstReq = httpMock.expectOne(`${baseUrl}/p1`);
      firstReq.flush(
        { message: 'Errore temporaneo del server' },
        { status: HttpStatusCode.InternalServerError, statusText: 'Server Error' },
      );

      const openDialogs = dialogService.getOpenDialogs();
      expect(openDialogs.length).toBe(1);
      const retryInstance = openDialogs[0].instance as ConfirmDialogComponent;
      expect(retryInstance.data.title).toBe('Eliminazione non riuscita');
      expect(retryInstance.data.entityName).toBe('Pizza Margherita');
      expect(retryInstance.data.confirmLabel).toBe('Riprova');

      // Admin clicks "Riprova"
      retryInstance.onConfirm();

      // 2nd attempt succeeds
      const secondReq = httpMock.expectOne(`${baseUrl}/p1`);
      expect(secondReq.request.method).toBe('DELETE');
      secondReq.flush(null);

      expect(errorSpy).not.toHaveBeenCalled();
      expect(nextSpy).toHaveBeenCalledTimes(1);
      expect(completeSpy).toHaveBeenCalledTimes(1);
    });

    it('should propagate HttpErrorResponse without retrying when admin cancels the retry modal', () => {
      const nextSpy = vi.fn();
      const errorSpy = vi.fn();

      service.deleteProduct('p1', 'Pizza Margherita').subscribe({
        next: nextSpy,
        error: errorSpy,
      });

      const req = httpMock.expectOne(`${baseUrl}/p1`);
      req.flush(
        { message: 'Server unavailable' },
        { status: HttpStatusCode.ServiceUnavailable, statusText: 'Service Unavailable' },
      );

      const openDialogs = dialogService.getOpenDialogs();
      expect(openDialogs.length).toBe(1);
      const retryInstance = openDialogs[0].instance as ConfirmDialogComponent;

      retryInstance.onCancel();

      expect(nextSpy).not.toHaveBeenCalled();
      expect(errorSpy).toHaveBeenCalledTimes(1);
      expect(errorSpy.mock.calls[0][0]).toBeInstanceOf(HttpErrorResponse);
    });
  });

  describe('createProduct', () => {
    it('should delegate createProduct HTTP errors to ProductErrorHandlerService', () => {
      const productPayload: IProduct = {
        name: 'Focaccia Barese',
        basePrice: 6,
        size: [1],
        categories: ['Focacce'],
        available: true,
        productImages: [],
        description: 'Con pomodorini e olive',
        suggestedQuantity: 1,
        addons: [],
      };
      const errorSpy = vi.fn();

      service.createProduct(productPayload).subscribe({ error: errorSpy });

      const req = httpMock.expectOne(baseUrl);
      expect(req.request.method).toBe('POST');
      req.flush(
        { message: 'Validazione fallita' },
        { status: HttpStatusCode.BadRequest, statusText: 'Bad Request' },
      );

      expect(errorSpy).toHaveBeenCalledTimes(1);
      expect(mockAlertService.show).toHaveBeenCalled();
    });
  });

  describe('getProductById', () => {
    it('should perform GET request with credentials and parse the returned product', () => {
      const nextSpy = vi.fn();
      const mockResponse = {
        _id: 'p1',
        name: 'Pizza Margherita',
        basePrice: 8.5,
        size: [1, 6],
        categories: ['Pizza'],
        available: true,
        productImages: ['https://example.com/margherita.jpg'],
        description: 'Pomodoro e mozzarella',
        suggestedQuantity: 1,
        addons: ['Bufala'],
      };

      service.getProductById('p1').subscribe({ next: nextSpy });

      const req = httpMock.expectOne(`${baseUrl}/p1`);
      expect(req.request.method).toBe('GET');
      expect(req.request.withCredentials).toBe(true);
      req.flush(mockResponse);

      expect(nextSpy).toHaveBeenCalledWith(mockResponse);
    });

    it('should delegate getProductById HTTP errors to ProductErrorHandlerService', () => {
      const errorSpy = vi.fn();

      service.getProductById('missing-id').subscribe({ error: errorSpy });

      const req = httpMock.expectOne(`${baseUrl}/missing-id`);
      expect(req.request.method).toBe('GET');
      req.flush(
        { message: 'Not found' },
        { status: HttpStatusCode.NotFound, statusText: 'Not Found' },
      );

      expect(errorSpy).toHaveBeenCalledTimes(1);
      expect(mockAlertService.show).toHaveBeenCalled();
    });
  });

  describe('updateProduct', () => {
    const updatedPayload: IProduct = {
      name: 'Pizza Margherita DOP',
      basePrice: 10,
      size: [1, 6],
      categories: ['Pizza'],
      available: true,
      productImages: ['https://example.com/margherita.jpg'],
      description: 'Pomodoro San Marzano e mozzarella di bufala',
      suggestedQuantity: 1,
      addons: [],
    };

    it('should perform PATCH request to /products/:id with credentials and payload', () => {
      const nextSpy = vi.fn();

      service.updateProduct('p1', updatedPayload).subscribe({ next: nextSpy });

      const req = httpMock.expectOne(`${baseUrl}/p1`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.withCredentials).toBe(true);
      expect(req.request.body).toEqual(updatedPayload);
      req.flush({ id: 'p1', ...updatedPayload });

      expect(nextSpy).toHaveBeenCalledWith({ id: 'p1', ...updatedPayload });
    });

    it('should delegate updateProduct HTTP errors to ProductErrorHandlerService', () => {
      const errorSpy = vi.fn();

      service.updateProduct('p1', updatedPayload).subscribe({ error: errorSpy });

      const req = httpMock.expectOne(`${baseUrl}/p1`);
      expect(req.request.method).toBe('PATCH');
      req.flush(
        { message: 'Aggiornamento fallito' },
        { status: HttpStatusCode.BadRequest, statusText: 'Bad Request' },
      );

      expect(errorSpy).toHaveBeenCalledTimes(1);
      expect(mockAlertService.show).toHaveBeenCalled();
    });
  });
});

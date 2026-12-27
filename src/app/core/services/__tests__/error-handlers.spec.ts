import { HttpErrorResponse, HttpStatusCode } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_ERROR_CONSTANTS } from '../../constants/error.constant';
import { ConfirmDialogComponent, DialogService } from '../../dialog';
import {
  createMockAlertService,
  MockAlertService,
  MockErrorAction,
  MockErrorHandler,
} from '@mocks';
import { ALERT_DURATION } from '../../models/alert.model';
import { AlertService } from '../alert.service';
import { AuthErrorHandlerService } from '../auth-error-handler.service';
import { AlertError, RetryDialogError } from '../error-handlers';
import { ProductErrorHandlerService } from '../product-error-handler.service';

class MockAction extends MockErrorAction<{ custom?: string }> {}
class TestErrorHandler extends MockErrorHandler<{ custom?: string }> {}

let mockAlertService: MockAlertService;

describe('Error Handlers', () => {
  describe('BaseErrorAction', () => {
    it('should set configuration properly and support fluent chaining', () => {
      const action = new MockAction();
      const returnedAction = action
        .setErrorActionConfig({
          errorStatus: [HttpStatusCode.NotFound],
          priority: 200,
          description: 'Test Not Found',
          context: { custom: 'configured' },
          predicate: (err) => err.status === 404,
        })
        .setContext({ custom: 'overridden' });

      expect(returnedAction).toBe(action);
      expect(action.errorStatus).toEqual([HttpStatusCode.NotFound]);
      expect(action.priority).toBe(200);
      expect(action.description).toBe('Test Not Found');
      expect(action.context).toEqual({ custom: 'overridden' });
      expect(action.predicate).toBeDefined();
    });
  });

  describe('BaseErrorHandler', () => {
    let errorHandler: TestErrorHandler;

    beforeEach(() => {
      errorHandler = new TestErrorHandler();
    });

    it('should initialize with empty custom handlers and null default handler', () => {
      expect(errorHandler.customErrorHandlers()).toEqual([]);
      expect(errorHandler.defaultErrorHandler()).toBeNull();
    });

    it('should execute matching custom handler by status code', () => {
      const handler400 = new MockAction();
      handler400.setErrorActionConfig({ errorStatus: [HttpStatusCode.BadRequest] });
      errorHandler.addCustomHandler(handler400);

      const error = new HttpErrorResponse({ status: HttpStatusCode.BadRequest });
      const callback = vi.fn();

      errorHandler.handle(error, { custom: 'runtime-info' }, callback);

      expect(handler400.execute).toHaveBeenCalledWith(error, { custom: 'runtime-info' });
      expect(callback).toHaveBeenCalledWith(error);
    });

    it('should match custom handler using predicate', () => {
      const handlerConflict = new MockAction();
      handlerConflict.setErrorActionConfig({
        errorStatus: [HttpStatusCode.Conflict],
        predicate: (err) => err.error?.message === 'Duplicate entry',
      });
      errorHandler.addCustomHandler(handlerConflict);

      const matchingError = new HttpErrorResponse({
        status: HttpStatusCode.Conflict,
        error: { message: 'Duplicate entry' },
      });

      const nonMatchingError = new HttpErrorResponse({
        status: HttpStatusCode.Conflict,
        error: { message: 'Other conflict' },
      });

      errorHandler.handle(matchingError);
      expect(handlerConflict.execute).toHaveBeenCalledWith(matchingError, undefined);

      handlerConflict.execute.mockClear();
      errorHandler.handle(nonMatchingError);
      expect(handlerConflict.execute).not.toHaveBeenCalled();
    });

    it('should filter custom handlers by endpoint URL', () => {
      const registerHandler = new MockAction();
      registerHandler.setErrorActionConfig({
        errorStatus: [HttpStatusCode.Conflict],
        urls: ['/auth/register'],
      });
      errorHandler.addCustomHandler(registerHandler);

      const registerError = new HttpErrorResponse({
        status: HttpStatusCode.Conflict,
        url: 'http://localhost:3000/api/auth/register',
      });

      const profileError = new HttpErrorResponse({
        status: HttpStatusCode.Conflict,
        url: 'http://localhost:3000/api/auth/profile',
      });

      errorHandler.handle(registerError);
      expect(registerHandler.execute).toHaveBeenCalledWith(registerError, undefined);

      registerHandler.execute.mockClear();
      errorHandler.handle(profileError);
      expect(registerHandler.execute).not.toHaveBeenCalled();
    });

    it('should prioritize higher priority handler when both match', () => {
      const lowPriority = new MockAction();
      lowPriority.setErrorActionConfig({
        errorStatus: [HttpStatusCode.BadRequest],
        priority: 10,
      });

      const highPriority = new MockAction();
      highPriority.setErrorActionConfig({
        errorStatus: [HttpStatusCode.BadRequest],
        priority: 50,
      });

      errorHandler.addCustomHandler(lowPriority);
      errorHandler.addCustomHandler(highPriority);

      const error = new HttpErrorResponse({ status: HttpStatusCode.BadRequest });
      errorHandler.handle(error);

      expect(highPriority.execute).toHaveBeenCalled();
      expect(lowPriority.execute).not.toHaveBeenCalled();
    });

    it('should fallback to default error handler if no custom handler matches', () => {
      const defaultHandler = new MockAction();
      errorHandler.setDefaultHandler(defaultHandler);

      const error = new HttpErrorResponse({ status: HttpStatusCode.InternalServerError });
      errorHandler.handle(error);

      expect(defaultHandler.execute).toHaveBeenCalledWith(error, undefined);
    });

    it('should normalize Observable, Promise, and synchronous action results via handleAsync', async () => {
      const asyncObsHandler = new MockAction();
      asyncObsHandler.execute.mockReturnValue(of('retried'));
      asyncObsHandler.setErrorActionConfig({ errorStatus: [HttpStatusCode.ServiceUnavailable] });
      errorHandler.addCustomHandler(asyncObsHandler);

      const error503 = new HttpErrorResponse({ status: HttpStatusCode.ServiceUnavailable });
      const callback = vi.fn();
      const resultSpy = vi.fn();

      errorHandler.handleAsync<string>(error503, { custom: 'async' }, callback).subscribe(resultSpy);

      expect(asyncObsHandler.execute).toHaveBeenCalledWith(error503, { custom: 'async' });
      expect(resultSpy).toHaveBeenCalledWith('retried');
      expect(callback).toHaveBeenCalledWith(error503);
    });
  });

  describe('AlertError', () => {
    beforeEach(() => {
      mockAlertService = createMockAlertService();
    });

    it('should trigger AlertService show with backend error payload message and default settings', () => {
      const alertError = new AlertError(mockAlertService as unknown as AlertService);
      const error = new HttpErrorResponse({
        status: HttpStatusCode.Unauthorized,
        error: { message: 'Credenziali non valide' },
      });

      alertError.execute(error);

      expect(mockAlertService.show).toHaveBeenCalledWith({
        type: 'error',
        message: 'Credenziali non valide',
        closeTime: ALERT_DURATION.DEFAULT,
        icon: null,
      });
    });

    it('should respect action-configured context with custom closeTime and message', () => {
      const alertError = new AlertError(mockAlertService as unknown as AlertService).setErrorActionConfig({
        context: {
          message: 'Errore personalizzato',
          closeTime: ALERT_DURATION.SHORT,
          type: 'warning',
        },
      });

      const error = new HttpErrorResponse({ status: HttpStatusCode.BadRequest });
      alertError.execute(error);

      expect(mockAlertService.show).toHaveBeenCalledWith({
        type: 'warning',
        message: 'Errore personalizzato',
        closeTime: ALERT_DURATION.SHORT,
        icon: null,
      });
    });

    it('should allow runtime context overrides at execution callsite', () => {
      const alertError = new AlertError(mockAlertService as unknown as AlertService, {
        message: 'Default msg',
        closeTime: ALERT_DURATION.DEFAULT,
      });

      const error = new HttpErrorResponse({ status: HttpStatusCode.BadRequest });
      alertError.execute(error, {
        message: 'Runtime override msg',
        closeTime: ALERT_DURATION.LONG,
        title: 'Attenzione',
      });

      expect(mockAlertService.show).toHaveBeenCalledWith({
        type: 'error',
        message: 'Runtime override msg',
        closeTime: ALERT_DURATION.LONG,
        icon: null,
        title: 'Attenzione',
      });
    });
  });

  describe('AuthErrorHandlerService', () => {
    let authErrorHandler: AuthErrorHandlerService;

    beforeEach(() => {
      vi.clearAllMocks();
      mockAlertService = createMockAlertService();
      TestBed.configureTestingModule({
        providers: [
          AuthErrorHandlerService,
          { provide: AlertService, useValue: mockAlertService },
        ],
      });
      authErrorHandler = TestBed.inject(AuthErrorHandlerService);
    });

    it('should correctly handle user already registered conflict (409)', () => {
      const error409 = new HttpErrorResponse({
        status: HttpStatusCode.Conflict,
        url: '/auth/register',
        error: { message: AUTH_ERROR_CONSTANTS.UserExists },
      });

      authErrorHandler.handle(error409);

      expect(mockAlertService.show).toHaveBeenCalledWith({
        type: 'error',
        message: "L' utente risulta già registrato!",
        closeTime: ALERT_DURATION.DEFAULT,
        icon: null,
      });
    });

    it('should correctly handle wrong credentials unauthorized (401)', () => {
      const error401 = new HttpErrorResponse({
        status: HttpStatusCode.Unauthorized,
        url: '/auth/login',
        error: { message: 'Invalid credentials' },
      });

      authErrorHandler.handle(error401);

      expect(mockAlertService.show).toHaveBeenCalledWith({
        type: 'error',
        message: 'Le credenziali inserite non sono valide!',
        closeTime: ALERT_DURATION.SHORT,
        icon: null,
      });
    });

    it('should fallback to default error alert on unhandled error', () => {
      const genericError = new HttpErrorResponse({
        status: HttpStatusCode.InternalServerError,
        error: { message: 'Internal Server Error' },
      });

      authErrorHandler.handle(genericError);

      expect(mockAlertService.show).toHaveBeenCalledWith({
        type: 'error',
        message: 'Internal Server Error',
        closeTime: ALERT_DURATION.DEFAULT,
        icon: null,
      });
    });
  });

  describe('RetryDialogError', () => {
    let dialogService: DialogService;

    beforeEach(() => {
      TestBed.configureTestingModule({});
      dialogService = TestBed.inject(DialogService);
    });

    it('should open retry modal and emit true (and call onRetry) when confirmed', () => {
      const retryError = new RetryDialogError(dialogService, {
        dialog: { title: 'Eliminazione non riuscita' },
      });
      const onRetry = vi.fn();
      const onCancel = vi.fn();
      const resultSpy = vi.fn();

      const error = new HttpErrorResponse({
        status: HttpStatusCode.InternalServerError,
        error: { message: 'Database temporaneamente non disponibile' },
      });

      retryError
        .execute(error, {
          dialog: { entityName: 'Pizza Margherita' },
          onRetry,
          onCancel,
        })
        .subscribe(resultSpy);

      const dialogRef = dialogService.getOpenDialogs()[0];
      const dialogInstance = dialogRef.instance as ConfirmDialogComponent;
      expect(dialogInstance.data.title).toBe('Eliminazione non riuscita');
      expect(dialogInstance.data.entityName).toBe('Pizza Margherita');
      expect(dialogInstance.data.description).toBe('Database temporaneamente non disponibile');

      dialogInstance.onConfirm();

      expect(resultSpy).toHaveBeenCalledWith(true);
      expect(onRetry).toHaveBeenCalledTimes(1);
      expect(onCancel).not.toHaveBeenCalled();
    });

    it('should emit false (and call onCancel) when retry modal is cancelled', () => {
      const retryError = new RetryDialogError(dialogService);
      const onRetry = vi.fn();
      const onCancel = vi.fn();
      const resultSpy = vi.fn();

      retryError
        .execute(new HttpErrorResponse({ status: HttpStatusCode.BadGateway }), {
          onRetry,
          onCancel,
        })
        .subscribe(resultSpy);

      const dialogInstance = dialogService.getOpenDialogs()[0].instance as ConfirmDialogComponent;
      dialogInstance.onCancel();

      expect(resultSpy).toHaveBeenCalledWith(false);
      expect(onCancel).toHaveBeenCalledTimes(1);
      expect(onRetry).not.toHaveBeenCalled();
    });
  });

  describe('ProductErrorHandlerService', () => {
    let productErrorHandler: ProductErrorHandlerService;
    let dialogService: DialogService;

    beforeEach(() => {
      vi.clearAllMocks();
      mockAlertService = createMockAlertService();
      TestBed.configureTestingModule({
        providers: [
          ProductErrorHandlerService,
          { provide: AlertService, useValue: mockAlertService },
        ],
      });
      productErrorHandler = TestBed.inject(ProductErrorHandlerService);
      dialogService = TestBed.inject(DialogService);
    });

    it('should open retry modal and emit boolean via handleAsync when retryable is true', () => {
      const confirmRetrySpy = vi.spyOn(dialogService, 'confirmRetry');
      const resultSpy = vi.fn();
      const error500 = new HttpErrorResponse({
        status: HttpStatusCode.InternalServerError,
        url: '/products/p1',
      });

      productErrorHandler
        .handleAsync<boolean>(error500, {
          retryable: true,
          dialog: { entityName: 'Rustico Leccese' },
        })
        .subscribe(resultSpy);

      expect(confirmRetrySpy).toHaveBeenCalledTimes(1);
      const openDialog = dialogService.getOpenDialogs()[0];
      expect(openDialog).toBeDefined();

      (openDialog.instance as ConfirmDialogComponent).onConfirm();
      expect(resultSpy).toHaveBeenCalledWith(true);
    });

    it('should show 404 alert when product is not found and no onRetry callback is provided', () => {
      const error404 = new HttpErrorResponse({
        status: HttpStatusCode.NotFound,
        url: '/products/p99',
      });

      productErrorHandler.handle(error404);

      expect(mockAlertService.show).toHaveBeenCalledWith({
        type: 'error',
        message: 'Il prodotto richiesto non è stato trovato.',
        closeTime: ALERT_DURATION.DEFAULT,
        icon: null,
      });
    });

    it('should fallback to default product error alert on unhandled non-retryable error', () => {
      const error500 = new HttpErrorResponse({
        status: HttpStatusCode.InternalServerError,
        url: '/products',
      });

      productErrorHandler.handle(error500);

      expect(mockAlertService.show).toHaveBeenCalledWith({
        type: 'error',
        message: "Si è verificato un errore durante l'operazione sul prodotto.",
        closeTime: ALERT_DURATION.DEFAULT,
        icon: null,
      });
    });
  });
});

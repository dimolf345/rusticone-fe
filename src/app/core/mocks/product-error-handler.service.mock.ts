import { HttpErrorResponse } from '@angular/common/http';
import { signal, WritableSignal } from '@angular/core';
import { Observable, of } from 'rxjs';
import { vi } from 'vitest';
import { IErrorAction } from '../models/error-handler.model';
import { IProductErrorContext } from '../services/product-error-handler.service';

export class MockProductErrorHandlerService {
  #customErrorHandlers: WritableSignal<IErrorAction<IProductErrorContext>[]> = signal([]);
  #defaultErrorHandler: WritableSignal<IErrorAction<IProductErrorContext> | null> = signal(null);

  readonly customErrorHandlers = this.#customErrorHandlers.asReadonly();
  readonly defaultErrorHandler = this.#defaultErrorHandler.asReadonly();

  defaultAlert = {
    errorStatus: undefined,
    priority: 0,
    description: 'Default product alert',
    predicate: undefined,
    urls: undefined,
    context: {},
    execute: vi.fn(),
    setErrorActionConfig: vi.fn().mockReturnThis(),
    setContext: vi.fn().mockReturnThis(),
  };

  retryProductOperation = {
    errorStatus: [],
    priority: 20,
    description: 'Opens the pre-defined retry modal when a product operation with onRetry fails',
    predicate: vi.fn(),
    urls: undefined,
    context: {},
    execute: vi.fn(),
    setErrorActionConfig: vi.fn().mockReturnThis(),
    setContext: vi.fn().mockReturnThis(),
  };

  productNotFound = {
    errorStatus: [404],
    priority: 10,
    description: 'Runs when the target product does not exist on the server (404)',
    predicate: undefined,
    urls: ['/products'],
    context: { message: 'Il prodotto richiesto non è stato trovato.' },
    execute: vi.fn(),
    setErrorActionConfig: vi.fn().mockReturnThis(),
    setContext: vi.fn().mockReturnThis(),
  };

  addCustomHandler = vi.fn((handler: IErrorAction<IProductErrorContext>): void => {
    this.#customErrorHandlers.update((handlers) => [...handlers, handler]);
  });

  setDefaultHandler = vi.fn((handler: IErrorAction<IProductErrorContext> | null): void => {
    this.#defaultErrorHandler.set(handler);
  });

  handle = vi.fn(
    (
      error: HttpErrorResponse,
      _context?: IProductErrorContext,
      callback?: (error: HttpErrorResponse) => void,
    ): void => {
      callback?.(error);
    },
  );

  handleAsync = vi.fn(
    <TResult = unknown>(
      error: HttpErrorResponse,
      _context?: IProductErrorContext,
      callback?: (error: HttpErrorResponse) => void,
    ): Observable<TResult> => {
      callback?.(error);
      return of(undefined as TResult);
    },
  );
}

export function createMockProductErrorHandlerService(): MockProductErrorHandlerService {
  return new MockProductErrorHandlerService();
}

export const mockProductErrorHandlerService = createMockProductErrorHandlerService();

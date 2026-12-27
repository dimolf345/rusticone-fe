import { HttpErrorResponse, HttpStatusCode } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { API_ENDPOINTS } from '../constants/api-endpoints.constant';
import { DialogService } from '../dialog';
import { IAlertItem } from '../models/alert.model';
import { IRetryDialogErrorContext } from '../models/error-handler.model';
import { AlertService } from './alert.service';
import { AlertError, BaseErrorHandler, RetryDialogError } from './error-handlers';

/**
 * Combined error context supported by {@link ProductErrorHandlerService} for alert and retry-modal strategies.
 */
export interface IProductErrorContext extends Partial<IAlertItem>, IRetryDialogErrorContext {}

/**
 * Domain-specific error handler service for product catalog and admin menu operations.
 *
 * Extends {@link BaseErrorHandler} to manage error strategies for product creation,
 * deletion (with interactive retry modal support), and lookup failures.
 */
@Service()
export class ProductErrorHandlerService extends BaseErrorHandler<IProductErrorContext> {
  #alertService = inject(AlertService);
  #dialogService = inject(DialogService);

  /** Default fallback action that displays a generic product error alert banner. */
  defaultAlert = new AlertError(this.#alertService, {
    message: "Si è verificato un errore durante l'operazione sul prodotto.",
  });

  /**
   * Retry modal action triggered when a retryable product operation fails and provides an `onRetry` callback.
   */
  retryProductOperation = new RetryDialogError(this.#dialogService, {
    dialog: {
      title: 'Eliminazione non riuscita',
      message: 'Non è stato possibile eliminare il prodotto. Vuoi riprovare?',
    },
  }).setErrorActionConfig({
    predicate: (_error: HttpErrorResponse, context?: IProductErrorContext) =>
      Boolean(context?.retryable || typeof context?.onRetry === 'function'),
    priority: 20,
    description: 'Opens the pre-defined retry modal when a retryable product operation fails',
  });

  /** Specialized alert action when a non-retryable product operation returns 404 Not Found. */
  productNotFound = new AlertError(this.#alertService).setErrorActionConfig({
    errorStatus: [HttpStatusCode.NotFound],
    urls: [API_ENDPOINTS.PRODUCTS.ROOT],
    priority: 10,
    description: 'Runs when the target product does not exist on the server (404)',
    context: {
      message: 'Il prodotto richiesto non è stato trovato.',
    },
  });

  constructor() {
    super();
    this.setDefaultHandler(this.defaultAlert);
    this.addCustomHandler(this.retryProductOperation);
    this.addCustomHandler(this.productNotFound);
  }
}

import { HttpErrorResponse, HttpStatusCode } from '@angular/common/http';
import { WritableSignal } from '@angular/core';
import { Observable } from 'rxjs';
import { IConfirmDialogData } from '../dialog/standard-dialogs/standard-dialogs.model';

/**
 * Predicate function used to evaluate whether an ErrorAction should handle a specific HttpErrorResponse.
 *
 * @template TContext The type of additional context passed during error evaluation.
 * @param error The HTTP error response returned by the backend or HttpClient.
 * @param context Optional context containing relevant request or payload metadata.
 * @returns `true` if the action should handle this error, `false` otherwise.
 */
export type ErrorPredicate<TContext = unknown> = (
  error: HttpErrorResponse,
  context?: TContext,
) => boolean;

/**
 * Callback function invoked after an error action has completed execution.
 *
 * @param error The HTTP error response that was handled.
 */
export type ErrorCallback = (error: HttpErrorResponse) => void;

/**
 * Configuration options for initializing or updating an IErrorAction.
 *
 * @template TContext The type of additional context used by the action.
 */
export type ErrorActionConfig<TContext = unknown> = Partial<Omit<IErrorAction<TContext>, 'execute'>>;

/**
 * Represents an individual error action strategy designed to handle specific HTTP errors.
 *
 * @template TContext The type of contextual metadata accepted by the action.
 */
export interface IErrorAction<TContext = unknown> {
  /** List of HTTP status codes that trigger this action (empty array matches any status). */
  errorStatus: HttpStatusCode[];

  /** Numeric priority used for sorting multiple matching actions (higher values execute first). */
  priority: number;

  /** Optional fine-grained condition function to validate error payload or context. */
  predicate?: ErrorPredicate<TContext>;

  /** Optional human-readable description of what this error action handles. */
  description?: string;

  /** Optional pre-configured static context or default values for this action. */
  context?: TContext;

  //** Optional list of api endpoints for which the error handling action should be valid*/
  urls?: string[];

  /**
   * Executes the error handling logic (e.g., displaying an alert, redirecting, logging).
   *
   * @param error The HTTP error response.
   * @param context Optional runtime context provided at the callsite.
   */
  execute(error: HttpErrorResponse, context?: TContext): unknown;
}

/**
 * Service contract responsible for registering, sorting, and dispatching error actions.
 *
 * @template TContext The type of contextual metadata managed by the handler.
 */
export interface IApiErrorHandler<TContext = unknown> {
  /** Reactive signal containing the list of registered custom error actions. */
  customErrorHandlers: WritableSignal<IErrorAction<TContext>[]>;

  /** Reactive signal containing the fallback error action when no custom action matches. */
  defaultErrorHandler: WritableSignal<IErrorAction<TContext> | null>;

  /**
   * Dispatches an HTTP error to the highest-priority matching custom action or default fallback.
   *
   * @param httpError The HTTP error response to handle.
   * @param context Optional runtime context to pass to the matching action.
   * @param callBack Optional callback invoked after handling completes.
   */
  handle(httpError: HttpErrorResponse, context?: TContext, callBack?: ErrorCallback): void;

  /**
   * Dispatches an HTTP error asynchronously and returns the matched action's outcome
   * normalized as an RxJS `Observable<TResult>`.
   *
   * Use `handleAsync` instead of {@link handle} whenever the error strategy involves
   * asynchronous work or user interaction (e.g. waiting for a retry confirmation modal
   * inside an RxJS `retry({ delay })` or `catchError` operator).
   *
   * Resolution & normalization behavior:
   * 1. Selects the highest-priority matching custom action (or `defaultErrorHandler`)
   *    using the exact same status, URL, and predicate rules as {@link handle}.
   * 2. If no handler matches and no default handler is configured, invokes `callBack`
   *    and returns `of(undefined)`.
   * 3. Executes `handler.execute(httpError, context)` and normalizes its return value:
   *    - `Observable<TResult>` -> returned directly (e.g. `RetryDialogError`).
   *    - `Promise<TResult>` -> wrapped with `from(result)`.
   *    - Synchronous value or `void` (e.g. `AlertError`) -> wrapped with `of(result)`.
   * 4. Invokes `callBack?.(httpError)` via `tap` each time the normalized stream emits.
   *
   * @template TResult Expected value type emitted by the matched error action.
   * @param httpError The HTTP error response to handle.
   * @param context Optional runtime context to pass to the matching action.
   * @param callBack Optional callback invoked when the action emits.
   * @returns An `Observable<TResult>` emitting the matched action's result.
   */
  handleAsync<TResult = unknown>(
    httpError: HttpErrorResponse,
    context?: TContext,
    callBack?: ErrorCallback,
  ): Observable<TResult>;

  /**
   * Registers a custom error action in the handler's registry.
   *
   * @param handler The IErrorAction instance to add.
   * @returns The handler instance for method chaining.
   */
  addCustomHandler(handler: IErrorAction<TContext>): IApiErrorHandler<TContext>;

  /**
   * Sets or clears the default fallback error action.
   *
   * @param handler The fallback IErrorAction instance, or null to clear.
   * @returns The handler instance for method chaining.
   */
  setDefaultHandler?(handler: IErrorAction<TContext> | null): IApiErrorHandler<TContext>;
}

/**
 * Context metadata accepted by {@link RetryDialogError} to customize and react to retry modals.
 */
export interface IRetryDialogErrorContext {
  /** Marks the failed operation as eligible for interactive retry via modal. */
  retryable?: boolean;
  /** Optional dialog data overrides passed to `DialogService.confirmRetry()`. */
  dialog?: Partial<IConfirmDialogData>;
  /** Optional callback invoked when the user confirms retrying (`afterClosed()` emits `true`). */
  onRetry?: () => void;
  /** Optional callback invoked when the user cancels or dismisses the retry modal. */
  onCancel?: () => void;
}
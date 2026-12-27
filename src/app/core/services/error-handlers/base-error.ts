import { HttpErrorResponse, HttpStatusCode } from '@angular/common/http';
import { signal, WritableSignal } from '@angular/core';
import { from, isObservable, Observable, of, tap } from 'rxjs';
import {
  ErrorActionConfig,
  ErrorCallback,
  ErrorPredicate,
  IApiErrorHandler,
  IErrorAction,
} from '../../models/error-handler.model';

/**
 * Abstract base class representing a single error handling strategy.
 *
 * Implements the {@link IErrorAction} interface, providing configurable HTTP status filtering,
 * endpoint URL filtering, priority scoring, custom predicates, and optional context storage
 * with a fluent chaining API.
 *
 * @template TContext The type of contextual metadata accepted by the action.
 */
export abstract class BaseErrorAction<TContext = unknown> implements IErrorAction<TContext> {
  /** List of HTTP status codes that trigger this action (empty array matches any status). */
  errorStatus: HttpStatusCode[] = [];

  /** Optional list of API endpoint URL substrings that trigger this action (empty array matches any endpoint). */
  urls: string[] = [];

  /** Numeric priority used for sorting multiple matching actions (higher values execute first). Default is 100. */
  priority = 100;

  /** Optional predicate function to evaluate fine-grained conditions on the error response or context. */
  predicate?: ErrorPredicate<TContext>;

  /** Optional human-readable description for debugging or logging purposes. */
  description?: string;

  /** Pre-configured static context or default values for this action. */
  context?: TContext;

  /**
   * Executes the error handling logic. Must be implemented by concrete subclasses.
   *
   * @param error The HTTP error response.
   * @param context Optional runtime context provided at the dispatch callsite.
   */
  abstract execute(error: HttpErrorResponse, context?: TContext): unknown;

  /**
   * Configures properties on the error action using a configuration object.
   *
   * @param config The partial configuration settings to apply.
   * @returns `this` instance for method chaining.
   */
  setErrorActionConfig(config: ErrorActionConfig<TContext>): this {
    this.errorStatus = config?.errorStatus ?? [];
    this.urls = config?.urls ?? [];
    this.priority = config?.priority ?? 100;
    this.predicate = config?.predicate;
    this.description = config?.description;
    if (config?.context !== undefined) {
      this.context = config.context;
    }
    return this;
  }

  /**
   * Sets or overrides the pre-configured context metadata for this action.
   *
   * @param context The context metadata to associate with this action.
   * @returns `this` instance for method chaining.
   */
  setContext(context: TContext): this {
    this.context = context;
    return this;
  }
}

/**
 * Abstract base class for managing and dispatching API error actions.
 *
 * Implements the {@link IApiErrorHandler} interface using Angular WritableSignals for reactive
 * error action registration. Matches incoming {@link HttpErrorResponse} errors against registered
 * custom handlers sorted by descending priority, filtering by status code, API URL, and predicates,
 * and falling back to a default handler if no custom handler matches.
 *
 * @template TContext The type of contextual metadata managed by the handler.
 */
export abstract class BaseErrorHandler<TContext = unknown> implements IApiErrorHandler<TContext> {
  /** Reactive signal containing the list of registered custom error actions. */
  customErrorHandlers: WritableSignal<IErrorAction<TContext>[]> = signal([]);

  /** Reactive signal containing the default fallback error action. */
  defaultErrorHandler: WritableSignal<IErrorAction<TContext> | null> = signal(null);

  /**
   * Dispatches an HTTP error response to the highest-priority matching custom handler or default handler.
   *
   * @param httpError The HTTP error response to handle.
   * @param context Optional runtime context to pass to the matching action's `execute()` method.
   * @param callBack Optional callback invoked after handling completes.
   */
  handle(httpError: HttpErrorResponse, context?: TContext, callBack?: ErrorCallback): void {
    const handler = this.#resolveHandler(httpError, context);
    if (handler) {
      handler.execute(httpError, context);
      callBack?.(httpError);
    }
  }

  /**
   * Dispatches an HTTP error response asynchronously and returns the matched action's
   * outcome normalized as an `Observable<TResult>`.
   *
   * Unlike {@link handle} (which is fire-and-forget and returns `void` for synchronous
   * side effects like toast banners), `handleAsync` keeps the caller inside a reactive
   * RxJS stream so operators such as `retry({ delay })` or `catchError` can await
   * user-driven or async recovery actions (e.g. {@link RetryDialogError}).
   *
   * Execution flow:
   * 1. Resolves the winning {@link IErrorAction} via `#resolveHandler(httpError, context)`
   *    (sorting custom actions by descending `priority`, filtering by `errorStatus`, `urls`,
   *    and `predicate`, and falling back to `defaultErrorHandler`).
   * 2. If no custom or default action exists, calls `callBack?.(httpError)` immediately
   *    and returns `of(undefined as TResult)`.
   * 3. Calls `handler.execute(httpError, context)` and normalizes its return value into
   *    an `Observable<TResult>`:
   *    - If `execute()` returns an `Observable` (checked via `isObservable`), it is used as-is.
   *    - If `execute()` returns a `Promise`, it is converted with `from(result)`.
   *    - If `execute()` returns a synchronous value or `void` (such as `AlertError`),
   *      it is wrapped with `of(result)` so downstream subscribers still receive an emission
   *      and complete cleanly without hanging.
   * 4. Attaches `tap(() => callBack?.(httpError))` so `callBack` runs once the action emits.
   *
   * @example
   * ```ts
   * return this.#http.delete<void>(url, options).pipe(
   *   retry({
   *     delay: (err: HttpErrorResponse) =>
   *       this.#productErrorHandler
   *         .handleAsync<boolean>(err, { retryable: true, dialog: { entityName: name } })
   *         .pipe(switchMap((shouldRetry) => (shouldRetry ? of(true) : throwError(() => err)))),
   *   }),
   * );
   * ```
   *
   * @template TResult Expected type emitted by the resolved action (e.g. `boolean` for retry modals).
   * @param httpError The HTTP error response to handle.
   * @param context Optional runtime context forwarded to predicate evaluation and `execute()`.
   * @param callBack Optional callback executed when the normalized `Observable` emits.
   * @returns An `Observable<TResult>` representing the completion/value of the matched error action.
   */
  handleAsync<TResult = unknown>(
    httpError: HttpErrorResponse,
    context?: TContext,
    callBack?: ErrorCallback,
  ): Observable<TResult> {
    const handler = this.#resolveHandler(httpError, context);
    if (!handler) {
      callBack?.(httpError);
      return of(undefined as TResult);
    }

    const result = handler.execute(httpError, context);
    const result$: Observable<TResult> = isObservable(result)
      ? (result as Observable<TResult>)
      : result instanceof Promise
        ? from(result as Promise<TResult>)
        : of(result as TResult);

    return result$.pipe(tap(() => callBack?.(httpError)));
  }

  /**
   * Selects the highest-priority custom error action matching `httpError` and `context`
   * (by status code, URL substring, and optional predicate), falling back to
   * `defaultErrorHandler()` when no custom action matches.
   */
  #resolveHandler(
    httpError: HttpErrorResponse,
    context?: TContext,
  ): IErrorAction<TContext> | null {
    const { status } = httpError;

    const sortedHandlers = [...this.customErrorHandlers()].sort(
      (a, b) => b.priority - a.priority,
    );

    const matchedHandler = sortedHandlers.find((handler) => {
      const statusMatches =
        handler.errorStatus.length === 0 || handler.errorStatus.includes(status);

      const urlMatches =
        !handler.urls ||
        handler.urls.length === 0 ||
        handler.urls.some((url) => httpError.url?.includes(url));

      const predicateMatches = handler.predicate ? handler.predicate(httpError, context) : true;

      return statusMatches && urlMatches && predicateMatches;
    });

    return matchedHandler ?? this.defaultErrorHandler();
  }

  /**
   * Registers a custom error action in the handler registry.
   *
   * @param newHandler The IErrorAction instance to add.
   * @returns `this` instance for method chaining.
   */
  addCustomHandler(newHandler: IErrorAction<TContext>): this {
    this.customErrorHandlers.update((handlers) => [...handlers, newHandler]);
    return this;
  }

  /**
   * Sets or clears the default fallback error action.
   *
   * @param handler The IErrorAction instance to set as default, or null to clear.
   * @returns `this` instance for method chaining.
   */
  setDefaultHandler(handler: IErrorAction<TContext> | null): this {
    this.defaultErrorHandler.set(handler);
    return this;
  }
}
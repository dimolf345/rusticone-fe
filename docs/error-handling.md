# API Error Handling Architecture

This document describes the architectural design, patterns, and implementation guidelines for HTTP and API error handling in **Il Rusticone Frontend (`rusticone-fe`)**.

---

## 🏛️ Architecture Overview

The error-handling system is built on two complementary design patterns:
1. **Strategy Pattern (`ErrorAction`)**: Encapsulates specific error-handling actions (such as displaying user alerts, modal dialogs, or triggering navigation) into modular, reusable strategies.
2. **Chain of Responsibility / Registry Dispatcher (`ApiErrorHandler`)**: Maintains a reactive registry of error actions, filters matching strategies by HTTP status codes and predicates, sorts them by priority, and executes the winning strategy or falls back to a default action.

```
┌────────────────────────────────────────────────────────┐
│               Angular Service (e.g. AuthService)        │
│         HttpClient Call -> catchError(err => ...)      │
└───────────────────────────┬────────────────────────────┘
                            │
                            ▼
┌────────────────────────────────────────────────────────┐
│            Domain Error Handler (e.g. AuthErrorHandler)│
│               extends BaseErrorHandler                 │
│                                                        │
│  customErrorHandlers: [ ConflictAction, AuthAction ]   │
│  defaultErrorHandler: DefaultAlertAction               │
└───────────────────────────┬────────────────────────────┘
                            │
              ┌─────────────┴─────────────┐
              ▼                           ▼
┌───────────────────────────┐   ┌───────────────────────────┐
│     Custom ErrorAction    │   │    Default ErrorAction    │
│  e.g. AlertError (409)    │   │  e.g. AlertError (Fallback│
│  - predicate: matches msg │   │                           │
│  - priority: 10           │   │                           │
│  - context: { message }   │   │                           │
└─────────────┬─────────────┘   └─────────────┬─────────────┘
              │                               │
              └───────────────┬───────────────┘
                              ▼
               ┌─────────────────────────────┐
               │        AlertService         │
               │   Shows contextual banner   │
               └─────────────────────────────┘
```

---

## 🧱 Core Building Blocks

| Class / Interface | Location | Responsibility |
| :--- | :--- | :--- |
| **`IErrorAction<TContext>`** | `models/error-handler.model.ts` | Interface defining an individual error strategy (status codes, URLs, priority, predicate, context, `execute`). |
| **`IRetryDialogErrorContext`** | `models/error-handler.model.ts` | Context contract for interactive retry modal strategies (`retryable`, `dialog`, `onRetry`, `onCancel`). |
| **`BaseErrorAction<TContext>`** | `services/error-handlers/base-error.ts` | Abstract base class implementing `IErrorAction` with fluent method chaining (`setErrorActionConfig`, `setContext`). |
| **`AlertError`** | `services/error-handlers/alert-error.ts` | Concrete synchronous action that displays notifications using `AlertService`. |
| **`RetryDialogError`** | `services/error-handlers/retry-dialog-error.ts` | Concrete reactive action opening `DialogService.confirmRetry()` and returning `Observable<boolean>`. |
| **`IApiErrorHandler<TContext>`** | `models/error-handler.model.ts` | Interface defining the error registry and synchronous (`handle`) / asynchronous (`handleAsync`) dispatch contracts. |
| **`BaseErrorHandler<TContext>`** | `services/error-handlers/base-error.ts` | Abstract base class managing reactive signal registries, priority resolution (`#resolveHandler`), `handle()`, and `handleAsync()`. |
| **`AuthErrorHandlerService`** | `services/auth-error-handler.service.ts` | Domain-specific singleton service configured with authentication error rules. |
| **`ProductErrorHandlerService`** | `services/product-error-handler.service.ts` | Domain-specific singleton service managing product errors and interactive delete/mutation retry modals. |

---

## 🔄 Dispatch Flow & Priority Matching

When an error occurs during an HTTP request, the error handler evaluates all registered actions:

```mermaid
sequenceDiagram
    autonumber
    participant Service as AuthService
    participant Handler as AuthErrorHandlerService
    participant CustomAction as AlertError (409 Conflict)
    participant DefaultAction as AlertError (Default)
    participant UI as AlertService

    Service->>Handler: handle(httpError, runtimeContext)
    Note over Handler: 1. Sort custom handlers by priority DESC
    Note over Handler: 2. Filter by status code & predicate

    alt Custom Handler Matches (e.g. 409 Conflict with UserExists msg)
        Handler->>CustomAction: execute(httpError, runtimeContext)
        Note over CustomAction: Merge default context + action context + runtime context
        CustomAction->>UI: show({ type: "error", message: "L' utente risulta già registrato!", ... })
    else No Custom Handler Matches
        Handler->>DefaultAction: execute(httpError, runtimeContext)
        DefaultAction->>UI: show({ type: "error", message: backend message or fallback, ... })
    end

    Handler-->>Service: Optional callback invoked
```

### Matching Rules (`#resolveHandler`):
Both `handle()` and `handleAsync()` share the internal `#resolveHandler(httpError, context)` method:
1. **Priority Ordering**: Custom handlers are sorted by `priority` descending (`b.priority - a.priority`), ensuring specific rules take precedence over generic rules.
2. **Status Code Matching**: `handler.errorStatus.includes(status)` (an empty array `[]` matches any HTTP status).
3. **Endpoint URL Matching**: If `handler.urls` is specified (e.g. `['/auth/register']`), `httpError.url` must contain at least one of the matching endpoint strings. An empty array or `undefined` matches all URLs.
4. **Predicate Evaluation**: If a `predicate` function is defined, it receives `(httpError, context)` and must return `true`.
5. **Fallback**: If no custom action matches, `defaultErrorHandler()` is returned (or `null` if none is set).

---

## ⚡ Synchronous (`handle`) vs Asynchronous (`handleAsync`) Dispatch

`BaseErrorHandler` exposes two dispatch methods depending on whether the caller needs to react to an asynchronous recovery action:

| Method | Return Type | When to Use |
| :--- | :--- | :--- |
| **`handle(err, context?, cb?)`** | `void` | **Fire-and-forget** side effects (e.g. `AlertError` toast notifications, logging, immediate navigation) inside `catchError` before re-throwing. |
| **`handleAsync<TResult>(err, context?, cb?)`** | `Observable<TResult>` | **Interactive or async recovery** inside an RxJS stream (e.g. `RetryDialogError` modal inside `retry({ delay })`), keeping the caller's stream alive until the user responds. |

### How `handleAsync<TResult>()` Normalizes Action Results
After `#resolveHandler` selects the winning `IErrorAction`, `handleAsync` executes `handler.execute(httpError, context)` and normalizes any return shape into an `Observable<TResult>`:
- **`Observable<TResult>`** (`isObservable(result)`): returned directly (e.g. `RetryDialogError` returning `dialogRef.afterClosed()` mapped to `Observable<boolean>`).
- **`Promise<TResult>`** (`result instanceof Promise`): converted via `from(result)`.
- **Synchronous value or `void`** (e.g. `AlertError` returning `undefined`): wrapped in `of(result as TResult)` so downstream operators never hang if a synchronous fallback action wins instead of an async action.
- If no custom or default handler is configured at all, `callBack?.(httpError)` is invoked immediately and `of(undefined as TResult)` is returned.

### Interactive Retry Example (`ProductsService.deleteProduct` + `RetryDialogError`)

```mermaid
sequenceDiagram
    autonumber
    participant Component as AdminMenu
    participant Service as ProductsService
    participant Handler as ProductErrorHandlerService
    participant Action as RetryDialogError
    participant Dialog as DialogService (confirmRetry)

    Component->>Service: deleteProduct(productId, productName)
    Note over Service: HTTP DELETE fails (e.g. 500)
    Service->>Handler: handleAsync<boolean>(err, { retryable: true, dialog: { entityName } })
    Handler->>Action: execute(err, context)
    Action->>Dialog: confirmRetry(dialogOverrides)
    Dialog-->>Action: afterClosed() emits true ("Riprova") or false ("Annulla")
    Action-->>Service: Observable<boolean> emits shouldRetry
    alt shouldRetry === true
        Note over Service: of(true) triggers RxJS retry -> re-runs HTTP DELETE
        Service-->>Component: emits success -> AlertService.success() + reload()
    else shouldRetry === false (or undefined from sync fallback)
        Note over Service: throwError(() => err) terminates stream
    end
```

```typescript
// Inside ProductsService:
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
```

---

## 🎯 Context Merging Strategy

`AlertError` uses a 3-tier hierarchy to determine what message, duration, and styling to display:

```
┌────────────────────────────────────────────────────────┐
│ 1. Base Class Default                                 │
│    type: 'error', closeTime: 5000, message: 'Default'  │
└───────────────────────────┬────────────────────────────┘
                            │ (overridden by)
                            ▼
┌────────────────────────────────────────────────────────┐
│ 2. Pre-configured Action Context                      │
│    setErrorActionConfig({ context: { message: '...' } })│
└───────────────────────────┬────────────────────────────┘
                            │ (overridden by)
                            ▼
┌────────────────────────────────────────────────────────┐
│ 3. Call-site Runtime Context                           │
│    handle(error, { title: 'Custom Runtime Title' })    │
└────────────────────────────────────────────────────────┘
```

### Message Resolution Precedence:
1. Explicitly configured context message (`context.message`).
2. Backend API payload message (`error.error?.message` or string `error.error`).
3. Angular HTTP error string (`error.message`).
4. Default fallback string (`'Si è verificato un errore'`).

---

## 🛠️ Step-by-Step Implementation Guide

### 1. Creating a Domain Error Handler

To create an error handler for a new domain (e.g. `BuffetErrorHandlerService`):

```typescript
import { HttpErrorResponse, HttpStatusCode } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { ALERT_DURATION, IAlertItem } from '../models/alert.model';
import { AlertService } from './alert.service';
import { AlertError, BaseErrorHandler } from './error-handlers';

@Service()
export class BuffetErrorHandlerService extends BaseErrorHandler<Partial<IAlertItem>> {
  #alertService = inject(AlertService);

  // 1. Default fallback alert
  defaultAlert = new AlertError(this.#alertService);

  // 2. Custom action: Buffet package unavailable (404 Not Found)
  packageNotFound = new AlertError(this.#alertService).setErrorActionConfig({
    errorStatus: [HttpStatusCode.NotFound],
    priority: 10,
    description: 'Triggered when a selected buffet package is no longer available',
    context: {
      message: 'Il pacchetto buffet selezionato non è più disponibile.',
      type: 'warning',
      closeTime: ALERT_DURATION.LONG,
    },
  });

  // 3. Custom action: Capacity exceeded (422 Unprocessable Entity)
  capacityExceeded = new AlertError(this.#alertService).setErrorActionConfig({
    errorStatus: [HttpStatusCode.UnprocessableEntity],
    predicate: (err: HttpErrorResponse) =>
      err.error?.code === 'BUFFET_CAPACITY_EXCEEDED',
    priority: 20,
    context: {
      title: 'Capienza superata',
      message: 'Il numero di ospiti supera la capienza massima per la data selezionata.',
      type: 'error',
    },
  });

  constructor() {
    super();
    this.setDefaultHandler(this.defaultAlert);
    this.addCustomHandler(this.packageNotFound);
    this.addCustomHandler(this.capacityExceeded);
  }
}
```

---

### 2. Hooking into an Angular Service

Inject the domain error handler in your service and pipe `catchError`:

```typescript
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { catchError, Observable, throwError } from 'rxjs';
import { BuffetErrorHandlerService } from './buffet-error-handler.service';

@Service()
export class BuffetService {
  #http = inject(HttpClient);
  #errorHandler = inject(BuffetErrorHandlerService);

  createBooking(payload: BookingRequest): Observable<BookingResponse> {
    return this.#http.post<BookingResponse>('/api/buffet/bookings', payload).pipe(
      catchError((err: HttpErrorResponse) => {
        // Dispatch to error handling subsystem
        this.#errorHandler.handle(err);
        
        // Re-throw so caller/component knows request failed
        return throwError(() => err);
      }),
    );
  }
}
```

---

### 3. Creating a Custom `IErrorAction` Strategy

You are not limited to `AlertError`. You can create any custom strategy by extending `BaseErrorAction`:

```typescript
import { HttpErrorResponse, HttpStatusCode } from '@angular/common/http';
import { Router } from '@angular/router';
import { BaseErrorAction } from './base-error';

export interface IRedirectContext {
  route: string[];
}

export class RedirectErrorAction extends BaseErrorAction<IRedirectContext> {
  #router: Router;

  constructor(router: Router, defaultRoute: string[] = ['/login']) {
    super();
    this.#router = router;
    this.errorStatus = [HttpStatusCode.Unauthorized];
    this.context = { route: defaultRoute };
  }

  override execute(error: HttpErrorResponse, context = this.context): void {
    const targetRoute = context?.route || ['/login'];
    this.#router.navigate(targetRoute).catch(() => {});
  }
}
```

---

## 📌 Best Practices & Gotchas

1. **Always re-throw errors in `catchError`**:
   Return `throwError(() => err)` inside service `catchError` blocks. Never return `[]` or `of(null)` unless deliberately suppressing errors, otherwise callers and UI loaders will assume the request succeeded.

2. **Check `error.error?.message` for Backend Payloads**:
   In Angular `HttpErrorResponse`, `error.message` contains Angular's internal HTTP string (e.g. `Http failure response for...`). The actual backend JSON payload is located in `error.error?.message`.

3. **Keep Singleton Services Stateless**:
   Avoid storing mutable runtime state on `@Service()` singleton classes. Always pass runtime context as an argument into `handle(httpError, runtimeContext)`.

4. **Use Fluent Chaining**:
   `BaseErrorAction.setErrorActionConfig(...)` and `setContext(...)` return `this`, allowing clean, inline instantiation and configuration.

# Central Native Dialog Service Architecture

This document explains the architecture, lifecycle, API contracts, and usage patterns for the central dialog system in **Il Rusticone Frontend (`rusticone-fe`)**.

Built on **Angular 22** (standalone components, `@Service()`, signals, zoneless/OnPush), **Tailwind CSS v4**, **daisyUI v5**, and the browser's native `<dialog>` HTML element (`showModal()` / `close()` / `::backdrop`) — with no Angular CDK Overlay dependency.

---

## 🏛️ Architecture Overview

Dialogs are mounted dynamically directly onto `document.body` via Angular's `createComponent` + `ApplicationRef.attachView` (requiring no `<app-dialog-outlet />` placeholder in templates) and wrapped inside an internal daisyUI `<dialog>` shell (`DialogHostComponent`).

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    Caller Component / Service                           │
│        const ref = dialogService.displayModal(MyDialog, config)         │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                       DialogService (@Service())                        │
│  • Owns private registry: Map<id, DialogRef<unknown, unknown>>          │
│  • Mounts DialogHostComponent onto document.body via ApplicationRef     │
│  • Rejects duplicate active IDs; exposes displayModal/close/closeAll    │
│  • Auto-closes open dialogs on injector teardown via DestroyRef         │
└───────────────┬──────────────────────────────────────────┬──────────────┘
                │ creates & attaches DialogHostComponent   │ returns handle
                ▼                                          ▼
┌───────────────────────────────────────┐    ┌────────────────────────────┐
│    DialogHostComponent (internal)     │    │       DialogRef<T, R>      │
│    appended to document.body          │    │  • id, instance, element   │
│                                       │    │  • close(result?)          │
│  <dialog #dialogEl class="modal ..."> │    │  • afterClosed(): Obs<R?>  │
│    <div class="modal-box ...">        │    └─────────────▲──────────────┘
│      <ng-container #contentOutlet /> ─┼──► User Content Component (T)
│    </div>                             │      inject(DIALOG_DATA) as D
│    @if (!disableClose()) {            │      inject(DialogRef)
│      <form method="dialog"            │
│            class="modal-backdrop">    │
│        <button>close</button>         │
│      </form>                          │
│    }                                  │
│  </dialog>                            │
└───────────────────────────────────────┘
```

---

## 🧱 Core Building Blocks

### Public API (exported from `@core` / `src/app/core/dialog/index.ts`)

| Symbol | Location | Responsibility |
| :--- | :--- | :--- |
| **`DialogService`** | `core/dialog/dialog.service.ts` | `@Service()` singleton managing modal creation, lookup, and registry lifecycle. |
| **`DialogRef<T, R>`** | `core/dialog/dialog-ref.ts` | Typed handle returned by `displayModal()` and injectable inside the content component. |
| **`DIALOG_DATA`** | `core/dialog/dialog.model.ts` | Per-dialog `InjectionToken<unknown>` providing `config.data` to the content component. |
| **`IDialogConfig<D>` / `DialogConfig<D>`** | `core/dialog/dialog.model.ts` | Configuration interface/alias for `id`, `data`, `disableClose`, `panelClass`, and `variant`. |
| **`IDialogRef<T, R>`** | `core/dialog/dialog.model.ts` | Contract implemented by `DialogRef<T, R>`. |
| **`DialogVariant`** | `core/dialog/dialog.model.ts` | Union of daisyUI modal position modifiers (`'modal' \| 'modal-bottom' \| 'modal-middle'`). |
| **`ConfirmDialogComponent`** | `core/dialog/standard-dialogs/confirm-dialog/confirm-dialog.ts` | Reusable standard confirmation dialog resolving `true` (confirm), `false` (cancel), or `undefined` (ESC/backdrop). |
| **`IConfirmDialogData` / `ConfirmDialogTone`** | `core/dialog/standard-dialogs/standard-dialogs.model.ts` | Data contract and tone types (`'danger' \| 'warning' \| 'info' \| 'primary'`) for `ConfirmDialogComponent`. |
| **Standard Dialog Presets** | `core/dialog/standard-dialogs/standard-dialogs.presets.ts` | Ready-made payload builders (`createDeleteEntityDialogData`, `createDiscardChangesDialogData`, `createConfirmActionDialogData`, `createRetryActionDialogData`). |

### Internal Implementation (not exported from public barrel)

| Symbol | Location | Responsibility |
| :--- | :--- | :--- |
| **`DialogHostComponent`** | `core/dialog/dialog-host/dialog-host.ts` | Owns the native `<dialog>` element, mounts the content component in `AfterViewInit`, calls `showModal()`, and bridges native `'cancel'`/`'close'` events. |
| **Internal Symbols** | `core/dialog/dialog-ref.ts` | Symbol-keyed hooks (`ATTACH_DIALOG_ELEMENT`, `ATTACH_DIALOG_INSTANCE`, `NOTIFY_NATIVE_CLOSE`, `IS_CLOSE_REQUESTED`) so `DialogRef`'s public surface has no internal mutation methods. |

---

## 🔄 End-to-End Lifecycle & Native `<dialog>` Flow

All close triggers—programmatic `dialogRef.close(result)`, `dialogService.close(id)`, `dialogService.closeAll()`, pressing `Escape`, or clicking the backdrop—converge on the **native `<dialog>` `'close'` event**, guaranteeing a single cleanup path.

```mermaid
sequenceDiagram
    autonumber
    participant Caller
    participant Service as DialogService
    participant Host as DialogHostComponent
    participant DOM as Native <dialog>
    participant Content as Content Component (T)
    participant Ref as DialogRef<T, R>

    Caller->>Service: displayModal(Content, config)
    Service->>Ref: new DialogRef(id)
    Note over Service: Register id -> ref synchronously in #openDialogs
    Service->>Host: createComponent(DialogHostComponent, { environmentInjector })
    Service->>Host: setInput(componentType, config, dialogRef)
    Service->>Host: appRef.attachView(hostView) & document.body.appendChild(hostEl)
    Service->>Host: hostRef.changeDetectorRef.detectChanges()

    activate Host
    Note over Host: ngAfterViewInit() runs after <dialog> is attached to DOM
    Host->>Ref: attach native HTMLDialogElement
    Host->>Content: createComponent(T) with child Injector (DIALOG_DATA, DialogRef)
    Host->>Ref: attach Content instance
    Host->>Content: contentRef.changeDetectorRef.detectChanges()
    Host->>DOM: dialogEl.showModal()
    deactivate Host

    Service-->>Caller: returns DialogRef<T, R> (id, instance, element ready)

    alt Programmatic close (Caller, Service, or Content)
        Content->>Ref: dialogRef.close(typedResult)
        Note over Ref: Stores typedResult in #result (ignores native returnValue)
        Ref->>DOM: dialogEl.close()
    else User presses Escape (disableClose = false)
        DOM->>Host: native 'cancel' event (not prevented)
        Note over DOM: Browser closes <dialog>
    else User clicks Backdrop (disableClose = false)
        DOM->>DOM: <form method="dialog"> submits and closes <dialog>
    end

    DOM->>Host: native 'close' event
    Host->>Service: emits closed output (once)
    Service->>Service: #openDialogs.delete(id)
    Service->>Host: hostRef.destroy()
    Service->>Ref: notify native close
    Ref-->>Caller: afterClosed() emits typedResult (or undefined) & completes
```

---

## ⚙️ Key Mechanics Explained

### 1. Timing of `showModal()` and Synchronous Handle Readiness
- Native `HTMLDialogElement.showModal()` throws an `InvalidStateError` if invoked before the `<dialog>` element is attached to the live DOM.
- `DialogService.displayModal()` creates `DialogHostComponent`, attaches its host view to `ApplicationRef`, appends its DOM element to `document.body`, and immediately runs `hostRef.changeDetectorRef.detectChanges()`.
- Inside `DialogHostComponent.ngAfterViewInit()`, the `<dialog>` element is already connected to the DOM: the host attaches `element` to `DialogRef`, creates the content component inside `#contentOutlet`, attaches `instance` to `DialogRef`, runs initial change detection on the content component, and calls `dialogEl.showModal()`.
- By the time `displayModal()` returns, `dialogRef.id`, `dialogRef.instance`, `dialogRef.element`, and `dialogService.getOpenDialogs()` are all immediately populated and ready.

### 2. Typed Results Without Native `returnValue`
- The browser's native `dialog.close(returnValue)` API only accepts a `string`.
- To preserve arbitrary TypeScript types (objects, arrays, `false`, `0`, `null`, etc.), `DialogRef.close(result?: R)` stores `result` in a private `#result` field and calls `dialogEl.close()` **without arguments**.
- `afterClosed()` does **not** emit inside `close()`—it waits for the native `'close'` event from the `<dialog>` element, emits `#result` **exactly once**, and completes the `Observable`.
- When a dialog is dismissed via `Escape` or clicking the backdrop, `close(result)` was never called, so `#result` remains `undefined` and `afterClosed()` resolves with `undefined`.

### 3. Enforcing `disableClose: true`
- **Escape key**: Native `<dialog>` fires a cancelable `'cancel'` event before `'close'` when Escape is pressed. `DialogHostComponent` listens to `(cancel)` and calls `event.preventDefault()` when `disableClose()` is `true`.
- **Backdrop click**: The daisyUI backdrop dismissal form (`<form method="dialog" class="modal-backdrop">`) is conditionally rendered with `@if (!disableClose())`, so it is omitted from the DOM when `disableClose` is `true`.
- Programmatic closing via `dialogRef.close()` / `dialogService.close()` / `dialogService.closeAll()` still works when `disableClose` is `true`.

### 4. Registry & Duplicate ID Policy
- `DialogService` keeps `#openDialogs = new Map<string, DialogRef<unknown, unknown>>()` internally.
- `getOpenDialogs()` returns a shallow array copy (`Array.from(this.#openDialogs.values())`) so callers cannot mutate service state.
- **Duplicate IDs**: Opening a dialog with an explicit `id` that is already open throws an `Error`. Once that dialog closes and is removed from the registry, the same `id` may be reused.
- **Error rollback**: If instantiating the content component throws an error, `DialogService` cleans up the registry entry and destroys the host component before re-throwing.

### 5. Safe Destruction
- If a `DialogHostComponent` (or the Angular `EnvironmentInjector` owning `DialogService`) is destroyed while its `<dialog>` is still open, `DialogService`'s `DestroyRef.onDestroy` calls `closeAll()`, and `DialogHostComponent.ngOnDestroy()` calls `dialogEl.close()` **first** so the browser cleanly removes the element from the top layer before removing the DOM node from `document.body`, detaching the view from `ApplicationRef`, removing the registry entry, and completing `afterClosed()`.

---

## 📖 API Reference

### `DialogService`

```typescript
displayModal<T, D = unknown, R = unknown>(
  component: Type<T>,
  config?: DialogConfig<D>,
): DialogRef<T, R>;

close(id: string, result?: unknown): void;

closeAll(): void;

getOpenDialogs(): DialogRef<unknown, unknown>[];

confirm(
  data: IConfirmDialogData,
  config?: Omit<DialogConfig<IConfirmDialogData>, 'data'>,
): DialogRef<ConfirmDialogComponent, boolean>;

confirmDelete(
  entityName?: string,
  overrides?: Partial<IConfirmDialogData>,
  config?: Omit<DialogConfig<IConfirmDialogData>, 'data'>,
): DialogRef<ConfirmDialogComponent, boolean>;

confirmRetry(
  overrides?: Partial<IConfirmDialogData>,
  config?: Omit<DialogConfig<IConfirmDialogData>, 'data'>,
): DialogRef<ConfirmDialogComponent, boolean>;
```

### `DialogRef<T, R = unknown>`

| Member | Type | Description |
| :--- | :--- | :--- |
| `id` | `readonly string` | Unique dialog identifier (provided via `config.id` or `crypto.randomUUID()`). |
| `instance` | `readonly T` | Live instance of the rendered content component (use to subscribe to its `output()`s). |
| `element` | `readonly HTMLDialogElement` | Underlying native `<dialog>` element (for edge-case styling or focus hooks only). |
| `afterClosed()` | `Observable<R \| undefined>` | Emits the dialog result once upon native `'close'` and completes (`undefined` on ESC/backdrop). |
| `close(result?)` | `void` | Stores `result` internally and calls native `dialogEl.close()`. Idempotent if already closing/closed. |

### `IDialogConfig<D>` / `DialogConfig<D>`

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `id` | `string` | `crypto.randomUUID()` | Explicit unique ID for the dialog instance. |
| `data` | `D` | `undefined` | Payload provided to the content component via `DIALOG_DATA`. |
| `disableClose` | `boolean` | `false` | Prevents dismissal via Escape key and backdrop click. |
| `panelClass` | `string \| string[]` | `undefined` | Extra CSS class(es) applied to the `.modal-box` element. |
| `variant` | `'modal' \| 'modal-bottom' \| 'modal-middle'` | `'modal'` | daisyUI modal position modifier applied to the `<dialog>` element. |

---

## 🛠️ Step-by-Step Usage Guide

### 1. Create a Dialog Content Component

Inject `DIALOG_DATA` and `DialogRef` directly in your standalone component:

```typescript
import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { DIALOG_DATA, DialogRef } from '@core';

export interface IConfirmDeleteData {
  productName: string;
}

export interface IConfirmDeleteResult {
  confirmed: boolean;
}

@Component({
  selector: 'app-confirm-delete-dialog',
  template: `
    <h3 class="dialog-title">Elimina prodotto</h3>
    <p class="dialog-message">
      Vuoi davvero eliminare <strong>{{ data.productName }}</strong>?
    </p>

    <div class="modal-action">
      <button type="button" class="btn btn-ghost btn-scale" (click)="cancel()">
        Annulla
      </button>
      <button type="button" class="btn btn-error btn-scale" (click)="confirm()">
        Elimina
      </button>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmDeleteDialog {
  readonly data = inject<IConfirmDeleteData>(DIALOG_DATA);
  readonly #dialogRef = inject<DialogRef<ConfirmDeleteDialog, IConfirmDeleteResult>>(DialogRef);

  // Optional live output that the caller can subscribe to via dialogRef.instance
  readonly previewRequested = output<string>();

  cancel(): void {
    this.#dialogRef.close({ confirmed: false });
  }

  confirm(): void {
    this.#dialogRef.close({ confirmed: true });
  }
}
```

### 2. Open the Dialog from Any Component or Service

```typescript
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DialogService } from '@core';
import {
  ConfirmDeleteDialog,
  IConfirmDeleteData,
  IConfirmDeleteResult,
} from './confirm-delete-dialog';

@Component({
  selector: 'app-admin-menu-item',
  template: `<button type="button" (click)="openDeleteConfirm()">Elimina</button>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminMenuItem {
  readonly #dialogService = inject(DialogService);

  openDeleteConfirm(): void {
    const dialogRef = this.#dialogService.displayModal<
      ConfirmDeleteDialog,
      IConfirmDeleteData,
      IConfirmDeleteResult
    >(ConfirmDeleteDialog, {
      id: 'confirm-delete-product',
      data: { productName: 'Pizza Margherita' },
      variant: 'modal-middle',
      panelClass: ['max-w-md', 'bg-surface-light'],
      disableClose: false,
    });

    // Optional: listen to content component outputs while the dialog is open
    dialogRef.instance.previewRequested.subscribe((name) => {
      console.log('Preview requested for:', name);
    });

    // React once when the dialog closes (button, Escape, or backdrop)
    dialogRef.afterClosed().subscribe((result) => {
      if (result?.confirmed) {
        // Proceed with deletion
      }
    });
  }
}
```

### 3. Using Standard Dialogs (Delete Entity & Confirmations)

Reusable standard dialog messages live in `src/app/core/dialog/standard-dialogs/` and are re-exported from `@core`.

#### Quick Delete Entity Confirmation (`confirmDelete`)

```typescript
import { inject } from '@angular/core';
import { DialogService } from '@core';

// Inside your component:
readonly #dialogService = inject(DialogService);

onDeleteProduct(productName: string): void {
  this.#dialogService
    .confirmDelete(productName)
    .afterClosed()
    .subscribe((confirmed) => {
      if (confirmed) {
        // User clicked "Elimina" -> proceed with deletion
      }
    });
}
```

#### Custom Confirmation or Other Standard Presets

| Preset Factory | Tone | Default Title | Use Case |
| :--- | :--- | :--- | :--- |
| `createDeleteEntityDialogData(entityName?, overrides?)` | `'danger'` | `'Conferma eliminazione'` | Destructive entity removal with customized entity-name message (`products`, `quotes`, `categories`). |
| `createDiscardChangesDialogData(overrides?)` | `'warning'` | `'Modifiche non salvate'` | Confirming navigation away from a dirty form. |
| `createConfirmActionDialogData(title, message, overrides?)` | `'primary'` | *(provided)* | Generic approval before executing an important action. |
| `createRetryActionDialogData(overrides?)` | `'warning'` | `'Operazione non riuscita'` | Interactive retry prompt when an API request fails (paired with `DialogService.confirmRetry()` / `RetryDialogError`). |

```typescript
import {
  ConfirmDialogComponent,
  createDiscardChangesDialogData,
  DialogService,
} from '@core';

// Using DialogService.confirm() with custom options:
this.#dialogService
  .confirm({
    title: 'Invia preventivo',
    message: 'Vuoi confermare e inviare il preventivo al cliente?',
    tone: 'primary',
    confirmLabel: 'Invia',
  })
  .afterClosed()
  .subscribe((confirmed) => {
    if (confirmed) {
      // proceed
    }
  });

// Or passing a preset directly to displayModal():
this.#dialogService.displayModal(ConfirmDialogComponent, {
  data: createDiscardChangesDialogData(),
  disableClose: true,
});
```

### 4. Closing Programmatically from Outside

```typescript
// Close a specific dialog by ID with an optional typed result
this.#dialogService.close('confirm-delete-product', { confirmed: false });

// Close every currently open dialog (e.g. on logout or global reset)
this.#dialogService.closeAll();

// Inspect currently open dialogs
const activeDialogs = this.#dialogService.getOpenDialogs();
```

---

## 🧪 Unit Testing Notes

1. **JSDOM `<dialog>` Polyfill**: JSDOM does not natively implement `HTMLDialogElement.prototype.showModal`, `show`, `close`, or `returnValue`. A spec-faithful polyfill is configured globally in `src/test-setup.ts` so dialog unit tests work out of the box.
2. **Zero Host Boilerplate Needed**: Because `DialogService` appends `DialogHostComponent` directly onto `document.body`, unit and integration tests can inject `DialogService` and call `displayModal()`, `confirmDelete()`, or `confirmRetry()` directly without mounting any outlet component.
3. **Clean Up in `afterEach`**: Call `dialogService.closeAll()` in `afterEach` (or let `TestBed.resetTestingModule()` trigger `DestroyRef` cleanup) to guarantee clean DOM and registry state between tests.

---

## 📌 Best Practices & Gotchas

1. **Do Not Import `DialogHostComponent` Directly**: `DialogHostComponent` is internal and intentionally excluded from `@core`. Always open dialogs through `DialogService.displayModal()` or its standard helpers (`confirm`, `confirmDelete`, `confirmRetry`).
2. **Handle `undefined` in `afterClosed()`**: Unless `disableClose: true` is set, users can always dismiss a modal via Escape or backdrop click—always handle `result === undefined` safely.
3. **Zoneless & OnPush Compatibility**: Keep dialog content components `ChangeDetectionStrategy.OnPush` and drive UI state with Angular Signals (`signal()`, `computed()`) so updates render reliably without Zone.js.
4. **Avoid Styling Conflicts on `.modal-backdrop`**: Custom dialog panel styling belongs in `panelClass` (applied to `.modal-box`) or the content component's own `.css` file using `@reference "#styles";`.

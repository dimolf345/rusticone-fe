import { DOCUMENT } from '@angular/common';
import {
  ApplicationRef,
  ComponentRef,
  createComponent,
  DestroyRef,
  EnvironmentInjector,
  inject,
  Service,
  Type,
} from '@angular/core';
import { DialogHostComponent } from './dialog-host/dialog-host';
import { DialogConfig } from './dialog.model';
import { DialogRef, NOTIFY_NATIVE_CLOSE } from './dialog-ref';
import {
  ConfirmDialogComponent,
  createDeleteEntityDialogData,
  createRetryActionDialogData,
  IConfirmDialogData,
} from './standard-dialogs';

/**
 * Central dialog service managing native `<dialog>` modals across the application.
 *
 * Design notes:
 * - Mounts `DialogHostComponent` directly onto `document.body` via `createComponent` +
 *   `ApplicationRef.attachView`, requiring no `<app-dialog-outlet />` placeholder in templates.
 * - Duplicate dialog IDs are rejected with an `Error` rather than silently returning an
 *   existing handle or creating conflicting entries, avoiding type/data mismatches.
 * - Registry entries are inserted synchronously during `displayModal()` (before
 *   `showModal()` executes) and removed automatically when the native `'close'` event
 *   fires (covering programmatic `close()`, Escape, and backdrop dismissal via one path).
 */
@Service()
export class DialogService {
  readonly #document = inject(DOCUMENT);
  readonly #appRef = inject(ApplicationRef);
  readonly #envInjector = inject(EnvironmentInjector);
  readonly #destroyRef = inject(DestroyRef);
  readonly #openDialogs = new Map<string, DialogRef<unknown, unknown>>();

  constructor() {
    this.#destroyRef.onDestroy(() => {
      this.closeAll();
    });
  }

  displayModal<T, D = unknown, R = unknown>(
    component: Type<T>,
    config?: DialogConfig<D>,
  ): DialogRef<T, R> {
    const id = config?.id ?? crypto.randomUUID();

    // Reject duplicate open dialog IDs to guarantee unique registry keys and avoid
    // mismatched component/data types for callers sharing an explicit ID.
    if (this.#openDialogs.has(id)) {
      throw new Error(`DialogService: A dialog with id "${id}" is already open.`);
    }

    const dialogRef = new DialogRef<T, R>(id);
    const untypedRef = dialogRef as DialogRef<unknown, unknown>;

    // Register synchronously before host creation / `showModal()` so `getOpenDialogs()`
    // immediately reflects the new dialog.
    this.#openDialogs.set(id, untypedRef);

    let hostRef: ComponentRef<DialogHostComponent> | null = null;
    let isCleanedUp = false;

    const detachAndDestroyHost = (): void => {
      if (!hostRef) {
        return;
      }
      const hostEl = hostRef.location.nativeElement as HTMLElement;
      this.#appRef.detachView(hostRef.hostView);
      if (!hostRef.instance.isDestroying) {
        hostRef.destroy();
      }
      hostEl.remove();
    };

    try {
      hostRef = createComponent(DialogHostComponent, {
        environmentInjector: this.#envInjector,
      });
      hostRef.setInput('componentType', component);
      hostRef.setInput('config', config ?? {});
      hostRef.setInput('dialogRef', untypedRef);

      this.#appRef.attachView(hostRef.hostView);
      this.#document.body.appendChild(hostRef.location.nativeElement);

      const closeSub = hostRef.instance.closed.subscribe(() => {
        if (isCleanedUp) {
          return;
        }
        isCleanedUp = true;
        closeSub.unsubscribe();

        this.#openDialogs.delete(id);
        detachAndDestroyHost();

        dialogRef[NOTIFY_NATIVE_CLOSE]();
      });

      // Trigger initial change detection so `<dialog>` is initialized, `AfterViewInit`
      // mounts the content component, attaches `element` + `instance` to `dialogRef`,
      // and calls `showModal()`.
      hostRef.changeDetectorRef.detectChanges();
    } catch (error) {
      if (!isCleanedUp) {
        isCleanedUp = true;
        this.#openDialogs.delete(id);
        detachAndDestroyHost();
      }
      throw error;
    }

    return dialogRef;
  }

  close(id: string, result?: unknown): void {
    const dialogRef = this.#openDialogs.get(id);
    dialogRef?.close(result);
  }

  closeAll(): void {
    for (const dialogRef of Array.from(this.#openDialogs.values())) {
      dialogRef.close();
    }
  }

  getOpenDialogs(): DialogRef<unknown, unknown>[] {
    return Array.from(this.#openDialogs.values());
  }

  /**
   * Opens the standard confirmation dialog (`ConfirmDialogComponent`).
   * Resolves `afterClosed()` with `true` when confirmed, `false` when cancelled,
   * or `undefined` when dismissed via Escape/backdrop.
   */
  confirm(
    data: IConfirmDialogData,
    config?: Omit<DialogConfig<IConfirmDialogData>, 'data'>,
  ): DialogRef<ConfirmDialogComponent, boolean> {
    const extraPanelClasses = config?.panelClass
      ? Array.isArray(config.panelClass)
        ? config.panelClass
        : [config.panelClass]
      : [];

    return this.displayModal<ConfirmDialogComponent, IConfirmDialogData, boolean>(
      ConfirmDialogComponent,
      {
        variant: 'modal-middle',
        ...config,
        panelClass: ['confirm-dialog-panel', ...extraPanelClasses],
        data,
      },
    );
  }

  /**
   * Opens the standard destructive delete-entity confirmation dialog.
   * Resolves `afterClosed()` with `true` when the user confirms deletion.
   */
  confirmDelete(
    entityName?: string,
    overrides?: Partial<IConfirmDialogData>,
    config?: Omit<DialogConfig<IConfirmDialogData>, 'data'>,
  ): DialogRef<ConfirmDialogComponent, boolean> {
    return this.confirm(createDeleteEntityDialogData(entityName, overrides), config);
  }

  /**
   * Opens the standard retry confirmation dialog when an operation fails.
   * Resolves `afterClosed()` with `true` when the user chooses to retry.
   */
  confirmRetry(
    overrides?: Partial<IConfirmDialogData>,
    config?: Omit<DialogConfig<IConfirmDialogData>, 'data'>,
  ): DialogRef<ConfirmDialogComponent, boolean> {
    return this.confirm(createRetryActionDialogData(overrides), config);
  }
}

import { InjectionToken } from '@angular/core';
import { Observable } from 'rxjs';

/**
 * Supported daisyUI modal position modifiers applied to the native `<dialog>` element.
 */
export type DialogVariant = 'modal' | 'modal-bottom' | 'modal-middle';

/**
 * Configuration options passed when opening a dialog via `DialogService.displayModal()`.
 */
export interface IDialogConfig<D = unknown> {
  /** Unique dialog identifier. Auto-generated when omitted. */
  id?: string;
  /** Payload injected into the dialog content component via `DIALOG_DATA`. */
  data?: D;
  /** When `true`, prevents dismissing the dialog via Escape key or backdrop click. */
  disableClose?: boolean;
  /** Additional CSS class(es) applied to the `.modal-box` container element. */
  panelClass?: string | string[];
  /** daisyUI modal positioning modifier applied to the `<dialog>` element. */
  variant?: DialogVariant;
}

/**
 * Public alias for `IDialogConfig` matching the dialog specification contract.
 */
export type DialogConfig<D = unknown> = IDialogConfig<D>;

/**
 * Public handle returned by `DialogService.displayModal()` and injectable inside
 * the rendered dialog content component.
 */
export interface IDialogRef<T, R = unknown> {
  readonly id: string;
  /** Live instance of the projected content component (use to subscribe to outputs). */
  readonly instance: T;
  /** Underlying native `<dialog>` element for edge-case styling or focus hooks. */
  readonly element: HTMLDialogElement;

  /**
   * Emits the dialog result exactly once when the native `<dialog>` `'close'` event fires,
   * then completes. Resolves with `undefined` when dismissed via Escape or backdrop click.
   */
  afterClosed(): Observable<R | undefined>;

  /**
   * Stores the typed result internally and closes the native `<dialog>` element.
   */
  close(result?: R): void;
}

/**
 * Per-dialog injection token providing `DialogConfig.data` to the rendered content component.
 * Scoped via a child `Injector.create()` per dialog instance (not root-provided).
 */
export const DIALOG_DATA = new InjectionToken<unknown>('DIALOG_DATA');

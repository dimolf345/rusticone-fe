import { Observable, Subject } from 'rxjs';
import { IDialogRef } from './dialog.model';

/** @internal Attaches the native `<dialog>` element once the host view is initialized. */
export const ATTACH_DIALOG_ELEMENT = Symbol('ATTACH_DIALOG_ELEMENT');

/** @internal Attaches the rendered content component instance once instantiated. */
export const ATTACH_DIALOG_INSTANCE = Symbol('ATTACH_DIALOG_INSTANCE');

/** @internal Emits the stored result and completes `afterClosed()` upon native `'close'`. */
export const NOTIFY_NATIVE_CLOSE = Symbol('NOTIFY_NATIVE_CLOSE');

/** @internal Indicates whether `close()` was invoked before `showModal()` could run. */
export const IS_CLOSE_REQUESTED = Symbol('IS_CLOSE_REQUESTED');

/**
 * Handle to an open native `<dialog>` instance returned by `DialogService.displayModal()`
 * and provided via DI to the dialog's content component.
 *
 * Lifecycle notes:
 * - `close(result?)` stores the typed `result` internally rather than passing it through
 *   the string-only native `HTMLDialogElement.returnValue` channel, then calls native
 *   `element.close()`.
 * - `afterClosed()` emits **exactly once** when the native `'close'` event fires (whether
 *   triggered by `close()`, Escape, or backdrop click) and completes immediately after.
 * - Dismissal via Escape or backdrop click (without calling `close(result)`) resolves
 *   `afterClosed()` with `undefined`.
 */
export class DialogRef<T, R = unknown> implements IDialogRef<T, R> {
  readonly id: string;

  #instance: T | null = null;
  #element: HTMLDialogElement | null = null;
  #result: R | undefined = undefined;
  #isClosing = false;
  #isClosed = false;
  readonly #afterClosed$ = new Subject<R | undefined>();

  constructor(id: string) {
    this.id = id;
  }

  get instance(): T {
    if (this.#instance === null) {
      throw new Error(`DialogRef (${this.id}): content component instance is not yet attached.`);
    }
    return this.#instance;
  }

  get element(): HTMLDialogElement {
    if (this.#element === null) {
      throw new Error(`DialogRef (${this.id}): native dialog element is not yet attached.`);
    }
    return this.#element;
  }

  get [IS_CLOSE_REQUESTED](): boolean {
    return this.#isClosing;
  }

  afterClosed(): Observable<R | undefined> {
    return this.#afterClosed$.asObservable();
  }

  close(result?: R): void {
    if (this.#isClosed || this.#isClosing) {
      return;
    }

    this.#result = result;
    this.#isClosing = true;

    // Never pass typed results through native `dialog.close(returnValue)` (string-only).
    // The stored `#result` will be emitted once the native `'close'` event fires.
    if (this.#element?.open) {
      this.#element.close();
    }
  }

  [ATTACH_DIALOG_ELEMENT](element: HTMLDialogElement): void {
    this.#element = element;
  }

  [ATTACH_DIALOG_INSTANCE](instance: T): void {
    this.#instance = instance;
  }

  [NOTIFY_NATIVE_CLOSE](): void {
    if (this.#isClosed) {
      return;
    }

    this.#isClosed = true;
    this.#afterClosed$.next(this.#result);
    this.#afterClosed$.complete();
  }
}

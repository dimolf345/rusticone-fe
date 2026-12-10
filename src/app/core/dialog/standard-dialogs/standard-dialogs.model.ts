/**
 * Semantic visual tone for standard confirmation dialogs.
 */
export type ConfirmDialogTone = 'danger' | 'warning' | 'info' | 'primary';

/**
 * Payload injected via `DIALOG_DATA` into `ConfirmDialogComponent`.
 */
export interface IConfirmDialogData {
  /** Dialog heading displayed at the top of the modal. */
  title: string;
  /** Primary confirmation question/message shown to the user. */
  message: string;
  /** Optional target entity name highlighted inside the dialog body (e.g. a product title). */
  entityName?: string;
  /** Optional secondary warning or detail note below the main message. */
  description?: string;
  /** Visual tone controlling the icon accent and confirm button style. Defaults to `'primary'`. */
  tone?: ConfirmDialogTone;
  /** Confirm button label. Defaults to `'Conferma'`. */
  confirmLabel?: string;
  /** Cancel button label. Defaults to `'Annulla'`. */
  cancelLabel?: string;
  /** Optional Heroicons outline icon name displayed beside the title when provided. */
  icon?: string;
}

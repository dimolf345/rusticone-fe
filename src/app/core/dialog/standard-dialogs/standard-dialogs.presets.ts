import { IConfirmDialogData } from './standard-dialogs.model';

/**
 * Standard preset for deleting an entity (e.g. menu product, quote, category).
 * Asks the user to explicitly confirm before proceeding with a destructive action.
 */
export function createDeleteEntityDialogData(
  entityName?: string,
  overrides?: Partial<IConfirmDialogData>,
): IConfirmDialogData {
  const defaultMessage = entityName
    ? `Sei sicuro di voler eliminare "${entityName}"?`
    : 'Sei sicuro di voler eliminare questo elemento?';

  return {
    title: 'Conferma eliminazione',
    message: defaultMessage,
    entityName,
    description: 'Questa azione è definitiva e non può essere annullata.',
    tone: 'danger',
    confirmLabel: 'Elimina',
    cancelLabel: 'Annulla',
    ...overrides,
  };
}

/**
 * Standard preset warning the user before leaving a form or view with unsaved changes.
 */
export function createDiscardChangesDialogData(
  overrides?: Partial<IConfirmDialogData>,
): IConfirmDialogData {
  return {
    title: 'Modifiche non salvate',
    message: 'Hai modifiche non salvate. Vuoi procedere e uscire senza salvare?',
    description: 'Tutte le modifiche effettuate andranno perse.',
    tone: 'warning',
    confirmLabel: 'Esci comunque',
    cancelLabel: 'Rimani',
    icon: 'heroExclamationTriangle',
    ...overrides,
  };
}

/**
 * Generic confirmation preset for non-destructive actions requiring user approval.
 */
export function createConfirmActionDialogData(
  title: string,
  message: string,
  overrides?: Partial<IConfirmDialogData>,
): IConfirmDialogData {
  return {
    title,
    message,
    tone: 'primary',
    confirmLabel: 'Conferma',
    cancelLabel: 'Annulla',
    icon: 'heroQuestionMarkCircle',
    ...overrides,
  };
}

/**
 * Standard preset for a failed operation offering the user the option to retry.
 * Resolves `afterClosed()` with `true` when the user chooses to retry.
 */
export function createRetryActionDialogData(
  overrides?: Partial<IConfirmDialogData>,
): IConfirmDialogData {
  return {
    title: 'Operazione non riuscita',
    message: "Si è verificato un errore durante l'operazione. Vuoi riprovare?",
    description: 'Verifica la connessione o riprova tra qualche istante.',
    tone: 'warning',
    confirmLabel: 'Riprova',
    cancelLabel: 'Annulla',
    icon: 'heroArrowPath',
    ...overrides,
  };
}

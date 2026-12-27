import { describe, expect, it } from 'vitest';
import {
  createConfirmActionDialogData,
  createDeleteEntityDialogData,
  createDiscardChangesDialogData,
  createRetryActionDialogData,
} from './standard-dialogs.presets';

describe('Standard Dialog Presets', () => {
  describe('createDeleteEntityDialogData', () => {
    it('should build default destructive delete confirmation data', () => {
      const data = createDeleteEntityDialogData('Pizza Margherita');

      expect(data.title).toBe('Conferma eliminazione');
      expect(data.message).toContain('Pizza Margherita');
      expect(data.entityName).toBe('Pizza Margherita');
      expect(data.tone).toBe('danger');
      expect(data.confirmLabel).toBe('Elimina');
      expect(data.cancelLabel).toBe('Annulla');
      expect(data.icon).toBeUndefined();
      expect(data.description).toBeTruthy();
    });

    it('should use a generic confirmation message when entityName is omitted', () => {
      const data = createDeleteEntityDialogData();

      expect(data.message).toBe('Sei sicuro di voler eliminare questo elemento?');
      expect(data.entityName).toBeUndefined();
      expect(data.tone).toBe('danger');
    });

    it('should allow overriding individual fields', () => {
      const data = createDeleteEntityDialogData('Ordine #42', {
        title: 'Elimina ordine',
        confirmLabel: 'Elimina definitivamente',
      });

      expect(data.title).toBe('Elimina ordine');
      expect(data.entityName).toBe('Ordine #42');
      expect(data.confirmLabel).toBe('Elimina definitivamente');
      expect(data.tone).toBe('danger');
    });
  });

  describe('createDiscardChangesDialogData', () => {
    it('should build warning preset for unsaved changes', () => {
      const data = createDiscardChangesDialogData();

      expect(data.title).toBe('Modifiche non salvate');
      expect(data.tone).toBe('warning');
      expect(data.confirmLabel).toBe('Esci comunque');
      expect(data.cancelLabel).toBe('Rimani');
      expect(data.icon).toBe('heroExclamationTriangle');
    });
  });

  describe('createConfirmActionDialogData', () => {
    it('should build primary confirmation preset with custom title and message', () => {
      const data = createConfirmActionDialogData(
        'Invia preventivo',
        'Vuoi inviare il preventivo al cliente?',
        { confirmLabel: 'Invia' },
      );

      expect(data.title).toBe('Invia preventivo');
      expect(data.message).toBe('Vuoi inviare il preventivo al cliente?');
      expect(data.tone).toBe('primary');
      expect(data.confirmLabel).toBe('Invia');
      expect(data.cancelLabel).toBe('Annulla');
    });
  });

  describe('createRetryActionDialogData', () => {
    it('should build default retry dialog data', () => {
      const data = createRetryActionDialogData();

      expect(data.title).toBe('Operazione non riuscita');
      expect(data.tone).toBe('warning');
      expect(data.confirmLabel).toBe('Riprova');
      expect(data.cancelLabel).toBe('Annulla');
      expect(data.icon).toBe('heroArrowPath');
      expect(data.description).toBeTruthy();
    });

    it('should allow overriding retry dialog fields', () => {
      const data = createRetryActionDialogData({
        title: 'Eliminazione non riuscita',
        entityName: 'Rustico Leccese',
      });

      expect(data.title).toBe('Eliminazione non riuscita');
      expect(data.entityName).toBe('Rustico Leccese');
      expect(data.confirmLabel).toBe('Riprova');
    });
  });
});

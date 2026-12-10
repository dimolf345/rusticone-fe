import { ComponentRef, DebugElement } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DIALOG_DATA, DialogRef, getByTestId, IConfirmDialogData } from '@core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfirmDialogComponent } from './confirm-dialog';

describe('ConfirmDialogComponent', () => {
  let component: ConfirmDialogComponent;
  let fixture: ComponentFixture<ConfirmDialogComponent>;
  let template: DebugElement;
  let _componentRef: ComponentRef<ConfirmDialogComponent>;
  let dialogRef: DialogRef<ConfirmDialogComponent, boolean>;

  const testIdPrefix = 'Confirm Dialog - ';

  const configureAndCreate = async (data?: IConfirmDialogData): Promise<void> => {
    TestBed.resetTestingModule();
    dialogRef = new DialogRef<ConfirmDialogComponent, boolean>('confirm-test-id');

    await TestBed.configureTestingModule({
      imports: [ConfirmDialogComponent],
      providers: [
        { provide: DIALOG_DATA, useValue: data },
        { provide: DialogRef, useValue: dialogRef },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ConfirmDialogComponent);
    component = fixture.componentInstance;
    template = fixture.debugElement;
    _componentRef = fixture.componentRef;
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await configureAndCreate({
      title: 'Conferma eliminazione',
      message: 'Sei sicuro di voler eliminare questo elemento? Vuoi procedere?',
      entityName: 'Pizza Margherita',
      description: 'Questa azione è definitiva e non può essere annullata.',
      tone: 'danger',
      confirmLabel: 'Elimina',
      cancelLabel: 'Annulla',
    });
  });

  it('should create the confirm dialog component', () => {
    expect(component).toBeTruthy();
  });

  describe('Layout', () => {
    it('should render title, message, entity name, description, and action buttons', () => {
      const container = getByTestId(template, 'Container', { prefix: testIdPrefix });
      const title = getByTestId(template, 'Title', { prefix: testIdPrefix });
      const message = getByTestId(template, 'Message', { prefix: testIdPrefix });
      const entityName = getByTestId(template, 'Entity name', { prefix: testIdPrefix });
      const description = getByTestId(template, 'Description', { prefix: testIdPrefix });
      const cancelBtn = getByTestId(template, 'Cancel button', { prefix: testIdPrefix });
      const confirmBtn = getByTestId(template, 'Confirm button', { prefix: testIdPrefix });

      expect(container).toBeTruthy();
      expect(title?.nativeElement.textContent.trim()).toBe('Conferma eliminazione');
      expect(message?.nativeElement.textContent.trim()).toBe(
        'Sei sicuro di voler eliminare questo elemento? Vuoi procedere?',
      );
      expect(entityName?.nativeElement.textContent.trim()).toBe('Pizza Margherita');
      expect(description?.nativeElement.textContent.trim()).toBe(
        'Questa azione è definitiva e non può essere annullata.',
      );
      expect(cancelBtn?.nativeElement.textContent.trim()).toBe('Annulla');
      expect(confirmBtn?.nativeElement.textContent.trim()).toBe('Elimina');
    });

    it('should omit the icon badge when no icon is provided and apply tone class to confirm button', () => {
      const iconBadge = getByTestId(template, 'Icon badge', { prefix: testIdPrefix });
      const confirmBtn = getByTestId(template, 'Confirm button', { prefix: testIdPrefix });

      expect(iconBadge).toBeNull();
      expect(confirmBtn?.nativeElement.classList.contains('dialog-confirm-danger')).toBe(true);
    });

    it('should render the icon badge with tone class when an icon is explicitly provided', async () => {
      await configureAndCreate({
        title: 'Modifiche non salvate',
        message: 'Vuoi uscire senza salvare?',
        tone: 'warning',
        icon: 'heroExclamationTriangle',
      });

      const iconBadge = getByTestId(template, 'Icon badge', { prefix: testIdPrefix });
      expect(iconBadge?.nativeElement.classList.contains('dialog-tone-warning')).toBe(true);
    });

    it('should omit optional entity name and description when not provided and use defaults', async () => {
      await configureAndCreate(undefined);

      const title = getByTestId(template, 'Title', { prefix: testIdPrefix });
      const message = getByTestId(template, 'Message', { prefix: testIdPrefix });
      const entityName = getByTestId(template, 'Entity name', { prefix: testIdPrefix });
      const description = getByTestId(template, 'Description', { prefix: testIdPrefix });
      const confirmBtn = getByTestId(template, 'Confirm button', { prefix: testIdPrefix });
      const cancelBtn = getByTestId(template, 'Cancel button', { prefix: testIdPrefix });

      expect(title?.nativeElement.textContent.trim()).toBe('Conferma azione');
      expect(message?.nativeElement.textContent.trim()).toBe('Vuoi confermare e procedere?');
      expect(entityName).toBeNull();
      expect(description).toBeNull();
      expect(confirmBtn?.nativeElement.textContent.trim()).toBe('Conferma');
      expect(cancelBtn?.nativeElement.textContent.trim()).toBe('Annulla');
      expect(confirmBtn?.nativeElement.classList.contains('dialog-confirm-primary')).toBe(true);
    });
  });

  describe('Behavior', () => {
    it('should close the dialog with true when confirm button is clicked', () => {
      const closeSpy = vi.spyOn(dialogRef, 'close');
      const confirmBtn = getByTestId(template, 'Confirm button', { prefix: testIdPrefix });

      confirmBtn?.nativeElement.click();

      expect(closeSpy).toHaveBeenCalledTimes(1);
      expect(closeSpy).toHaveBeenCalledWith(true);
    });

    it('should close the dialog with false when cancel button is clicked', () => {
      const closeSpy = vi.spyOn(dialogRef, 'close');
      const cancelBtn = getByTestId(template, 'Cancel button', { prefix: testIdPrefix });

      cancelBtn?.nativeElement.click();

      expect(closeSpy).toHaveBeenCalledTimes(1);
      expect(closeSpy).toHaveBeenCalledWith(false);
    });

    it('should close the dialog with false when header close button is clicked', () => {
      const closeSpy = vi.spyOn(dialogRef, 'close');
      const closeBtn = getByTestId(template, 'Close button', { prefix: testIdPrefix });

      closeBtn?.nativeElement.click();

      expect(closeSpy).toHaveBeenCalledTimes(1);
      expect(closeSpy).toHaveBeenCalledWith(false);
    });
  });
});

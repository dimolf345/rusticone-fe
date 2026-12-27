import { ChangeDetectionStrategy, Component, inject, OnInit, output } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DIALOG_DATA, DialogRef, DialogService } from '@core';
import * as dialogPublicApi from '@core/dialog';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

interface ITestDialogData {
  title: string;
  count: number;
}

interface ITestDialogResult {
  confirmed: boolean;
  savedCount: number;
}

@Component({
  selector: 'app-test-dialog-content',
  template: `
    <h3 data-testId="Dialog Content - Title">{{ data?.title }}</h3>
    <button type="button" (click)="confirm()">Confirm</button>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class TestDialogContentComponent {
  readonly data = inject<ITestDialogData | undefined>(DIALOG_DATA);
  readonly dialogRef = inject<DialogRef<TestDialogContentComponent, ITestDialogResult>>(DialogRef);
  readonly actionTriggered = output<string>();

  confirm(): void {
    this.dialogRef.close({ confirmed: true, savedCount: this.data?.count ?? 0 });
  }

  emitAction(name: string): void {
    this.actionTriggered.emit(name);
  }
}

@Component({
  selector: 'app-registry-timing-content',
  template: `<span>timing check</span>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class RegistryTimingContentComponent {
  readonly #dialogService = inject(DialogService);
  readonly #dialogRef = inject(DialogRef);
  readonly openIdsAtConstructTime: string[];
  readonly wasDialogOpenAtConstructTime: boolean;

  constructor() {
    this.openIdsAtConstructTime = this.#dialogService.getOpenDialogs().map((ref) => ref.id);
    this.wasDialogOpenAtConstructTime = this.#dialogRef.element.open;
  }
}

@Component({
  selector: 'app-early-close-content',
  template: `<span>early close</span>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class EarlyCloseContentComponent implements OnInit {
  readonly #dialogRef = inject<DialogRef<EarlyCloseContentComponent, string>>(DialogRef);

  ngOnInit(): void {
    this.#dialogRef.close('closed-in-init');
  }
}

@Component({
  selector: 'app-throwing-content',
  template: ``,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class ThrowingContentComponent {
  constructor() {
    throw new Error('Content boom');
  }
}

describe('DialogService', () => {
  let service: DialogService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        TestDialogContentComponent,
        RegistryTimingContentComponent,
        EarlyCloseContentComponent,
        ThrowingContentComponent,
      ],
    }).compileComponents();

    service = TestBed.inject(DialogService);
  });

  afterEach(() => {
    service.closeAll();
    vi.restoreAllMocks();
  });

  it('should be created and have no open dialogs initially', () => {
    expect(service).toBeTruthy();
    expect(service.getOpenDialogs()).toEqual([]);
  });

  it('should only export public dialog primitives from the dialog barrel', () => {
    expect('DialogHostComponent' in dialogPublicApi).toBe(false);
    expect('DialogOutletRegistry' in dialogPublicApi).toBe(false);
    expect('DialogOutletComponent' in dialogPublicApi).toBe(false);
    expect('DialogService' in dialogPublicApi).toBe(true);
    expect('DialogRef' in dialogPublicApi).toBe(true);
    expect('DIALOG_DATA' in dialogPublicApi).toBe(true);
  });

  describe('displayModal', () => {
    it('should mount DialogHostComponent directly on document.body without requiring an outlet', () => {
      const dialogRef = service.displayModal(TestDialogContentComponent, {
        data: { title: 'Mounted on body', count: 1 },
      });

      const hostEl = document.body.querySelector('app-dialog-host');
      expect(hostEl).toBeTruthy();
      expect(hostEl?.contains(dialogRef.element)).toBe(true);

      dialogRef.close();
      expect(document.body.querySelector('app-dialog-host')).toBeNull();
    });

    it('should mount the content component inside .modal-box and open the native dialog via showModal()', () => {
      const showModalSpy = vi.spyOn(HTMLDialogElement.prototype, 'showModal');

      const dialogRef = service.displayModal<
        TestDialogContentComponent,
        ITestDialogData,
        ITestDialogResult
      >(TestDialogContentComponent, {
        data: { title: 'Conferma ordine', count: 3 },
      });

      expect(showModalSpy).toHaveBeenCalledTimes(1);
      expect(dialogRef.id).toBeTruthy();
      expect(dialogRef.instance).toBeInstanceOf(TestDialogContentComponent);
      expect(dialogRef.element.tagName).toBe('DIALOG');
      expect(dialogRef.element.open).toBe(true);

      const modalBox = dialogRef.element.querySelector('.modal-box');
      expect(modalBox?.textContent).toContain('Conferma ordine');
    });

    it('should preserve a custom id and reject opening a duplicate active id', () => {
      const firstRef = service.displayModal(TestDialogContentComponent, { id: 'confirm-delete' });

      expect(firstRef.id).toBe('confirm-delete');
      expect(() =>
        service.displayModal(TestDialogContentComponent, { id: 'confirm-delete' }),
      ).toThrow(/already open/);
      expect(service.getOpenDialogs().length).toBe(1);

      // Re-using the same id succeeds once the previous dialog closes.
      firstRef.close();
      expect(service.getOpenDialogs().length).toBe(0);

      const secondRef = service.displayModal(TestDialogContentComponent, { id: 'confirm-delete' });
      expect(secondRef.id).toBe('confirm-delete');
      expect(service.getOpenDialogs().length).toBe(1);
    });

    it('should register the dialog synchronously before showModal() runs', () => {
      const dialogRef = service.displayModal(RegistryTimingContentComponent, { id: 'sync-check' });

      expect(dialogRef.instance.openIdsAtConstructTime).toContain('sync-check');
      expect(dialogRef.instance.wasDialogOpenAtConstructTime).toBe(false);
      expect(dialogRef.element.open).toBe(true);
    });

    it('should scope DIALOG_DATA and DialogRef independently across concurrent dialogs', () => {
      const refA = service.displayModal<
        TestDialogContentComponent,
        ITestDialogData,
        ITestDialogResult
      >(TestDialogContentComponent, {
        id: 'dialog-a',
        data: { title: 'Dialog A', count: 1 },
      });

      const refB = service.displayModal<
        TestDialogContentComponent,
        ITestDialogData,
        ITestDialogResult
      >(TestDialogContentComponent, {
        id: 'dialog-b',
        data: { title: 'Dialog B', count: 2 },
      });

      expect(refA.instance.data).toEqual({ title: 'Dialog A', count: 1 });
      expect(refB.instance.data).toEqual({ title: 'Dialog B', count: 2 });
      expect(refA.instance.dialogRef).toBe(refA);
      expect(refB.instance.dialogRef).toBe(refB);
      expect(service.getOpenDialogs().map((ref) => ref.id)).toEqual(['dialog-a', 'dialog-b']);
    });

    it('should allow subscribing to content component outputs via dialogRef.instance', () => {
      const dialogRef = service.displayModal(TestDialogContentComponent);
      const actionSpy = vi.fn();

      dialogRef.instance.actionTriggered.subscribe(actionSpy);
      dialogRef.instance.emitAction('add-topping');

      expect(actionSpy).toHaveBeenCalledWith('add-topping');
    });

    it('should apply variant and panelClass config options to dialog and modal-box', () => {
      const dialogRef = service.displayModal(TestDialogContentComponent, {
        variant: 'modal-middle',
        panelClass: ['max-w-xl', 'p-6'],
      });

      expect(dialogRef.element.classList.contains('modal')).toBe(true);
      expect(dialogRef.element.classList.contains('modal-middle')).toBe(true);

      const modalBox = dialogRef.element.querySelector('.modal-box');
      expect(modalBox?.classList.contains('max-w-xl')).toBe(true);
      expect(modalBox?.classList.contains('p-6')).toBe(true);
    });

    it('should clean up registry and host when content component instantiation throws', () => {
      expect(() => service.displayModal(ThrowingContentComponent, { id: 'broken-dialog' })).toThrow(
        'Content boom',
      );
      expect(service.getOpenDialogs()).toEqual([]);
      expect(document.querySelectorAll('app-dialog-host').length).toBe(0);
    });
  });

  describe('closing and afterClosed()', () => {
    it('should emit typed result exactly once and complete when closed from inside the content component', () => {
      const dialogRef = service.displayModal<
        TestDialogContentComponent,
        ITestDialogData,
        ITestDialogResult
      >(TestDialogContentComponent, {
        data: { title: 'Save', count: 42 },
      });

      const closeSpy = vi.spyOn(dialogRef.element, 'close');
      const nextSpy = vi.fn();
      const completeSpy = vi.fn();
      dialogRef.afterClosed().subscribe({ next: nextSpy, complete: completeSpy });

      dialogRef.instance.confirm();

      expect(closeSpy).toHaveBeenCalledWith();
      expect(nextSpy).toHaveBeenCalledTimes(1);
      expect(nextSpy).toHaveBeenCalledWith({ confirmed: true, savedCount: 42 });
      expect(completeSpy).toHaveBeenCalledTimes(1);
      expect(dialogRef.element.returnValue).toBe('');
      expect(service.getOpenDialogs()).toEqual([]);
      expect(document.querySelectorAll('app-dialog-host').length).toBe(0);
    });

    it('should preserve falsy typed results such as false, 0, and null', () => {
      const cases: unknown[] = [false, 0, null, ''];

      for (const expected of cases) {
        const dialogRef = service.displayModal<TestDialogContentComponent, undefined, unknown>(
          TestDialogContentComponent,
        );
        const results: unknown[] = [];
        dialogRef.afterClosed().subscribe((value) => results.push(value));

        dialogRef.close(expected);

        expect(results).toEqual([expected]);
      }
    });

    it('should wait for the native close event before resolving afterClosed() and removing from registry', () => {
      const dialogRef = service.displayModal<TestDialogContentComponent, undefined, string>(
        TestDialogContentComponent,
        { id: 'async-native-close' },
      );

      // Simulate browser queuing the native 'close' event asynchronously.
      vi.spyOn(dialogRef.element, 'close').mockImplementation(() => {
        dialogRef.element.removeAttribute('open');
      });

      const nextSpy = vi.fn();
      dialogRef.afterClosed().subscribe(nextSpy);

      dialogRef.close('deferred-result');

      // Before native 'close' fires, afterClosed() has not emitted and registry still tracks it.
      expect(nextSpy).not.toHaveBeenCalled();
      expect(service.getOpenDialogs().length).toBe(1);

      // Subsequent close() call before native event should not overwrite the first result.
      dialogRef.close('ignored-second-result');

      dialogRef.element.dispatchEvent(new Event('close'));

      expect(nextSpy).toHaveBeenCalledTimes(1);
      expect(nextSpy).toHaveBeenCalledWith('deferred-result');
      expect(service.getOpenDialogs().length).toBe(0);
    });

    it('should clean up registry and resolve afterClosed() with undefined on Escape / native close', () => {
      const dialogRef = service.displayModal<TestDialogContentComponent, undefined, string>(
        TestDialogContentComponent,
      );
      const nextSpy = vi.fn();
      const completeSpy = vi.fn();
      dialogRef.afterClosed().subscribe({ next: nextSpy, complete: completeSpy });

      const cancelEvent = new Event('cancel', { cancelable: true });
      dialogRef.element.dispatchEvent(cancelEvent);
      expect(cancelEvent.defaultPrevented).toBe(false);

      // Browser proceeds to close the dialog natively when cancel is not prevented.
      dialogRef.element.close();

      expect(nextSpy).toHaveBeenCalledTimes(1);
      expect(nextSpy).toHaveBeenCalledWith(undefined);
      expect(completeSpy).toHaveBeenCalledTimes(1);
      expect(service.getOpenDialogs()).toEqual([]);
    });

    it('should render backdrop form by default and resolve afterClosed() with undefined on backdrop dismissal', () => {
      const dialogRef = service.displayModal<TestDialogContentComponent, undefined, string>(
        TestDialogContentComponent,
      );
      const backdropForm = dialogRef.element.querySelector('form.modal-backdrop');
      expect(backdropForm?.getAttribute('method')).toBe('dialog');

      const nextSpy = vi.fn();
      dialogRef.afterClosed().subscribe(nextSpy);

      // Simulate browser closing dialog when backdrop <form method="dialog"> submits.
      dialogRef.element.close();

      expect(nextSpy).toHaveBeenCalledTimes(1);
      expect(nextSpy).toHaveBeenCalledWith(undefined);
      expect(service.getOpenDialogs()).toEqual([]);
    });

    it('should prevent Escape and remove backdrop form when disableClose is true', () => {
      const dialogRef = service.displayModal(TestDialogContentComponent, {
        disableClose: true,
      });

      expect(dialogRef.element.querySelector('form.modal-backdrop')).toBeNull();

      const cancelEvent = new Event('cancel', { cancelable: true });
      dialogRef.element.dispatchEvent(cancelEvent);

      expect(cancelEvent.defaultPrevented).toBe(true);
      expect(dialogRef.element.open).toBe(true);
      expect(service.getOpenDialogs().length).toBe(1);

      // Programmatic close still works even when disableClose is true.
      dialogRef.close();
      expect(service.getOpenDialogs().length).toBe(0);
    });

    it('should support closing a specific dialog by id via DialogService.close()', () => {
      const ref1 = service.displayModal<TestDialogContentComponent, undefined, string>(
        TestDialogContentComponent,
        { id: 'first' },
      );
      const ref2 = service.displayModal<TestDialogContentComponent, undefined, string>(
        TestDialogContentComponent,
        { id: 'second' },
      );

      const ref1Result = vi.fn();
      ref1.afterClosed().subscribe(ref1Result);

      service.close('first', 'closed-by-service');

      expect(ref1Result).toHaveBeenCalledWith('closed-by-service');
      expect(service.getOpenDialogs()).toEqual([ref2]);

      // Closing an unknown id is a safe no-op.
      expect(() => service.close('does-not-exist')).not.toThrow();
      expect(service.getOpenDialogs()).toEqual([ref2]);
    });

    it('should close all open dialogs via closeAll() through the native close path', () => {
      const ref1 = service.displayModal(TestDialogContentComponent, { id: 'one' });
      const ref2 = service.displayModal(TestDialogContentComponent, { id: 'two' });

      const closeSpy1 = vi.spyOn(ref1.element, 'close');
      const closeSpy2 = vi.spyOn(ref2.element, 'close');
      const closed1 = vi.fn();
      const closed2 = vi.fn();
      ref1.afterClosed().subscribe(closed1);
      ref2.afterClosed().subscribe(closed2);

      service.closeAll();

      expect(closeSpy1).toHaveBeenCalledTimes(1);
      expect(closeSpy2).toHaveBeenCalledTimes(1);
      expect(closed1).toHaveBeenCalledWith(undefined);
      expect(closed2).toHaveBeenCalledWith(undefined);
      expect(service.getOpenDialogs()).toEqual([]);
      expect(document.querySelectorAll('app-dialog-host').length).toBe(0);
    });

    it('should gracefully handle a content component closing itself during ngOnInit', () => {
      const dialogRef = service.displayModal<EarlyCloseContentComponent, undefined, string>(
        EarlyCloseContentComponent,
      );

      expect(service.getOpenDialogs()).toEqual([]);
      expect(dialogRef.element.open).toBe(false);
    });

    it('should close native dialog elements and clean up registry when the injector is destroyed while open', () => {
      const dialogRef = service.displayModal(TestDialogContentComponent, { id: 'injector-destroy' });
      const closeSpy = vi.spyOn(dialogRef.element, 'close');
      const afterClosedSpy = vi.fn();
      dialogRef.afterClosed().subscribe(afterClosedSpy);

      TestBed.resetTestingModule();

      expect(closeSpy).toHaveBeenCalledTimes(1);
      expect(dialogRef.element.open).toBe(false);
      expect(service.getOpenDialogs()).toEqual([]);
      expect(document.body.querySelector('app-dialog-host')).toBeNull();
      expect(afterClosedSpy).toHaveBeenCalledWith(undefined);
    });

    it('should return a shallow copy from getOpenDialogs() so callers cannot mutate internal state', () => {
      service.displayModal(TestDialogContentComponent, { id: 'immutable-check' });

      const snapshot = service.getOpenDialogs();
      snapshot.pop();

      expect(service.getOpenDialogs().length).toBe(1);
    });
  });

  describe('standard dialog helpers', () => {
    it('should open a delete confirmation dialog via confirmDelete() and resolve true on confirm', () => {
      const dialogRef = service.confirmDelete('Pizza Diavola');
      const resultSpy = vi.fn();
      dialogRef.afterClosed().subscribe(resultSpy);

      expect(dialogRef.element.classList.contains('modal-middle')).toBe(true);
      expect(dialogRef.element.textContent).toContain('Conferma eliminazione');
      expect(dialogRef.element.textContent).toContain('Pizza Diavola');

      dialogRef.instance.onConfirm();

      expect(resultSpy).toHaveBeenCalledWith(true);
      expect(service.getOpenDialogs()).toEqual([]);
    });

    it('should resolve false when cancelling confirm()', () => {
      const dialogRef = service.confirm({
        title: 'Procedi',
        message: 'Vuoi continuare?',
        tone: 'info',
      });
      const resultSpy = vi.fn();
      dialogRef.afterClosed().subscribe(resultSpy);

      dialogRef.instance.onCancel();

      expect(resultSpy).toHaveBeenCalledWith(false);
      expect(service.getOpenDialogs()).toEqual([]);
    });

    it('should open a retry confirmation dialog via confirmRetry() and resolve true when retrying', () => {
      const dialogRef = service.confirmRetry({ entityName: 'Pizza Margherita' });
      const resultSpy = vi.fn();
      dialogRef.afterClosed().subscribe(resultSpy);

      expect(dialogRef.element.classList.contains('modal-middle')).toBe(true);
      expect(dialogRef.element.textContent).toContain('Operazione non riuscita');
      expect(dialogRef.element.textContent).toContain('Pizza Margherita');
      expect(dialogRef.element.textContent).toContain('Riprova');

      dialogRef.instance.onConfirm();

      expect(resultSpy).toHaveBeenCalledWith(true);
      expect(service.getOpenDialogs()).toEqual([]);
    });
  });
});

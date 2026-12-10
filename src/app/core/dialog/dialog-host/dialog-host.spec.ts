import {
  ChangeDetectionStrategy,
  Component,
  ComponentRef,
  DebugElement,
  inject,
} from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DIALOG_DATA, DialogRef, getByTestId, IDialogConfig } from '@core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DialogHostComponent } from './dialog-host';

@Component({
  selector: 'app-test-host-content',
  template: `<p data-testId="Test Content - Message">{{ data?.label ?? 'empty' }}</p>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class TestHostContentComponent {
  readonly data = inject<{ label: string } | undefined>(DIALOG_DATA);
  readonly dialogRef = inject(DialogRef);
}

describe('DialogHostComponent', () => {
  let component: DialogHostComponent;
  let fixture: ComponentFixture<DialogHostComponent>;
  let template: DebugElement;
  let _componentRef: ComponentRef<DialogHostComponent>;
  let dialogRef: DialogRef<TestHostContentComponent, string>;

  const testIdPrefix = 'Dialog Host - ';

  const createHost = (config: IDialogConfig<{ label: string }> = {}): void => {
    dialogRef = new DialogRef<TestHostContentComponent, string>('host-test-id');
    fixture = TestBed.createComponent(DialogHostComponent);
    component = fixture.componentInstance;
    template = fixture.debugElement;
    _componentRef = fixture.componentRef;
    _componentRef.setInput('componentType', TestHostContentComponent);
    _componentRef.setInput('config', config);
    _componentRef.setInput('dialogRef', dialogRef);
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DialogHostComponent, TestHostContentComponent],
    }).compileComponents();

    createHost({ data: { label: 'Hello modal' } });
  });

  it('should create the dialog host component', () => {
    expect(component).toBeTruthy();
  });

  describe('Layout', () => {
    it('should render the native dialog, modal box, and backdrop form by default', () => {
      const dialogEl = getByTestId(template, 'Dialog element', { prefix: testIdPrefix });
      const modalBox = getByTestId(template, 'Modal box', { prefix: testIdPrefix });
      const backdropForm = getByTestId(template, 'Backdrop form', { prefix: testIdPrefix });
      const backdropBtn = getByTestId(template, 'Backdrop button', { prefix: testIdPrefix });

      expect(dialogEl?.nativeElement.tagName).toBe('DIALOG');
      expect(dialogEl?.nativeElement.classList.contains('modal')).toBe(true);
      expect(modalBox?.nativeElement.classList.contains('modal-box')).toBe(true);
      expect(backdropForm?.nativeElement.getAttribute('method')).toBe('dialog');
      expect(backdropBtn).toBeTruthy();
    });

    it('should mount the content component inside the modal box with DIALOG_DATA', () => {
      const modalBox = getByTestId(template, 'Modal box', { prefix: testIdPrefix });
      expect(modalBox?.nativeElement.textContent).toContain('Hello modal');
    });

    it('should apply variant and string panelClass classes', () => {
      fixture.destroy();
      createHost({
        variant: 'modal-bottom',
        panelClass: 'max-w-2xl custom-shell',
      });

      const dialogEl = getByTestId(template, 'Dialog element', { prefix: testIdPrefix });
      const modalBox = getByTestId(template, 'Modal box', { prefix: testIdPrefix });

      expect(dialogEl?.nativeElement.classList.contains('modal')).toBe(true);
      expect(dialogEl?.nativeElement.classList.contains('modal-bottom')).toBe(true);
      expect(modalBox?.nativeElement.classList.contains('modal-box')).toBe(true);
      expect(modalBox?.nativeElement.classList.contains('max-w-2xl')).toBe(true);
      expect(modalBox?.nativeElement.classList.contains('custom-shell')).toBe(true);
    });

    it('should apply array panelClass values and modal-middle variant', () => {
      fixture.destroy();
      createHost({
        variant: 'modal-middle',
        panelClass: ['w-11/12', 'max-w-3xl'],
      });

      const dialogEl = getByTestId(template, 'Dialog element', { prefix: testIdPrefix });
      const modalBox = getByTestId(template, 'Modal box', { prefix: testIdPrefix });

      expect(dialogEl?.nativeElement.classList.contains('modal-middle')).toBe(true);
      expect(modalBox?.nativeElement.classList.contains('w-11/12')).toBe(true);
      expect(modalBox?.nativeElement.classList.contains('max-w-3xl')).toBe(true);
    });

    it('should omit the backdrop form when disableClose is true', () => {
      fixture.destroy();
      createHost({ disableClose: true });

      const backdropForm = getByTestId(template, 'Backdrop form', { prefix: testIdPrefix });
      expect(backdropForm).toBeNull();
    });
  });

  describe('Behavior', () => {
    it('should call showModal() in AfterViewInit so the dialog is open', () => {
      const dialogEl = getByTestId(template, 'Dialog element', { prefix: testIdPrefix })
        ?.nativeElement as HTMLDialogElement;

      expect(dialogEl.open).toBe(true);
      expect(dialogRef.element).toBe(dialogEl);
      expect(dialogRef.instance).toBeInstanceOf(TestHostContentComponent);
    });

    it('should emit closed once when the native close event fires', () => {
      const closedSpy = vi.fn();
      component.closed.subscribe(closedSpy);

      const dialogEl = getByTestId(template, 'Dialog element', { prefix: testIdPrefix })
        ?.nativeElement as HTMLDialogElement;
      dialogEl.close();
      dialogEl.dispatchEvent(new Event('close'));

      expect(closedSpy).toHaveBeenCalledTimes(1);
    });

    it('should prevent cancel event when disableClose is true', () => {
      fixture.destroy();
      createHost({ disableClose: true });

      const dialogEl = getByTestId(template, 'Dialog element', { prefix: testIdPrefix })
        ?.nativeElement as HTMLDialogElement;
      const cancelEvent = new Event('cancel', { cancelable: true });

      dialogEl.dispatchEvent(cancelEvent);
      expect(cancelEvent.defaultPrevented).toBe(true);
    });

    it('should not prevent cancel event when disableClose is false', () => {
      const dialogEl = getByTestId(template, 'Dialog element', { prefix: testIdPrefix })
        ?.nativeElement as HTMLDialogElement;
      const cancelEvent = new Event('cancel', { cancelable: true });

      dialogEl.dispatchEvent(cancelEvent);
      expect(cancelEvent.defaultPrevented).toBe(false);
    });

    it('should close the native dialog element before removing DOM node on destroy', () => {
      const dialogEl = getByTestId(template, 'Dialog element', { prefix: testIdPrefix })
        ?.nativeElement as HTMLDialogElement;
      const closeSpy = vi.spyOn(dialogEl, 'close');

      expect(dialogEl.open).toBe(true);

      fixture.destroy();

      expect(closeSpy).toHaveBeenCalledTimes(1);
      expect(dialogEl.open).toBe(false);
    });
  });
});

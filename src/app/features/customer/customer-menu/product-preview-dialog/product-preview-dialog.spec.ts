import { ComponentRef, DebugElement } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DIALOG_DATA, DialogRef, getByTestId } from '@core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IProductPreviewDialogData, ProductPreviewDialog } from './product-preview-dialog';

describe('ProductPreviewDialog', () => {
  let component: ProductPreviewDialog;
  let fixture: ComponentFixture<ProductPreviewDialog>;
  let template: DebugElement;
  let _componentRef: ComponentRef<ProductPreviewDialog>;

  const testIdPrefix = 'Product Preview Dialog - ';

  const mockDialogData: IProductPreviewDialogData = {
    title: 'Pizza Margherita',
  };

  const mockDialogRef = {
    close: vi.fn(),
  };

  beforeEach(async () => {
    mockDialogRef.close.mockClear();

    await TestBed.configureTestingModule({
      imports: [ProductPreviewDialog],
      providers: [
        { provide: DIALOG_DATA, useValue: mockDialogData },
        { provide: DialogRef, useValue: mockDialogRef },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProductPreviewDialog);
    component = fixture.componentInstance;
    template = fixture.debugElement;
    _componentRef = fixture.componentRef;
    fixture.detectChanges();
  });

  it('should create the product-preview-dialog component', () => {
    expect(component).toBeTruthy();
  });

  describe('Layout', () => {
    it('should display the dialog container', () => {
      const container = getByTestId(template, 'Container', { prefix: testIdPrefix });
      expect(container).toBeTruthy();
    });

    it('should display the product title', () => {
      const titleEl = getByTestId(template, 'Title', { prefix: testIdPrefix });
      expect(titleEl).toBeTruthy();
      expect(titleEl?.nativeElement.textContent.trim()).toBe('Pizza Margherita');
    });

    it('should display the close action buttons', () => {
      const closeIconBtn = getByTestId(template, 'Close icon button', { prefix: testIdPrefix });
      const closeBtn = getByTestId(template, 'Close button', { prefix: testIdPrefix });

      expect(closeIconBtn).toBeTruthy();
      expect(closeBtn).toBeTruthy();
      expect(closeBtn?.nativeElement.textContent.trim()).toBe('Chiudi');
    });
  });

  describe('Behavior', () => {
    it('should close the dialog when the main close button is clicked', () => {
      const closeBtn = getByTestId(template, 'Close button', { prefix: testIdPrefix });
      closeBtn?.nativeElement.click();

      expect(mockDialogRef.close).toHaveBeenCalledTimes(1);
    });

    it('should close the dialog when the top close icon button is clicked', () => {
      const closeIconBtn = getByTestId(template, 'Close icon button', { prefix: testIdPrefix });
      closeIconBtn?.nativeElement.click();

      expect(mockDialogRef.close).toHaveBeenCalledTimes(1);
    });
  });
});

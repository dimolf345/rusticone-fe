import { ComponentRef, DebugElement } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { getByTestId, IQuoteInitialInfo } from '@core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QuoteInitialForm } from './quote-initial-form';

describe('QuoteInitialForm', () => {
  let component: QuoteInitialForm;
  let fixture: ComponentFixture<QuoteInitialForm>;
  let template: DebugElement;
  let _componentRef: ComponentRef<QuoteInitialForm>;

  const testIdPrefix = 'Quote Initial Form - ';

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [QuoteInitialForm],
    }).compileComponents();

    fixture = TestBed.createComponent(QuoteInitialForm);
    component = fixture.componentInstance;
    template = fixture.debugElement;
    _componentRef = fixture.componentRef;
    fixture.detectChanges();
  });

  it('should create the quote-initial-form component', () => {
    expect(component).toBeTruthy();
  });

  describe('Layout', () => {
    it('should display the form container and both general and address sections', () => {
      const form = getByTestId(template, 'Form', { prefix: testIdPrefix });
      const generalSection = getByTestId(template, 'General section', { prefix: testIdPrefix });
      const addressSection = getByTestId(template, 'Address section', { prefix: testIdPrefix });

      expect(form).toBeTruthy();
      expect(generalSection).toBeTruthy();
      expect(addressSection).toBeTruthy();
    });

    it('should display all required and optional initial quote fields and the submit button', () => {
      expect(getByTestId(template, 'Customer name input', { prefix: testIdPrefix })).toBeTruthy();
      expect(getByTestId(template, 'Delivery date input', { prefix: testIdPrefix })).toBeTruthy();
      expect(
        getByTestId(template, 'Requested people input', { prefix: testIdPrefix }),
      ).toBeTruthy();
      expect(getByTestId(template, 'Street input', { prefix: testIdPrefix })).toBeTruthy();
      expect(getByTestId(template, 'Unit input', { prefix: testIdPrefix })).toBeTruthy();
      expect(getByTestId(template, 'City input', { prefix: testIdPrefix })).toBeTruthy();
      expect(getByTestId(template, 'Zip code input', { prefix: testIdPrefix })).toBeTruthy();
      expect(getByTestId(template, 'Address notes input', { prefix: testIdPrefix })).toBeTruthy();
      expect(getByTestId(template, 'Submit button', { prefix: testIdPrefix })).toBeTruthy();
    });
  });

  describe('Behavior', () => {
    it('should prefill customerName when customerName input is provided and field is pristine', () => {
      _componentRef.setInput('customerName', 'Mario Rossi');
      fixture.detectChanges();

      expect(component.customerNameControl.value).toBe('Mario Rossi');
      const nameInput = getByTestId(template, 'Customer name input', { prefix: testIdPrefix });
      expect((nameInput?.nativeElement as HTMLInputElement).value).toBe('Mario Rossi');
    });

    it('should not overwrite customerName if user has already modified the field', () => {
      component.customerNameControl.setValue('Giulia Bianchi');
      component.customerNameControl.markAsDirty();

      _componentRef.setInput('customerName', 'Mario Rossi');
      fixture.detectChanges();

      expect(component.customerNameControl.value).toBe('Giulia Bianchi');
    });

    it('should populate all form controls when initialData input is provided', () => {
      const savedInfo: IQuoteInitialInfo = {
        customerName: 'Luca Verdi',
        deliveryDate: '2027-06-15',
        requestedPeople: 40,
        deliveryAddress: {
          street: 'Via Trinchese 12',
          unit: 'Piano 2',
          city: 'Lecce',
          zipCode: '73100',
          notes: 'Suonare al citofono Verdi',
        },
      };

      _componentRef.setInput('initialData', savedInfo);
      fixture.detectChanges();

      expect(component.quoteForm.getRawValue()).toEqual({
        customerName: 'Luca Verdi',
        deliveryDate: '2027-06-15',
        requestedPeople: 40,
        deliveryAddress: {
          street: 'Via Trinchese 12',
          unit: 'Piano 2',
          city: 'Lecce',
          zipCode: '73100',
          notes: 'Suonare al citofono Verdi',
        },
      });
    });

    it('should display validation errors and not emit when submitted with empty required fields', () => {
      const emitSpy = vi.spyOn(component.submitInitialInfo, 'emit');
      const submitBtn = getByTestId(template, 'Submit button', { prefix: testIdPrefix });

      submitBtn?.nativeElement.click();
      fixture.detectChanges();

      expect(emitSpy).not.toHaveBeenCalled();
      expect(getByTestId(template, 'Customer name error', { prefix: testIdPrefix })).toBeTruthy();
      expect(getByTestId(template, 'Delivery date error', { prefix: testIdPrefix })).toBeTruthy();
      expect(
        getByTestId(template, 'Requested people error', { prefix: testIdPrefix }),
      ).toBeTruthy();
      expect(getByTestId(template, 'Street error', { prefix: testIdPrefix })).toBeTruthy();
      expect(getByTestId(template, 'City error', { prefix: testIdPrefix })).toBeTruthy();
      expect(getByTestId(template, 'Zip code error', { prefix: testIdPrefix })).toBeTruthy();
    });

    it('should reject a deliveryDate in the past and requestedPeople less than 1', () => {
      const emitSpy = vi.spyOn(component.submitInitialInfo, 'emit');

      component.quoteForm.patchValue({
        customerName: 'Mario Rossi',
        deliveryDate: '2000-01-01',
        requestedPeople: 0,
        deliveryAddress: {
          street: 'Via Roma 1',
          city: 'Lecce',
          zipCode: '73100',
        },
      });

      component.onSubmit();
      fixture.detectChanges();

      expect(emitSpy).not.toHaveBeenCalled();
      const dateError = getByTestId(template, 'Delivery date error', { prefix: testIdPrefix });
      const peopleError = getByTestId(template, 'Requested people error', {
        prefix: testIdPrefix,
      });

      expect(dateError?.nativeElement.textContent.trim()).toBe(
        'La data di consegna non può essere nel passato',
      );
      expect(peopleError?.nativeElement.textContent.trim()).toBe('Inserisci almeno 1 persona');
    });

    it('should emit trimmed IQuoteInitialInfo payload when valid form is submitted', () => {
      const emitSpy = vi.spyOn(component.submitInitialInfo, 'emit');
      const futureDate = '2028-09-20';

      component.quoteForm.setValue({
        customerName: '  Mario Rossi  ',
        deliveryDate: futureDate,
        requestedPeople: 35,
        deliveryAddress: {
          street: '  Via Roma 42  ',
          unit: '  Int. 3  ',
          city: '  Lecce  ',
          zipCode: '  73100  ',
          notes: '  Citofono Rossi  ',
        },
      });

      component.onSubmit();
      fixture.detectChanges();

      expect(emitSpy).toHaveBeenCalledTimes(1);
      expect(emitSpy).toHaveBeenCalledWith({
        customerName: 'Mario Rossi',
        deliveryDate: futureDate,
        requestedPeople: 35,
        deliveryAddress: {
          street: 'Via Roma 42',
          unit: 'Int. 3',
          city: 'Lecce',
          zipCode: '73100',
          notes: 'Citofono Rossi',
        },
      });
    });
  });
});

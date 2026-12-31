import { ComponentRef, DebugElement } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { AuthService, getByTestId, IQuoteInitialInfo } from '@core';
import { createMockAuthService, MockAuthService, mockUser } from '@core/mocks';
import { beforeEach, describe, expect, it } from 'vitest';
import CustomerQuotes from './customer-quotes';
import { QuoteInitialForm } from './quote-initial-form/quote-initial-form';

describe('CustomerQuotes', () => {
  let component: CustomerQuotes;
  let fixture: ComponentFixture<CustomerQuotes>;
  let template: DebugElement;
  let _componentRef: ComponentRef<CustomerQuotes>;
  let mockAuth: MockAuthService;

  const testIdPrefix = 'Customer Quotes - ';

  beforeEach(async () => {
    mockAuth = createMockAuthService(mockUser);

    await TestBed.configureTestingModule({
      imports: [CustomerQuotes],
      providers: [{ provide: AuthService, useValue: mockAuth }],
    }).compileComponents();

    fixture = TestBed.createComponent(CustomerQuotes);
    component = fixture.componentInstance;
    template = fixture.debugElement;
    _componentRef = fixture.componentRef;
    fixture.detectChanges();
  });

  it('should create the customer-quotes component', () => {
    expect(component).toBeTruthy();
  });

  describe('Layout', () => {
    it('should display the main page container and header elements', () => {
      const pageContainer = getByTestId(template, 'Page container', { prefix: testIdPrefix });
      const headerContainer = getByTestId(template, 'Header container', { prefix: testIdPrefix });
      const mainTitle = getByTestId(template, 'Main title', { prefix: testIdPrefix });
      const subtitle = getByTestId(template, 'Subtitle', { prefix: testIdPrefix });

      expect(pageContainer).toBeTruthy();
      expect(headerContainer).toBeTruthy();
      expect(mainTitle).toBeTruthy();
      expect(mainTitle?.nativeElement.tagName.toLowerCase()).toBe('h2');
      expect(mainTitle?.nativeElement.textContent.trim()).toBe('Crea il tuo Preventivo Buffet');
      expect(subtitle).toBeTruthy();
    });

    it('should render the initial quote information form', () => {
      const formContainer = getByTestId(template, 'Form container', { prefix: testIdPrefix });
      const initialForm = getByTestId(template, 'Initial form', { prefix: testIdPrefix });

      expect(formContainer).toBeTruthy();
      expect(initialForm).toBeTruthy();
    });
  });

  describe('Behavior', () => {
    let authService: MockAuthService;

    beforeEach(() => {
      authService = TestBed.inject(AuthService) as unknown as MockAuthService;
    });

    it('should prefill the form customerName from the authenticated user', () => {
      const formInstance = template.query(By.directive(QuoteInitialForm))
        .componentInstance as QuoteInitialForm;

      expect(component.prefilledCustomerName()).toBe(mockUser.name);
      expect(formInstance.customerName()).toBe(mockUser.name);
      expect(formInstance.customerNameControl.value).toBe(mockUser.name);
    });

    it('should fallback to username or empty string when user name is absent', () => {
      authService.setCurrentUser({
        ...mockUser,
        name: '',
        username: 'mario.buffet',
      });
      fixture.detectChanges();

      expect(component.prefilledCustomerName()).toBe('mario.buffet');

      authService.setCurrentUser(null);
      fixture.detectChanges();

      expect(component.prefilledCustomerName()).toBe('');
    });

    it('should store submitted initialQuoteInfo when QuoteInitialForm emits submitInitialInfo', () => {
      const formInstance = template.query(By.directive(QuoteInitialForm))
        .componentInstance as QuoteInitialForm;

      const submittedInfo: IQuoteInitialInfo = {
        customerName: 'Mario Rossi',
        deliveryDate: '2027-08-12',
        requestedPeople: 25,
        deliveryAddress: {
          street: 'Via Roma 42',
          unit: '',
          city: 'Lecce',
          zipCode: '73100',
          notes: '',
        },
      };

      formInstance.submitInitialInfo.emit(submittedInfo);
      fixture.detectChanges();

      expect(component.initialQuoteInfo()).toEqual(submittedInfo);
    });
  });
});

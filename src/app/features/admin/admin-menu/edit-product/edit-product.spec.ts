import { HttpErrorResponse } from '@angular/common/http';
import { ComponentRef, DebugElement } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AlertService, APP_PATHS, getByTestId, Product, PRODUCT_CATEGORIES } from '@core';
import { createMockAlertService, MockAlertService } from '@core/mocks';
import { ProductsService } from '@core/services/products.service';
import { of, Subject, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProductForm } from '../product-form/product-form';
import EditProduct from './edit-product';

describe('EditProduct', () => {
  let component: EditProduct;
  let fixture: ComponentFixture<EditProduct>;
  let template: DebugElement;
  let _componentRef: ComponentRef<EditProduct>;
  let router: Router;
  let mockAlertService: MockAlertService;
  let mockProductsService: {
    getProductById: ReturnType<typeof vi.fn>;
    updateProduct: ReturnType<typeof vi.fn>;
    uploadProductImages: ReturnType<typeof vi.fn>;
  };

  const testIdPrefix = 'Edit Product - ';

  const mockExistingProduct: Product = {
    id: 'prod-42',
    name: 'Pizza Capricciosa',
    basePrice: 10.5,
    size: [1, 12],
    categories: [PRODUCT_CATEGORIES.Pizza],
    available: true,
    productImages: ['https://example.com/capricciosa.jpg'],
    description: 'Pomodoro, mozzarella, carciofi, funghi e prosciutto',
    suggestedQuantity: 1,
    addons: ['Senza lattosio'],
  };

  beforeEach(async () => {
    mockAlertService = createMockAlertService();
    mockProductsService = {
      getProductById: vi.fn().mockReturnValue(of(mockExistingProduct)),
      updateProduct: vi.fn().mockReturnValue(of(mockExistingProduct)),
      uploadProductImages: vi.fn().mockReturnValue(of({ body: { uploadSessionId: 'sess-99' } })),
    };

    await TestBed.configureTestingModule({
      imports: [EditProduct],
      providers: [
        provideRouter(
          [{ path: 'edit/:productId', component: EditProduct }],
          withComponentInputBinding(),
        ),
        { provide: ProductsService, useValue: mockProductsService },
        { provide: AlertService, useValue: mockAlertService },
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);

    fixture = TestBed.createComponent(EditProduct);
    component = fixture.componentInstance;
    template = fixture.debugElement;
    _componentRef = fixture.componentRef;
    _componentRef.setInput('productId', 'prod-42');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should create the edit-product component', () => {
    expect(component).toBeTruthy();
  });

  describe('Layout', () => {
    it('should display the populated ProductForm with product title, fields, and disabled Save button initially', () => {
      const pageContainer = getByTestId(template, 'Page container', { prefix: testIdPrefix });
      const title = getByTestId(template, 'Title', { prefix: testIdPrefix });
      const nameInput = getByTestId(template, 'Name input', { prefix: testIdPrefix });
      const priceInput = getByTestId(template, 'Price input', { prefix: testIdPrefix });
      const submitBtn = getByTestId(template, 'Submit button', { prefix: testIdPrefix });

      expect(pageContainer).toBeTruthy();
      expect(title?.nativeElement.textContent.trim()).toBe('Pizza Capricciosa');
      expect((nameInput?.nativeElement as HTMLInputElement).value).toBe('Pizza Capricciosa');
      expect(Number((priceInput?.nativeElement as HTMLInputElement).value)).toBe(10.5);
      expect(submitBtn?.nativeElement.textContent).toContain('Salva modifiche');
      expect(submitBtn?.nativeElement.disabled).toBe(true);
    });

    it('should display loading UI while getProductById is pending', () => {
      const pending$ = new Subject<Product>();
      mockProductsService.getProductById.mockReturnValue(pending$.asObservable());

      component.retryLoad();
      fixture.detectChanges();

      const loadingContainer = getByTestId(template, 'Loading container', {
        prefix: testIdPrefix,
      });
      expect(loadingContainer).toBeTruthy();
    });

    it('should display error fallback UI with retry and back buttons when getProductById fails', async () => {
      mockProductsService.getProductById.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 404 })),
      );

      component.retryLoad();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();

      const errorContainer = getByTestId(template, 'Error container', { prefix: testIdPrefix });
      const retryBtn = getByTestId(template, 'Retry button', { prefix: testIdPrefix });
      const backBtn = getByTestId(template, 'Error back button', { prefix: testIdPrefix });

      expect(errorContainer).toBeTruthy();
      expect(retryBtn).toBeTruthy();
      expect(backBtn).toBeTruthy();
    });
  });

  describe('Behavior', () => {
    it('should fetch the product using productId input on initialization', () => {
      expect(mockProductsService.getProductById).toHaveBeenCalledWith('prod-42');
      expect(component.productResource.value()).toEqual(mockExistingProduct);
    });

    it('should bind productId automatically from route parameters via withComponentInputBinding', async () => {
      const harness = await RouterTestingHarness.create();
      const routedComponent = await harness.navigateByUrl('/edit/prod-99', EditProduct);
      await harness.fixture.whenStable();

      expect(routedComponent.productId()).toBe('prod-99');
      expect(mockProductsService.getProductById).toHaveBeenCalledWith('prod-99');
    });

    it('should keep Save button disabled until any product field changes, and enable it upon modification', () => {
      const submitBtn = getByTestId(template, 'Submit button', { prefix: testIdPrefix });
      const formComponent = template.query(By.directive(ProductForm))
        .componentInstance as ProductForm;

      expect(submitBtn?.nativeElement.disabled).toBe(true);

      // Change availability toggle
      formComponent.toggleAvailability();
      fixture.detectChanges();

      expect(submitBtn?.nativeElement.disabled).toBe(false);

      // Toggle back to original state -> disabled again
      formComponent.toggleAvailability();
      fixture.detectChanges();

      expect(submitBtn?.nativeElement.disabled).toBe(true);
    });

    it('should call ProductsService.updateProduct, show success alert, and navigate back to ADMIN_MENU when changes are confirmed', () => {
      const submitBtn = getByTestId(template, 'Submit button', { prefix: testIdPrefix });
      const formComponent = template.query(By.directive(ProductForm))
        .componentInstance as ProductForm;

      formComponent.nameControl.setValue('Pizza Capricciosa Speciale');
      formComponent.priceControl.setValue(12);
      fixture.detectChanges();

      expect(submitBtn?.nativeElement.disabled).toBe(false);

      submitBtn?.nativeElement.click();
      fixture.detectChanges();

      expect(mockProductsService.updateProduct).toHaveBeenCalledWith('prod-42', {
        name: 'Pizza Capricciosa Speciale',
        basePrice: 12,
        size: [1, 12],
        categories: [PRODUCT_CATEGORIES.Pizza],
        available: true,
        productImages: ['https://example.com/capricciosa.jpg'],
        description: 'Pomodoro, mozzarella, carciofi, funghi e prosciutto',
        suggestedQuantity: 1,
        addons: ['Senza lattosio'],
      });
      expect(mockAlertService.success).toHaveBeenCalledWith('Prodotto aggiornato con successo!');
      expect(router.navigate).toHaveBeenCalledWith([APP_PATHS.DASHBOARD.ADMIN_MENU]);
    });

    it('should retry loading the product when clicking the retry button after a load error', async () => {
      mockProductsService.getProductById.mockReturnValueOnce(
        throwError(() => new HttpErrorResponse({ status: 500 })),
      );
      component.retryLoad();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();

      mockProductsService.getProductById.mockReturnValueOnce(of(mockExistingProduct));
      const retryBtn = getByTestId(template, 'Retry button', { prefix: testIdPrefix });
      retryBtn?.nativeElement.click();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();

      expect(component.productResource.error()).toBeUndefined();
      expect(getByTestId(template, 'Page container', { prefix: testIdPrefix })).toBeTruthy();
    });

    it('should not navigate or show success alert when updateProduct fails', () => {
      mockProductsService.updateProduct.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 500 })),
      );

      const formComponent = template.query(By.directive(ProductForm))
        .componentInstance as ProductForm;
      formComponent.priceControl.setValue(14);
      fixture.detectChanges();

      formComponent.onSubmit();
      fixture.detectChanges();

      expect(component.isSubmitting()).toBe(false);
      expect(mockAlertService.success).not.toHaveBeenCalled();
      expect(router.navigate).not.toHaveBeenCalled();
    });
  });
});

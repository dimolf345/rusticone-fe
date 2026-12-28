import { HttpErrorResponse } from '@angular/common/http';
import { ComponentRef, DebugElement } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { AlertService, APP_PATHS, getByTestId, PRODUCT_CATEGORIES } from '@core';
import { createMockAlertService, MockAlertService } from '@core/mocks';
import { ProductsService } from '@core/services/products.service';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProductForm } from '../product-form/product-form';
import AddProduct from './add-product';

describe('AddProduct', () => {
  let component: AddProduct;
  let fixture: ComponentFixture<AddProduct>;
  let template: DebugElement;
  let _componentRef: ComponentRef<AddProduct>;
  let router: Router;
  let mockAlertService: MockAlertService;
  let mockProductsService: {
    uploadProductImages: ReturnType<typeof vi.fn>;
    createProduct: ReturnType<typeof vi.fn>;
  };

  const testIdPrefix = 'Add Product - ';

  beforeEach(async () => {
    mockAlertService = createMockAlertService();
    mockProductsService = {
      uploadProductImages: vi.fn().mockReturnValue(of({ body: { uploadSessionId: 'sess-1' } })),
      createProduct: vi.fn().mockReturnValue(of({ id: 'new-1' })),
    };

    await TestBed.configureTestingModule({
      imports: [AddProduct],
      providers: [
        provideRouter([]),
        { provide: ProductsService, useValue: mockProductsService },
        { provide: AlertService, useValue: mockAlertService },
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);

    fixture = TestBed.createComponent(AddProduct);
    component = fixture.componentInstance;
    template = fixture.debugElement;
    _componentRef = fixture.componentRef;
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should create the add-product component', () => {
    expect(component).toBeTruthy();
  });

  describe('Layout', () => {
    it('should render the shared ProductForm component with "Add Product" test IDs', () => {
      const pageContainer = getByTestId(template, 'Page container', { prefix: testIdPrefix });
      const title = getByTestId(template, 'Title', { prefix: testIdPrefix });
      const submitBtn = getByTestId(template, 'Submit button', { prefix: testIdPrefix });

      expect(pageContainer).toBeTruthy();
      expect(title?.nativeElement.textContent.trim()).toBe('Nuovo prodotto');
      expect(submitBtn?.nativeElement.textContent).toContain('Aggiungi al listino');
      expect(submitBtn?.nativeElement.disabled).toBe(false);
    });
  });

  describe('Behavior', () => {
    it('should call ProductsService.createProduct, show a success alert, and navigate to ADMIN_MENU on form save', () => {
      const formComponent = template.query(By.directive(ProductForm))
        .componentInstance as ProductForm;

      formComponent.sizes.set([1, 6]);
      formComponent.productForm.setValue({
        name: 'Teglia Rustica Margherita',
        category: PRODUCT_CATEGORIES.Pizza,
        basePrice: 18,
        suggestedQuantity: 2,
        addons: 'Senza glutine',
        description: 'Teglia ad alta idratazione',
        available: true,
      });
      fixture.detectChanges();

      formComponent.onSubmit();
      fixture.detectChanges();

      expect(mockProductsService.createProduct).toHaveBeenCalledWith({
        name: 'Teglia Rustica Margherita',
        basePrice: 18,
        size: [1, 6],
        categories: [PRODUCT_CATEGORIES.Pizza],
        available: true,
        productImages: [],
        description: 'Teglia ad alta idratazione',
        suggestedQuantity: 2,
        addons: ['Senza glutine'],
      });
      expect(mockAlertService.success).toHaveBeenCalledWith('Prodotto creato con successo!');
      expect(router.navigate).toHaveBeenCalledWith([APP_PATHS.DASHBOARD.ADMIN_MENU]);
    });

    it('should reset isSubmitting and not navigate when createProduct fails', () => {
      mockProductsService.createProduct.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 500 })),
      );

      component.onSaveProduct({
        name: 'Pizza Diavola',
        basePrice: 9,
        size: [1],
        categories: [PRODUCT_CATEGORIES.Pizza],
        available: true,
        productImages: [],
        description: '',
        suggestedQuantity: 1,
        addons: [],
      });

      expect(component.isSubmitting()).toBe(false);
      expect(mockAlertService.success).not.toHaveBeenCalled();
      expect(router.navigate).not.toHaveBeenCalled();
    });
  });
});

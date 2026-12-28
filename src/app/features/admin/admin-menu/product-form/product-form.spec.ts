import { HttpEventType } from '@angular/common/http';
import { ComponentRef, DebugElement } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { APP_PATHS, getByTestId, IProduct, Product, PRODUCT_CATEGORIES } from '@core';
import { ProductsService } from '@core/services/products.service';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProductForm } from './product-form';

describe('ProductForm', () => {
  let component: ProductForm;
  let fixture: ComponentFixture<ProductForm>;
  let template: DebugElement;
  let _componentRef: ComponentRef<ProductForm>;
  let mockProductsService: {
    uploadProductImages: ReturnType<typeof vi.fn>;
  };

  const testIdPrefix = 'Product Form - ';

  const existingProduct: Product = {
    id: 'p-101',
    name: 'Pizza Margherita',
    basePrice: 8.5,
    size: [1, 6],
    categories: [PRODUCT_CATEGORIES.Pizza],
    available: true,
    productImages: ['https://example.com/margherita.jpg'],
    description: 'Pomodoro San Marzano e mozzarella fiordilatte',
    suggestedQuantity: 1,
    addons: ['Mozzarella extra', 'Senza glutine'],
  };

  beforeEach(async () => {
    if (!globalThis.URL.createObjectURL) {
      globalThis.URL.createObjectURL = vi.fn(
        (file: Blob | MediaSource | unknown) => `blob:mock-url-${(file as File)?.name || 'file'}`,
      );
    }
    if (!globalThis.URL.revokeObjectURL) {
      globalThis.URL.revokeObjectURL = vi.fn();
    }

    mockProductsService = {
      uploadProductImages: vi.fn().mockReturnValue(
        of({
          type: HttpEventType.Response,
          body: {
            uploadSessionId: 'mock-session-123',
            imageUrls: ['https://example.com/temp/pizza.png'],
          },
        }),
      ),
    };

    await TestBed.configureTestingModule({
      imports: [ProductForm],
      providers: [provideRouter([]), { provide: ProductsService, useValue: mockProductsService }],
    }).compileComponents();

    fixture = TestBed.createComponent(ProductForm);
    component = fixture.componentInstance;
    template = fixture.debugElement;
    _componentRef = fixture.componentRef;
    _componentRef.setInput('testIdPrefix', 'Product Form');
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should create the product-form component', () => {
    expect(component).toBeTruthy();
  });

  describe('Layout', () => {
    it('should display the main page container', () => {
      const pageContainer = getByTestId(template, 'Page container', { prefix: testIdPrefix });
      expect(pageContainer).toBeTruthy();
    });

    it('should display the header with back button linking to ADMIN_MENU', () => {
      const header = getByTestId(template, 'Header container', { prefix: testIdPrefix });
      const backBtn = getByTestId(template, 'Back button', { prefix: testIdPrefix });
      const title = getByTestId(template, 'Title', { prefix: testIdPrefix });

      expect(header).toBeTruthy();
      expect(title?.nativeElement.textContent.trim()).toBe('Nuovo prodotto');
      expect(backBtn).toBeTruthy();
      expect(backBtn?.attributes['href'] || backBtn?.nativeElement.getAttribute('href')).toBe(
        APP_PATHS.DASHBOARD.ADMIN_MENU,
      );
    });

    it('should display the availability toggle in the header defaulting to "Disponibile"', () => {
      const availabilityToggle = getByTestId(template, 'Availability toggle', {
        prefix: testIdPrefix,
      });
      expect(availabilityToggle).toBeTruthy();
      expect(availabilityToggle?.nativeElement.textContent.toLowerCase()).toContain('disponibile');
    });

    it('should display the scrollable form container and image dropzone', () => {
      const scrollContainer = getByTestId(template, 'Form scroll container', {
        prefix: testIdPrefix,
      });
      const dropzone = getByTestId(template, 'Image dropzone', { prefix: testIdPrefix });

      expect(scrollContainer).toBeTruthy();
      expect(dropzone).toBeTruthy();
      expect(dropzone?.nativeElement.textContent).toContain('Carica foto prodotto');
      expect(dropzone?.nativeElement.textContent).toContain('PNG, JPG fino a 5MB');
    });

    it('should not display upload images button when no images are staged', () => {
      const uploadBtn = getByTestId(template, 'Upload images button', { prefix: testIdPrefix });
      expect(uploadBtn).toBeFalsy();
    });

    it('should display all form inputs (name, category, price, size, suggested quantity, addons, description)', () => {
      const nameInput = getByTestId(template, 'Name input', { prefix: testIdPrefix });
      const categorySelect = getByTestId(template, 'Category select', { prefix: testIdPrefix });
      const priceInput = getByTestId(template, 'Price input', { prefix: testIdPrefix });
      const sizeContainer = getByTestId(template, 'Size container', { prefix: testIdPrefix });
      const suggestedQtySelect = getByTestId(template, 'Suggested quantity select', {
        prefix: testIdPrefix,
      });
      const addonsInput = getByTestId(template, 'Addons input', { prefix: testIdPrefix });
      const descInput = getByTestId(template, 'Description input', { prefix: testIdPrefix });

      expect(nameInput).toBeTruthy();
      expect(categorySelect).toBeTruthy();
      expect(priceInput).toBeTruthy();
      expect(sizeContainer).toBeTruthy();
      expect(suggestedQtySelect).toBeTruthy();
      expect(addonsInput).toBeTruthy();
      expect(descInput).toBeTruthy();
    });

    it('should display the fixed footer with customizable submit label', () => {
      _componentRef.setInput('submitLabel', 'Salva modifiche');
      fixture.detectChanges();

      const footer = getByTestId(template, 'Footer container', { prefix: testIdPrefix });
      const submitBtn = getByTestId(template, 'Submit button', { prefix: testIdPrefix });

      expect(footer).toBeTruthy();
      expect(submitBtn).toBeTruthy();
      expect(submitBtn?.nativeElement.textContent).toContain('Salva modifiche');
    });
  });

  describe('Behavior', () => {
    it('should initialize form with default values when no initialProduct is provided', () => {
      expect(component.productForm.value).toEqual({
        name: '',
        category: PRODUCT_CATEGORIES.Pizza,
        basePrice: 0,
        suggestedQuantity: 1,
        addons: '',
        description: '',
        available: true,
      });
      expect(component.sizes()).toEqual([1]);
    });

    it('should toggle product availability state on pill click', () => {
      const availabilityToggle = getByTestId(template, 'Availability toggle', {
        prefix: testIdPrefix,
      });

      availabilityToggle?.nativeElement.click();
      fixture.detectChanges();

      expect(component.isAvailable()).toBe(false);
      expect(availabilityToggle?.nativeElement.textContent.toLowerCase()).toContain(
        'non disponibile',
      );

      availabilityToggle?.nativeElement.click();
      fixture.detectChanges();

      expect(component.isAvailable()).toBe(true);
      expect(availabilityToggle?.nativeElement.textContent.toLowerCase()).toContain('disponibile');
    });

    it('should manage product sizes via preset buttons and custom input', () => {
      const preset6Btn = getByTestId(template, 'Size preset 6', { prefix: testIdPrefix });
      preset6Btn?.nativeElement.click();
      fixture.detectChanges();

      expect(component.sizes()).toEqual([1, 6]);

      const customInput = getByTestId(template, 'Custom size input', { prefix: testIdPrefix });
      const addCustomBtn = getByTestId(template, 'Add custom size button', {
        prefix: testIdPrefix,
      });

      customInput!.nativeElement.value = '18';
      customInput!.nativeElement.dispatchEvent(new Event('input'));
      fixture.detectChanges();

      addCustomBtn?.nativeElement.click();
      fixture.detectChanges();

      expect(component.sizes()).toEqual([1, 6, 18]);

      component.removeSize(2);
      fixture.detectChanges();

      expect(component.sizes()).toEqual([1, 6]);
    });

    it('should show validation error when product name is shorter than 5 characters on submit', () => {
      const saveSpy = vi.fn();
      component.saveProduct.subscribe(saveSpy);

      component.productForm.controls.name.setValue('Piz');
      fixture.detectChanges();

      component.onSubmit();
      fixture.detectChanges();

      const nameError = getByTestId(template, 'Name error', { prefix: testIdPrefix });
      expect(nameError).toBeTruthy();
      expect(nameError?.nativeElement.textContent).toContain(
        'Il nome del prodotto deve contenere almeno 5 caratteri',
      );
      expect(saveSpy).not.toHaveBeenCalled();
    });

    it('should stage, upload, and remove images properly', () => {
      const mockFile = new File(['mock content'], 'pizza.png', { type: 'image/png' });
      component.onFileDrop({
        preventDefault: vi.fn(),
        stopPropagation: vi.fn(),
        dataTransfer: { files: [mockFile] },
      } as unknown as DragEvent);
      fixture.detectChanges();

      expect(component.stagedImages().length).toBe(1);
      expect(component.stagedImages()[0].status).toBe('staged');
      expect(component.areAllImagesUploaded()).toBe(false);

      component.onUploadImages();
      fixture.detectChanges();

      expect(component.stagedImages()[0].status).toBe('uploaded');
      expect(component.stagedImages()[0].uploadedUrl).toBe('https://example.com/temp/pizza.png');
      expect(component.uploadedImagesUrls()).toEqual({ 'pizza.png': 'mock-session-123' });
      expect(component.areAllImagesUploaded()).toBe(true);

      const removeBtn = getByTestId(template, 'Remove image button', { prefix: testIdPrefix });
      removeBtn?.nativeElement.click();
      fixture.detectChanges();

      expect(component.stagedImages().length).toBe(0);
    });

    it('should mark pending images with error status when uploadProductImages fails', () => {
      mockProductsService.uploadProductImages.mockReturnValueOnce(
        throwError(() => new Error('Upload failed')),
      );

      const mockFile = new File(['mock content'], 'focaccia.png', { type: 'image/png' });
      component.onFileDrop({
        preventDefault: vi.fn(),
        stopPropagation: vi.fn(),
        dataTransfer: { files: [mockFile] },
      } as unknown as DragEvent);
      fixture.detectChanges();

      component.onUploadImages();
      fixture.detectChanges();

      expect(component.stagedImages()[0].status).toBe('error');
      expect(component.isUploadingImages()).toBe(false);
    });

    it('should emit normalized IProduct payload on valid submit', () => {
      const saveSpy = vi.fn();
      component.saveProduct.subscribe(saveSpy);

      component.sizes.set([1, 6, 12]);
      component.productForm.setValue({
        name: 'Teglia Rustica Margherita',
        category: PRODUCT_CATEGORIES.Pizza,
        basePrice: 18.0,
        suggestedQuantity: 2,
        addons: 'Senza glutine, Mozzarella di bufala',
        description: 'Teglia croccante ad alta idratazione',
        available: true,
      });
      fixture.detectChanges();

      component.onSubmit();

      expect(saveSpy).toHaveBeenCalledWith({
        name: 'Teglia Rustica Margherita',
        basePrice: 18,
        size: [1, 6, 12],
        categories: [PRODUCT_CATEGORIES.Pizza],
        available: true,
        productImages: [],
        description: 'Teglia croccante ad alta idratazione',
        suggestedQuantity: 2,
        addons: ['Senza glutine', 'Mozzarella di bufala'],
      } satisfies IProduct);
    });

    it('should populate form controls, sizes, availability, and existing images when initialProduct is set', () => {
      _componentRef.setInput('initialProduct', existingProduct);
      _componentRef.setInput('requireChanges', true);
      fixture.detectChanges();

      expect(component.productForm.getRawValue()).toEqual({
        name: 'Pizza Margherita',
        category: PRODUCT_CATEGORIES.Pizza,
        basePrice: 8.5,
        suggestedQuantity: 1,
        addons: 'Mozzarella extra, Senza glutine',
        description: 'Pomodoro San Marzano e mozzarella fiordilatte',
        available: true,
      });
      expect(component.sizes()).toEqual([1, 6]);
      expect(component.isAvailable()).toBe(true);
      expect(component.stagedImages().length).toBe(1);
      expect(component.stagedImages()[0].status).toBe('uploaded');
      expect(component.stagedImages()[0].previewUrl).toBe('https://example.com/margherita.jpg');

      const title = getByTestId(template, 'Title', { prefix: testIdPrefix });
      expect(title?.nativeElement.textContent.trim()).toBe('Pizza Margherita');
    });

    it('should keep submit button disabled when requireChanges is true and no field has changed, and enable it once modified', () => {
      _componentRef.setInput('initialProduct', existingProduct);
      _componentRef.setInput('requireChanges', true);
      fixture.detectChanges();

      const submitBtn = getByTestId(template, 'Submit button', { prefix: testIdPrefix });
      expect(component.hasChanges()).toBe(false);
      expect(submitBtn?.nativeElement.disabled).toBe(true);

      // Modify product price
      component.priceControl.setValue(9.5);
      fixture.detectChanges();

      expect(component.hasChanges()).toBe(true);
      expect(submitBtn?.nativeElement.disabled).toBe(false);

      // Revert product price back to initial value
      component.priceControl.setValue(8.5);
      fixture.detectChanges();

      expect(component.hasChanges()).toBe(false);
      expect(submitBtn?.nativeElement.disabled).toBe(true);

      // Toggle size preset 12
      component.togglePresetSize(12);
      fixture.detectChanges();

      expect(component.hasChanges()).toBe(true);
      expect(submitBtn?.nativeElement.disabled).toBe(false);
    });
  });
});

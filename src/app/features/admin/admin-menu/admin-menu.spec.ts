import { HttpErrorResponse, type HttpResourceRef } from '@angular/common/http';
import { ComponentRef, DebugElement, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import {
  AlertService,
  APP_PATHS,
  BaseCardAction,
  ConfirmDialogComponent,
  DialogService,
  getByTestId,
  LayoutService,
  Product,
} from '@core';
import { createMockAlertService, MockAlertService, MockLayoutService } from '@core/mocks';
import { ProductsService } from '@core/services/products.service';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CardListContainer } from '../../../components/card-list-container/card-list-container';
import { GenericCard } from '../../../components/generic-card/generic-card';
import { Searchbar } from '../../../components/searchbar/searchbar';
import AdminMenu from './admin-menu';

describe('AdminMenu', () => {
  let component: AdminMenu;
  let fixture: ComponentFixture<AdminMenu>;
  let template: DebugElement;
  let _componentRef: ComponentRef<AdminMenu>;
  let layoutService: MockLayoutService;

  const testIdPrefix = 'Admin Menu - ';

  const mockProducts: Product[] = [
    {
      id: 'p1',
      name: 'Pizza Margherita',
      basePrice: 8.5,
      size: [1],
      categories: ['Pizza'],
      available: true,
      productImages: ['https://example.com/margherita.jpg'],
      description: 'Pomodoro e mozzarella',
      suggestedQuantity: 1,
      addons: [],
    },
    {
      id: 'p2',
      name: 'Rustico Leccese',
      basePrice: 3.0,
      size: [1],
      categories: ['Rustici'],
      available: false,
      productImages: [],
      description: 'Sfoglia croccante con besciamella e pomodoro',
      suggestedQuantity: 2,
      addons: [],
    },
  ];

  const valueSig = signal<Product[]>([]);
  const loadingSig = signal<boolean>(false);
  const errorSig = signal<unknown>(undefined);

  const reloadSpy = vi.fn();

  const mockProductResource = {
    value: valueSig.asReadonly(),
    hasValue: () => errorSig() === undefined && valueSig() !== undefined,
    isLoading: loadingSig.asReadonly(),
    status: () => (loadingSig() ? 'loading' : errorSig() ? 'error' : 'resolved'),
    error: errorSig.asReadonly(),
    reload: reloadSpy,
  } as unknown as HttpResourceRef<Product[]>;

  const mockProductsService = {
    getProductsResource: vi.fn(() => mockProductResource),
    deleteProduct: vi.fn(() => of(undefined)),
  };

  let mockAlertService: MockAlertService;
  let dialogService: DialogService;
  let router: Router;

  beforeEach(async () => {
    valueSig.set([]);
    loadingSig.set(false);
    errorSig.set(undefined);
    reloadSpy.mockClear();
    mockProductsService.deleteProduct.mockReset();
    mockProductsService.deleteProduct.mockReturnValue(of(undefined));
    mockAlertService = createMockAlertService();

    await TestBed.configureTestingModule({
      imports: [AdminMenu],
      providers: [
        provideRouter([]),
        { provide: LayoutService, useClass: MockLayoutService },
        { provide: ProductsService, useValue: mockProductsService },
        { provide: AlertService, useValue: mockAlertService },
      ],
    }).compileComponents();

    layoutService = TestBed.inject(LayoutService) as unknown as MockLayoutService;
    dialogService = TestBed.inject(DialogService);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(AdminMenu);
    component = fixture.componentInstance;
    template = fixture.debugElement;
    _componentRef = fixture.componentRef;
    fixture.detectChanges();
  });

  it('should create the admin-menu component', () => {
    expect(component).toBeTruthy();
  });

  describe('Layout', () => {
    it('should display the main page container', () => {
      const pageContainer = getByTestId(template, 'Page container', { prefix: testIdPrefix });
      expect(pageContainer).toBeTruthy();
    });

    it('should display the main title "Gestione Menu" as an h2 element', () => {
      const mainTitle = getByTestId(template, 'Main title', { prefix: testIdPrefix });
      expect(mainTitle).toBeTruthy();
      expect(mainTitle?.nativeElement.tagName.toLowerCase()).toBe('h2');
      expect(mainTitle?.nativeElement.textContent.trim()).toBe('Gestione Menu');
    });

    it('should display the "+ Aggiungi" button linking to ADMIN_NEW_MENU_ITEM route', () => {
      const addBtn = getByTestId(template, 'Add button', { prefix: testIdPrefix });
      expect(addBtn).toBeTruthy();
      expect(addBtn?.nativeElement.textContent.trim()).toBe('+ Aggiungi');
      expect(addBtn?.attributes['href'] || addBtn?.nativeElement.getAttribute('href')).toBe(
        APP_PATHS.DASHBOARD.ADMIN_NEW_MENU_ITEM,
      );
    });

    it('should display the searchbar below the title', () => {
      const searchContainer = getByTestId(template, 'Search container', { prefix: testIdPrefix });
      const searchbar = getByTestId(template, 'Searchbar', { prefix: testIdPrefix });

      expect(searchContainer).toBeTruthy();
      expect(searchbar).toBeTruthy();
    });

    it('should display the search query reflection paragraph', () => {
      const previewText = getByTestId(template, 'Search preview text', { prefix: testIdPrefix });
      expect(previewText).toBeTruthy();
      expect(previewText?.nativeElement.textContent).toContain('Valore ricerca:');
    });

    it('should display the products card list container', () => {
      const productsContainer = getByTestId(template, 'Products container', {
        prefix: testIdPrefix,
      });
      const productsList = getByTestId(template, 'Products list', { prefix: testIdPrefix });

      expect(productsContainer).toBeTruthy();
      expect(productsList).toBeTruthy();
    });
  });

  describe('Behavior', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      dialogService.closeAll();
      vi.useRealTimers();
    });

    it('should initialize searchQuery with an empty string', () => {
      expect(component.searchQuery()).toBe('');
    });

    it('should bind the products resource and derived cardItems to the card list container grouped by categories', () => {
      valueSig.set(mockProducts);
      fixture.detectChanges();

      const listInstance = template.query(By.directive(CardListContainer))
        .componentInstance as CardListContainer;

      expect(listInstance.httpResource()).toBe(component.productResource);
      expect(listInstance.items()).toEqual(component.cardItems());
      expect(listInstance.cardConfig()).toEqual(component.cardConfig());
      expect(listInstance.groupBy()).toBe('categories');

      const genericCards = template.queryAll(By.directive(GenericCard));
      expect(genericCards.length).toBe(2);
      expect((genericCards[0].componentInstance as GenericCard).payload()?.title).toBe(
        'Pizza Margherita',
      );
      expect((genericCards[0].componentInstance as GenericCard).footerClass()).toBe('');
      expect((genericCards[0].componentInstance as GenericCard).layout()).toBe('vertical');
      expect((genericCards[0].componentInstance as GenericCard).size()).toBe('regular');
      expect((genericCards[0].componentInstance as GenericCard).round()).toBe('regular');
    });

    it('should dynamically update cardConfig when layoutService screenSize changes', () => {
      layoutService.setScreenSize('mobile');
      fixture.detectChanges();

      const listInstance = template.query(By.directive(CardListContainer))
        .componentInstance as CardListContainer;

      expect(listInstance.cardConfig()).toEqual({
        layout: 'horizontal',
        size: 'small',
        round: 'regular',
        border: 'sm',
      });

      layoutService.setScreenSize('desktop');
      fixture.detectChanges();

      expect(listInstance.cardConfig()).toEqual({
        layout: 'vertical',
        size: 'regular',
        round: 'regular',
        border: 'sm',
      });
    });

    it('should render fallback error UI when productResource is in error state', () => {
      errorSig.set(new Error('ZodError: Invalid product payload'));
      fixture.detectChanges();

      const errorContainer = getByTestId(template, 'Error container', {
        prefix: 'Card List Container - ',
      });
      expect(errorContainer).toBeTruthy();
      expect(component.cardItems()).toEqual([]);
    });

    it('should bind layoutService screenSize to searchbar size input', () => {
      const searchbarDebugEl = template.query(By.directive(Searchbar));
      const searchbarInstance = searchbarDebugEl.componentInstance as Searchbar;

      layoutService.setScreenSize('mobile');
      fixture.detectChanges();
      expect(searchbarInstance.size()).toBe('mobile');

      layoutService.setScreenSize('tablet');
      fixture.detectChanges();
      expect(searchbarInstance.size()).toBe('tablet');

      layoutService.setScreenSize('desktop');
      fixture.detectChanges();
      expect(searchbarInstance.size()).toBe('desktop');
    });

    it('should reflect the updated searchQuery in the preview paragraph after debounce time', async () => {
      component.searchQuery.set('Rustico Leccese');
      fixture.detectChanges();

      const previewText = getByTestId(template, 'Search preview text', { prefix: testIdPrefix });
      expect(previewText?.nativeElement.textContent).not.toContain('"Rustico Leccese"');

      // Advance debounce delay and flush async promise microtasks
      await vi.advanceTimersByTimeAsync(1000);
      fixture.detectChanges();

      expect(previewText?.nativeElement.textContent).toContain('"Rustico Leccese"');
    });

    it('should open a danger confirmation dialog with customized product name message on delete action', () => {
      valueSig.set(mockProducts);
      fixture.detectChanges();

      component.onProductAction({
        actionName: BaseCardAction.Delete,
        actionLabel: 'Elimina',
        item: component.cardItems()[0],
      });

      const openDialogs = dialogService.getOpenDialogs();
      expect(openDialogs.length).toBe(1);
      const confirmInstance = openDialogs[0].instance as ConfirmDialogComponent;
      expect(confirmInstance.data.tone).toBe('danger');
      expect(confirmInstance.data.message).toContain('Pizza Margherita');
      expect(confirmInstance.data.entityName).toBe('Pizza Margherita');
    });

    it('should not delete, show alert, or reload when admin cancels the delete confirmation dialog', () => {
      valueSig.set(mockProducts);
      fixture.detectChanges();

      component.onProductAction({
        actionName: BaseCardAction.Delete,
        actionLabel: 'Elimina',
        item: component.cardItems()[0],
      });

      const confirmInstance = dialogService.getOpenDialogs()[0].instance as ConfirmDialogComponent;
      confirmInstance.onCancel();

      expect(mockProductsService.deleteProduct).not.toHaveBeenCalled();
      expect(mockAlertService.success).not.toHaveBeenCalled();
      expect(reloadSpy).not.toHaveBeenCalled();
    });

    it('should call deleteProduct, display a success alert, and reload products when admin confirms deletion', () => {
      valueSig.set(mockProducts);
      fixture.detectChanges();

      component.onProductAction({
        actionName: BaseCardAction.Delete,
        actionLabel: 'Elimina',
        item: component.cardItems()[0],
      });

      const confirmInstance = dialogService.getOpenDialogs()[0].instance as ConfirmDialogComponent;
      confirmInstance.onConfirm();

      expect(mockProductsService.deleteProduct).toHaveBeenCalledWith('p1', 'Pizza Margherita');
      expect(mockAlertService.success).toHaveBeenCalledWith(
        'Il prodotto "Pizza Margherita" è stato eliminato con successo!',
      );
      expect(reloadSpy).toHaveBeenCalledTimes(1);
    });

    it('should not show a success alert or reload products when deleteProduct fails', () => {
      mockProductsService.deleteProduct.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 500 })),
      );
      valueSig.set(mockProducts);
      fixture.detectChanges();

      component.onProductAction({
        actionName: BaseCardAction.Delete,
        actionLabel: 'Elimina',
        item: component.cardItems()[0],
      });

      const confirmInstance = dialogService.getOpenDialogs()[0].instance as ConfirmDialogComponent;
      confirmInstance.onConfirm();

      expect(mockProductsService.deleteProduct).toHaveBeenCalledWith('p1', 'Pizza Margherita');
      expect(mockAlertService.success).not.toHaveBeenCalled();
      expect(reloadSpy).not.toHaveBeenCalled();
    });

    it('should redirect to ADMIN_EDIT_MENU_ITEM with productId when admin clicks the edit action', () => {
      valueSig.set(mockProducts);
      fixture.detectChanges();

      component.onProductAction({
        actionName: BaseCardAction.Update,
        actionLabel: 'Modifica',
        item: component.cardItems()[0],
      });

      expect(router.navigate).toHaveBeenCalledWith([
        APP_PATHS.DASHBOARD.ADMIN_EDIT_MENU_ITEM,
        'p1',
      ]);
    });

    it('should not navigate on edit action when product id is missing', () => {
      component.onProductAction({
        actionName: BaseCardAction.Update,
        actionLabel: 'Modifica',
        item: {
          title: 'Senza ID',
          description: '',
          imageUrl: '',
          imageAlt: 'Senza ID',
          footer: '€ 5,00',
        },
      });

      expect(router.navigate).not.toHaveBeenCalled();
    });
  });
});

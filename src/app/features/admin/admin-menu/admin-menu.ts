import {
  ChangeDetectionStrategy,
  Component,
  computed,
  debounced,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import {
  AlertService,
  APP_PATHS,
  BaseCardAction,
  DialogService,
  ICardAction,
  ICardConfig,
  ICardPayload,
  LayoutService,
  productToCardItem,
} from '@core';
import { DEFAULT_PRODUCT_CATEGORIES } from '@core/models/product.model';
import { ProductsService } from '@core/services/products.service';
import { provideIcons } from '@ng-icons/core';
import { heroPencil, heroTrash } from '@ng-icons/heroicons/outline';
import { catchError, EMPTY, filter, switchMap, take, tap } from 'rxjs';
import { CardListContainer } from '../../../components/card-list-container/card-list-container';
import { Searchbar } from '../../../components/searchbar/searchbar';

@Component({
  selector: 'app-admin-menu',
  imports: [Searchbar, RouterLink, CardListContainer],
  templateUrl: './admin-menu.html',
  styleUrl: './admin-menu.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    provideIcons({
      heroPencil,
      heroTrash,
    }),
  ],
})
export default class AdminMenu {
  // #region DEPENDENCIES
  protected readonly paths = APP_PATHS;
  readonly layoutService = inject(LayoutService);
  #router = inject(Router);
  #productsService = inject(ProductsService);
  #dialogService = inject(DialogService);
  #alertService = inject(AlertService);
  #destroyRef = inject(DestroyRef);
  // #endregion

  readonly productResource = this.#productsService.getProductsResource();
  readonly cardItems = computed<ICardPayload[]>(() => {
    if (!this.productResource.hasValue()) {
      return [];
    }
    return this.productResource.value().map(productToCardItem);
  });
  protected readonly categoryOrder = DEFAULT_PRODUCT_CATEGORIES.map((c) => c.value);

  readonly searchQuery = signal<string>('');
  readonly debouncedQuery = debounced(this.searchQuery, 1000);

  readonly productActions: ICardAction[] = [
    {
      actionName: BaseCardAction.Update,
      actionLabel: 'Modifica',
      icon: 'heroPencil',
      theme: 'btn-ghost',
    },
    {
      actionName: BaseCardAction.Delete,
      actionLabel: 'Elimina',
      icon: 'heroTrash',
      theme: 'btn-ghost text-error',
    },
  ];

  readonly cardConfig = computed<ICardConfig>(() => {
    const size = this.layoutService.screenSize();

    switch (size) {
      case 'mobile':
        return {
          layout: 'horizontal',
          size: 'small',
          round: 'regular',
          border: 'sm',
        };
      case 'tablet':
      case 'desktop':
      default:
        return {
          layout: 'vertical',
          size: 'regular',
          round: 'regular',
          border: 'sm',
        };
    }
  });

  onProductAction(action: ICardAction<ICardPayload>): void {
    const { actionName, item } = action;
    switch (actionName) {
      case BaseCardAction.Update:
        if (item?.id) {
          this.#router.navigate([APP_PATHS.DASHBOARD.ADMIN_EDIT_MENU_ITEM, item.id]);
        }
        break;
      case BaseCardAction.Delete:
        this.#deleteProduct(item?.title, item?.id);
        break;
      default:
        return;
    }
  }

  #deleteProduct(productTitle?: string, productId?: string): void {
    this.#dialogService
      .confirmDelete(productTitle)
      .afterClosed()
      .pipe(
        filter((hasConfirmed) => !!hasConfirmed),
        take(1),
        switchMap(() =>
          productId
            ? this.#productsService.deleteProduct(productId, productTitle).pipe(
                tap(() => {
                  const successMessage = productTitle
                    ? `Il prodotto "${productTitle}" è stato eliminato con successo!`
                    : 'Prodotto eliminato con successo!';
                  this.#alertService.success(successMessage);
                  this.productResource.reload();
                }),
                catchError(() => EMPTY),
              )
            : EMPTY,
        ),
        takeUntilDestroyed(this.#destroyRef),
      )
      .subscribe();
  }
}

export { AdminMenu };

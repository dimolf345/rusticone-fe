import {
  ChangeDetectionStrategy,
  Component,
  computed,
  debounced,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  APP_PATHS,
  DialogService,
  ICardConfig,
  ICardPayload,
  LayoutService,
  productToCardItem,
} from '@core';
import { DEFAULT_PRODUCT_CATEGORIES } from '@core/models/product.model';
import { ProductsService } from '@core/services/products.service';
import { CardListContainer } from '../../../components/card-list-container/card-list-container';
import { Searchbar } from '../../../components/searchbar/searchbar';
import {
  IProductPreviewDialogData,
  ProductPreviewDialog,
} from './product-preview-dialog/product-preview-dialog';

@Component({
  selector: 'app-customer-menu',
  imports: [Searchbar, RouterLink, CardListContainer],
  templateUrl: './customer-menu.html',
  styleUrl: './customer-menu.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class CustomerMenu {
  // #region DEPENDENCIES
  protected readonly paths = APP_PATHS;
  readonly layoutService = inject(LayoutService);
  readonly #productsService = inject(ProductsService);
  readonly #dialogService = inject(DialogService);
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
  readonly debouncedQuery = debounced(this.searchQuery, 300);

  readonly cardConfig = computed<ICardConfig>(() => {
    const size = this.layoutService.screenSize();

    switch (size) {
      case 'mobile':
        return {
          layout: 'horizontal',
          size: 'small',
          round: 'regular',
          border: 'sm',
          clickable: true,
        };
      case 'tablet':
      case 'desktop':
      default:
        return {
          layout: 'vertical',
          size: 'regular',
          round: 'regular',
          border: 'sm',
          clickable: true,
        };
    }
  });

  onProductClick(item: ICardPayload): void {
    this.#dialogService.displayModal<ProductPreviewDialog, IProductPreviewDialogData, void>(
      ProductPreviewDialog,
      {
        data: { title: item.title },
        variant: 'modal-middle',
      },
    );
  }
}

export { CustomerMenu };

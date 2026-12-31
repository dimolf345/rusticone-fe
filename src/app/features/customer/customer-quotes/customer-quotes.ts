import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { AuthService, IQuoteInitialInfo } from '@core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { heroSparkles } from '@ng-icons/heroicons/outline';
import { QuoteInitialForm } from './quote-initial-form/quote-initial-form';

@Component({
  selector: 'app-customer-quotes',
  imports: [NgIcon, QuoteInitialForm],
  templateUrl: './customer-quotes.html',
  styleUrl: './customer-quotes.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    provideIcons({
      heroSparkles,
    }),
  ],
})
export default class CustomerQuotes {
  // #region DEPENDENCIES
  readonly #authService = inject(AuthService);
  // #endregion

  readonly prefilledCustomerName = computed<string>(() => {
    const user = this.#authService.currentUser();
    return user?.name || user?.username || '';
  });

  readonly initialQuoteInfo = signal<IQuoteInitialInfo | null>(null);

  onInitialInfoSubmit(info: IQuoteInitialInfo): void {
    this.initialQuoteInfo.set(info);
  }
}

export { CustomerQuotes };

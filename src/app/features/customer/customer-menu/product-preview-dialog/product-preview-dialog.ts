import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DIALOG_DATA, DialogRef } from '@core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { heroXMark } from '@ng-icons/heroicons/outline';

export interface IProductPreviewDialogData {
  title: string;
}

/**
 * Temporary simple product dialog displaying the selected product title and a close action.
 * Will be replaced by a dedicated detailed product modal in a follow-up issue.
 */
@Component({
  selector: 'app-product-preview-dialog',
  imports: [NgIcon],
  templateUrl: './product-preview-dialog.html',
  styleUrl: './product-preview-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    provideIcons({
      heroXMark,
    }),
  ],
})
export class ProductPreviewDialog {
  readonly #rawData = inject<IProductPreviewDialogData | undefined>(DIALOG_DATA, {
    optional: true,
  });
  readonly #dialogRef = inject<DialogRef<ProductPreviewDialog, void>>(DialogRef);

  readonly title = this.#rawData?.title ?? '';

  onClose(): void {
    this.#dialogRef.close();
  }
}

import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  heroArrowPath,
  heroExclamationTriangle,
  heroInformationCircle,
  heroQuestionMarkCircle,
  heroTrash,
  heroXMark,
} from '@ng-icons/heroicons/outline';
import { DIALOG_DATA } from '../../dialog.model';
import { DialogRef } from '../../dialog-ref';
import { ConfirmDialogTone, IConfirmDialogData } from '../standard-dialogs.model';

/**
 * Standard confirmation dialog component for asking the user to confirm before proceeding.
 * Resolves `DialogRef.afterClosed()` with `true` when confirmed, `false` when cancelled,
 * or `undefined` when dismissed via Escape/backdrop.
 */
@Component({
  selector: 'app-confirm-dialog',
  imports: [NgIcon],
  templateUrl: './confirm-dialog.html',
  styleUrl: './confirm-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    provideIcons({
      heroArrowPath,
      heroTrash,
      heroExclamationTriangle,
      heroInformationCircle,
      heroQuestionMarkCircle,
      heroXMark,
    }),
  ],
})
export class ConfirmDialogComponent {
  readonly #rawData = inject<IConfirmDialogData | undefined>(DIALOG_DATA);
  readonly #dialogRef = inject<DialogRef<ConfirmDialogComponent, boolean>>(DialogRef);

  readonly data: IConfirmDialogData = {
    title: this.#rawData?.title ?? 'Conferma azione',
    message: this.#rawData?.message ?? 'Vuoi confermare e procedere?',
    entityName: this.#rawData?.entityName,
    description: this.#rawData?.description,
    tone: this.#rawData?.tone ?? 'primary',
    confirmLabel: this.#rawData?.confirmLabel ?? 'Conferma',
    cancelLabel: this.#rawData?.cancelLabel ?? 'Annulla',
    icon: this.#rawData?.icon,
  };

  readonly tone = computed<ConfirmDialogTone>(() => this.data.tone ?? 'primary');

  readonly iconName = computed<string | null>(() => this.data.icon ?? null);

  readonly containerClass = computed<string>(
    () => `confirm-dialog confirm-dialog-${this.tone()}`,
  );

  readonly iconWrapperClass = computed<string>(
    () => `dialog-icon-badge dialog-tone-${this.tone()}`,
  );

  readonly confirmButtonClass = computed<string>(
    () => `dialog-confirm-btn dialog-confirm-${this.tone()}`,
  );

  onCancel(): void {
    this.#dialogRef.close(false);
  }

  onConfirm(): void {
    this.#dialogRef.close(true);
  }
}

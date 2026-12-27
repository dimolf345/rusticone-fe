import { HttpErrorResponse } from '@angular/common/http';
import { map, Observable, take, tap } from 'rxjs';
import { DialogService, IConfirmDialogData } from '../../dialog';
import { IRetryDialogErrorContext } from '../../models/error-handler.model';
import { BaseErrorAction } from './base-error';

/**
 * Concrete error action that opens the standard pre-defined retry confirmation modal via
 * {@link DialogService.confirmRetry} and returns an `Observable<boolean>` emitting `true`
 * when the user chooses to retry or `false` when cancelled/dismissed.
 */
export class RetryDialogError extends BaseErrorAction<IRetryDialogErrorContext> {
  #dialogService: DialogService;

  constructor(dialogService: DialogService, defaultContext?: IRetryDialogErrorContext) {
    super();
    this.#dialogService = dialogService;
    if (defaultContext) {
      this.context = { ...defaultContext };
    }
  }

  override execute(
    error: HttpErrorResponse,
    context?: IRetryDialogErrorContext,
  ): Observable<boolean> {
    const backendMessage =
      typeof error.error?.message === 'string'
        ? error.error.message
        : typeof error.error === 'string'
          ? error.error
          : undefined;

    const dialogOverrides: Partial<IConfirmDialogData> = {
      ...(backendMessage ? { description: backendMessage } : {}),
      ...this.context?.dialog,
      ...context?.dialog,
    };

    const onRetry = context?.onRetry ?? this.context?.onRetry;
    const onCancel = context?.onCancel ?? this.context?.onCancel;

    const dialogRef = this.#dialogService.confirmRetry(dialogOverrides);

    return dialogRef.afterClosed().pipe(
      take(1),
      map((confirmed) => Boolean(confirmed)),
      tap((confirmed) => {
        if (confirmed) {
          onRetry?.();
        } else {
          onCancel?.();
        }
      }),
    );
  }
}

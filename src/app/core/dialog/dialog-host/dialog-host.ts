import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ComponentRef,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  OnDestroy,
  output,
  Type,
  viewChild,
  ViewContainerRef,
} from '@angular/core';
import { DIALOG_DATA, IDialogConfig } from '../dialog.model';
import {
  ATTACH_DIALOG_ELEMENT,
  ATTACH_DIALOG_INSTANCE,
  DialogRef,
  IS_CLOSE_REQUESTED,
} from '../dialog-ref';

/**
 * Internal host component owning the native `<dialog>` element and daisyUI modal shell.
 * Not exported from the public dialog API.
 */
@Component({
  selector: 'app-dialog-host',
  templateUrl: './dialog-host.html',
  styleUrl: './dialog-host.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DialogHostComponent implements AfterViewInit, OnDestroy {
  readonly #injector = inject(Injector);

  private readonly dialogElRef = viewChild<ElementRef<HTMLDialogElement>>('dialogEl');
  private readonly contentOutlet = viewChild('contentOutlet', { read: ViewContainerRef });

  readonly componentType = input.required<Type<unknown>>();
  readonly config = input<IDialogConfig<unknown>>({});
  readonly dialogRef = input.required<DialogRef<unknown, unknown>>();
  readonly closed = output<void>();

  #contentRef: ComponentRef<unknown> | null = null;
  #hasEmittedClose = false;
  #isDestroying = false;

  readonly disableClose = computed(() => Boolean(this.config().disableClose));

  readonly dialogClasses = computed(() => {
    const variant = this.config().variant;
    if (!variant || variant === 'modal') {
      return 'modal';
    }
    return `modal ${variant}`;
  });

  readonly modalBoxClasses = computed(() => {
    const panelClass = this.config().panelClass;
    if (!panelClass) {
      return 'modal-box';
    }

    const extraClasses = Array.isArray(panelClass)
      ? panelClass
          .map((cls) => cls.trim())
          .filter(Boolean)
          .join(' ')
      : panelClass.trim();

    return extraClasses ? `modal-box ${extraClasses}` : 'modal-box';
  });

  get isDestroying(): boolean {
    return this.#isDestroying;
  }

  ngAfterViewInit(): void {
    const dialogEl = this.dialogElRef()?.nativeElement;
    const outlet = this.contentOutlet();

    if (!dialogEl || !outlet) {
      throw new Error('DialogHostComponent: required dialog template elements are missing.');
    }

    const dialogRef = this.dialogRef();
    const config = this.config();

    dialogRef[ATTACH_DIALOG_ELEMENT](dialogEl);

    const contentInjector = Injector.create({
      parent: this.#injector,
      providers: [
        { provide: DIALOG_DATA, useValue: config.data },
        { provide: DialogRef, useValue: dialogRef },
      ],
    });

    const contentRef = outlet.createComponent(this.componentType(), {
      injector: contentInjector,
    });
    this.#contentRef = contentRef;

    dialogRef[ATTACH_DIALOG_INSTANCE](contentRef.instance);
    contentRef.changeDetectorRef.detectChanges();

    if (dialogRef[IS_CLOSE_REQUESTED]) {
      this.#emitClosedOnce();
      return;
    }

    if (!dialogEl.open) {
      dialogEl.showModal();
    }
  }

  ngOnDestroy(): void {
    this.#isDestroying = true;

    const dialogEl = this.dialogElRef()?.nativeElement;
    if (dialogEl?.open) {
      dialogEl.close();
    }

    this.#contentRef?.destroy();
    this.#contentRef = null;

    this.#emitClosedOnce();
  }

  protected onNativeCancel(event: Event): void {
    if (this.disableClose()) {
      event.preventDefault();
    }
  }

  protected onNativeClose(): void {
    this.#emitClosedOnce();
  }

  #emitClosedOnce(): void {
    if (this.#hasEmittedClose) {
      return;
    }

    this.#hasEmittedClose = true;
    this.closed.emit();
  }
}

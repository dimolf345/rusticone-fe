import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { FormValidationService, IQuoteInitialInfo } from '@core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  heroArrowRight,
  heroBuildingOffice2,
  heroCalendarDays,
  heroMapPin,
  heroUser,
  heroUserGroup,
} from '@ng-icons/heroicons/outline';

@Component({
  selector: 'app-quote-initial-form',
  imports: [ReactiveFormsModule, NgIcon],
  templateUrl: './quote-initial-form.html',
  styleUrl: './quote-initial-form.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    provideIcons({
      heroUser,
      heroCalendarDays,
      heroUserGroup,
      heroMapPin,
      heroBuildingOffice2,
      heroArrowRight,
    }),
  ],
})
export class QuoteInitialForm {
  // #region DEPENDENCIES
  readonly #fb = inject(FormBuilder);
  readonly #validationService = inject(FormValidationService);
  readonly #destroyRef = inject(DestroyRef);
  // #endregion

  // #region INPUTS & OUTPUTS
  readonly customerName = input<string>('');
  readonly initialData = input<IQuoteInitialInfo | null>(null);
  readonly submitInitialInfo = output<IQuoteInitialInfo>();
  // #endregion

  readonly minDeliveryDate = this.#formatTodayIsoDate();
  readonly submitted = signal(false);
  readonly #formEventsTick = signal(0);

  readonly quoteForm = this.#fb.group({
    customerName: this.#fb.nonNullable.control('', [
      Validators.required,
      this.#validationService.noWhitespaceValidator(),
    ]),
    deliveryDate: this.#fb.nonNullable.control('', [
      Validators.required,
      this.#notInPastDateValidator(),
    ]),
    requestedPeople: this.#fb.control<number | null>(null, [
      Validators.required,
      Validators.min(1),
    ]),
    deliveryAddress: this.#fb.nonNullable.group({
      street: ['', [Validators.required, this.#validationService.noWhitespaceValidator()]],
      unit: [''],
      city: ['', [Validators.required, this.#validationService.noWhitespaceValidator()]],
      zipCode: ['', [Validators.required, this.#validationService.noWhitespaceValidator()]],
      notes: [''],
    }),
  });

  readonly customerNameControl = this.quoteForm.controls.customerName;
  readonly deliveryDateControl = this.quoteForm.controls.deliveryDate;
  readonly requestedPeopleControl = this.quoteForm.controls.requestedPeople;
  readonly deliveryAddressGroup = this.quoteForm.controls.deliveryAddress;
  readonly streetControl = this.deliveryAddressGroup.controls.street;
  readonly unitControl = this.deliveryAddressGroup.controls.unit;
  readonly cityControl = this.deliveryAddressGroup.controls.city;
  readonly zipCodeControl = this.deliveryAddressGroup.controls.zipCode;
  readonly notesControl = this.deliveryAddressGroup.controls.notes;

  readonly customerNameError = computed(() => {
    this.#formEventsTick();
    return this.#validationService.getControlError(this.customerNameControl, {
      isSubmitted: this.submitted(),
      fieldName: 'Il nome del cliente',
      customMessages: {
        required: 'Il nome del cliente è obbligatorio',
      },
    });
  });

  readonly deliveryDateError = computed(() => {
    this.#formEventsTick();
    return this.#validationService.getControlError(this.deliveryDateControl, {
      isSubmitted: this.submitted(),
      fieldName: 'La data di consegna',
      customMessages: {
        required: 'La data di consegna è obbligatoria',
        pastDate: 'La data di consegna non può essere nel passato',
      },
    });
  });

  readonly requestedPeopleError = computed(() => {
    this.#formEventsTick();
    return this.#validationService.getControlError(this.requestedPeopleControl, {
      isSubmitted: this.submitted(),
      fieldName: 'Il numero di persone',
      customMessages: {
        required: 'Il numero di persone previste è obbligatorio',
        min: 'Inserisci almeno 1 persona',
      },
    });
  });

  readonly streetError = computed(() => {
    this.#formEventsTick();
    return this.#validationService.getControlError(this.streetControl, {
      isSubmitted: this.submitted(),
      fieldName: "L'indirizzo di consegna",
      customMessages: {
        required: "L'indirizzo di consegna è obbligatorio",
      },
    });
  });

  readonly cityError = computed(() => {
    this.#formEventsTick();
    return this.#validationService.getControlError(this.cityControl, {
      isSubmitted: this.submitted(),
      fieldName: 'La città',
      customMessages: {
        required: 'La città è obbligatoria',
      },
    });
  });

  readonly zipCodeError = computed(() => {
    this.#formEventsTick();
    return this.#validationService.getControlError(this.zipCodeControl, {
      isSubmitted: this.submitted(),
      fieldName: 'Il CAP',
      customMessages: {
        required: 'Il CAP è obbligatorio',
      },
    });
  });

  constructor() {
    this.quoteForm.events.pipe(takeUntilDestroyed(this.#destroyRef)).subscribe(() => {
      this.#formEventsTick.update((tick) => tick + 1);
    });

    effect(() => {
      const data = this.initialData();
      if (data) {
        untracked(() => this.#populateFromInitialData(data));
      }
    });

    effect(() => {
      const name = this.customerName().trim();
      const hasInitialData = this.initialData() !== null;
      if (!hasInitialData && name && !this.customerNameControl.dirty) {
        untracked(() => {
          this.customerNameControl.setValue(name);
        });
      }
    });
  }

  onSubmit(): void {
    this.submitted.set(true);

    if (this.quoteForm.invalid) {
      this.#validationService.markFormGroupTouched(this.quoteForm);
      return;
    }

    const raw = this.quoteForm.getRawValue();
    const payload: IQuoteInitialInfo = {
      customerName: raw.customerName.trim(),
      deliveryDate: raw.deliveryDate,
      requestedPeople: Number(raw.requestedPeople),
      deliveryAddress: {
        street: raw.deliveryAddress.street.trim(),
        unit: raw.deliveryAddress.unit.trim(),
        city: raw.deliveryAddress.city.trim(),
        zipCode: raw.deliveryAddress.zipCode.trim(),
        notes: raw.deliveryAddress.notes.trim(),
      },
    };

    this.submitInitialInfo.emit(payload);
  }

  #populateFromInitialData(data: IQuoteInitialInfo): void {
    this.quoteForm.setValue({
      customerName: data.customerName,
      deliveryDate: data.deliveryDate,
      requestedPeople: data.requestedPeople,
      deliveryAddress: {
        street: data.deliveryAddress.street,
        unit: data.deliveryAddress.unit ?? '',
        city: data.deliveryAddress.city,
        zipCode: data.deliveryAddress.zipCode,
        notes: data.deliveryAddress.notes ?? '',
      },
    });
    this.quoteForm.markAsPristine();
    this.quoteForm.markAsUntouched();
    this.submitted.set(false);
  }

  #notInPastDateValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const value = (control.value ?? '').toString().trim();
      if (!value) {
        return null;
      }
      return value < this.minDeliveryDate ? { pastDate: true } : null;
    };
  }

  #formatTodayIsoDate(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}

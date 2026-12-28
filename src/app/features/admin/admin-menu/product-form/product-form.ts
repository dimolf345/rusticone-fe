import { HttpEventType, HttpResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  APP_PATHS,
  DEFAULT_PRODUCT_CATEGORIES,
  DEFAULT_PRODUCT_SIZE_PRESETS,
  DEFAULT_SUGGESTED_QUANTITIES,
  FormValidationService,
  IProduct,
  IProductCategoryOption,
  IProductFormRawValue,
  IProductSizePresetOption,
  IProductUploadImage,
  ISuggestedQuantityOption,
  IUploadResult,
  Product,
  PRODUCT_CATEGORIES,
  ProductCategory,
} from '@core';
import { ProductsService } from '@core/services/products.service';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  heroArrowLeft,
  heroArrowUpTray,
  heroCheck,
  heroPhoto,
  heroPlus,
  heroTrash,
  heroXMark,
} from '@ng-icons/heroicons/outline';
import { filter, finalize } from 'rxjs';
import { UploadCard } from './upload-card/upload-card';

@Component({
  selector: 'app-product-form',
  imports: [ReactiveFormsModule, RouterLink, NgIcon, UploadCard],
  templateUrl: './product-form.html',
  styleUrl: './product-form.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    provideIcons({
      heroArrowLeft,
      heroPhoto,
      heroCheck,
      heroXMark,
      heroArrowUpTray,
      heroTrash,
      heroPlus,
    }),
  ],
})
export class ProductForm {
  // #region DEPENDENCIES
  #fb = inject(FormBuilder);
  #validationService = inject(FormValidationService);
  #productsService = inject(ProductsService);
  #destroyRef = inject(DestroyRef);
  // #endregion

  // #region INPUTS & OUTPUTS
  readonly initialProduct = input<Product | null>(null);
  readonly isSubmitting = input<boolean>(false);
  readonly submitLabel = input<string>('Aggiungi al listino');
  readonly requireChanges = input<boolean>(false);
  readonly testIdPrefix = input<string>('Add Product');
  readonly saveProduct = output<IProduct>();
  // #endregion

  readonly composedTestId = computed(() => `${this.testIdPrefix()} - `);
  readonly paths = APP_PATHS;
  readonly categories = signal<IProductCategoryOption[]>(DEFAULT_PRODUCT_CATEGORIES);
  readonly suggestedQuantities = signal<ISuggestedQuantityOption[]>(DEFAULT_SUGGESTED_QUANTITIES);
  readonly sizePresets = signal<IProductSizePresetOption[]>(DEFAULT_PRODUCT_SIZE_PRESETS);

  readonly isDragOver = signal(false);
  readonly isUploadingImages = signal(false);
  readonly submitted = signal(false);
  readonly stagedImages = signal<IProductUploadImage[]>([]);
  readonly uploadedImagesUrls = computed(() => {
    const map: Record<string, string | null> = {};
    for (const img of this.stagedImages()) {
      map[img.name] = img.uploadSessionId ?? img.uploadedUrl ?? null;
    }
    return map;
  });
  readonly uploadedImageUrls = computed(() =>
    this.stagedImages()
      .map((img) => img.uploadSessionId ?? img.uploadedUrl)
      .filter((val): val is string => !!val),
  );
  readonly areAllImagesUploaded = computed(() => {
    const images = this.stagedImages();
    return images.length > 0 && images.every((img) => img.status === 'uploaded');
  });

  readonly sizes = signal<number[]>([1]);
  readonly customSizeInput = signal<string>('');

  protected readonly fileInput = viewChild<ElementRef<HTMLInputElement>>('fileInput');

  readonly isAvailable = signal(true);

  readonly productForm = this.#fb.nonNullable.group({
    name: [
      '',
      [
        Validators.required,
        Validators.minLength(5),
        this.#validationService.noWhitespaceValidator(),
      ],
    ],
    category: [PRODUCT_CATEGORIES.Pizza as string, [Validators.required]],
    basePrice: [0, [Validators.required, Validators.min(0)]],
    suggestedQuantity: [1, [Validators.required, Validators.min(0.01)]],
    addons: [''],
    description: [''],
    available: [true],
  });

  readonly nameControl = this.productForm.controls.name;
  readonly categoryControl = this.productForm.controls.category;
  readonly priceControl = this.productForm.controls.basePrice;
  readonly suggestedQuantityControl = this.productForm.controls.suggestedQuantity;
  readonly addonsControl = this.productForm.controls.addons;
  readonly descriptionControl = this.productForm.controls.description;
  readonly availableControl = this.productForm.controls.available;

  readonly #formRawValue = signal<IProductFormRawValue>(this.productForm.getRawValue());
  readonly #initialPayloadJson = signal<string | null>(null);

  readonly productName = computed(() => this.#formRawValue().name.trim() || 'Nuovo prodotto');
  readonly productDescription = computed(
    () => this.#formRawValue().description?.trim() || 'Inserisci descrizione...',
  );

  readonly hasStagedImages = computed(() => this.stagedImages().length > 0);

  readonly hasChanges = computed<boolean>(() => {
    const baseline = this.#initialPayloadJson();
    if (!baseline) {
      return !this.requireChanges();
    }

    return JSON.stringify(this.#mapToProductPayload(this.#formRawValue())) !== baseline;
  });

  readonly isSubmitDisabled = computed<boolean>(
    () => this.isSubmitting() || (this.requireChanges() && !this.hasChanges()),
  );

  readonly nameError = computed(() =>
    this.#validationService.getControlError(this.nameControl, {
      isSubmitted: this.submitted(),
      fieldName: 'Il nome del prodotto',
      customMessages: {
        minlength: 'Il nome del prodotto deve contenere almeno 5 caratteri',
        required: 'Il nome del prodotto è obbligatorio',
      },
    }),
  );

  readonly categoryError = computed(() =>
    this.#validationService.getControlError(this.categoryControl, {
      isSubmitted: this.submitted(),
      fieldName: 'La categoria',
      customMessages: {
        required: 'La categoria è obbligatoria',
      },
    }),
  );

  readonly priceError = computed(() =>
    this.#validationService.getControlError(this.priceControl, {
      isSubmitted: this.submitted(),
      fieldName: 'Il prezzo',
      customMessages: {
        min: 'Il prezzo non può essere negativo',
        required: 'Il prezzo è obbligatorio',
      },
    }),
  );

  readonly suggestedQuantityError = computed(() =>
    this.#validationService.getControlError(this.suggestedQuantityControl, {
      isSubmitted: this.submitted(),
      fieldName: 'La quantità consigliata',
      customMessages: {
        min: 'La quantità consigliata per persona non può essere negativa o zero',
        required: 'La quantità consigliata è obbligatoria',
      },
    }),
  );

  constructor() {
    this.productForm.valueChanges.pipe(takeUntilDestroyed(this.#destroyRef)).subscribe(() => {
      this.#formRawValue.set(this.productForm.getRawValue());
    });

    effect(() => {
      const product = this.initialProduct();
      if (product) {
        untracked(() => this.#populateFromProduct(product));
      }
    });

    this.#destroyRef.onDestroy(() => {
      for (const img of this.stagedImages()) {
        if (img.previewUrl.startsWith('blob:')) {
          URL.revokeObjectURL(img.previewUrl);
        }
      }
    });
  }

  toggleAvailability(): void {
    this.isAvailable.update((val) => !val);
    this.availableControl.setValue(this.isAvailable());
  }

  addCustomSize(): void {
    const val = parseInt(this.customSizeInput().trim(), 10);
    if (!isNaN(val) && val >= 1 && !this.sizes().includes(val)) {
      this.sizes.update((current) => [...current, val].sort((a, b) => a - b));
      this.customSizeInput.set('');
    }
  }

  togglePresetSize(sizeVal: number): void {
    if (this.sizes().includes(sizeVal)) {
      if (this.sizes().length > 1) {
        this.sizes.update((current) => current.filter((s) => s !== sizeVal));
      }
    } else {
      this.sizes.update((current) => [...current, sizeVal].sort((a, b) => a - b));
    }
  }

  removeSize(index: number): void {
    if (this.sizes().length <= 1) return;
    this.sizes.update((current) => current.filter((_, i) => i !== index));
  }

  onCustomSizeInputChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.customSizeInput.set(input.value);
  }

  triggerFileInput(): void {
    this.fileInput()?.nativeElement.click();
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.#processFiles(Array.from(input.files));
      input.value = '';
    }
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragOver.set(true);
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragOver.set(false);
  }

  onFileDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragOver.set(false);

    if (event.dataTransfer?.files && event.dataTransfer.files.length > 0) {
      this.#processFiles(Array.from(event.dataTransfer.files));
    }
  }

  removeImage(index: number): void {
    this.stagedImages.update((images) => {
      const target = images[index];
      if (target?.previewUrl && target.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return images.filter((_, i) => i !== index);
    });
  }

  /**
   * Uploads all pending images (`'staged'` or `'error'`) to the temporary upload endpoint (`/uploads/temp`),
   * skipping images that are already `'uploaded'`.
   *
   * Flow:
   * 1. Filters pending staged images backed by a local `File` and transitions their status to `'uploading'`.
   * 2. Sends the files via `ProductsService.uploadProductImages`, waiting for the final
   *    `HttpEventType.Response` event (keeping the stream ready for future `HttpEventType.UploadProgress` tracking).
   * 3. Maps the returned `uploadSessionId` and ordered `imageUrls` onto each uploaded image and sets its status to `'uploaded'`.
   * 4. On HTTP failure, marks the affected images as `'error'` so the user can retry.
   */
  onUploadImages(): void {
    const pendingImages = this.stagedImages().filter(
      (img): img is IProductUploadImage & { file: File } =>
        img.status !== 'uploaded' && Boolean(img.file),
    );

    if (pendingImages.length === 0) return;

    const uploadingIds = new Set(pendingImages.map((img) => img.id));
    this.isUploadingImages.set(true);
    this.#patchImagesByIds(uploadingIds, () => ({ status: 'uploading' }));

    this.#productsService
      .uploadProductImages(pendingImages.map((img) => img.file))
      .pipe(
        filter(
          (event): event is HttpResponse<IUploadResult> => event.type === HttpEventType.Response,
        ),
        takeUntilDestroyed(this.#destroyRef),
        finalize(() => this.isUploadingImages.set(false)),
      )
      .subscribe({
        next: ({ body }) => {
          if (!body) return;

          let idx = 0;
          this.#patchImagesByIds(uploadingIds, () => {
            const uploadedUrl = body.imageUrls?.[idx++];
            return {
              status: 'uploaded',
              uploadSessionId: body.uploadSessionId,
              ...(uploadedUrl ? { uploadedUrl } : {}),
            };
          });
        },
        error: () => {
          this.#patchImagesByIds(uploadingIds, () => ({ status: 'error' }));
        },
      });
  }

  onSubmit(): void {
    if (this.requireChanges() && !this.hasChanges()) {
      return;
    }

    this.submitted.set(true);

    if (this.productForm.invalid) {
      this.#validationService.markFormGroupTouched(this.productForm);
      return;
    }

    const productPayload = this.#mapToProductPayload(this.productForm.getRawValue());
    this.saveProduct.emit(productPayload);
  }

  #populateFromProduct(product: Product): void {
    const primaryCategory = (product.categories?.[0] ||
      PRODUCT_CATEGORIES.Pizza) as ProductCategory;
    if (!DEFAULT_PRODUCT_CATEGORIES.some((cat) => cat.value === primaryCategory)) {
      this.categories.set([
        ...DEFAULT_PRODUCT_CATEGORIES,
        { value: primaryCategory, label: primaryCategory },
      ]);
    } else {
      this.categories.set(DEFAULT_PRODUCT_CATEGORIES);
    }

    const suggestedQty = product.suggestedQuantity ?? 1;
    if (!DEFAULT_SUGGESTED_QUANTITIES.some((opt) => opt.value === suggestedQty)) {
      this.suggestedQuantities.set([
        ...DEFAULT_SUGGESTED_QUANTITIES,
        { value: suggestedQty, label: `${suggestedQty} pz / persona` },
      ]);
    } else {
      this.suggestedQuantities.set(DEFAULT_SUGGESTED_QUANTITIES);
    }

    const addonsText = (product.addons ?? [])
      .map((addon) => {
        if (typeof addon === 'string') return addon.trim();
        if (addon && typeof addon === 'object' && 'name' in addon) {
          return String((addon as { name: unknown }).name).trim();
        }
        return '';
      })
      .filter(Boolean)
      .join(', ');

    const normalizedSizes =
      product.size && product.size.length > 0 ? [...product.size].sort((a, b) => a - b) : [1];

    const existingImages: IProductUploadImage[] = (product.productImages ?? [])
      .filter((url): url is string => typeof url === 'string' && url.trim().length > 0)
      .map((url, index) => {
        const cleanPath = url.split('?')[0];
        const extractedName =
          cleanPath.substring(cleanPath.lastIndexOf('/') + 1) || `Immagine ${index + 1}`;
        return {
          id: `existing-${index}-${extractedName}`,
          name: extractedName,
          size: 0,
          previewUrl: url,
          uploadedUrl: url,
          status: 'uploaded',
        };
      });

    for (const img of this.stagedImages()) {
      if (img.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(img.previewUrl);
      }
    }

    this.isAvailable.set(product.available);
    this.sizes.set(normalizedSizes);
    this.stagedImages.set(existingImages);
    this.submitted.set(false);

    this.productForm.setValue({
      name: product.name,
      category: primaryCategory,
      basePrice: product.basePrice,
      suggestedQuantity: suggestedQty,
      addons: addonsText,
      description: product.description ?? '',
      available: product.available,
    });
    this.productForm.markAsPristine();
    this.productForm.markAsUntouched();

    const rawValue = this.productForm.getRawValue();
    this.#formRawValue.set(rawValue);
    this.#initialPayloadJson.set(JSON.stringify(this.#mapToProductPayload(rawValue)));
  }

  #mapToProductPayload(raw: IProductFormRawValue): IProduct {
    const addonsRaw = (raw.addons ?? '').trim();
    const addonsArray = addonsRaw
      ? addonsRaw
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : [];

    const sessionIds = this.stagedImages()
      .map((img) => img.uploadSessionId)
      .filter((val): val is string => !!val);

    const productImages = this.stagedImages().map(
      (img) => img.uploadedUrl ?? img.uploadSessionId ?? img.previewUrl,
    );

    const toNumber = (val: number | string | null | undefined): number =>
      val === '' || val === null || val === undefined ? Number.NaN : Number(val);

    return {
      name: raw.name.trim(),
      basePrice: toNumber(raw.basePrice),
      size: this.sizes().length > 0 ? [...this.sizes()].sort((a, b) => a - b) : [1],
      categories: [raw.category],
      available: raw.available,
      productImages,
      ...(sessionIds[0] ? { uploadSessionId: sessionIds[0] } : {}),
      description: raw.description?.trim() || '',
      suggestedQuantity: toNumber(raw.suggestedQuantity),
      addons: addonsArray,
    };
  }

  /**
   * Immutably updates only the items in `stagedImages` whose `id` is included in `targetIds`.
   */
  #patchImagesByIds(
    targetIds: ReadonlySet<string>,
    buildPatch: (img: IProductUploadImage) => Partial<IProductUploadImage>,
  ): void {
    this.stagedImages.update((images) =>
      images.map((img) => (targetIds.has(img.id) ? { ...img, ...buildPatch(img) } : img)),
    );
  }

  #processFiles(files: File[]): void {
    const validImages = files.filter((file) => file.type.startsWith('image/'));
    const newItems: IProductUploadImage[] = validImages.map((file) => {
      const uniqueId =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
      return {
        id: uniqueId,
        file,
        name: file.name,
        size: file.size,
        previewUrl: URL.createObjectURL(file),
        status: 'staged',
      };
    });

    this.stagedImages.update((current) => [...current, ...newItems]);
  }
}

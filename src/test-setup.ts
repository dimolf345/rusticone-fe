import '@angular/compiler';
import { beforeEach, vi } from 'vitest';

// 1. In-memory Mock Storage for localStorage & sessionStorage
class MemoryStorage implements Storage {
  #store = new Map<string, string>();

  get length(): number {
    return this.#store.size;
  }

  key(index: number): string | null {
    return Array.from(this.#store.keys())[index] ?? null;
  }

  getItem(key: string): string | null {
    return this.#store.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.#store.set(key, String(value));
  }

  removeItem(key: string): void {
    this.#store.delete(key);
  }

  clear(): void {
    this.#store.clear();
  }
}

const mockLocalStorage = new MemoryStorage();
const mockSessionStorage = new MemoryStorage();

// Attach global storage mocks
if (typeof window !== 'undefined') {
  Object.defineProperty(window, 'localStorage', {
    value: mockLocalStorage,
    writable: true,
    configurable: true,
  });

  Object.defineProperty(window, 'sessionStorage', {
    value: mockSessionStorage,
    writable: true,
    configurable: true,
  });

  // 2. Global matchMedia mock
  if (!window.matchMedia) {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  }

  // 3. Native HTMLDialogElement polyfill for JSDOM (which lacks showModal / show / close)
  if (typeof HTMLDialogElement !== 'undefined') {
    if (!('returnValue' in HTMLDialogElement.prototype)) {
      const returnValues = new WeakMap<HTMLDialogElement, string>();
      Object.defineProperty(HTMLDialogElement.prototype, 'returnValue', {
        configurable: true,
        get(this: HTMLDialogElement): string {
          return returnValues.get(this) ?? '';
        },
        set(this: HTMLDialogElement, value: string): void {
          returnValues.set(this, String(value));
        },
      });
    }

    if (!HTMLDialogElement.prototype.showModal) {
      HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement): void {
        if (!this.isConnected) {
          throw new DOMException(
            'Failed to execute "showModal" on "HTMLDialogElement": The element is not connected.',
            'InvalidStateError',
          );
        }
        if (this.open) {
          throw new DOMException(
            'Failed to execute "showModal" on "HTMLDialogElement": The element already has an "open" attribute.',
            'InvalidStateError',
          );
        }
        this.setAttribute('open', '');
      };
    }

    if (!HTMLDialogElement.prototype.show) {
      HTMLDialogElement.prototype.show = function show(this: HTMLDialogElement): void {
        if (!this.open) {
          this.setAttribute('open', '');
        }
      };
    }

    if (!HTMLDialogElement.prototype.close) {
      HTMLDialogElement.prototype.close = function close(
        this: HTMLDialogElement,
        returnValue?: string,
      ): void {
        if (!this.open) {
          return;
        }
        this.removeAttribute('open');
        if (returnValue !== undefined) {
          this.returnValue = String(returnValue);
        }
        this.dispatchEvent(new Event('close'));
      };
    }
  }
}

// Auto-clear storages before each test
beforeEach(() => {
  mockLocalStorage.clear();
  mockSessionStorage.clear();
});

import { ComponentRef, DebugElement } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { APP_PATHS, AuthService, getByTestId } from '@core';
import { MockAuthService } from '@core/mocks';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LoginComponent } from './login.component';

describe('LoginComponent', () => {
  let component: LoginComponent;
  let fixture: ComponentFixture<LoginComponent>;
  let template: DebugElement;
  let _componentRef: ComponentRef<LoginComponent>;

  const testIdPrefix = 'Login - ';

  let resizeObserverCallback: ResizeObserverCallback | null = null;
  let resizeObserverDisconnectSpy: ReturnType<typeof vi.fn>;
  const originalResizeObserver = globalThis.ResizeObserver;

  /** Simulates a ResizeObserver notification for the Google button container. */
  const emitContainerResize = (width: number): void => {
    resizeObserverCallback?.(
      [{ contentRect: { width } } as ResizeObserverEntry],
      {} as ResizeObserver,
    );
  };

  beforeEach(async () => {
    resizeObserverCallback = null;
    resizeObserverDisconnectSpy = vi.fn();

    class MockResizeObserver {
      constructor(cb: ResizeObserverCallback) {
        resizeObserverCallback = cb;
      }

      observe = vi.fn();

      unobserve = vi.fn();

      disconnect = resizeObserverDisconnectSpy;
    }

    globalThis.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver;

    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [provideRouter([]), { provide: AuthService, useClass: MockAuthService }],
    }).compileComponents();

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    template = fixture.debugElement;
    _componentRef = fixture.componentRef;
    fixture.detectChanges();
  });

  afterEach(() => {
    globalThis.ResizeObserver = originalResizeObserver;
  });

  it('should create the login component', () => {
    expect(component).toBeTruthy();
  });

  describe('Layout', () => {
    it('should display the page container and main login container', () => {
      expect(getByTestId(template, 'Page container', { prefix: testIdPrefix })).toBeTruthy();
      expect(getByTestId(template, 'Main container', { prefix: testIdPrefix })).toBeTruthy();
    });

    it('should display the login form, inputs, and submit button', () => {
      expect(getByTestId(template, 'Form', { prefix: testIdPrefix })).toBeTruthy();
      expect(getByTestId(template, 'Username input', { prefix: testIdPrefix })).toBeTruthy();
      expect(getByTestId(template, 'Password input', { prefix: testIdPrefix })).toBeTruthy();
      expect(getByTestId(template, 'Submit button', { prefix: testIdPrefix })).toBeTruthy();
    });

    it('should display the Google sign-in button wrapper, container, and register action', () => {
      expect(getByTestId(template, 'Secondary actions', { prefix: testIdPrefix })).toBeTruthy();
      expect(getByTestId(template, 'Google button wrapper', { prefix: testIdPrefix })).toBeTruthy();
      expect(
        getByTestId(template, 'Google button container', { prefix: testIdPrefix }),
      ).toBeTruthy();
      expect(getByTestId(template, 'Register button', { prefix: testIdPrefix })).toBeTruthy();
    });
  });

  describe('Behavior', () => {
    let authService: MockAuthService;
    let router: Router;

    beforeEach(() => {
      authService = TestBed.inject(AuthService) as unknown as MockAuthService;
      router = TestBed.inject(Router);
    });

    it('should have invalid form initially', () => {
      expect(component.loginForm.valid).toBe(false);
    });

    it('should toggle password visibility signal', () => {
      expect(component.showPassword()).toBe(false);
      component.togglePassword();
      expect(component.showPassword()).toBe(true);
      component.togglePassword();
      expect(component.showPassword()).toBe(false);
    });

    it('should validate form and show error signals when submitted empty', () => {
      component.onSubmit();
      fixture.detectChanges();

      expect(component.submitted()).toBe(true);
      expect(component.usernameError()).toBe('Il nome utente è obbligatorio');
      expect(component.passwordError()).toBe('La password è obbligatoria');
      expect(getByTestId(template, 'Username error', { prefix: testIdPrefix })).toBeTruthy();
      expect(getByTestId(template, 'Password error', { prefix: testIdPrefix })).toBeTruthy();
    });

    it('should validate form when fields are filled properly', () => {
      component.loginForm.setValue({
        username: 'mario.rossi',
        password: 'secretPassword123',
      });

      expect(component.loginForm.valid).toBe(true);
      expect(component.usernameError()).toBeNull();
      expect(component.passwordError()).toBeNull();
    });

    it('should navigate to register route when onRegister is triggered', () => {
      const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

      component.onRegister();

      expect(navigateSpy).toHaveBeenCalledWith([APP_PATHS.REGISTER]);
    });

    it('should render the Google button on the first ResizeObserver notification with a real width', () => {
      const googleContainer = getByTestId(template, 'Google button container', {
        prefix: testIdPrefix,
      })?.nativeElement as HTMLElement;

      expect(authService.renderGoogleButton).not.toHaveBeenCalled();

      emitContainerResize(350);

      expect(authService.renderGoogleButton).toHaveBeenCalledTimes(1);
      expect(authService.renderGoogleButton).toHaveBeenCalledWith(
        googleContainer,
        expect.objectContaining({
          customOptions: { width: 350 },
        }),
      );
    });

    it('should re-render the Google button only when the container width changes', () => {
      emitContainerResize(350);
      emitContainerResize(350.4);
      expect(authService.renderGoogleButton).toHaveBeenCalledTimes(1);

      emitContainerResize(280);
      expect(authService.renderGoogleButton).toHaveBeenCalledTimes(2);
    });

    it('should skip rendering while the container is collapsed (zero width)', () => {
      emitContainerResize(0);
      expect(authService.renderGoogleButton).not.toHaveBeenCalled();
    });

    it('should disconnect ResizeObserver when component is destroyed', () => {
      fixture.destroy();
      expect(resizeObserverDisconnectSpy).toHaveBeenCalled();
    });
  });
});

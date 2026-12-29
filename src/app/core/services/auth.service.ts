/// <reference types="google.accounts" />
import { HttpClient, HttpErrorResponse, HttpHeaders, HttpStatusCode } from '@angular/common/http';
import { computed, inject, Service, signal } from '@angular/core';
import { Router } from '@angular/router';
import { environment } from '@env/environment';
import { catchError, firstValueFrom, Observable, take, tap, throwError } from 'rxjs';
import { API_ENDPOINTS } from '../constants/api-endpoints.constant';
import { APP_PATHS } from '../constants/routes.constant';
import {
  IAuthResponse,
  ILoginRequest,
  IMeResponse,
  IRefreshTokenResponse,
  IRegisterRequest,
} from '../models/auth.model';
import { IUser } from '../models/user.model';
import { AuthErrorHandlerService } from './auth-error-handler.service';

export interface IRenderGoogleButtonOptions {
  onSuccess?: (user: IAuthResponse) => void;
  onError?: (err: unknown) => void;
  customOptions?: Partial<google.accounts.id.GsiButtonConfiguration>;
}

const LAST_ROUTE_STORAGE_KEY = 'rusticone_last_route';

@Service()
export class AuthService {
  #http = inject(HttpClient);
  #router = inject(Router);
  #authErrorHandler = inject(AuthErrorHandlerService);

  #httpOptions = {
    withCredentials: true,
  };

  #accessToken = signal<string | null>(null);
  #currentUser = signal<IUser | null>(null);
  #isLoading = signal<boolean>(false);
  #refreshPromise: Promise<boolean> | null = null;
  #googleInitialized = false;
  #googleCallbacks?: Pick<IRenderGoogleButtonOptions, 'onSuccess' | 'onError'>;
  #googleSdkPollTimer: ReturnType<typeof setInterval> | null = null;
  #googleSdkTimeoutTimer: ReturnType<typeof setTimeout> | null = null;

  readonly currentUser = this.#currentUser.asReadonly();
  readonly accessToken = this.#accessToken.asReadonly();
  readonly isLoading = this.#isLoading.asReadonly();
  readonly isAuthenticated = computed(() => this.currentUser() !== null);
  readonly isAdmin = computed(() => this.currentUser()?.role === 'admin');

  /**
   * Sets the current in-memory access token.
   */
  setAccessToken(token: string | null): void {
    this.#accessToken.set(token);
  }

  /**
   * Sets the current logged-in user.
   */
  setCurrentUser(user: IUser | null): void {
    this.#currentUser.set(user);
  }

  /**
   * Clears in-memory credentials and marks state as anonymous.
   */
  setAnonymous(): void {
    this.#accessToken.set(null);
    this.#currentUser.set(null);
  }

  /**
   * Performs user login with email and password.
   * Stores access token in memory and updates current user.
   */
  login(credentials: ILoginRequest): Observable<IAuthResponse> {
    const url = `${environment.apiUrl}${API_ENDPOINTS.AUTH.LOGIN}`;
    return this.#http.post<IAuthResponse>(url, credentials, this.#httpOptions).pipe(
      tap((response) => {
        this.#accessToken.set(response.accessToken);
        this.#currentUser.set(response.user);
        this.goToDashBoard().catch(() => {});
      }),
      catchError((err: HttpErrorResponse) => {
        console.log(err);
        this.#authErrorHandler.handle(err);
        return throwError(() => err);
      }),
    );
  }

  /**
   * Fetches the profile of the currently logged user (/auth/me).
   */
  getMe(): Observable<IMeResponse> {
    const url = `${environment.apiUrl}${API_ENDPOINTS.AUTH.ME}`;
    const token = this.#accessToken();
    const headers = token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : undefined;

    return this.#http
      .get<IMeResponse>(url, {
        ...this.#httpOptions,
        headers,
      })
      .pipe(
        tap(({ user }) => {
          this.#currentUser.set(user);
          const currentPath =
            typeof window !== 'undefined' ? window.location.pathname : this.#router.url;
          const savedRoute = this.#getSavedRoute();

          if (savedRoute) {
            this.#clearSavedRoute();
            this.#router.navigateByUrl(savedRoute);
          } else if (
            currentPath === APP_PATHS.ROOT ||
            currentPath === APP_PATHS.LANDING ||
            currentPath === APP_PATHS.LOGIN ||
            currentPath === APP_PATHS.REGISTER ||
            currentPath === APP_PATHS.DASHBOARD.ROOT
          ) {
            this.redirectUserByRole(user);
          }
        }),
      );
  }

  /**
   * Rotates the refresh token and updates the in-memory access token.
   * Coalesces concurrent calls via a single shared promise.
   */
  async refreshAccess(): Promise<boolean> {
    if (this.#refreshPromise) {
      return this.#refreshPromise;
    }

    this.#isLoading.set(true);

    const url = `${environment.apiUrl}${API_ENDPOINTS.AUTH.REFRESH}`;
    this.#refreshPromise = firstValueFrom(
      this.#http.post<IRefreshTokenResponse>(url, {}, this.#httpOptions).pipe(take(1)),
    )
      .then((response) => {
        if (response?.accessToken) {
          this.#accessToken.set(response.accessToken);
          return true;
        }
        this.setAnonymous();
        return false;
      })
      .catch((err: HttpErrorResponse) => {
        this.setAnonymous();
        if (err.status === HttpStatusCode.Unauthorized) {
          this.#router.navigate([APP_PATHS.LOGIN]);
        }
        return false;
      })
      .finally(() => {
        this.#refreshPromise = null;
        this.#isLoading.set(false);
      });

    return this.#refreshPromise;
  }

  /**
   * Initializes authentication on application bootstrap.
   * Attempts to refresh session and load user info before rendering protected app.
   */
  async initializeAuth(): Promise<void> {
    this.#isLoading.set(true);
    if (typeof window !== 'undefined') {
      const initialPath = window.location.pathname + window.location.search;
      if (
        initialPath.startsWith(APP_PATHS.DASHBOARD.ROOT) &&
        initialPath !== APP_PATHS.DASHBOARD.ROOT
      ) {
        try {
          window.sessionStorage.setItem(LAST_ROUTE_STORAGE_KEY, initialPath);
        } catch {
          // Ignore sessionStorage errors
        }
      }
    }

    try {
      const refreshed = await this.refreshAccess();
      if (!refreshed) {
        this.#clearSavedRoute();
        this.setAnonymous();
        return;
      }

      const meResponse = await firstValueFrom(this.getMe());
      if (meResponse?.user) {
        this.#currentUser.set(meResponse.user);
      } else {
        this.#clearSavedRoute();
        this.setAnonymous();
      }
    } catch {
      this.#clearSavedRoute();
      this.setAnonymous();
    } finally {
      this.#isLoading.set(false);
    }
  }

  /**
   * Registers a new user with email and password.
   */
  register(payload: IRegisterRequest): Observable<IAuthResponse> {
    const url = `${environment.apiUrl}${API_ENDPOINTS.AUTH.REGISTER}`;
    return this.#http.post<IAuthResponse>(url, payload, this.#httpOptions).pipe(
      tap((response) => {
        this.#accessToken.set(response.accessToken);
        this.#currentUser.set(response.user);
        this.redirectUserByRole(response.user).catch(() => {});
      }),
      catchError((err: HttpErrorResponse) => {
        this.#authErrorHandler.handle(err);
        return throwError(() => err);
      }),
    );
  }

  /**
   * Logs out the user on the server, clears local state, and navigates to login.
   */
  async logout(): Promise<void> {
    const url = `${environment.apiUrl}${API_ENDPOINTS.AUTH.LOGOUT}`;
    try {
      await firstValueFrom(this.#http.post(url, {}, this.#httpOptions));
    } catch {
      // Logout server call is best-effort
    } finally {
      this.#clearSavedRoute();
      this.setAnonymous();
      if (typeof google !== 'undefined' && google?.accounts?.id) {
        google.accounts.id.disableAutoSelect();
      }
      await this.#router.navigate([APP_PATHS.LOGIN]).catch(() => {});
    }
  }

  /**
   * Initializes Google Identity Services and renders the official Google button inside the container.
   */
  renderGoogleButton(container: HTMLElement, options?: IRenderGoogleButtonOptions): void {
    this.#clearGoogleSdkTimers();
    this.#googleCallbacks = {
      onSuccess: options?.onSuccess,
      onError: options?.onError,
    };

    const initAndRender = () => {
      if (typeof google === 'undefined' || !google?.accounts?.id) {
        this.#googleCallbacks?.onError?.(new Error('Google Identity Services SDK non caricato.'));
        return;
      }

      if (!this.#googleInitialized) {
        google.accounts.id.initialize({
          client_id: environment.googleClientId,
          callback: async (response: google.accounts.id.CredentialResponse) => {
            try {
              if (!response.credential) {
                throw new Error('Nessun token ID Google ricevuto');
              }

              const authResponse = await this.#verifyGoogleTokenOnBackend(response.credential);
              this.#accessToken.set(authResponse.accessToken);
              this.#currentUser.set(authResponse.user);
              this.#googleCallbacks?.onSuccess?.(authResponse);
            } catch (err) {
              this.#googleCallbacks?.onError?.(err);
            }
          },
        });
        this.#googleInitialized = true;
      }

      const measuredWidth = Math.floor(
        container.getBoundingClientRect().width || container.offsetWidth || 350,
      );
      const buttonWidth = Math.max(200, Math.min(measuredWidth, 400));

      const buttonConfig: google.accounts.id.GsiButtonConfiguration = {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'pill',
        width: buttonWidth,
        logo_alignment: 'left',
        ...options?.customOptions,
      };

      container.replaceChildren();
      google.accounts.id.renderButton(container, buttonConfig);
    };

    if (typeof google !== 'undefined' && google?.accounts?.id) {
      initAndRender();
    } else {
      // If script is still loading, wait briefly for SDK
      this.#googleSdkPollTimer = setInterval(() => {
        if (typeof google !== 'undefined' && google?.accounts?.id) {
          this.#clearGoogleSdkTimers();
          initAndRender();
        }
      }, 100);

      this.#googleSdkTimeoutTimer = setTimeout(() => {
        this.#clearGoogleSdkTimers();
      }, 5000);
    }
  }

  #clearGoogleSdkTimers(): void {
    if (this.#googleSdkPollTimer !== null) {
      clearInterval(this.#googleSdkPollTimer);
      this.#googleSdkPollTimer = null;
    }
    if (this.#googleSdkTimeoutTimer !== null) {
      clearTimeout(this.#googleSdkTimeoutTimer);
      this.#googleSdkTimeoutTimer = null;
    }
  }

  /**
   * Sends the Google ID token to the backend for verification.
   */
  #verifyGoogleTokenOnBackend(idToken: string): Promise<IAuthResponse> {
    const url = `${environment.apiUrl}${API_ENDPOINTS.AUTH.SIGN_IN_WITH_GOOGLE}`;
    return firstValueFrom(this.#http.post<IAuthResponse>(url, { idToken }, this.#httpOptions));
  }

  #getSavedRoute(): string | null {
    if (typeof window === 'undefined') {
      return null;
    }
    try {
      return window.sessionStorage.getItem(LAST_ROUTE_STORAGE_KEY);
    } catch {
      return null;
    }
  }

  #clearSavedRoute(): void {
    if (typeof window === 'undefined') {
      return;
    }
    try {
      window.sessionStorage.removeItem(LAST_ROUTE_STORAGE_KEY);
    } catch {
      // Ignore sessionStorage errors
    }
  }

  goToDashBoard(): Promise<boolean> {
    return this.#router.navigate([APP_PATHS.DASHBOARD.ROOT]);
  }

  /**
   * Redirects the user according to their role.
   */
  redirectUserByRole(user?: IUser | null): Promise<boolean> {
    const targetUser = user ?? this.currentUser();
    if (!targetUser) {
      return this.#router.navigate([APP_PATHS.LOGIN]);
    }

    if (targetUser.role === 'admin') {
      return this.#router.navigate([APP_PATHS.DASHBOARD.ADMIN]);
    }

    return this.#router.navigate([APP_PATHS.DASHBOARD.CUSTOMER]);
  }
}

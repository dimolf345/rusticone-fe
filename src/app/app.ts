import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { DialogOutletComponent } from '@core';
import { AlertsList } from './components/alerts-list/alerts-list';
import { AuthService } from './core/services/auth.service';

@Component({
  imports: [RouterOutlet, AlertsList, DialogOutletComponent],
  selector: 'app-root',
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  #authService = inject(AuthService);

  constructor() {
    this.#authService.initializeAuth();
  }
}

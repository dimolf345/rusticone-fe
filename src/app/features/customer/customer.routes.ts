import { Routes } from '@angular/router';
import { ROUTE_SEGMENTS } from '../../core/constants/routes.constant';

export const CUSTOMER_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () =>
      import('./customer-dashboard.component').then((m) => m.CustomerDashboardComponent),
  },
  {
    path: ROUTE_SEGMENTS.MENU,
    loadComponent: () => import('./customer-menu/customer-menu'),
  },
  {
    path: ROUTE_SEGMENTS.QUOTES,
    loadComponent: () => import('./customer-quotes/customer-quotes'),
  },
];

export default CUSTOMER_ROUTES;

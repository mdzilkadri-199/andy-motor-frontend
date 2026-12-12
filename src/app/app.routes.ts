import { Routes } from '@angular/router';
import { authGuard, guestGuard, roleGuard } from './core/guards/auth-guard';

export const routes: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/login/login').then((m) => m.Login),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./layout/main-layout/main-layout').then((m) => m.MainLayout),
    children: [
      {
        path: 'dashboard',
        canActivate: [roleGuard(['admin', 'kasir'])],
        loadComponent: () =>
          import('./features/dashboard/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'customers',
        loadComponent: () =>
          import('./features/customers/customers').then((m) => m.Customers),
      },
      {
        path: 'vehicles',
        loadComponent: () =>
          import('./features/vehicles/vehicles').then((m) => m.Vehicles),
      },
      {
        path: 'spareparts',
        loadComponent: () =>
          import('./features/spareparts/spareparts').then((m) => m.Spareparts),
      },
      {
        path: 'services',
        loadComponent: () =>
          import('./features/service-items/service-items').then((m) => m.ServiceItems),
      },
      {
        path: 'sales',
        loadComponent: () =>
          import('./features/sales/sales/sales').then((m) => m.Sales),
      },
      {
        path: 'service-orders',
        loadComponent: () =>
          import('./features/service-orders/service-orders/service-orders').then(
            (m) => m.ServiceOrders,
          ),
      },
      {
        path: 'monitoring',
        loadComponent: () =>
          import('./features/monitoring/monitoring/monitoring').then((m) => m.Monitoring),
      },
      {
        path: 'payments',
        canActivate: [roleGuard(['admin', 'kasir'])],
        loadComponent: () =>
          import('./features/payments/payments/payments').then((m) => m.Payments),
      },
      {
        path: 'stock',
        canActivate: [roleGuard(['admin'])],
        loadComponent: () =>
          import('./features/stock/stock/stock').then((m) => m.Stock),
      },
      {
        path: 'reports',
        canActivate: [roleGuard(['admin'])],
        loadComponent: () =>
          import('./features/reports/reports/reports').then((m) => m.Reports),
      },
      {
        path: 'users',
        canActivate: [roleGuard(['admin'])],
        loadComponent: () =>
          import('./features/users/users').then((m) => m.Users),
      },
    ],
  },
  { path: '**', redirectTo: 'login' },
];
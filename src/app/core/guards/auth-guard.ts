import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Auth } from '../services/auth';

export const authGuard: CanActivateFn = () => {
  const auth = inject(Auth);
  const router = inject(Router);
  return auth.isLoggedIn() ? true : router.parseUrl('/login');
};

export const guestGuard: CanActivateFn = () => {
  const auth = inject(Auth);
  const router = inject(Router);

  if (!auth.isLoggedIn()) {
    return true;
  }

  const role = auth.getUser()?.role?.toLowerCase();
  if (!role) {
    auth.logout();
    return true;
  }

  return router.parseUrl(role === 'mekanik' ? '/service-orders' : '/dashboard');
};

export const roleGuard = (allowedRoles: string[]): CanActivateFn => {
  return () => {
    const auth = inject(Auth);
    const router = inject(Router);
    const role = auth.getUser()?.role?.toLowerCase();

    if (role && allowedRoles.includes(role)) {
      return true;
    }

    if (role === 'mekanik') {
      return router.parseUrl('/service-orders');
    }

    if (role === 'kasir' || role === 'admin') {
      return router.parseUrl('/dashboard');
    }

    // Jika role kosong atau tidak dikenali, bersihkan sesi agar tidak terjadi infinite redirect
    auth.logout();
    return router.parseUrl('/login');
  };
};
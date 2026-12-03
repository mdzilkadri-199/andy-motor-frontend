import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { API_BASE_URL } from '../config/api';
import { Auth } from '../services/auth';

const LOGIN_URL = `${API_BASE_URL}/auth/login`;

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  // Token hanya dikirim ke API kita, tidak ke domain lain.
  if (!req.url.startsWith(API_BASE_URL)) {
    return next(req);
  }

  const auth = inject(Auth);
  const router = inject(Router);

  const token = auth.getToken();
  const authReq = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(authReq).pipe(
    catchError((error: HttpErrorResponse) => {
      // 401 selain saat login berarti token ditolak/kedaluwarsa: bersihkan sesi, kembali ke login.
      if (error.status === 401 && req.url !== LOGIN_URL) {
        auth.logout();
        router.navigate(['/login']);
      }
      return throwError(() => error);
    }),
  );
};
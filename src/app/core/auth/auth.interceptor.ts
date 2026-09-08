import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthStore } from '@/app/core/auth/auth.store';
import { SessionExpiredService } from '@/app/core/auth/session-expired.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authStore = inject(AuthStore);
  const sessionExpired = inject(SessionExpiredService);
  const accessToken = authStore.accessToken() ?? localStorage.getItem('accessToken');

  let authReq = req;
  if (accessToken) {
    authReq = req.clone({
      setHeaders: { Authorization: `Bearer ${accessToken}` },
    });
  }

  return next(authReq).pipe(
    catchError((error) => {
      const sessionExpiredError =
        (error.status === 401 || error.status === 403) &&
        !req.url.includes('/auth/refresh') &&
        !req.url.includes('/auth/login') &&
        !req.url.includes('/auth/signup');
      if (!sessionExpiredError) return throwError(() => error);

      return sessionExpired.waitForAction().pipe(
        switchMap((action) => {
          if (action === 'logout') return throwError(() => error);
          const newToken = authStore.accessToken() ?? localStorage.getItem('accessToken');
          return next(req.clone({ setHeaders: { Authorization: `Bearer ${newToken}` } }));
        }),
      );
    }),
  );
};
import { HttpInterceptorFn } from '@angular/common/http';

export const timezoneInterceptor: HttpInterceptorFn = (req, next) => {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const cloned = req.clone({ setHeaders: { 'X-Timezone': tz } });
  return next(cloned);
};

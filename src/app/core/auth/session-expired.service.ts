import { inject, Injectable, signal } from '@angular/core';
import { Observable, Subject } from 'rxjs';
import { AuthService } from '@/app/core/auth/auth.service';
import { AuthStore } from '@/app/core/auth/auth.store';

export type SessionAction = 'refresh' | 'logout';

@Injectable({ providedIn: 'root' })
export class SessionExpiredService {
  private readonly authService = inject(AuthService);
  private readonly authStore = inject(AuthStore);

  readonly visible = signal(false);
  readonly refreshing = signal(false);
  private waiters: Subject<SessionAction>[] = [];

  waitForAction(): Observable<SessionAction> {
    const waiter = new Subject<SessionAction>();
    this.waiters.push(waiter);
    this.visible.set(true);
    return waiter;
  }

  refresh(): void {
    const refreshToken = this.authStore.refreshToken() ?? localStorage.getItem('refreshToken');
    if (!refreshToken || this.refreshing()) {
      this.resolve('logout');
      return;
    }
    this.refreshing.set(true);
    this.authService.refreshToken(refreshToken).subscribe({
      next: (res) => {
        this.refreshing.set(false);
        this.authStore.refreshTokens(res.data.token, res.data.refreshToken);
        this.resolve('refresh');
      },
      error: () => {
        this.refreshing.set(false);
        this.resolve('logout');
      },
    });
  }

  logout(): void {
    this.authStore.logout();
    this.resolve('logout');
  }

  private resolve(action: SessionAction): void {
    this.visible.set(false);
    for (const waiter of this.waiters) {
      waiter.next(action);
      waiter.complete();
    }
    this.waiters = [];
  }
}
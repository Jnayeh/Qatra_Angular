import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Button } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { SessionExpiredService } from '@/app/core/auth/session-expired.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, Button, Dialog],
  template: `
    <router-outlet />
    <p-dialog
      [visible]="sessionExpired.visible()"
      [modal]="true"
      [closable]="false"
      [draggable]="false"
      [resizable]="false"
      header="Session Expired"
      styleClass="max-w-sm w-full"
    >
      <div class="flex flex-col gap-6">
        <p class="text-sm text-gray-600">Your session has expired. Refresh to keep working, or log out.</p>
        <div class="flex gap-2 justify-end">
          <p-button label="Logout" severity="secondary" [outlined]="true" (onClick)="sessionExpired.logout()" />
          <p-button label="Refresh Session" icon="pi pi-refresh" (onClick)="sessionExpired.refresh()" [loading]="sessionExpired.refreshing()" />
        </div>
      </div>
    </p-dialog>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly sessionExpired = inject(SessionExpiredService);
}
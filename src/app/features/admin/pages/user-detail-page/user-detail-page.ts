import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { forkJoin } from 'rxjs';
import { Button } from 'primeng/button';
import { Tag } from 'primeng/tag';
import { RouterLink } from '@angular/router';
import { ActivatedRoute } from '@angular/router';
import { StatusBadgeComponent } from '@/app/shared/components/status-badge/status-badge';
import { LoadingSpinnerComponent } from '@/app/shared/components/loading-spinner/loading-spinner';
import { AuditLogsTableComponent } from '@/app/shared/components/audit-logs-table/audit-logs-table';
import { PaginatorComponent } from '@/app/shared/components/paginator/paginator';
import type { UserDetail, Role } from '@/app/shared/models/user.model';
import type { AuditLogEntry } from '@/app/shared/models/analytics.model';
import { AdminService } from '@/app/features/admin/admin.service';
import { formatDateTime } from '@/app/shared/utils/date-utils';

const ROLE_SEVERITY: Record<Role, 'danger' | 'warn' | 'info' | 'success'> = {
  SUPER_ADMIN: 'danger',
  CENTER_ADMIN: 'warn',
  CENTER_STAFF: 'info',
  DONOR: 'success',
};

@Component({
  selector: 'app-user-detail-page',
  standalone: true,
  imports: [Button, Tag, RouterLink, StatusBadgeComponent, LoadingSpinnerComponent, AuditLogsTableComponent, PaginatorComponent],
  template: `
    <div class="max-w-3xl mx-auto space-y-6 pb-8">
      @if (isLoading()) {
        <app-loading-spinner />
      } @else if (user(); as u) {
        <div class="flex items-center justify-between">
          <div>
            <h1 class="text-2xl sm:text-3xl font-bold text-gray-900">{{ u.displayName }}</h1>
            <p class="text-sm text-gray-500 mt-1">User details and account information</p>
          </div>
          <app-status-badge [status]="u.status" />
        </div>

        <div class="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <h2 class="text-sm font-semibold text-gray-900 uppercase tracking-wide mb-4">Account</h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-8">
            <div class="space-y-4">
              <div class="flex items-center justify-between py-2 border-b border-gray-50">
                <span class="text-sm text-gray-500">Email</span>
                <span class="text-sm font-medium text-gray-900">{{ u.email }}</span>
              </div>
              <div class="flex items-center justify-between py-2 border-b border-gray-50">
                <span class="text-sm text-gray-500">Phone</span>
                <span class="text-sm font-medium text-gray-900">{{ u.phone || '—' }}</span>
              </div>
              <div class="flex items-center justify-between py-2 border-b border-gray-50">
                <span class="text-sm text-gray-500">Email Verified</span>
                <i class="pi" [class.pi-check-circle]="u.emailVerified" [class.pi-times-circle]="!u.emailVerified" [class.text-green-500]="u.emailVerified" [class.text-gray-400]="!u.emailVerified"></i>
              </div>
            </div>
            <div class="space-y-4">
              <div class="flex items-center justify-between py-2 border-b border-gray-50">
                <span class="text-sm text-gray-500">Created</span>
                <span class="text-sm font-medium text-gray-900">{{ formatDateTime(u.createdAt) }}</span>
              </div>
              <div class="flex items-center justify-between py-2 border-b border-gray-50">
                <span class="text-sm text-gray-500">Last Active</span>
                <span class="text-sm font-medium text-gray-900">{{ u.lastActiveAt ? formatDateTime(u.lastActiveAt) : '—' }}</span>
              </div>
              <div class="flex items-center justify-between py-2 border-b border-gray-50">
                <span class="text-sm text-gray-500">Roles</span>
                <div class="flex flex-wrap justify-end gap-1">
                  @for (role of u.roles; track role) {
                    <p-tag [value]="role" [severity]="roleSeverity(role)" styleClass="text-xs" />
                  }
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <div class="flex items-center gap-2 mb-4">
            <i class="pi pi-history text-gray-500 text-lg"></i>
            <h2 class="text-sm font-semibold text-gray-900 uppercase tracking-wide">Latest Logs</h2>
          </div>
          @if (logs().length === 0) {
            <p class="text-sm text-gray-400">No audit log entries for this user.</p>
          } @else {
            <app-audit-logs-table [logs]="paginatedLogs()" />
            <app-paginator
              [page]="logPage()"
              [totalPages]="logTotalPages()"
              [totalElements]="logs().length"
              [pageSize]="logPageSize"
              [showSizeSelector]="false"
              (goToPage)="onLogPage($event)"
            />
          }
        </div>

        <a pButton label="Back to Users" icon="pi pi-arrow-left" severity="secondary" styleClass="p-button-outlined" routerLink="/admin/users"></a>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserDetailPageComponent implements OnInit {
  private readonly adminService = inject(AdminService);
  private readonly route = inject(ActivatedRoute);
  protected readonly user = signal<UserDetail | null>(null);
  protected readonly logs = signal<AuditLogEntry[]>([]);
  protected readonly isLoading = signal(true);
  protected readonly formatDateTime = formatDateTime;

  protected readonly logPage = signal(0);
  protected readonly logPageSize = 10;

  protected readonly logTotalPages = computed(() => Math.max(1, Math.ceil(this.logs().length / this.logPageSize)));

  protected readonly paginatedLogs = computed(() => {
    const start = this.logPage() * this.logPageSize;
    return this.logs().slice(start, start + this.logPageSize);
  });

  protected onLogPage(page: number): void {
    this.logPage.set(page);
  }

  ngOnInit(): void {
    const id = Number(this.route.snapshot.params['id']);
    if (!id) {
      this.isLoading.set(false);
      return;
    }
    forkJoin({
      user: this.adminService.getUser(id),
      logs: this.adminService.getUserAuditLogs(id),
    }).subscribe({
      next: ({ user, logs }) => {
        this.user.set(user.data);
        this.logs.set(logs.data);
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false),
    });
  }

  protected roleSeverity(role: Role): 'danger' | 'warn' | 'info' | 'success' {
    return ROLE_SEVERITY[role] ?? 'secondary';
  }
}
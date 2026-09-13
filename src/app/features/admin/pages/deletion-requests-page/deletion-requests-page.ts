import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { Button } from 'primeng/button';
import { Tooltip } from 'primeng/tooltip';
import { TableModule } from 'primeng/table';
import { StatusBadgeComponent } from '@/app/shared/components/status-badge/status-badge';
import { LoadingSpinnerComponent } from '@/app/shared/components/loading-spinner/loading-spinner';
import { EmptyStateComponent } from '@/app/shared/components/empty-state/empty-state';
import { PaginatorComponent } from '@/app/shared/components/paginator/paginator';
import { createPaginationState } from '@/app/shared/utils/pagination-utils';
import type { DataDeletionRequest, DeletionStatus } from '@/app/shared/models/config.model';
import { AdminService } from '@/app/features/admin/admin.service';
import { formatDateTime } from '@/app/shared/utils/date-utils';

const STATUS_TABS: { label: string; value: DeletionStatus | null }[] = [
  { label: 'Pending', value: 'IN_PROGRESS' },
  { label: 'Completed', value: 'COMPLETED' },
  { label: 'Canceled', value: 'CANCELED' },
  { label: 'All', value: null },
];

@Component({
  selector: 'app-deletion-requests-page',
  standalone: true,
  imports: [Button, Tooltip, TableModule, StatusBadgeComponent, LoadingSpinnerComponent, EmptyStateComponent, PaginatorComponent],
  template: `
    <div class="space-y-6">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">Deletion Requests</h1>
        <p class="text-sm text-gray-500 mt-1">Review and process GDPR account deletion requests.</p>
      </div>

      <div class="flex items-center gap-2">
        @for (tab of tabs; track tab.value) {
          <button
            type="button"
            class="px-3 py-2 rounded-lg text-sm font-medium transition-colors"
            [class.bg-primary-500]="activeTab() === tab.value"
            [class.text-white]="activeTab() === tab.value"
            [class.bg-gray-100]="activeTab() !== tab.value"
            [class.text-gray-600]="activeTab() !== tab.value"
            [class.hover:bg-gray-200]="activeTab() !== tab.value"
            (click)="switchTab(tab.value)"
          >{{ tab.label }}</button>
        }
      </div>

      <div class="bg-white rounded-xl border border-gray-200 p-5">
        @if (isLoading()) {
          <app-loading-spinner />
        } @else if (requests().length === 0) {
          <app-empty-state
            icon="inbox"
            title="No requests"
            message="There are no deletion requests matching this filter."
          />
        } @else {
          <p-table [value]="requests()" [tableStyle]="{ 'min-width': '60rem' }">
            <ng-template pTemplate="header">
              <tr>
                <th class="text-gray-500">Request ID</th>
                <th class="text-gray-500">User</th>
                <th class="text-gray-500">Status</th>
                <th class="text-gray-500">Requested</th>
                <th class="text-gray-500">Processed</th>
                <th class="text-gray-500">Actions</th>
              </tr>
            </ng-template>
            <ng-template pTemplate="body" let-req>
              <tr class="hover:bg-gray-50 transition-colors">
                <td>
                  <span class="text-gray-900 text-sm">#{{ req.id }}</span>
                </td>
                <td class="text-gray-900 font-medium">User #{{ req.userId }}</td>
                <td><app-status-badge [status]="req.status" /></td>
                <td class="text-gray-900 text-sm whitespace-nowrap">{{ formatDateTime(req.requestedAt) }}</td>
                <td class="text-gray-900 text-sm whitespace-nowrap">
                  @if (req.processedAt) {
                    {{ formatDateTime(req.processedAt) }}
                  } @else {
                    <span class="text-gray-400">—</span>
                  }
                </td>
                <td>
                  <div class="flex items-center gap-1">
                    @if (req.status === 'IN_PROGRESS') {
                      <p-button icon="pi pi-check" [style]="{ 'background': 'transparent', 'border': 'none', 'color': '#16a34a' }" size="small" pTooltip="Approve" tooltipPosition="top" (click)="process(req.id, true)" />
                      <p-button icon="pi pi-times" [style]="{ 'background': 'transparent', 'border': 'none', 'color': '#dc2626' }" size="small" pTooltip="Reject" tooltipPosition="top" (click)="process(req.id, false)" />
                    }
                    @if (req.reason) {
                      <i class="pi pi-info-circle text-gray-400 cursor-pointer ml-1" pTooltip="{{ req.reason }}" tooltipPosition="top"></i>
                    }
                  </div>
                </td>
              </tr>
            </ng-template>
          </p-table>

          <app-paginator
            [page]="pagination.page()"
            [totalPages]="pagination.totalPages()"
            [totalElements]="pagination.totalElements()"
            [pageSize]="pagination.size()"
            (goToPage)="onPage($event)"
            (pageSizeChange)="onPageSizeChange($event)"
          />
        }
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DeletionRequestsPageComponent implements OnInit {
  private readonly adminService = inject(AdminService);
  protected readonly requests = signal<DataDeletionRequest[]>([]);
  protected readonly isLoading = signal(true);
  protected readonly formatDateTime = formatDateTime;

  protected readonly pagination = createPaginationState(10);
  protected readonly activeTab = signal<DeletionStatus | null>('IN_PROGRESS');

  protected readonly tabs = STATUS_TABS;

  ngOnInit(): void {
    this.loadRequests();
  }

  protected loadRequests(): void {
    this.isLoading.set(true);
    const params: Record<string, string | number | boolean | undefined> = {
      page: this.pagination.page() + 1,
      size: this.pagination.size(),
      sortBy: 'requestedAt',
      sortDirection: 'desc',
    };
    const status = this.activeTab();
    if (status) params['status'] = status;

    this.adminService.getDeletionRequests(params).subscribe({
      next: (res) => {
        this.requests.set(res.data);
        if (res.page) {
          this.pagination.setTotalPages(res.page.totalPages);
          this.pagination.setTotalElements(res.page.totalElements);
        }
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false),
    });
  }

  protected switchTab(status: DeletionStatus | null): void {
    this.activeTab.set(status);
    this.pagination.setPage(0);
    this.loadRequests();
  }

  protected onPage(page: number): void {
    this.pagination.setPage(page);
    this.loadRequests();
  }

  protected onPageSizeChange(size: number): void {
    this.pagination.setSize(size);
    this.pagination.setPage(0);
    this.loadRequests();
  }

  protected process(id: number, approved: boolean): void {
    this.adminService.processDeletionRequest(id, approved).subscribe({
      next: () => this.loadRequests(),
    });
  }
}
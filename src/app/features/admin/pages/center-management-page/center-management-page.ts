import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { TableModule } from 'primeng/table';
import { Button } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { Select } from 'primeng/select';
import { Checkbox } from 'primeng/checkbox';
import { Toast } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { CenterService } from '@/app/features/center/center.service';
import { AdminService } from '@/app/features/admin/admin.service';
import { CenterCreatePageComponent } from '@/app/features/center/pages/center-create-page/center-create-page';
import { StatusBadgeComponent } from '@/app/shared/components/status-badge/status-badge';
import { EmptyStateComponent } from '@/app/shared/components/empty-state/empty-state';
import { LoadingSpinnerComponent } from '@/app/shared/components/loading-spinner/loading-spinner';
import { PaginatorComponent } from '@/app/shared/components/paginator/paginator';
import { createPaginationState } from '@/app/shared/utils/pagination-utils';
import type { CenterAdminProfile, CenterSummary, FacilityType } from '@/app/shared/models/center.model';
import type { UserDetail } from '@/app/shared/models/user.model';

const FACILITY_LABELS: Record<FacilityType, string> = {
  HOSPITAL: 'Hospital',
  BLOOD_BANK: 'Blood Bank',
  MOBILE_UNIT: 'Mobile Unit',
  COMMUNITY_CENTER: 'Community Center',
  CLINIC: 'Clinic',
};

@Component({
  selector: 'app-center-management-page',
  standalone: true,
  imports: [
    FormsModule,
    TableModule,
    Button,
    Dialog,
    Select,
    Checkbox,
    Toast,
    StatusBadgeComponent,
    EmptyStateComponent,
    LoadingSpinnerComponent,
    PaginatorComponent,
    CenterCreatePageComponent,
  ],
  providers: [MessageService],
  templateUrl: './center-management-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CenterManagementPageComponent implements OnInit {
  private readonly centerService = inject(CenterService);
  private readonly adminService = inject(AdminService);
  private readonly messageService = inject(MessageService);
  private readonly router = inject(Router);

  protected readonly centers = signal<CenterSummary[]>([]);
  protected readonly isLoading = signal(true);
  protected readonly pagination = createPaginationState(10);
  protected readonly sortField = signal<string>('id');
  protected readonly sortDirection = signal<string>('asc');

  protected readonly showCreateDialog = signal(false);

  protected readonly showDeleteDialog = signal(false);
  protected readonly deleteCenter = signal<CenterSummary | null>(null);
  protected readonly isDeleting = signal(false);

  protected readonly showAdminsDialog = signal(false);
  protected readonly adminsCenterId = signal<number | null>(null);
  protected readonly adminsCenterName = signal('');
  protected readonly centerAdminUsers = signal<UserDetail[]>([]);
  protected readonly assignedAdmins = signal<CenterAdminProfile[]>([]);
  protected readonly selectedUserIds = signal<number[]>([]);
  protected readonly assigning = signal(false);

  ngOnInit(): void {
    this.loadCenters();
  }

  protected loadCenters(): void {
    this.isLoading.set(true);
    this.centerService.getCenters({
      page: this.pagination.page() + 1,
      size: this.pagination.size(),
      sortBy: this.sortField(),
      sortDirection: this.sortDirection(),
    }).subscribe({
      next: (res) => {
        this.centers.set(res.data);
        if (res.page) {
          this.pagination.setTotalPages(res.page.totalPages);
          this.pagination.setTotalElements(res.page.totalElements);
        }
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false),
    });
  }

  protected onSort(field: string): void {
    if (this.sortField() === field) {
      this.sortDirection.update((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      this.sortField.set(field);
      this.sortDirection.set('asc');
    }
    this.loadCenters();
  }

  protected sortIcon(field: string): string {
    if (this.sortField() !== field) return 'pi pi-sort';
    return this.sortDirection() === 'asc' ? 'pi pi-sort-amount-up' : 'pi pi-sort-amount-down';
  }

  protected onPage(page: number): void {
    this.pagination.setPage(page);
    this.loadCenters();
  }

  protected onPageSizeChange(size: number): void {
    this.pagination.setSize(size);
    this.pagination.setPage(0);
    this.loadCenters();
  }

  protected facilityTypeLabel(type: FacilityType): string {
    return FACILITY_LABELS[type] ?? type;
  }

  protected approve(id: number, approved: boolean): void {
    this.centerService.approveCenter(id, approved, approved ? 'APPROVED' : 'REJECTED BY ADMIN').subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: approved ? 'Approved' : 'Rejected',
          detail: `Center has been ${approved ? 'approved' : 'rejected'}.`,
        });
        this.loadCenters();
      },
      error: (err) => {
        this.messageService.add({ severity: 'error', summary: 'Failed', detail: err?.error?.message ?? 'Could not update center.' });
      },
    });
  }

  protected updateStatus(id: number, status: string): void {
    this.centerService.updateCenterStatus(id, status).subscribe({
      next: () => {
        this.messageService.add({ severity: 'success', summary: 'Status updated', detail: `Center status set to ${status}.` });
        this.loadCenters();
      },
      error: (err) => {
        this.messageService.add({ severity: 'error', summary: 'Failed', detail: err?.error?.message ?? 'Could not update status.' });
      },
    });
  }

  protected goToManage(c: CenterSummary): void {
    this.router.navigate(['/admin/centers', c.id, 'manage']);
  }

  protected openCreate(): void {
    this.showCreateDialog.set(true);
  }

  protected onCreated(): void {
    this.showCreateDialog.set(false);
    this.messageService.add({ severity: 'success', summary: 'Created', detail: 'Center created successfully.' });
    this.pagination.setPage(0);
    this.loadCenters();
  }

  protected onCancelCreate(): void {
    this.showCreateDialog.set(false);
  }

  protected openDelete(c: CenterSummary): void {
    this.deleteCenter.set(c);
    this.showDeleteDialog.set(true);
  }

  protected confirmDelete(): void {
    const c = this.deleteCenter();
    if (!c) return;
    this.isDeleting.set(true);
    this.centerService.deleteCenter(c.id).subscribe({
      next: () => {
        this.isDeleting.set(false);
        this.showDeleteDialog.set(false);
        this.messageService.add({ severity: 'success', summary: 'Deleted', detail: `"${c.name}" has been deleted.` });
        this.loadCenters();
      },
      error: (err) => {
        this.isDeleting.set(false);
        this.messageService.add({ severity: 'error', summary: 'Failed', detail: err?.error?.message ?? 'Could not delete the center.' });
      },
    });
  }

  protected openAdmins(c: CenterSummary): void {
    this.adminsCenterId.set(c.id);
    this.adminsCenterName.set(c.name);
    this.selectedUserIds.set([]);
    this.showAdminsDialog.set(true);
    if (this.centerAdminUsers().length === 0) {
      this.adminService.getUsers({ size: 200, sortBy: 'firstName' }).subscribe((res) => {
        this.centerAdminUsers.set(res.data.filter((u) => u.roles.includes('CENTER_ADMIN')));
      });
    }
    this.loadAssignedAdmins(c.id);
  }

  protected readonly adminUserOptions = computed(() =>
    this.centerAdminUsers()
      .filter((u) => !this.assignedAdmins().some((a) => a.userId === u.id))
      .map((u) => ({ label: this.userDisplayName(u.id), value: u.id })),
  );

  private loadAssignedAdmins(centerId: number): void {
    this.centerService.getAdmins(centerId).subscribe((res) => this.assignedAdmins.set(res.data));
  }

  protected userDisplayName(userId: number): string {
    const u = this.centerAdminUsers().find((x) => x.id === userId);
    if (!u) return '#' + userId;
    const name = `${u.firstName} ${u.familyName}`.trim();
    return name ? `${name} (${u.email})` : u.email;
  }

  protected toggleUser(userId: number, checked: boolean): void {
    this.selectedUserIds.update((ids) =>
      checked ? [...ids, userId] : ids.filter((id) => id !== userId),
    );
  }

  protected assignSelectedUsers(): void {
    const centerId = this.adminsCenterId();
    const userIds = this.selectedUserIds();
    if (!centerId || userIds.length === 0) return;
    this.assigning.set(true);
    let completed = 0;
    let failed = 0;
    for (const userId of userIds) {
      this.centerService.assignAdmin(centerId, userId).subscribe({
        next: (res) => {
          this.assignedAdmins.update((list) => [...list, res.data]);
          completed++;
          if (completed + failed === userIds.length) {
            this.assigning.set(false);
            this.selectedUserIds.set([]);
            if (failed > 0) {
              this.messageService.add({ severity: 'warn', summary: 'Partial', detail: `${completed} assigned, ${failed} failed.` });
            } else {
              this.messageService.add({ severity: 'success', summary: 'Assigned', detail: `${completed} admin(s) assigned.` });
            }
          }
        },
        error: () => {
          failed++;
          if (completed + failed === userIds.length) {
            this.assigning.set(false);
            this.selectedUserIds.set([]);
            if (completed > 0) {
              this.messageService.add({ severity: 'warn', summary: 'Partial', detail: `${completed} assigned, ${failed} failed.` });
            } else {
              this.messageService.add({ severity: 'error', summary: 'Failed', detail: 'Could not assign admins.' });
            }
          }
        },
      });
    }
  }

  protected removeAdmin(admin: CenterAdminProfile): void {
    const centerId = this.adminsCenterId();
    if (!centerId) return;
    this.centerService.removeAdmin(centerId, admin.userId).subscribe({
      next: () => {
        this.assignedAdmins.update((list) => list.filter((a) => a.id !== admin.id));
        this.messageService.add({ severity: 'success', summary: 'Removed', detail: 'Center admin removed.' });
      },
      error: (err) => {
        this.messageService.add({ severity: 'error', summary: 'Failed', detail: err?.error?.message ?? 'Could not remove admin.' });
      },
    });
  }
}
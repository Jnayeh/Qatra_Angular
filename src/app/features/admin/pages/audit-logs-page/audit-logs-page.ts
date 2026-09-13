import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Button } from 'primeng/button';
import { Select } from 'primeng/select';
import { DatePicker } from 'primeng/datepicker';
import type { Temporal as TemporalType } from '@js-temporal/polyfill';
import type { AuditLogEntry } from '@/app/shared/models/analytics.model';
import { AdminService } from '@/app/features/admin/admin.service';
import { LoadingSpinnerComponent } from '@/app/shared/components/loading-spinner/loading-spinner';
import { EmptyStateComponent } from '@/app/shared/components/empty-state/empty-state';
import { AuditLogsTableComponent } from '@/app/shared/components/audit-logs-table/audit-logs-table';
import { PaginatorComponent } from '@/app/shared/components/paginator/paginator';
import { createPaginationState } from '@/app/shared/utils/pagination-utils';
import { instantFromJs } from '@/app/shared/utils/date-utils';

const AUDIT_ACTIONS = [
  { value: null, label: 'All Actions' },
  { value: 'APPOINTMENT_BOOKED', label: 'Appointment Booked' },
  { value: 'APPOINTMENT_CHECKED_IN', label: 'Appointment Checked In' },
  { value: 'APPOINTMENT_SCREENING_STARTED', label: 'Appointment Screening Started' },
  { value: 'APPOINTMENT_COMPLETED', label: 'Appointment Completed' },
  { value: 'APPOINTMENT_CANCELLED', label: 'Appointment Cancelled' },
  { value: 'APPOINTMENT_NO_SHOW', label: 'Appointment No-Show' },
  { value: 'APPOINTMENT_RESCHEDULED', label: 'Appointment Rescheduled' },
  { value: 'SCREENING_SAVED', label: 'Screening Saved' },
  { value: 'EMERGENCY_CREATED', label: 'Emergency Created' },
  { value: 'EMERGENCY_UPDATED', label: 'Emergency Updated' },
  { value: 'EMERGENCY_FULFILLED', label: 'Emergency Fulfilled' },
  { value: 'EMERGENCY_CANCELLED', label: 'Emergency Cancelled' },
  { value: 'EMERGENCY_ESCALATED', label: 'Emergency Escalated' },
  { value: 'EMERGENCY_RESOLVED', label: 'Emergency Resolved' },
  { value: 'EMERGENCY_EXPIRED', label: 'Emergency Expired' },
  { value: 'RESPONSE_ACCEPTED', label: 'Response Accepted' },
  { value: 'RESPONSE_DECLINED', label: 'Response Declined' },
  { value: 'DONOR_PROFILE_UPDATED', label: 'Donor Profile Updated' },
  { value: 'DONOR_BLOOD_TYPE_VERIFIED', label: 'Donor Blood Type Verified' },
  { value: 'DONOR_LOCATION_UPDATED', label: 'Donor Location Updated' },
  { value: 'DONOR_AVAILABILITY_UPDATED', label: 'Donor Availability Updated' },
  { value: 'DONOR_NOTIFICATION_PREFS_UPDATED', label: 'Donor Notification Prefs Updated' },
  { value: 'DONOR_RESTRICTION_UPDATED', label: 'Donor Restriction Updated' },
  { value: 'DONOR_FLAG_UPDATED', label: 'Donor Flag Updated' },
  { value: 'DONOR_DELETION_REQUESTED', label: 'Donor Deletion Requested' },
  { value: 'DONOR_REACTIVATED', label: 'Donor Reactivated' },
  { value: 'DONOR_PROFILE_ACTIVATED', label: 'Donor Profile Activated' },
  { value: 'CENTER_CREATED', label: 'Center Created' },
  { value: 'CENTER_UPDATED', label: 'Center Updated' },
  { value: 'CENTER_STATUS_UPDATED', label: 'Center Status Updated' },
  { value: 'CENTER_APPROVED', label: 'Center Approved' },
  { value: 'CENTER_DELETED', label: 'Center Deleted' },
  { value: 'STAFF_ADDED', label: 'Staff Added' },
  { value: 'STAFF_REMOVED', label: 'Staff Removed' },
  { value: 'SLOT_BLOCKED', label: 'Slot Blocked' },
  { value: 'CLOSURE_ADDED', label: 'Closure Added' },
  { value: 'USER_CREATED', label: 'User Created' },
  { value: 'USER_UPDATED', label: 'User Updated' },
  { value: 'USER_DELETED', label: 'User Deleted' },
  { value: 'USER_STATUS_CHANGED', label: 'User Status Changed' },
  { value: 'USER_PASSWORD_CHANGED', label: 'User Password Changed' },
  { value: 'USER_EMAIL_VERIFIED', label: 'User Email Verified' },
  { value: 'USER_DELETION_REQUESTED', label: 'User Deletion Requested' },
  { value: 'ROLE_ASSIGNED', label: 'Role Assigned' },
  { value: 'ROLE_REVOKED', label: 'Role Revoked' },
  { value: 'HEALTH_QUESTIONNAIRE_UPDATED', label: 'Health Questionnaire Updated' },
  { value: 'GDPR_DELETION_REQUESTED', label: 'GDPR Deletion Requested' },
  { value: 'GDPR_DELETION_COMPLETED', label: 'GDPR Deletion Completed' },
  { value: 'GDPR_DELETION_CANCELLED', label: 'GDPR Deletion Cancelled' },
  { value: 'GDPR_ANONYMIZATION_COMPLETED', label: 'GDPR Anonymization Completed' },
];

@Component({
  selector: 'app-audit-logs-page',
  standalone: true,
  imports: [FormsModule, Button, Select, DatePicker, LoadingSpinnerComponent, EmptyStateComponent, AuditLogsTableComponent, PaginatorComponent],
  templateUrl: './audit-logs-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuditLogsPageComponent implements OnInit {
  private readonly adminService = inject(AdminService);
  protected readonly logs = signal<AuditLogEntry[]>([]);
  protected readonly isLoading = signal(true);
  protected readonly actionOptions = AUDIT_ACTIONS;

  protected readonly pagination = createPaginationState(10);

  protected selectedAction: string | null = null;
  protected readonly dateFromJs = signal<Date | null>(null);
  protected readonly dateToJs = signal<Date | null>(null);
  protected readonly dateFrom = computed(() => (this.dateFromJs() ? instantFromJs(this.dateFromJs()!) : null));
  protected readonly dateTo = computed(() => (this.dateToJs() ? instantFromJs(this.dateToJs()!) : null));

  ngOnInit(): void {
    this.loadLogs();
  }

  protected loadLogs(): void {
    this.isLoading.set(true);
    const params: Record<string, string | number | boolean | undefined> = {
      page: this.pagination.page(),
      size: this.pagination.size(),
    };

    if (this.selectedAction) {
      params['action'] = this.selectedAction;
    }
    const from = this.dateFrom();
    if (from) {
      params['fromDate'] = from.toString();
    }
    const to = this.dateTo();
    if (to) {
      params['toDate'] = to.toString();
    }

    this.adminService.getAuditLogs(params).subscribe({
      next: (res) => {
        const sorted = [...res.data].sort(
          (a, b) => Temporal.Instant.compare(Temporal.Instant.from(b.timestamp), Temporal.Instant.from(a.timestamp)),
        );
        this.logs.set(sorted);
        if (res.page) {
          this.pagination.setTotalPages(res.page.totalPages);
          this.pagination.setTotalElements(res.page.totalElements);
        }
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false),
    });
  }

  protected onActionChange(): void {
    this.pagination.setPage(0);
    this.loadLogs();
  }

  protected applyFilters(): void {
    this.pagination.setPage(0);
    this.loadLogs();
  }

  protected clearFilters(): void {
    this.selectedAction = null;
    this.dateFromJs.set(null);
    this.dateToJs.set(null);
    this.pagination.setPage(0);
    this.loadLogs();
  }

  protected onPage(page: number): void {
    this.pagination.setPage(page);
    this.loadLogs();
  }
}

import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { Tabs, TabList, Tab, TabPanel } from 'primeng/tabs';
import { Dialog } from 'primeng/dialog';
import { Button } from 'primeng/button';
import { Router, RouterLink } from '@angular/router';
import { AppointmentStore } from '@/app/features/appointment/appointment.store';
import { DonorStore } from '@/app/features/donor/donor.store';
import { AppointmentCardComponent } from '@/app/shared/components/appointment-card/appointment-card';
import { QrCodeComponent } from '@/app/shared/components/qr-code/qr-code';
import { EmptyStateComponent } from '@/app/shared/components/empty-state/empty-state';
import { LoadingSpinnerComponent } from '@/app/shared/components/loading-spinner/loading-spinner';
import { PaginatorComponent } from '@/app/shared/components/paginator/paginator';
import type { Appointment, AppointmentStatus } from '@/app/shared/models/appointment.model';
import { createPaginationState } from '@/app/shared/utils/pagination-utils';

@Component({
  selector: 'app-donor-appointments-page',
  standalone: true,
  imports: [
    Tabs,
    TabList,
    Tab,
    TabPanel,
    Dialog,
    Button,
    RouterLink,
    AppointmentCardComponent,
    QrCodeComponent,
    EmptyStateComponent,
    LoadingSpinnerComponent,
    PaginatorComponent,
  ],
  templateUrl: './donor-appointments-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DonorAppointmentsPageComponent {
  protected readonly store = inject(AppointmentStore);
  private readonly donorStore = inject(DonorStore);
  private readonly router = inject(Router);

  protected readonly bookPath = () => this.router.url.startsWith('/donor') ? '/donor/book' : '/center-management/dashboard';

  protected readonly qrDialogVisible = signal(false);
  protected readonly qrCode = signal('');
  protected readonly cancelTarget = signal<Appointment | null>(null);

  protected readonly pagination = createPaginationState(10);

  protected readonly tabs = [
    {
      key: 'all',
      label: 'All',
      status: null,
      emptyIcon: 'calendar',
      emptyTitle: 'No appointments',
      emptyMessage: 'When you book a donation, it will appear here.',
    },
    {
      key: 'scheduled',
      label: 'Scheduled',
      status: 'SCHEDULED' as AppointmentStatus,
      emptyIcon: 'calendar',
      emptyTitle: 'No scheduled appointments',
      emptyMessage: 'Upcoming scheduled donations will appear here.',
    },
    {
      key: 'checked-in',
      label: 'Checked In',
      status: 'CHECKED_IN' as AppointmentStatus,
      emptyIcon: 'check-circle',
      emptyTitle: 'No checked-in appointments',
      emptyMessage: 'Appointments you checked into will appear here.',
    },
    {
      key: 'in-screening',
      label: 'In Screening',
      status: 'IN_SCREENING' as AppointmentStatus,
      emptyIcon: 'heartbeat',
      emptyTitle: 'No appointments in screening',
      emptyMessage: 'Appointments undergoing screening will appear here.',
    },
    {
      key: 'completed',
      label: 'Completed',
      status: 'COMPLETED' as AppointmentStatus,
      emptyIcon: 'verified',
      emptyTitle: 'No completed appointments',
      emptyMessage: 'Your completed donations will appear here.',
    },
    {
      key: 'cancelled',
      label: 'Cancelled',
      status: 'CANCELLED' as AppointmentStatus,
      emptyIcon: 'times-circle',
      emptyTitle: 'No cancelled appointments',
      emptyMessage: 'Cancelled appointments will appear here.',
    },
    {
      key: 'no-show',
      label: 'No Show',
      status: 'NO_SHOW' as AppointmentStatus,
      emptyIcon: 'user-minus',
      emptyTitle: 'No no-show appointments',
      emptyMessage: 'Appointments marked as no-show will appear here.',
    },
    {
      key: 'rescheduled',
      label: 'Rescheduled',
      status: 'RESCHEDULED' as AppointmentStatus,
      emptyIcon: 'refresh',
      emptyTitle: 'No rescheduled appointments',
      emptyMessage: 'Rescheduled appointments will appear here.',
    },
  ];
  protected readonly activeTab = signal('all');

  private readonly loadAppointmentsWhenReady = effect(() => {
    this.store.setLoading();
    const isLoading = this.donorStore.isLoading();
    const loadedOnce = this.donorStore.loadedOnce();

    if (loadedOnce) {
      this.loadAppointments();
    } else if (!isLoading) {
      this.donorStore.loadProfile();
    }
  });

  protected loadAppointments(): void {
    const tab = this.tabs.find((t) => t.key === this.activeTab()) ?? this.tabs[0];
    this.store.loadMyAppointments({
      page: this.pagination.page(),
      size: this.pagination.size(),
      status: tab.status,
    });
  }

  protected onTabChange(key: string | number | undefined): void {
    const value = String(key ?? this.tabs[0].key);
    if (value === this.activeTab()) return;
    this.activeTab.set(value);
    this.pagination.setPage(0);
    this.loadAppointments();
  }

  protected onPage(page: number): void {
    this.pagination.setPage(page);
    this.loadAppointments();
  }

  protected onPageSizeChange(size: number): void {
    this.pagination.setSize(size);
    this.pagination.setPage(0);
    this.loadAppointments();
  }

  protected showQr(appointment: Appointment): void {
    this.qrCode.set(appointment.qrCode);
    this.qrDialogVisible.set(true);
  }

  protected requestCancel(appointment: Appointment): void {
    this.cancelTarget.set(appointment);
  }

  protected confirmCancel(): void {
    const target = this.cancelTarget();
    if (!target) return;
    this.store.cancelAppointment(target.id);
    this.cancelTarget.set(null);
  }

  protected bookAppointment(): void {
    this.router.navigate([this.router.url.startsWith('/donor') ? '/donor/book' : '/center-management/dashboard']);
  }

  protected rescheduleAppointment(appointment: Appointment): void {
    this.router.navigate([this.router.url.startsWith('/donor') ? `/donor/${appointment.id}/reschedule` : `/center-management/appointments/${appointment.id}/reschedule`]);
  }
}

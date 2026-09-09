import { ChangeDetectionStrategy, Component, computed, effect, inject, OnInit, signal } from '@angular/core';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { Button } from 'primeng/button';
import { DatePicker } from 'primeng/datepicker';
import { Dialog } from 'primeng/dialog';
import { InputText } from 'primeng/inputtext';
import { Tooltip } from 'primeng/tooltip';
import { Router } from '@angular/router';
import { AppointmentService } from '@/app/features/appointment/appointment.service';
import { CenterStore } from '@/app/features/center/center.store';
import { CenterDetailPageComponent } from '@/app/features/center/pages/center-detail-page/center-detail-page';
import type { CenterDetail } from '@/app/shared/models/center.model';
import { DonorStore } from '@/app/features/donor/donor.store';
import { LoadingSpinnerComponent } from '@/app/shared/components/loading-spinner/loading-spinner';
import { EmptyStateComponent } from '@/app/shared/components/empty-state/empty-state';
import type { CenterSummary } from '@/app/shared/models/center.model';
import type { Slot } from '@/app/shared/models/center.model';
import type { Temporal as TemporalType } from '@js-temporal/polyfill';
import {
  formatDate,
  formatTime,
  jsDateFromPlainDate,
  plainDateFromJs,
  todayUTC,
} from '@/app/shared/utils/date-utils';

@Component({
  selector: 'app-appointment-booking-page',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    Button,
    DatePicker,
    Dialog,
    InputText,
    Tooltip,
    LoadingSpinnerComponent,
    EmptyStateComponent,
    CenterDetailPageComponent,
  ],
  templateUrl: './appointment-booking-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppointmentBookingPageComponent implements OnInit {
  protected readonly centerStore = inject(CenterStore);
  private readonly appointmentService = inject(AppointmentService);
  private readonly router = inject(Router);
  private readonly donorStore = inject(DonorStore);

  protected readonly step = signal(1);
  protected readonly searchControl = new FormControl('');
  protected readonly centersPage = signal(0);
  protected readonly selectedCenter = signal<CenterSummary | null>(null);
  protected readonly selectedDate = signal<TemporalType.PlainDate | null>(null);
  protected readonly selectedSlot = signal<Slot | null>(null);
  protected readonly showQrDialog = signal(false);
  protected readonly showDetailDialog = signal(false);
  protected readonly isBooking = signal(false);
  protected readonly bookingError = signal('');
  protected readonly lastQrCode = signal('');

  protected readonly formatDate = formatDate;
  protected readonly formatTime = formatTime;

  protected readonly steps = ['Center', 'Date & Time', 'Confirm'];
  protected readonly minDate = jsDateFromPlainDate(todayUTC());

  protected readonly dayKeys = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;

  private readonly disabledDateList = signal<TemporalType.PlainDate[]>([]);
  protected readonly disabledDates = computed(() => this.disabledDateList().map(jsDateFromPlainDate));

  constructor() {
    effect(() => {
      this.disabledDateList.set(this.buildDisabledDates(this.centerDetail()));
    });
  }

  private buildDisabledDates(detail: CenterDetail | null): TemporalType.PlainDate[] {
    if (!detail) return [];
    const hours = detail.operatingHours;
    const closed: TemporalType.PlainDate[] = [];
    const start = todayUTC();
    const end = start.add({ days: 180 });
    for (let d = start; Temporal.PlainDate.compare(d, end) <= 0; d = d.add({ days: 1 })) {
      const dayKey = this.dayKeys[d.dayOfWeek % 7];
      if (!hours[dayKey]) {
        closed.push(d);
      }
    }
    return closed;
  }

  ngOnInit(): void {
    this.loadCentersPage(0);
  }

  protected loadCentersPage(page: number): void {
    this.centersPage.set(page);
    const params: Record<string, string | number | boolean | undefined> = { page, size: 8, status: 'ACTIVE' };
    const search = this.searchControl.value?.trim();
    if (search) params['search'] = search;
    this.centerStore.loadCenters(params);
  }

  protected goToPage(page: number): void {
    if (page < 0 || page >= this.centerStore.totalPages()) return;
    this.loadCentersPage(page);
  }

  protected searchCenters(): void {
    this.loadCentersPage(0);
  }

  protected selectCenter(center: CenterSummary): void {
    this.selectedCenter.set(center);
    this.selectedDate.set(null);
    this.selectedSlot.set(null);
    this.centerStore.loadCenter(center.id);
    this.step.set(2);
  }

  protected openCenterDetail(center: CenterSummary): void {
    this.centerStore.loadCenter(center.id);
    this.showDetailDialog.set(true);
  }

  private centerDetail() {
    const center = this.selectedCenter();
    return center ? this.centerStore.selectedCenter()?.id === center.id ? this.centerStore.selectedCenter() : null : null;
  }

  protected onDateChange(date: Date | null): void {
    this.selectedDate.set(date ? plainDateFromJs(date) : null);
    this.selectedSlot.set(null);
    const center = this.selectedCenter();
    if (date && center) {
      this.centerStore.loadSlots({ centerId: center.id, params: { date: plainDateFromJs(date).toString() } });
    }
  }

  protected availableSlots(): Slot[] {
    const detail = this.centerDetail();
    const closures = detail?.operatingHours.closedWindows ?? [];
    const dateIso = this.selectedDate() ? this.selectedDate()!.toString() : null;
    return this.centerStore.slots().filter((s) => {
      if (s.isBlocked || s.bookedCount >= s.maxBookings) return false;
      for (const w of closures) {
        if (w.date !== dateIso) continue;
        if (w.allDay) return false;
        if (timeOverlaps(s.startTime, s.endTime, w.startTime, w.endTime)) return false;
      }
      return true;
    });
  }

  protected selectSlot(slot: Slot): void {
    if (slot.isBlocked || slot.bookedCount >= slot.maxBookings) return;
    this.selectedSlot.set(slot);
    this.step.set(3);
  }

  protected goToStep(target: number): void {
    if (target < this.step()) this.step.set(target);
  }

  protected confirmBooking(): void {
    const center = this.selectedCenter();
    const slot = this.selectedSlot();
    if (!center || !slot) return;

    this.isBooking.set(true);
    this.bookingError.set('');
    this.appointmentService.create({
      type: 'REGULAR',
      donorId: this.donorStore.profile()!.id,
      slotId: slot.id,
    }).subscribe({
      next: (res) => {
        this.isBooking.set(false);
        this.lastQrCode.set(res.data.qrCode);
        this.showQrDialog.set(true);
      },
      error: (err: { friendlyMessage?: string }) => {
        this.isBooking.set(false);
        this.bookingError.set(err.friendlyMessage ?? 'Failed to book appointment');
      },
    });
  }

  protected closeQrDialog(): void {
    this.showQrDialog.set(false);
    this.router.navigate([this.router.url.startsWith('/donor') ? '/donor/my-appointments' : '/center-management/appointments/queue']);
  }
}

function timeOverlaps(slotStart: string, slotEnd: string, closureStart: string | null, closureEnd: string | null): boolean {
  if (!closureStart || !closureEnd) return false;
  return slotStart < closureEnd && slotEnd > closureStart;
}

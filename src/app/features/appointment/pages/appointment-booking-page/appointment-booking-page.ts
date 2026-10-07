import { ChangeDetectionStrategy, Component, computed, effect, inject, OnInit, signal } from '@angular/core';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { Button } from 'primeng/button';
import { DatePicker } from 'primeng/datepicker';
import { Dialog } from 'primeng/dialog';
import { InputText } from 'primeng/inputtext';
import { Tooltip } from 'primeng/tooltip';
import { ActivatedRoute, Router } from '@angular/router';
import { AppointmentService } from '@/app/features/appointment/appointment.service';
import { CenterStore } from '@/app/features/center/center.store';
import { CenterDetailPageComponent } from '@/app/features/center/pages/center-detail-page/center-detail-page';
import type { CenterDetail } from '@/app/shared/models/center.model';
import { DonorStore } from '@/app/features/donor/donor.store';
import { LoadingSpinnerComponent } from '@/app/shared/components/loading-spinner/loading-spinner';
import { EmptyStateComponent } from '@/app/shared/components/empty-state/empty-state';
import { PaginatorComponent } from '@/app/shared/components/paginator/paginator';
import { QrCodeComponent } from '@/app/shared/components/qr-code/qr-code';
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
    PaginatorComponent,
    QrCodeComponent,
  ],
  templateUrl: './appointment-booking-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppointmentBookingPageComponent implements OnInit {
  protected readonly centerStore = inject(CenterStore);
  private readonly appointmentService = inject(AppointmentService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly donorStore = inject(DonorStore);

  protected readonly step = signal(1);
  protected readonly lockedCenterId = signal(0);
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
  protected readonly slotsLoading = signal(false);

  private readonly pendingRestore = signal<{ centerId: number; date: TemporalType.PlainDate | null; slotId: number | null } | null>(null);
  private readonly restoreSlotId = signal<number | null>(null);

  protected readonly formatDate = formatDate;
  protected readonly formatTime = formatTime;

  protected readonly steps = ['Center', 'Date & Time', 'Confirm'];
  protected readonly minDate = jsDateFromPlainDate(todayUTC());

  protected readonly selectedDateJs = computed(() =>
    this.selectedDate() ? jsDateFromPlainDate(this.selectedDate()!) : null,
  );

  protected readonly dayKeys = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;

  private readonly disabledDateList = signal<TemporalType.PlainDate[]>([]);
  protected readonly disabledDates = computed(() => this.disabledDateList().map(jsDateFromPlainDate));

  constructor() {
    effect(() => {
      this.disabledDateList.set(this.buildDisabledDates(this.centerDetail()));
    });

    effect(() => {
      if (this.slotsLoading() && !this.centerStore.isLoading()) {
        this.slotsLoading.set(false);
      }
    });

    effect(() => {
      this.selectedCenter();
      this.selectedDate();
      this.selectedSlot();
      this.step();
      if (this.pendingRestore()) return;
      this.syncQueryParams();
    });

    effect(() => {
      const pending = this.pendingRestore();
      const detail = this.centerStore.selectedCenter();
      if (!pending || !detail || detail.id !== pending.centerId) return;

      this.pendingRestore.set(null);
      this.selectedCenter.set({
        id: detail.id,
        name: detail.name,
        latitude: detail.latitude,
        longitude: detail.longitude,
        city: detail.city,
        country: detail.country,
        operatingHours: detail.operatingHours,
        facilityType: detail.facilityType,
        status: detail.status,
      });
      this.selectedDate.set(pending.date);
      this.selectedSlot.set(null);

      if (pending.date) {
        this.centerStore.loadSlots({ centerId: detail.id, params: { date: pending.date.toString() } });
        if (pending.slotId) this.restoreSlotId.set(pending.slotId);
      }
      this.syncQueryParams();
    });

    effect(() => {
      const slotId = this.restoreSlotId();
      if (slotId === null) return;
      const match = this.centerStore.slots().find((s) => s.id === slotId);
      if (match) {
        this.selectedSlot.set(match);
        this.step.set(3);
      } else {
        this.selectedSlot.set(null);
        if (this.step() === 3) this.step.set(2);
      }
      this.restoreSlotId.set(null);
      this.syncQueryParams();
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
    const params = this.route.snapshot.queryParamMap;

    let date: TemporalType.PlainDate | null = null;
    const dateParam = params.get('date');
    if (dateParam) {
      try {
        date = Temporal.PlainDate.from(dateParam);
      } catch {
        date = null;
      }
    }
    const slotParam = Number(params.get('slot'));
    const slotId = date && Number.isInteger(slotParam) && slotParam > 0 ? slotParam : null;

    const centerId = Number(params.get('center'));
    const isFixedCenter = params.get('fixedCenter') === 'true' && Number.isInteger(centerId) && centerId > 0;

    if (isFixedCenter) {
      this.lockedCenterId.set(centerId);
      this.step.set(date ? (slotId ? 3 : 2) : 2);
      this.pendingRestore.set({ centerId, date, slotId });
      this.centerStore.loadCenter(centerId);
      return;
    }

    const search = params.get('search');
    if (search) this.searchControl.setValue(search);

    let page = 0;
    const pageParam = params.get('page');
    if (pageParam && /^\d+$/.test(pageParam)) page = parseInt(pageParam, 10);
    this.centersPage.set(page);

    if (Number.isInteger(centerId) && centerId > 0) {
      if (date) {
        this.step.set(slotId ? 3 : 2);
      } else {
        this.step.set(2);
      }

      this.pendingRestore.set({ centerId, date, slotId });
      this.centerStore.loadCenter(centerId);
    }

    this.loadCentersPage(page);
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
      this.slotsLoading.set(true);
      this.centerStore.loadSlots({ centerId: center.id, params: { date: plainDateFromJs(date).toString() } });
    }
  }

  protected availableSlots(): Slot[] {
    const detail = this.centerDetail();
    const closures = detail?.operatingHours.closedWindows ?? [];
    const date = this.selectedDate();
    const dateIso = date ? date.toString() : null;
    const isToday = date != null && Temporal.PlainDate.compare(date, todayUTC()) === 0;
    const nowHHMM = isToday ? Temporal.Now.plainTimeISO().toString().slice(0, 5) : null;
    return this.centerStore.slots().filter((s) => {
      if (s.isBlocked || s.bookedCount >= s.maxBookings) return false;
      if (isToday && nowHHMM && s.startTime < nowHHMM) return false;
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
    if (this.lockedCenterId() && target <= 1) {
      const center = this.selectedCenter();
      if (center) {
        this.router.navigate([
          this.router.url.startsWith('/center-management') ? `/center-management/${center.id}` : `/donor/centers/${center.id}`,
        ]);
      }
      return;
    }
    if (target < this.step()) {
      this.step.set(target);
    }
  }

  protected goForward(target: number): void {
    this.step.set(target);
  }

  private syncQueryParams(): void {
    if (this.pendingRestore()) return;
    const center = this.selectedCenter();
    const date = this.selectedDate();
    const slot = this.selectedSlot();
    this.router.navigate([], {
      queryParams: {
        center: center ? String(center.id) : null,
        date: date ? date.toString() : null,
        slot: slot ? String(slot.id) : null,
        step: String(this.step()),
        search: this.searchControl.value?.trim() || null,
        page: this.centersPage() > 0 ? String(this.centersPage()) : null,
      },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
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

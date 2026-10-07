import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { forkJoin, of } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';
import { Button } from 'primeng/button';
import { AppointmentService } from '@/app/features/appointment/appointment.service';
import { DonorService } from '@/app/features/donor/donor.service';
import { CenterService } from '@/app/features/center/center.service';
import { ApiService } from '@/app/core/http/api.service';
import { LoadingSpinnerComponent } from '@/app/shared/components/loading-spinner/loading-spinner';
import { StatusBadgeComponent } from '@/app/shared/components/status-badge/status-badge';
import { BLOOD_TYPE_NAMES } from '@/app/shared/utils/blood-type-utils';
import type { Appointment } from '@/app/shared/models/appointment.model';
import type { BloodType, DonorDetail } from '@/app/shared/models/donor.model';
import type { CenterDetail, Slot } from '@/app/shared/models/center.model';
import type { User } from '@/app/shared/models/user.model';

@Component({
  selector: 'app-scan-details-page',
  standalone: true,
  imports: [Button, RouterLink, DatePipe, LoadingSpinnerComponent, StatusBadgeComponent],
  templateUrl: './scan-details-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScanDetailsPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly appointmentService = inject(AppointmentService);
  private readonly donorService = inject(DonorService);
  private readonly centerService = inject(CenterService);
  private readonly api = inject(ApiService);

  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly checkingIn = signal(false);

  protected readonly appointment = signal<Appointment | null>(null);
  protected readonly donor = signal<DonorDetail | null>(null);
  protected readonly user = signal<User | null>(null);
  protected readonly center = signal<CenterDetail | null>(null);
  protected readonly slot = signal<Slot | null>(null);

  protected readonly donorName = computed(() => {
    const user = this.user();
    const donor = this.donor();
    if (user?.displayName) return user.displayName;
    if (user?.email) return user.email;
    return donor ? `Donor #${donor.id}` : '—';
  });

  protected readonly bloodTypes = BLOOD_TYPE_NAMES;

  ngOnInit(): void {
    this.load(Number(this.route.snapshot.params['id']));
  }

  protected bloodTypeLabel(type: string | null | undefined): string {
    return type ? (BLOOD_TYPE_NAMES[type as BloodType] ?? type) : '—';
  }

  protected label(value: string | null | undefined): string {
    return value ? value.replaceAll('_', ' ') : '—';
  }

  protected checkIn(): void {
    const id = this.appointment()?.id;
    if (!id || this.checkingIn()) return;
    this.checkingIn.set(true);
    this.error.set('');
    this.appointmentService.checkIn(id).subscribe({
      next: (res) => {
        this.appointment.set(res.data);
        this.checkingIn.set(false);
      },
      error: (err: any) => {
        this.error.set(err.friendlyMessage ?? 'Check-in failed');
        this.checkingIn.set(false);
      },
    });
  }

  private load(id: number): void {
    if (!id || Number.isNaN(id)) {
      this.error.set('Invalid appointment id');
      this.loading.set(false);
      return;
    }

    this.error.set('');
    this.loading.set(true);

    this.appointmentService.getDetail(id).pipe(
      switchMap((res) => {
        const appt = res.data;
        this.appointment.set(appt);
        return forkJoin({
          donor: this.donorService.getDonorById(appt.donorId).pipe(map((r) => r.data), catchError(() => of(null))),
          center: this.centerService.getCenter(appt.centerId).pipe(map((r) => r.data), catchError(() => of(null))),
          slots: this.centerService.getSlots(appt.centerId).pipe(map((r) => r.data), catchError(() => of([] as Slot[]))),
        }).pipe(
          switchMap(({ donor, center, slots }) => {
            this.donor.set(donor);
            this.center.set(center);
            this.slot.set(slots.find((s) => s.id === appt.slotId) ?? null);
            if (!donor) return of(null);
            return this.api.get<User>(`/api/v1/admin/users/${donor.userId}`).pipe(
              map((r) => r.data),
              catchError(() => of(null)),
            );
          }),
        );
      }),
    ).subscribe({
      next: (user) => {
        this.user.set(user);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Failed to load appointment details');
        this.loading.set(false);
      },
    });
  }
}

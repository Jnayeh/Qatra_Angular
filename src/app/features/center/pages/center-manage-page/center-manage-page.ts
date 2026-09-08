import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators, ValidatorFn } from '@angular/forms';
import { Button } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { Divider } from 'primeng/divider';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';
import { ToggleSwitch } from 'primeng/toggleswitch';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { LoadingSpinnerComponent } from '@/app/shared/components/loading-spinner/loading-spinner';
import { StatusBadgeComponent } from '@/app/shared/components/status-badge/status-badge';
import { LocationPickerComponent } from '@/app/shared/components/location-picker/location-picker';
import { CenterStore } from '@/app/features/center/center.store';
import { CenterService } from '@/app/features/center/center.service';
import type { FacilityType } from '@/app/shared/models/center.model';
import type { DaySchedule, OperatingHours } from '@/app/shared/models/operating-hours.model';

@Component({
  selector: 'app-center-manage-page',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    Button,
    Dialog,
    Divider,
    InputText,
    Select,
    ToggleSwitch,
    RouterLink,
    LoadingSpinnerComponent,
    StatusBadgeComponent,
    LocationPickerComponent,
  ],
  templateUrl: './center-manage-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CenterManagePageComponent implements OnInit {
  protected readonly store = inject(CenterStore);
  private readonly route = inject(ActivatedRoute);
  private readonly centerService = inject(CenterService);
  private readonly fb = inject(FormBuilder);

  protected readonly editDialogOpen = signal(false);
  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  private centerId = 0;

  protected readonly facilityTypeOptions: { value: FacilityType; label: string }[] = [
    { value: 'HOSPITAL', label: 'Hospital' },
    { value: 'BLOOD_BANK', label: 'Blood Bank' },
    { value: 'MOBILE_UNIT', label: 'Mobile Unit' },
    { value: 'COMMUNITY_CENTER', label: 'Community Center' },
    { value: 'CLINIC', label: 'Clinic' },
  ];

  protected readonly days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const;

  protected readonly dayLabels: Record<string, string> = {
    monday: 'Monday',
    tuesday: 'Tuesday',
    wednesday: 'Wednesday',
    thursday: 'Thursday',
    friday: 'Friday',
    saturday: 'Saturday',
    sunday: 'Sunday',
  };

  protected readonly operatingHours = signal<Record<string, DaySchedule | null>>({
    monday: null,
    tuesday: null,
    wednesday: null,
    thursday: null,
    friday: null,
    saturday: null,
    sunday: null,
  });

  protected readonly closures = signal<{ date: string; allDay: boolean; startTime: string; endTime: string; reason: string }[]>([]);

  protected readonly hoursOpen = signal(true);
  protected readonly closuresOpen = signal(true);

  protected toggleHoursOpen(): void {
    this.hoursOpen.update((o) => !o);
  }

  protected toggleClosuresOpen(): void {
    this.closuresOpen.update((o) => !o);
  }

  private readonly capacityValidator: ValidatorFn = (control) => {
    const totalCapacity = control.get('totalCapacity')?.value;
    const maxRegular = control.get('maxRegular')?.value;
    return maxRegular != null && totalCapacity != null && maxRegular > totalCapacity
      ? { capacityExceeded: true }
      : null;
  };

  protected readonly editForm = this.fb.group({
    name: ['', Validators.required],
    facilityType: [<FacilityType | null>null, Validators.required],
    address: ['', Validators.required],
    city: ['', Validators.required],
    country: ['', Validators.required],
    postalCode: [''],
    phone: ['', Validators.required],
    email: ['', Validators.required],
    latitude: [<number | null>null, Validators.required],
    longitude: [<number | null>null, Validators.required],
    totalCapacity: [<number | null>null, Validators.required],
    maxRegular: [<number | null>null, Validators.required],
    slotPeriod: [<number | null>null, Validators.required],
  },
  { validators: this.capacityValidator },
  );

  ngOnInit(): void {
    const id = Number(this.route.snapshot.params['id']);
    if (id) {
      this.centerId = id;
      this.store.loadCenter(id);
      return;
    }
    this.centerService.getMyAdminProfile().subscribe({
      next: (res) => {
        const cid = res.data?.centerId;
        if (cid) {
          this.centerId = cid;
          this.store.loadCenter(cid);
        }
      },
    });
  }

  protected openEdit(): void {
    const c = this.store.selectedCenter();
    if (!c) return;
    this.closures.set((c.operatingHours?.closedWindows ?? []).map((w) => ({
      date: w.date,
      allDay: w.allDay,
      startTime: w.startTime ?? '',
      endTime: w.endTime ?? '',
      reason: w.reason,
    })));
    this.operatingHours.set({
      monday: c.operatingHours?.monday ?? null,
      tuesday: c.operatingHours?.tuesday ?? null,
      wednesday: c.operatingHours?.wednesday ?? null,
      thursday: c.operatingHours?.thursday ?? null,
      friday: c.operatingHours?.friday ?? null,
      saturday: c.operatingHours?.saturday ?? null,
      sunday: c.operatingHours?.sunday ?? null,
    });
    this.editForm.patchValue({
      name: c.name,
      facilityType: c.facilityType,
      address: c.address,
      city: c.city,
      country: c.country,
      postalCode: c.postalCode,
      phone: c.phone,
      email: c.email,
      latitude: c.latitude,
      longitude: c.longitude,
      totalCapacity: c.totalCapacity,
      maxRegular: c.maxRegular,
      slotPeriod: c.slotPeriod,
    });
this.errorMessage.set(null);
      this.hoursOpen.set(true);
      this.closuresOpen.set(true);
      this.editDialogOpen.set(true);
  }

  protected toggleDay(day: string, enabled: boolean): void {
    this.operatingHours.update((h) => ({
      ...h,
      [day]: enabled ? { opens: '08:00', closes: '17:00' } : null,
    }));
  }

  protected updateDayTime(day: string, field: 'opens' | 'closes', value: string): void {
    this.operatingHours.update((h) => ({
      ...h,
      [day]: h[day] ? { ...h[day]!, [field]: value } : null,
    }));
  }

  protected addClosure(): void {
    this.closures.update((c) => [...c, { date: '', allDay: true, startTime: '00:00', endTime: '23:59', reason: '' }]);
  }

  protected removeClosure(index: number): void {
    this.closures.update((c) => c.filter((_, i) => i !== index));
  }

  protected updateClosure(index: number, field: string, value: string | boolean): void {
    this.closures.update((c) => c.map((item, i) => i === index ? { ...item, [field]: value } : item));
  }

  protected submitEdit(): void {
    if (this.editForm.invalid) return;
    this.submitting.set(true);
    this.errorMessage.set(null);

    const v = this.editForm.getRawValue();
    const hours = this.operatingHours();
    const operatingHours: OperatingHours = {
      monday: hours['monday'],
      tuesday: hours['tuesday'],
      wednesday: hours['wednesday'],
      thursday: hours['thursday'],
      friday: hours['friday'],
      saturday: hours['saturday'],
      sunday: hours['sunday'],
      closedWindows: this.closures().map((c) => ({
        date: c.date,
        startTime: c.allDay ? null : c.startTime,
        endTime: c.allDay ? null : c.endTime,
        allDay: c.allDay,
        reason: c.reason,
      })),
    };

    const payload = {
      name: v.name!,
      facilityType: v.facilityType!,
      address: v.address!,
      city: v.city!,
      country: v.country!,
      postalCode: v.postalCode ?? '',
      phone: v.phone!,
      email: v.email!,
      latitude: v.latitude ?? 0,
      longitude: v.longitude ?? 0,
      totalCapacity: v.totalCapacity ?? 1,
      maxRegular: v.maxRegular ?? 0,
      slotPeriod: v.slotPeriod ?? 30,
      operatingHours,
    };

    this.centerService.updateCenter(this.centerId, payload).subscribe({
      next: () => {
        this.submitting.set(false);
        this.editDialogOpen.set(false);
        this.store.loadCenter(this.centerId);
      },
      error: (err) => {
        this.submitting.set(false);
        this.errorMessage.set(err?.error?.message ?? 'Failed to update center. Please try again.');
      },
    });
  }
}
import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators, ValidatorFn } from '@angular/forms';
import { Button } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';
import { ToggleSwitch } from 'primeng/toggleswitch';
import { Router, RouterLink } from '@angular/router';
import { CenterService } from '@/app/features/center/center.service';
import { LoadingSpinnerComponent } from '@/app/shared/components/loading-spinner/loading-spinner';
import { LocationPickerComponent } from '@/app/shared/components/location-picker/location-picker';
import type { FacilityType } from '@/app/shared/models/center.model';
import type { DaySchedule, OperatingHours } from '@/app/shared/models/operating-hours.model';

@Component({
  selector: 'app-center-create-page',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    Button,
    InputText,
    Select,
    ToggleSwitch,
    RouterLink,
    LoadingSpinnerComponent,
    LocationPickerComponent,
  ],
  templateUrl: './center-create-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CenterCreatePageComponent {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly centerService = inject(CenterService);

  @Input() embedded = false;
  @Output() created = new EventEmitter<void>();
  @Output() cancelled = new EventEmitter<void>();

  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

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
    monday: { opens: '08:00', closes: '17:00' },
    tuesday: { opens: '08:00', closes: '17:00' },
    wednesday: { opens: '08:00', closes: '17:00' },
    thursday: { opens: '08:00', closes: '17:00' },
    friday: { opens: '08:00', closes: '17:00' },
    saturday: { opens: '08:00', closes: '17:00' },
    sunday: { opens: '08:00', closes: '17:00' },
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

  private readonly capacityValidator: ValidatorFn = (control) => {
    const totalCapacity = control.get('totalCapacity')?.value;
    const maxRegular = control.get('maxRegular')?.value;
    return maxRegular != null && totalCapacity != null && maxRegular > totalCapacity
      ? { capacityExceeded: true }
      : null;
  };

  protected readonly form = this.fb.group({
    name: ['', Validators.required],
    facilityType: [<FacilityType | null>null, Validators.required],
    address: ['', Validators.required],
    city: ['', Validators.required],
    country: ['Tunisia'],
    phone: [''],
    email: [''],
    latitude: [<number | null>null],
    longitude: [<number | null>null],
    totalCapacity: [1],
    maxRegular: [0],
    slotPeriod: [30],
  },
  { validators: this.capacityValidator },
  );

  protected submit(): void {
    if (this.form.invalid) return;
    this.submitting.set(true);
    this.errorMessage.set(null);

    const formValue = this.form.getRawValue();
    const hours = this.operatingHours();
    const operatingHours: OperatingHours = {
      monday: hours["monday"],
      tuesday: hours["tuesday"],
      wednesday: hours["wednesday"],
      thursday: hours["thursday"],
      friday: hours["friday"],
      saturday: hours["saturday"],
      sunday: hours["sunday"],
      closedWindows: this.closures().map((c) => ({
        date: c.date,
        startTime: c.allDay ? null : c.startTime,
        endTime: c.allDay ? null : c.endTime,
        allDay: c.allDay,
        reason: c.reason,
      })),
    };

    const payload = {
      name: formValue.name!,
      facilityType: formValue.facilityType!,
      address: formValue.address!,
      city: formValue.city!,
      country: formValue.country!,
      phone: formValue.phone!,
      email: formValue.email!,
      latitude: formValue.latitude ?? 0,
      longitude: formValue.longitude ?? 0,
      totalCapacity: formValue.totalCapacity ?? 1,
      maxRegular: formValue.maxRegular ?? 0,
      slotPeriod: formValue.slotPeriod ?? 30,
      operatingHours,
    };

    this.centerService.createCenter(payload).subscribe({
      next: () => {
        this.submitting.set(false);
        if (this.embedded) {
          this.created.emit();
        } else {
          this.router.navigate(['/center-management/dashboard']);
        }
      },
      error: (err) => {
        this.submitting.set(false);
        this.errorMessage.set(err?.error?.message ?? 'Failed to create center. Please try again.');
      },
    });
  }
}

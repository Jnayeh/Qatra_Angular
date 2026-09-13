import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, Input, OnInit, OnDestroy, signal, viewChild } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators, ValidatorFn } from '@angular/forms';
import { Button } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';
import { ToggleSwitch } from 'primeng/toggleswitch';
import { ActivatedRoute } from '@angular/router';
import maplibregl from 'maplibre-gl';
import { LoadingSpinnerComponent } from '@/app/shared/components/loading-spinner/loading-spinner';
import { StatusBadgeComponent } from '@/app/shared/components/status-badge/status-badge';
import { LocationPickerComponent } from '@/app/shared/components/location-picker/location-picker';
import { CenterStore } from '@/app/features/center/center.store';
import { CenterService } from '@/app/features/center/center.service';
import { initMapLibre } from '@/app/shared/utils/map-init';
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
    InputText,
    Select,
    ToggleSwitch,
    LoadingSpinnerComponent,
    StatusBadgeComponent,
    LocationPickerComponent,
  ],
  templateUrl: './center-manage-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CenterManagePageComponent implements OnInit, OnDestroy {
  protected readonly store = inject(CenterStore);
  private readonly route = inject(ActivatedRoute);
  private readonly centerService = inject(CenterService);
  private readonly fb = inject(FormBuilder);

  protected readonly editDialogOpen = signal(false);
  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly mapEl = viewChild<ElementRef<HTMLDivElement>>('mapDetail');
  private map: maplibregl.Map | null = null;
  private marker: maplibregl.Marker | null = null;

  @Input() inputCenterId?: number;

  private _centerId = 0;

  protected readonly facilityTypeOptions: { value: FacilityType; label: string }[] = [
    { value: 'HOSPITAL', label: 'Hospital' },
    { value: 'BLOOD_BANK', label: 'Blood Bank' },
    { value: 'MOBILE_UNIT', label: 'Mobile Unit' },
    { value: 'COMMUNITY_CENTER', label: 'Community Center' },
    { value: 'CLINIC', label: 'Clinic' },
  ];

  protected facilityTypeLabel(type: FacilityType): string {
    return this.facilityTypeOptions.find((o) => o.value === type)?.label ?? type;
  }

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

  constructor() {
    effect(() => {
      const c = this.store.selectedCenter();
      const el = this.mapEl()?.nativeElement;
      if (c && el) {
        if (!this.map) {
          this.initMap(c, el);
        } else {
          this.map.resize();
        }
      }
    });
  }

  ngOnDestroy(): void {
    this.map?.remove();
    this.map = null;
  }

  private initMap(c: { longitude: number; latitude: number; name: string }, el: HTMLDivElement): void {
    initMapLibre();
    this.map = new maplibregl.Map({
      container: el,
      style: 'https://tiles.openfreemap.org/styles/liberty',
      center: [c.longitude, c.latitude],
      zoom: 14,
    });
    this.map.on('load', () => {
      this.map?.resize();
      const markerEl = document.createElement('div');
      markerEl.className = 'w-8 h-8 rounded-full flex items-center justify-center text-white text-sm shadow-lg border-2 border-white';
      markerEl.innerHTML = `
<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M24 6a12 12 0 0 0-12 12c0 8 12 24 12 24s12-16 12-24A12 12 0 0 0 24 6Z" fill="#C0182A"></path>
  <path d="M24 13c0 0-4 4.5-4 7a4 4 0 0 0 8 0C28 17.5 24 13 24 13Z" fill="white"></path>
</svg>`;
      this.marker = new maplibregl.Marker({ element: markerEl, anchor: 'bottom' })
        .setLngLat([c.longitude, c.latitude])
        .setPopup(new maplibregl.Popup({ offset: 15 }).setHTML(`<div dir="auto"><b>${c.name}</b></div>`))
        .addTo(this.map!);
      this.marker.togglePopup();
    });
  }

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
    const id = this.inputCenterId ?? Number(this.route.snapshot.params['id']);
    if (id) {
      this._centerId = id;
      this.store.loadCenter(id);
      return;
    }
    this.centerService.getMyAdminProfile().subscribe({
      next: (res) => {
        const cid = res.data?.centerId;
        if (cid) {
          this._centerId = cid;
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

    this.centerService.updateCenter(this._centerId, payload).subscribe({
      next: () => {
        this.submitting.set(false);
        this.editDialogOpen.set(false);
        this.store.loadCenter(this._centerId);
      },
      error: (err) => {
        this.submitting.set(false);
        this.errorMessage.set(err?.error?.message ?? 'Failed to update center. Please try again.');
      },
    });
  }
}
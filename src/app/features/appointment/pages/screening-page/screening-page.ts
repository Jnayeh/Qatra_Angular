import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { InputNumber } from 'primeng/inputnumber';
import { Textarea } from 'primeng/textarea';
import { ProgressSpinner } from 'primeng/progressspinner';
import { ToggleSwitch } from 'primeng/toggleswitch';
import { ScreeningSchema } from '@/app/shared/schemas/appointment.schema';
import { AppointmentService } from '@/app/features/appointment/appointment.service';
import { StatusBadgeComponent } from '@/app/shared/components/status-badge/status-badge';
import { BloodTypeConfirmComponent } from '@/app/shared/components/blood-type-confirm/blood-type-confirm';
import type { Appointment } from '@/app/shared/models/appointment.model';

@Component({
  selector: 'app-screening-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    Button,
    InputText,
    InputNumber,
    Textarea,
    ProgressSpinner,
    ToggleSwitch,
    RouterLink,
    StatusBadgeComponent,
    BloodTypeConfirmComponent,
  ],
  templateUrl: './screening-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScreeningPageComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly appointmentService = inject(AppointmentService);
  protected readonly submitting = signal(false);
  protected readonly error = signal('');
  protected readonly appointment = signal<Appointment | null>(null);
  protected readonly contextLoading = signal(true);
  protected readonly contextError = signal('');

  private appointmentId = 0;

  protected form = this.fb.group({
    temperature: [<number | null>null, [Validators.required, Validators.min(34), Validators.max(42)]],
    hemoglobin: [<number | null>null, [Validators.required, Validators.min(5), Validators.max(20)]],
    bloodPressure: ['', [Validators.required, Validators.pattern(/^\d{2,3}\/\d{2,3}$/)]],
    weight: [<number | null>null, [Validators.required, Validators.min(30), Validators.max(200)]],
    eligible: [false, Validators.required],
    notes: [''],
  });

  ngOnInit(): void {
    this.appointmentId = Number(this.route.snapshot.params['id']);
    this.appointmentService.getDetail(this.appointmentId).subscribe({
      next: (res) => {
        this.appointment.set(res.data);
        this.contextLoading.set(false);
      },
      error: () => {
        this.contextLoading.set(false);
        this.contextError.set("Couldn't load the donor's details for this appointment.");
      },
    });
  }

  protected donorName(apt: Appointment): string {
    return (
      apt.donorDisplayName ||
      (apt.donorFirstName && apt.donorLastName
        ? `${apt.donorFirstName} ${apt.donorLastName}`
        : `Donor #${apt.donorId}`)
    );
  }

  protected onBloodTypeConfirmed(bloodType: string): void {
    this.appointment.update((apt) => (apt ? { ...apt, bloodType } : apt));
  }

  protected submit(): void {
    if (this.form.invalid) return;
    this.submitting.set(true);
    const parsed = ScreeningSchema.safeParse(this.form.value);
    if (!parsed.success) {
      this.submitting.set(false);
      return;
    }
    this.appointmentService.addScreening(this.appointmentId, parsed.data).subscribe({
      next: () => {
        this.submitting.set(false);
        this.router.navigate(['/center-management/appointments/queue']);
      },
      error: (err: any) => {
        this.submitting.set(false);
        this.error.set(err.friendlyMessage ?? 'Screening failed');
      },
    });
  }
}

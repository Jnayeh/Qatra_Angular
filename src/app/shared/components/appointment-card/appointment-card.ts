import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Button } from 'primeng/button';
import { Tooltip } from 'primeng/tooltip';
import type { Appointment } from '@/app/shared/models/appointment.model';
import { StatusBadgeComponent } from '@/app/shared/components/status-badge/status-badge';
import { formatDate, formatTime } from '@/app/shared/utils/date-utils';

@Component({
  selector: 'app-appointment-card',
  standalone: true,
  imports: [Button, Tooltip, StatusBadgeComponent],
  templateUrl: './appointment-card.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppointmentCardComponent {
  readonly appointment = input.required<Appointment>();
  readonly showActions = input(true);

  readonly cancel = output<Appointment>();
  readonly reschedule = output<Appointment>();
  readonly viewQr = output<Appointment>();

  protected readonly formatDate = formatDate;
  protected readonly formatTime = formatTime;

  protected scheduledDate(appointment: Appointment): string {
    return appointment.slotDate ? formatDate(appointment.slotDate) : formatDate(appointment.createdAt);
  }

  protected scheduledTime(appointment: Appointment): string {
    return appointment.slotTime ? formatTime(appointment.slotTime) : '';
  }

  protected isUpcoming(status: string): boolean {
    return status === 'SCHEDULED' || status === 'IN_SCREENING' || status === 'RESCHEDULED';
  }
}

import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Button } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { Textarea } from 'primeng/textarea';
import { Tag } from 'primeng/tag';
import { ActivatedRoute } from '@angular/router';
import { AuthStore } from '@/app/core/auth/auth.store';
import { LoadingSpinnerComponent } from '@/app/shared/components/loading-spinner/loading-spinner';
import { StatusBadgeComponent } from '@/app/shared/components/status-badge/status-badge';
import { EmergencyStore } from '@/app/features/emergency/emergency.store';
import { CenterService } from '@/app/features/center/center.service';
import type { EmergencyDetail } from '@/app/shared/models/emergency.model';
import type { Slot } from '@/app/shared/models/center.model';
import { formatDateTime, formatTime } from '@/app/shared/utils/date-utils';
import { formatBloodType } from '@/app/shared/utils/blood-type-utils';

@Component({
  selector: 'app-emergency-detail-page',
  standalone: true,
  imports: [FormsModule, Button, Dialog, Textarea, Tag, LoadingSpinnerComponent, StatusBadgeComponent],
  templateUrl: './emergency-detail-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmergencyDetailPageComponent implements OnInit {
  protected readonly store = inject(EmergencyStore);
  protected readonly authStore = inject(AuthStore);
  private readonly route = inject(ActivatedRoute);
  private readonly centerService = inject(CenterService);

  protected readonly showDeclineDialog = signal(false);
  protected readonly showAcceptDialog = signal(false);
  protected readonly declineReason = signal('');
  protected readonly isResponding = signal(false);
  protected readonly isLoadingSlots = signal(false);
  protected readonly availableSlots = signal<Slot[]>([]);
  protected readonly selectedSlotId = signal<number | null>(null);

  protected readonly formatTime = formatTime;
  protected readonly formatDateTime = formatDateTime;
  protected readonly formatBloodType = formatBloodType;

  protected urgencySeverity(urgency: string): 'danger' | 'warn' | 'info' | 'success' {
    switch (urgency) {
      case 'CRITICAL': return 'danger';
      case 'HIGH': return 'warn';
      case 'MEDIUM': return 'info';
      default: return 'success';
    }
  }

  ngOnInit(): void {
    const id = Number(this.route.snapshot.params['id']);
    if (id) {
      this.store.loadEmergency(id);
    }
  }

  protected openAcceptDialog(): void {
    const e = this.store.selectedEmergency();
    if (!e) return;
    this.showAcceptDialog.set(true);
    this.loadSlots(e);
  }

  private loadSlots(e: EmergencyDetail): void {
    this.isLoadingSlots.set(true);
    this.selectedSlotId.set(null);
    this.availableSlots.set([]);

    const now = Temporal.Now.zonedDateTimeISO();
    const today = now.toPlainDate().toString();
    const expires = Temporal.Instant.from(e.expiresAt).toZonedDateTimeISO(now.timeZoneId).toPlainDateTime();
    const created = Temporal.Instant.from(e.createdAt).toZonedDateTimeISO(now.timeZoneId).toPlainDateTime();

    if (Temporal.PlainDateTime.compare(now.toPlainDateTime(), expires) > 0) {
      this.availableSlots.set([]);
      this.isLoadingSlots.set(false);
      return;
    }

    this.centerService.getSlots(e.centerId, { date: today }).subscribe({
      next: (res) => {
        this.availableSlots.set(res.data.filter((s) => {
          if (s.isBlocked || s.bookedCount >= s.maxBookings) return false;
          const start = Temporal.PlainDateTime.from(`${s.date}T${s.startTime}`);
          if (Temporal.PlainDateTime.compare(start, now.toPlainDateTime()) <= 0) return false;
          if (Temporal.PlainDateTime.compare(start, created) < 0) return false;
          if (Temporal.PlainDateTime.compare(start, expires) >= 0) return false;
          return true;
        }));
        this.isLoadingSlots.set(false);
      },
      error: () => this.isLoadingSlots.set(false),
    });
  }

  protected selectSlot(slotId: number): void {
    this.selectedSlotId.set(this.selectedSlotId() === slotId ? null : slotId);
  }

  protected accept(): void {
    const e = this.store.selectedEmergency();
    const slotId = this.selectedSlotId();
    if (!e || !slotId) return;
    this.isResponding.set(true);
    this.store.acceptEmergency(e.id, slotId).subscribe({
      next: () => {
        this.isResponding.set(false);
        this.showAcceptDialog.set(false);
        this.availableSlots.set([]);
        this.selectedSlotId.set(null);
        this.store.loadEmergency(e.id);
      },
      error: () => this.isResponding.set(false),
    });
  }

  protected openDeclineDialog(): void {
    this.declineReason.set('');
    this.showDeclineDialog.set(true);
  }

  protected confirmDecline(): void {
    const e = this.store.selectedEmergency();
    if (!e) return;
    this.isResponding.set(true);
    this.store.declineEmergency(e.id, this.declineReason()).subscribe({
      next: () => {
        this.isResponding.set(false);
        this.showDeclineDialog.set(false);
        this.store.loadEmergency(e.id);
      },
      error: () => this.isResponding.set(false),
    });
  }
}
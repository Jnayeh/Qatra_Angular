import { ChangeDetectionStrategy, Component, ElementRef, inject, OnDestroy, OnInit, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { Button } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { Tabs, TabList, Tab, TabPanel } from 'primeng/tabs';
import { Html5Qrcode } from 'html5-qrcode';
import { LoadingSpinnerComponent } from '@/app/shared/components/loading-spinner/loading-spinner';
import { EmptyStateComponent } from '@/app/shared/components/empty-state/empty-state';
import { StatusBadgeComponent } from '@/app/shared/components/status-badge/status-badge';
import { BloodTypeConfirmComponent } from '@/app/shared/components/blood-type-confirm/blood-type-confirm';
import { StaffStore } from '@/app/features/appointment/staff.store';
import { AppointmentService } from '@/app/features/appointment/appointment.service';
import type { Appointment } from '@/app/shared/models/appointment.model';

@Component({
  selector: 'app-staff-queue-page',
  standalone: true,
  imports: [
    Button,
    Dialog,
    Tabs,
    TabList,
    Tab,
    TabPanel,
    LoadingSpinnerComponent,
    EmptyStateComponent,
    StatusBadgeComponent,
    BloodTypeConfirmComponent,
  ],
  templateUrl: './staff-queue-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StaffQueuePageComponent implements OnInit, OnDestroy {
  private readonly staffStore = inject(StaffStore);
  private readonly appointmentService = inject(AppointmentService);
  private readonly router = inject(Router);
  private html5QrCode: Html5Qrcode | null = null;

  protected readonly isLoading = signal(true);
  protected readonly scanDialogOpen = signal(false);
  protected readonly scannerReady = signal(false);
  protected readonly scanning = signal(false);
  protected readonly scanError = signal('');
  protected readonly checkingInId = signal<number | null>(null);
  protected readonly donorDialogOpen = signal(false);
  protected readonly selectedDonor = signal<Appointment | null>(null);
  protected readonly scannerContainer = viewChild<ElementRef<HTMLDivElement>>('scannerContainer');

  ngOnInit(): void {
    this.staffStore.loadQueue({ page: 1, size: 50 });
    this.isLoading.set(false);
  }

  ngOnDestroy(): void {
    this.destroyScanner();
  }

  protected get queue() {
    return this.staffStore.queue;
  }

  protected filtered(...statuses: string[]): Appointment[] {
    return this.staffStore.queue().filter((item) => statuses.includes(item.status));
  }

  protected checkIn(id: number): void {
    if (this.checkingInId() != null) return;
    this.checkingInId.set(id);
    this.appointmentService.checkIn(id).subscribe({
      next: () => {
        this.checkingInId.set(null);
        this.staffStore.loadQueue({ page: 1, size: 50 });
      },
      error: (err: any) => {
        this.checkingInId.set(null);
        alert(err.friendlyMessage ?? 'Check-in failed');
      },
    });
  }

  protected openScanner(): void {
    this.scanError.set('');
    this.scanDialogOpen.set(true);
  }

  protected async startScanner(): Promise<void> {
    const el = this.scannerContainer()?.nativeElement;
    if (!el) return;
    if (!this.html5QrCode) {
      el.id = el.id || 'qr-scanner-' + crypto.randomUUID();
      this.html5QrCode = new Html5Qrcode(el.id);
    }
    this.scanning.set(true);
    this.scanError.set('');
    try {
      await this.html5QrCode.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 250, height: 250 } },
        (decodedText) => this.handleScanResult(decodedText),
        () => {},
      );
      this.scannerReady.set(true);
    } catch {
      this.scanError.set('Camera access denied or unavailable');
      this.scanning.set(false);
    }
  }

  protected stopScanner(): void {
    if (this.html5QrCode && this.html5QrCode.getState() === 1) {
      this.html5QrCode.stop().catch(() => {}).finally(() => this.scannerReady.set(false));
    } else {
      this.scannerReady.set(false);
    }
    this.scanning.set(false);
  }

  protected onDialogHide(): void {
    this.stopScanner();
  }

  private handleScanResult(value: string): void {
    const id = this.parseAppointmentId(value.trim());
    if (id == null) {
      this.scanError.set('Unrecognized QR code');
      return;
    }
    this.stopScanner();
    this.scanDialogOpen.set(false);
    this.router.navigate(['/center-management/appointments/scan', id]);
  }

  private parseAppointmentId(payload: string): number | null {
    if (/^\d+$/.test(payload)) return Number(payload);
    const structured = payload.match(/^A(\d+)D/);
    if (structured) return Number(structured[1]);
    const seeded = payload.match(/^QR-(\d+)/);
    if (seeded) return Number(seeded[1]);
    return null;
  }

  private destroyScanner(): void {
    const qr = this.html5QrCode;
    if (!qr) return;
    this.html5QrCode = null;
    if (qr.getState() === 1) {
      qr.stop().catch(() => {}).finally(() => {
        try {
          qr.clear();
        } catch {}
      });
    } else {
      try {
        qr.clear();
      } catch {}
    }
  }

  protected goToScreening(id: number): void {
    this.router.navigate(['/center-management/appointments', id, 'screening']);
  }

  protected goToComplete(id: number): void {
    this.router.navigate(['/center-management/appointments', id, 'complete']);
  }

  protected markAsNoShow(id: number): void {
    if (confirm('Are you sure you want to mark this donor as no-show? This will affect their reliability score.')) {
      this.staffStore.markNoShow(id);
    }
  }

  protected onBloodTypeConfirmed(): void {
    this.staffStore.loadQueue({ page: 1, size: 50 });
  }

  protected showDonorDetails(item: Appointment): void {
    this.selectedDonor.set(item);
    this.donorDialogOpen.set(true);
  }

  protected donorName(item: Appointment): string {
    return (
      item.donorDisplayName ||
      (item.donorFirstName && item.donorLastName
        ? `${item.donorFirstName} ${item.donorLastName}`
        : `Donor #${item.donorId}`)
    );
  }
}

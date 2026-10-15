import { ChangeDetectionStrategy, Component, ElementRef, inject, OnDestroy, OnInit, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { Button } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { Tabs, TabList, Tab, TabPanel } from 'primeng/tabs';
import { Html5Qrcode, Html5QrcodeScannerState } from 'html5-qrcode';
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
  /** Tracks an in-flight stop()/clear() so we never double-stop the scanner. */
  private pendingStop: Promise<void> | null = null;
  /** The scan callback fires on every decoded frame — only act on the first one. */
  private scanHandled = false;
  private destroyed = false;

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
    this.destroyed = true;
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
    this.scanHandled = false;
    this.scanDialogOpen.set(true);
  }

  protected async startScanner(): Promise<void> {
    if (this.destroyed) return;
    // Wait for any pending teardown before reusing the container.
    if (this.pendingStop) {
      await this.pendingStop;
    }
    const el = this.scannerContainer()?.nativeElement;
    if (!el || this.destroyed) return;
    this.scanning.set(true);
    this.scanError.set('');
    try {
      if (!this.html5QrCode) {
        el.id = el.id || 'qr-scanner-' + crypto.randomUUID();
        this.html5QrCode = new Html5Qrcode(el.id);
      }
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
    this.scannerReady.set(false);
    this.scanning.set(false);
    void this.stopScannerInstance();
  }

  /**
   * Stops the camera and cleans up the scanner element.
   *
   * html5-qrcode reports Html5QrcodeScannerState.SCANNING = 2 (NOT_STARTED = 1),
   * so the old `getState() === 1` check never matched while scanning, meaning
   * stop() was never called. The scan loop and camera then kept running after
   * navigating away and kept firing navigations back to the scan page.
   */
  private stopScannerInstance(): Promise<void> {
    const qr = this.html5QrCode;
    if (!qr) return Promise.resolve();
    if (this.pendingStop) return this.pendingStop;

    let stop$: Promise<unknown> = Promise.resolve();
    if (qr.getState() !== Html5QrcodeScannerState.NOT_STARTED) {
      try {
        stop$ = qr.stop();
      } catch {
        // stop() throws synchronously if a state transition is already running.
        stop$ = Promise.resolve();
      }
    }

    this.pendingStop = stop$
      .catch(() => {})
      .then(() => {
        try {
          qr.clear();
        } catch {}
      })
      .finally(() => {
        this.pendingStop = null;
      });
    return this.pendingStop;
  }

  protected onDialogHide(): void {
    this.stopScanner();
  }

  private handleScanResult(value: string): void {
    if (this.destroyed || this.scanHandled) return;
    const id = this.parseAppointmentId(value.trim());
    if (id == null) {
      this.scanError.set('Unrecognized QR code');
      return;
    }
    this.scanHandled = true;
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
    void this.stopScannerInstance().finally(() => {
      this.html5QrCode = null;
    });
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

import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, inject, OnDestroy, OnInit, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Button } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { TableModule } from 'primeng/table';
import { Tabs, TabList, Tab, TabPanel } from 'primeng/tabs';
import { Html5Qrcode } from 'html5-qrcode';
import { Appointment } from '@/app/shared/models/appointment.model';
import { AppointmentService } from '@/app/features/appointment/appointment.service';
import { StaffStore } from '@/app/features/appointment/staff.store';
import { EmptyStateComponent } from '@/app/shared/components/empty-state/empty-state';
import { LoadingSpinnerComponent } from '@/app/shared/components/loading-spinner/loading-spinner';
import { StatusBadgeComponent } from '@/app/shared/components/status-badge/status-badge';

@Component({
  selector: 'app-checkin-page',
  standalone: true,
  imports: [
    FormsModule,
    Button,
    InputText,
    TableModule,
    Tabs,
    TabList,
    Tab,
    TabPanel,
    EmptyStateComponent,
    LoadingSpinnerComponent,
    StatusBadgeComponent,
  ],
  templateUrl: './checkin-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CheckinPageComponent implements AfterViewInit, OnInit, OnDestroy {
  private readonly appointmentService = inject(AppointmentService);
  private readonly staffStore = inject(StaffStore);
  private html5QrCode: Html5Qrcode | null = null;

  protected readonly scannerContainer = viewChild<ElementRef<HTMLDivElement>>('scannerContainer');
  protected readonly scannerReady = signal(false);
  protected readonly scanning = signal(false);
  protected readonly scanError = signal('');
  protected readonly checkingIn = signal(false);
  protected readonly manualAppointmentId = signal<number | null>(null);
  protected readonly result = signal<Appointment | null>(null);

  ngOnInit(): void {
    this.staffStore.loadQueue({ page: 1, size: 50 });
  }

  ngAfterViewInit(): void {
    const el = this.scannerContainer()?.nativeElement;
    if (el) {
      el.id = el.id || 'qr-scanner-' + Date.now();
      this.html5QrCode = new Html5Qrcode(el.id);
    }
  }

  ngOnDestroy(): void {
    if (this.html5QrCode) {
      this.html5QrCode.stop().catch(() => {}).finally(() => {
        this.html5QrCode?.clear();
        this.html5QrCode = null;
      });
    }
  }

  protected get queue() {
    return this.staffStore.queue;
  }

  protected get isLoading() {
    return this.staffStore.isLoading;
  }

  protected canCheckIn(item: Appointment): boolean {
    return item.status === 'SCHEDULED' || item.status === 'IN_SCREENING';
  }

  protected checkInFromTable(id: number): void {
    this.doCheckIn(id);
  }

  protected async startScanner(): Promise<void> {
    if (!this.html5QrCode) return;
    this.scanning.set(true);
    this.scanError.set('');
    try {
      await this.html5QrCode.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 250, height: 250 } },
        (decodedText) => {
          this.handleScanResult(decodedText);
        },
        () => {},
      );
      this.scannerReady.set(true);
    } catch (err) {
      this.scanError.set('Camera access denied or unavailable');
      this.scanning.set(false);
    }
  }

  protected stopScanner(): void {
    this.html5QrCode?.stop().then(() => {
      this.scannerReady.set(false);
      this.scanning.set(false);
    });
  }

  protected manualCheckIn(): void {
    const id = this.manualAppointmentId();
    if (!id) return;
    this.doCheckIn(id);
  }

  private handleScanResult(value: string): void {
    const id = Number(value);
    if (!isNaN(id) && id > 0) {
      this.doCheckIn(id);
    }
  }

  private doCheckIn(appointmentId: number): void {
    this.checkingIn.set(true);
    this.scanError.set('');
    this.appointmentService.checkIn(appointmentId).subscribe({
      next: (res) => {
        this.result.set(res.data);
        this.checkingIn.set(false);
        this.stopScanner();
        this.staffStore.loadQueue({ page: 1, size: 50 });
      },
      error: (err: any) => {
        this.scanError.set(err.friendlyMessage ?? 'Check-in failed');
        this.checkingIn.set(false);
      },
    });
  }
}
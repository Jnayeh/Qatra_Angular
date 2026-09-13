import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { Button } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { LoadingSpinnerComponent } from '@/app/shared/components/loading-spinner/loading-spinner';
import { EmptyStateComponent } from '@/app/shared/components/empty-state/empty-state';
import { AppointmentService } from '@/app/features/appointment/appointment.service';

interface DonationRecord {
  id: number;
  appointmentId: number;
  centerName: string;
  donationDate: string;
  downloadUrl: string;
}

@Component({
  selector: 'app-donation-history-page',
  standalone: true,
  imports: [
    Button,
    TableModule,
    LoadingSpinnerComponent,
    EmptyStateComponent,
  ],
  templateUrl: './donation-history-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DonationHistoryPageComponent implements OnInit {
  private readonly appointmentService = inject(AppointmentService);
  protected readonly isLoading = signal(true);
  protected readonly donations = signal<DonationRecord[]>([]);
  protected readonly downloadingId = signal<number | null>(null);

  ngOnInit(): void {
    this.loadHistory();
  }

  protected downloadCertificate(row: DonationRecord): void {
    if (this.downloadingId() !== null) return;
    this.downloadingId.set(row.id);
    this.appointmentService.downloadCertificate(row.downloadUrl).subscribe({
      next: (blob) => {
        const match = row.downloadUrl.match(/certificates\/(\d+)\/download/);
        const filename = match ? `certificate-${match[1]}.pdf` : 'certificate.pdf';
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        link.click();
        URL.revokeObjectURL(link.href);
        this.downloadingId.set(null);
      },
      error: () => this.downloadingId.set(null),
    });
  }

  private loadHistory(): void {
    this.appointmentService.getMyDonations({ page: 0, size: 100 }).subscribe({
      next: (res) => {
        this.donations.set(res.data as unknown as DonationRecord[]);
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false),
    });
  }
}

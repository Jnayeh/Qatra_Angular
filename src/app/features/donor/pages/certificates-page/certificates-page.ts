import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { Button } from 'primeng/button';
import { EmptyStateComponent } from '@/app/shared/components/empty-state/empty-state';
import { DonorStore } from '@/app/features/donor/donor.store';
import { DonorService } from '@/app/features/donor/donor.service';
import type { Certificate } from '@/app/shared/models/donor.model';

@Component({
  selector: 'app-certificates-page',
  standalone: true,
  imports: [Button, EmptyStateComponent],
  templateUrl: './certificates-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CertificatesPageComponent implements OnInit {
  protected readonly store = inject(DonorStore);
  private readonly donorService = inject(DonorService);
  protected readonly downloadingId = signal<number | null>(null);

  ngOnInit(): void {
    this.store.loadCertificates();
  }

  protected downloadCertificate(cert: Certificate): void {
    if (this.downloadingId() !== null) return;
    this.downloadingId.set(cert.id);
    this.donorService.downloadCertificate(cert.id).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `certificate-${cert.id}.pdf`;
        link.click();
        URL.revokeObjectURL(link.href);
        this.downloadingId.set(null);
      },
      error: () => this.downloadingId.set(null),
    });
  }
}

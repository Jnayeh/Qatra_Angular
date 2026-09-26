import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { Button } from 'primeng/button';
import { EmptyStateComponent } from '@/app/shared/components/empty-state/empty-state';
import { LoadingSpinnerComponent } from '@/app/shared/components/loading-spinner/loading-spinner';
import { PaginatorComponent } from '@/app/shared/components/paginator/paginator';
import { DonorStore } from '@/app/features/donor/donor.store';
import { DonorService } from '@/app/features/donor/donor.service';
import type { Certificate } from '@/app/shared/models/donor.model';
import { createPaginationState } from '@/app/shared/utils/pagination-utils';
import { formatDate } from '@/app/shared/utils/date-utils';

@Component({
  selector: 'app-certificates-page',
  standalone: true,
  imports: [Button, EmptyStateComponent, LoadingSpinnerComponent, PaginatorComponent],
  templateUrl: './certificates-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CertificatesPageComponent implements OnInit {
  protected readonly store = inject(DonorStore);
  private readonly donorService = inject(DonorService);
  protected readonly downloadingId = signal<number | null>(null);
  protected readonly formatDate = formatDate;
  protected readonly pagination = createPaginationState(10);

  ngOnInit(): void {
    this.loadCertificates();
  }

  protected loadCertificates(): void {
    this.store.loadCertificates({
      page: this.pagination.page(),
      size: this.pagination.size(),
    });
  }

  protected onPage(page: number): void {
    this.pagination.setPage(page);
    this.loadCertificates();
  }

  protected onPageSizeChange(size: number): void {
    this.pagination.setSize(size);
    this.pagination.setPage(0);
    this.loadCertificates();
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

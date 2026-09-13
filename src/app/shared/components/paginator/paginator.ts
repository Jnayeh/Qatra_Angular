import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Button } from 'primeng/button';
import { Select } from 'primeng/select';

@Component({
  selector: 'app-paginator',
  standalone: true,
  imports: [FormsModule, Button, Select],
  templateUrl: './paginator.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaginatorComponent {
  page = input(0);
  totalPages = input(1);
  totalElements = input(0);
  pageSize = input(20);
  pageSizeOptions = input([10, 20, 50, 100, 200]);
  showSizeSelector = input(true);

  goToPage = output<number>();
  pageSizeChange = output<number>();

  // :ponytail: 1-indexed display for humans
  protected readonly displayPage = computed(() => this.page() + 1);

  protected readonly pageSizeOptionsList = computed(() =>
    this.pageSizeOptions().map((s) => ({ label: String(s), value: s }))
  );

  protected readonly pageNumbers = computed(() => {
    const total = this.totalPages();
    const current = this.page();
    if (total <= 5) return Array.from({ length: total }, (_, i) => i);

    const pages = new Set<number>();
    pages.add(0);
    pages.add(total - 1);

    for (let i = Math.max(1, current - 1); i <= Math.min(total - 2, current + 1); i++) {
      pages.add(i);
    }

    const sorted = [...pages].sort((a, b) => a - b);
    const result: (number | '...')[] = [];
    for (let i = 0; i < sorted.length; i++) {
      if (i > 0 && sorted[i] - sorted[i - 1] > 1) result.push('...');
      result.push(sorted[i]);
    }
    return result;
  });

  protected onPageChange(size: number): void {
    this.pageSizeChange.emit(size);
  }

  protected stringify(n: number): string {
    return String(n);
  }
}

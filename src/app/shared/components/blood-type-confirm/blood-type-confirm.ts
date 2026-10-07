import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Button } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { Select } from 'primeng/select';
import { DonorService } from '@/app/features/donor/donor.service';
import type { BloodType } from '@/app/shared/models/donor.model';
import { formatBloodType } from '@/app/shared/utils/blood-type-utils';

const ALL_BLOOD_TYPES: BloodType[] = [
  'A_POSITIVE', 'A_NEGATIVE', 'B_POSITIVE', 'B_NEGATIVE',
  'AB_POSITIVE', 'AB_NEGATIVE', 'O_POSITIVE', 'O_NEGATIVE', 'UNKNOWN',
];

@Component({
  selector: 'app-blood-type-confirm',
  standalone: true,
  imports: [FormsModule, Button, Dialog, Select],
  templateUrl: './blood-type-confirm.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BloodTypeConfirmComponent {
  private readonly donorService = inject(DonorService);

  readonly donorId = input.required<number>();
  readonly bloodType = input<string | null>(null);
  readonly label = input('Confirm Blood Type');
  readonly confirmed = output<BloodType>();

  protected readonly bloodTypeOptions = ALL_BLOOD_TYPES.map((t) => ({ label: formatBloodType(t), value: t }));
  protected readonly open = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly selected = signal<BloodType>('UNKNOWN');

  protected readonly currentLabel = computed(() => {
    const current = this.bloodType();
    return current ? formatBloodType(current) : 'Not on file';
  });

  protected show(): void {
    const current = this.bloodType();
    this.selected.set(
      current && (ALL_BLOOD_TYPES as string[]).includes(current) ? (current as BloodType) : 'UNKNOWN',
    );
    this.error.set('');
    this.open.set(true);
  }

  protected confirm(): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.donorService.confirmBloodType(this.donorId(), this.selected()).subscribe({
      next: (res) => {
        this.saving.set(false);
        this.open.set(false);
        this.confirmed.emit(res.data.bloodType);
      },
      error: (err: any) => {
        this.saving.set(false);
        this.error.set(err.friendlyMessage ?? "Couldn't confirm the blood type.");
      },
    });
  }
}

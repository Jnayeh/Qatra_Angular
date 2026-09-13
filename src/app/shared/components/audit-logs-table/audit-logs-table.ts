import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TableModule } from 'primeng/table';
import type { AuditLogEntry } from '@/app/shared/models/analytics.model';
import { formatTimestamp } from '@/app/shared/utils/date-utils';

@Component({
  selector: 'app-audit-logs-table',
  standalone: true,
  imports: [TableModule],
  template: `
    <p-table [value]="logs()" [rows]="logs().length" [tableStyle]="{ 'min-width': '50rem' }">
      <ng-template pTemplate="header">
        <tr>
          <th class="text-gray-500">Timestamp</th>
          <th class="text-gray-500">Action</th>
          <th class="text-gray-500">Entity</th>
          <th class="text-gray-500">User</th>
        </tr>
      </ng-template>
      <ng-template pTemplate="body" let-l>
        <tr class="hover:bg-gray-50 transition-colors">
          <td class="text-gray-900 text-sm whitespace-nowrap">{{ formatTimestamp(l.timestamp) }}</td>
          <td>
            <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
              {{ l.action }}
            </span>
          </td>
          <td class="text-gray-900">{{ l.entityType }}</td>
          <td class="text-gray-900 text-sm">#{{ l.userId }}</td>
        </tr>
      </ng-template>
    </p-table>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuditLogsTableComponent {
  readonly logs = input<AuditLogEntry[]>([]);
  protected readonly formatTimestamp = formatTimestamp;
}
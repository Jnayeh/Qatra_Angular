import { ChangeDetectionStrategy, Component, effect, input, signal } from '@angular/core';
import { toDataURL } from 'qrcode';

@Component({
  selector: 'app-qr-code',
  standalone: true,
  templateUrl: './qr-code.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QrCodeComponent {
  readonly value = input.required<string>();
  readonly size = input(240);
  readonly logoSrc = input('/qatra.svg');

  protected readonly dataUrl = signal('');
  protected readonly error = signal('');

  constructor() {
    effect(() => {
      const value = this.value();
      if (!value) {
        this.dataUrl.set('');
        return;
      }
      toDataURL(value, {
        // High error correction so the centered logo doesn't break scanning.
        errorCorrectionLevel: 'H',
        margin: 1,
        width: this.size() * 2,
        color: { dark: '#111827', light: '#ffffff' },
      })
        .then((url) => {
          this.dataUrl.set(url);
          this.error.set('');
        })
        .catch(() => {
          this.dataUrl.set('');
          this.error.set('Failed to render QR code');
        });
    });
  }
}

export function yAxisMax(top: number): number {
  if (top <= 10) return 10;
  if (top <= 50) return 50;
  if (top <= 100) return 100;
  return Math.pow(10, Math.ceil(Math.log10(top)));
}

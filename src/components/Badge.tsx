export function Badge({ label, tone }: { label: string; tone: string }) {
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-sm ${tone}`}>{label}</span>;
}

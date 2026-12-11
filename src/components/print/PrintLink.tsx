export function PrintLink({ href, label }: { href: string; label: string }) {
  return <a href={href} target="_blank" rel="noopener noreferrer" className="rounded-md border border-brown-900 px-3 py-1 text-sm">طباعة {label}</a>;
}

"use client";
export function PrintButton() {
  return (
    <button onClick={() => window.print()} className="rounded-md bg-brown-900 text-gold-500 px-5 py-2">
      طباعة / حفظ PDF
    </button>
  );
}

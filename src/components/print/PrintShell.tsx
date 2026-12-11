import { company } from "@/lib/company";
import { idNum } from "@/lib/format";
import { PrintButton } from "./PrintButton";

/** A4 document frame: toolbar (hidden when printing), black brand header with the logo, footer with company contacts. */
export function PrintShell({ title, number, date, children }: { title: string; number?: string | number; date: string; children: React.ReactNode }) {
  const contact = [company.address, company.phone, company.email].filter(Boolean).join(" · ");
  return (
    <>
      <div className="doc-toolbar no-print">
        <PrintButton />
        <span className="text-sm opacity-70">من نافذة الطباعة اختار "Save as PDF" أو "حفظ كـ PDF" عشان تطلع ملف.</span>
      </div>
      <article className="doc">
        <header className="doc-head">
          <div className="doc-logo" role="img" aria-label={company.name} />
          <div>
            <h1>{company.name}</h1>
            <small>{company.nameEn}</small>
            {contact && <small>{contact}</small>}
          </div>
          <div className="doc-meta">
            <strong>{title}</strong>
            {number != null && <span>رقم {typeof number === "number" ? idNum(number) : number}</span>}
            <br /><span>{date}</span>
          </div>
        </header>
        {children}
        <footer className="doc-foot">{company.name}{contact ? ` — ${contact}` : ""}</footer>
      </article>
    </>
  );
}

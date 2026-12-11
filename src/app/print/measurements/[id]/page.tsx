import { notFound } from "next/navigation";
import { printGuard } from "@/lib/print-guard";
import { getInspection } from "@/services/inspection.service";
import { fmtDate } from "@/lib/time";
import { PrintShell } from "@/components/print/PrintShell";
import { Kv, Signatures } from "@/components/print/parts";

export const dynamic = "force-dynamic";

export default async function PrintMeasurements({ params }: { params: Promise<{ id: string }> }) {
  const actor = await printGuard(["inspection:create", "inspection:execute"]);
  const { id } = await params;
  const i = await getInspection(actor, id);
  if (!i) notFound();
  const blanks = Math.max(0, 12 - i.measurements.length);
  return (
    <PrintShell title="نموذج المقاسات" number={i.number} date={fmtDate.format(i.completedAt ?? i.scheduledAt ?? i.createdAt)}>
      <Kv items={[["العميل", i.customer.name], ["الموبايل", <span dir="ltr">{i.customer.phone}</span>], ["العنوان", i.customer.address], ["الفني", i.technicianId ? i.names[i.technicianId] : ""]]} />
      <table>
        <thead><tr><th>#</th><th>الغرفة / الشباك</th><th className="num">العرض (م)</th><th className="num">الارتفاع (م)</th><th>ملاحظات فنية</th></tr></thead>
        <tbody>
          {i.measurements.map((m, k) => (
            <tr key={m.id}><td>{(k + 1).toLocaleString("ar-EG")}</td><td>{m.label}</td><td className="num">{Number(m.widthM).toLocaleString("ar-EG")}</td><td className="num">{Number(m.heightM).toLocaleString("ar-EG")}</td><td>{m.notes}</td></tr>
          ))}
          {Array.from({ length: blanks }).map((_, k) => (
            <tr key={`b${k}`} style={{ height: 30 }}><td>{(i.measurements.length + k + 1).toLocaleString("ar-EG")}</td><td /><td /><td /><td /></tr>
          ))}
        </tbody>
      </table>
      <Signatures labels={["توقيع الفني", "توقيع العميل"]} />
    </PrintShell>
  );
}

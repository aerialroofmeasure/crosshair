import { PageHeader } from "@/components/portal/page-header";
import { ReportTester } from "@/components/admin/report-tester";

export const metadata = { title: "Admin · Report Tester" };
export const dynamic = "force-dynamic";

export default function AdminReportTesterPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Admin · Tools"
        title="Report tester"
        description="Generate and preview a measurement report without creating an order. Upload a dab/xml export and the labelled property photos, then open a print-ready PDF."
      />
      <div className="mt-8">
        <ReportTester />
      </div>
    </div>
  );
}

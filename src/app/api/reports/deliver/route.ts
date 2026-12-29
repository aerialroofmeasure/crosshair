import { NextResponse } from "next/server";
import { Resend } from "resend";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { assertStaff } from "@/lib/profile";
import { formatRef } from "@/lib/orders";
import { siteConfig } from "@/lib/site-config";
import { reportReadyEmail } from "@/lib/email";
import { fetchCurrentReportVersion } from "@/lib/report/store";

/**
 * POST /api/reports/deliver — finalize an order whose report was generated here.
 * Body: { orderId }. Requires a current report version to exist; marks the order
 * delivered and emails the customer. Separate from generate so the operator can
 * save/iterate versions before delivering.
 */
export async function POST(req: Request) {
  const guard = await assertStaff();
  if (!guard.ok) return NextResponse.json({ error: guard.error }, { status: guard.status });
  const isAdmin = guard.profile!.role === "admin";

  let body: { orderId?: string };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid body" }, { status: 400 }); }
  const orderId = String(body.orderId || "");
  if (!orderId) return NextResponse.json({ error: "orderId required" }, { status: 400 });

  const admin = createSupabaseAdminClient();

  const { data: order, error } = await admin
    .from("orders")
    .select("id, status, assigned_to, customer_email, customer_name, order_number, service_name")
    .eq("id", orderId)
    .maybeSingle();
  if (error) { console.error("[reports/deliver] load", error); return NextResponse.json({ error: "Couldn't load the order." }, { status: 500 }); }
  if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  if (order.status !== "in_progress") return NextResponse.json({ error: "Only in-progress orders can be delivered." }, { status: 409 });
  if (!isAdmin && order.assigned_to !== guard.user!.id) return NextResponse.json({ error: "This order is assigned to someone else." }, { status: 403 });

  const current = await fetchCurrentReportVersion(orderId);
  if (!current) return NextResponse.json({ error: "Generate and save a report before delivering." }, { status: 409 });

  try {
    const { error: upErr } = await admin
      .from("orders")
      .update({ status: "delivered", completed_by: guard.user!.id, completed_at: new Date().toISOString() })
      .eq("id", orderId);
    if (upErr) throw upErr;
  } catch (e) {
    console.error("[reports/deliver] status", e);
    return NextResponse.json({ error: "Couldn't finalize the order." }, { status: 500 });
  }

  if (process.env.RESEND_API_KEY && order.customer_email) {
    try {
      const resend = new Resend(process.env.RESEND_API_KEY);
      const mail = reportReadyEmail({ customerName: order.customer_name, ref: formatRef(order.order_number), serviceName: order.service_name });
      await resend.emails.send({
        from: `Aerial Roof Measure <${siteConfig.email.orders}>`,
        to: [order.customer_email],
        replyTo: siteConfig.email.support,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
      });
    } catch (e) {
      console.error("[reports/deliver] email", e);
    }
  }

  return NextResponse.json({ ok: true });
}

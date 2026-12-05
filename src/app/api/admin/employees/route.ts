import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { assertAdmin } from "@/lib/profile";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * POST /api/admin/employees — create a new employee account.
 * Body: { email, full_name, password }
 * Creates the auth user (email pre-confirmed) and ensures a profile row
 * with role=employee.
 */
export async function POST(req: Request) {
  const guard = await assertAdmin();
  if (!guard.ok) return NextResponse.json({ error: guard.error }, { status: guard.status });

  let body: { email?: string; full_name?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const email = (body.email ?? "").trim().toLowerCase();
  const fullName = (body.full_name ?? "").trim();
  const password = body.password ?? "";

  if (!EMAIL_RE.test(email)) return NextResponse.json({ error: "Enter a valid email." }, { status: 400 });
  if (password.length < 8) return NextResponse.json({ error: "Temporary password must be 8+ characters." }, { status: 400 });

  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName, role: "employee" },
    });
    if (error) {
      // If the email already exists, surface the existing account's role so the
      // admin can choose to promote a customer instead of hitting a dead end.
      if (/already|registered|exists/i.test(error.message)) {
        const { data: existing } = await admin
          .from("profiles")
          .select("id, email, full_name, role")
          .eq("email", email)
          .maybeSingle();
        if (existing) {
          return NextResponse.json({ error: "exists", conflict: existing }, { status: 409 });
        }
        return NextResponse.json({ error: "An account with that email already exists." }, { status: 409 });
      }
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const userId = data.user?.id;
    if (userId) {
      // Ensure the profile reflects the employee role (covers a missing trigger).
      await admin
        .from("profiles")
        .upsert(
          { id: userId, email, full_name: fullName, role: "employee", is_active: true },
          { onConflict: "id" }
        );
    }

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[admin/employees POST] failed", e);
    return NextResponse.json({ error: "Couldn't create the employee." }, { status: 500 });
  }
}

/**
 * PATCH /api/admin/employees — manage an existing employee.
 * Body: { id, action: 'enable' | 'disable' | 'reset_password' | 'rename' | 'set_role', password?, full_name?, role? }
 * set_role flips a profile between 'customer' and 'employee' (never 'admin',
 * never the founder/admin account) — used to promote a customer or demote an employee.
 */
export async function PATCH(req: Request) {
  const guard = await assertAdmin();
  if (!guard.ok) return NextResponse.json({ error: guard.error }, { status: guard.status });

  let body: { id?: string; action?: string; password?: string; full_name?: string; role?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!body.id || !body.action) return NextResponse.json({ error: "id and action required" }, { status: 400 });

  const admin = createSupabaseAdminClient();

  try {
    switch (body.action) {
      case "enable":
      case "disable": {
        const isActive = body.action === "enable";
        const { error } = await admin.from("profiles").update({ is_active: isActive }).eq("id", body.id);
        if (error) throw error;
        // Also (un)ban at the auth layer so a disabled employee can't sign in.
        await admin.auth.admin.updateUserById(body.id, {
          ban_duration: isActive ? "none" : "876000h", // ~100 years
        });
        return NextResponse.json({ ok: true });
      }
      case "reset_password": {
        if (!body.password || body.password.length < 8) {
          return NextResponse.json({ error: "Password must be 8+ characters." }, { status: 400 });
        }
        const { error } = await admin.auth.admin.updateUserById(body.id, { password: body.password });
        if (error) throw error;
        return NextResponse.json({ ok: true });
      }
      case "rename": {
        const fullName = (body.full_name ?? "").trim();
        const { error } = await admin.from("profiles").update({ full_name: fullName }).eq("id", body.id);
        if (error) throw error;
        await admin.auth.admin.updateUserById(body.id, { user_metadata: { full_name: fullName, role: "employee" } });
        return NextResponse.json({ ok: true });
      }
      case "set_role": {
        const nextRole = body.role;
        if (nextRole !== "employee" && nextRole !== "customer") {
          return NextResponse.json({ error: "Role must be employee or customer." }, { status: 400 });
        }
        // Inspect the target first — the single admin (founder) is never
        // reassignable through this endpoint, and we can't touch a missing row.
        const { data: target } = await admin
          .from("profiles")
          .select("role, full_name, is_active")
          .eq("id", body.id)
          .maybeSingle();
        if (!target) return NextResponse.json({ error: "Account not found." }, { status: 404 });
        if (target.role === "admin") {
          return NextResponse.json({ error: "The admin account can't be changed here." }, { status: 403 });
        }
        if (target.role === nextRole) {
          return NextResponse.json({ ok: true }); // already there — no-op
        }
        // Promoting a customer should also make sure they're active so they can sign in.
        const patch =
          nextRole === "employee"
            ? { role: nextRole, is_active: true }
            : { role: nextRole };
        const { error } = await admin.from("profiles").update(patch).eq("id", body.id);
        if (error) throw error;
        // Keep auth metadata in step (updateUserById merges user_metadata keys).
        await admin.auth.admin.updateUserById(body.id, {
          user_metadata: { full_name: target.full_name ?? "", role: nextRole },
        });
        // If they were previously disabled as an employee and we're promoting,
        // lift any auth-level ban so the account can actually sign in.
        if (nextRole === "employee") {
          await admin.auth.admin.updateUserById(body.id, { ban_duration: "none" });
        }
        return NextResponse.json({ ok: true });
      }
      default:
        return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
  } catch (e) {
    console.error("[admin/employees PATCH] failed", e);
    return NextResponse.json({ error: "Couldn't update the employee." }, { status: 500 });
  }
}

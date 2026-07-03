import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import type { Invoice, InvoiceLineItem } from "./types";

export async function getOrgInvoices(orgId: string, limit = 50): Promise<Invoice[]> {
  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("invoices")
      .select(`
        id, organization_id, subscription_id, invoice_number,
        invoice_type, status, amount_cents, currency,
        period_start, period_end, due_date, paid_at, created_at,
        invoice_line_items (
          description, line_type, quantity, unit_amount_cents, total_cents
        )
      `)
      .eq("organization_id", orgId)
      .order("created_at", { ascending: false })
      .limit(Math.min(limit, 200));

    if (error || !data) return [];

    return data.map((row) => ({
      id:             row.id,
      organizationId: row.organization_id,
      subscriptionId: row.subscription_id,
      invoiceNumber:  row.invoice_number,
      invoiceType:    row.invoice_type as Invoice["invoiceType"],
      status:         row.status as Invoice["status"],
      amountCents:    row.amount_cents,
      currency:       row.currency,
      periodStart:    row.period_start,
      periodEnd:      row.period_end,
      dueDate:        row.due_date,
      paidAt:         row.paid_at,
      createdAt:      row.created_at,
      lineItems:      (row.invoice_line_items as Array<Record<string, unknown>>)?.map((li) => ({
        description:      li.description as string,
        lineType:         li.line_type as InvoiceLineItem["lineType"],
        quantity:         li.quantity as number,
        unitAmountCents:  li.unit_amount_cents as number,
        totalCents:       li.total_cents as number
      })) ?? []
    }));
  } catch {
    return [];
  }
}

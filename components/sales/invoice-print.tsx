"use client";

import { ArrowLeft, Printer } from "lucide-react";
import { Hydrated, NotFoundState } from "@/components/layout/page";
import { LogoMark } from "@/components/brand/logo";
import { Button, ButtonLink } from "@/components/ui/button";
import { lineTotal, totals } from "@/lib/domain/money";
import { formatDate, formatINR, formatNumber } from "@/lib/format";
import { useInventory } from "@/lib/store/inventory-store";

const ONES = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function twoDigits(n: number): string {
  if (n < 20) return ONES[n]!;
  return `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ""}`;
}

function threeDigits(n: number): string {
  const h = Math.floor(n / 100);
  const r = n % 100;
  return [h ? `${ONES[h]} Hundred` : "", r ? twoDigits(r) : ""].filter(Boolean).join(" ");
}

/** Indian numbering: crore, lakh, thousand. */
export function rupeesInWords(amount: number): string {
  const rupees = Math.floor(amount);
  const paise = Math.round((amount - rupees) * 100);
  const parts: string[] = [];
  let n = rupees;
  const crore = Math.floor(n / 1e7);
  n %= 1e7;
  const lakh = Math.floor(n / 1e5);
  n %= 1e5;
  const thousand = Math.floor(n / 1e3);
  n %= 1e3;
  if (crore) parts.push(`${threeDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (n) parts.push(threeDigits(n));
  const words = parts.join(" ") || "Zero";
  return `Rupees ${words}${paise ? ` and ${twoDigits(paise)} Paise` : ""} Only`;
}

function InvoiceContent({ id }: { id: string }) {
  const data = useInventory();
  const so = data.sales[id];
  if (!so || so.status === "draft" || !so.invoicedAt) {
    return (
      <NotFoundState
        title="Invoice not available"
        description={
          so
            ? "This order is still a draft. Create the invoice first."
            : `${id} doesn't exist in this browser's data.`
        }
        action={<ButtonLink href={so ? `/sales/${so.id}` : "/sales"}>Back</ButtonLink>}
      />
    );
  }
  const customer = data.customers[so.customerId]!;
  const godown = data.godowns[so.godownId]!;
  const t = totals(so.lines);

  return (
    <div className="mx-auto flex w-full max-w-[880px] flex-col gap-4 px-4 py-6 md:px-6 print:max-w-none print:p-0">
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <ButtonLink href={`/sales/${so.id}`} variant="ghost">
          <ArrowLeft className="size-4" aria-hidden />
          Back to {so.id}
        </ButtonLink>
        <Button variant="primary" onClick={() => window.print()}>
          <Printer className="size-4" aria-hidden />
          Print / Save as PDF
        </Button>
      </div>

      <article className="print-plain rounded-lg border border-ink-200 bg-white p-6 shadow-xs md:p-10">
        <header className="flex flex-wrap items-start justify-between gap-6 border-b border-ink-200 pb-6">
          <div className="flex items-start gap-3">
            <LogoMark size={44} />
            <div className="flex flex-col">
              <span className="text-[18px] font-bold tracking-[-0.01em] text-ink-950">
                Kulkarni Home Distributors
              </span>
              <span className="text-small text-ink-500">
                Gala 14, Rahnal Logistics Park, Bhiwandi 421302, Maharashtra
              </span>
              <span className="text-small text-ink-500">
                GSTIN 27AAKFK5521H1ZP · +91 22 4012 7788
              </span>
            </div>
          </div>
          <div className="flex flex-col items-end text-right">
            <span className="caption">Tax invoice</span>
            <span className="font-mono text-[20px] font-semibold text-ink-950">{so.id}</span>
            {so.status === "cancelled" ? (
              <span className="mt-1 text-[13px] font-semibold text-danger uppercase">
                Cancelled
              </span>
            ) : null}
            {so.status === "paid" ? (
              <span className="mt-1 text-[13px] font-semibold text-success uppercase">Paid</span>
            ) : null}
          </div>
        </header>

        <section className="grid gap-6 border-b border-ink-200 py-6 sm:grid-cols-3">
          <div className="flex flex-col gap-1">
            <span className="caption">Bill to</span>
            <span className="text-[15px] font-semibold text-ink-950">{customer.name}</span>
            <span className="text-small text-ink-700">Attn: {customer.contact}</span>
            <span className="text-small text-ink-700">{customer.city}, Maharashtra</span>
            <span className="text-small text-ink-500">GSTIN {customer.gstin}</span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="caption">Ship from</span>
            <span className="text-[14px] font-medium text-ink-950">
              {godown.name} godown ({godown.code})
            </span>
            {so.customerRef ? (
              <span className="text-small text-ink-700">Customer ref: {so.customerRef}</span>
            ) : null}
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-small sm:justify-self-end">
            <dt className="text-ink-500">Invoice date</dt>
            <dd className="text-right text-ink-950">{formatDate(so.invoicedAt)}</dd>
            <dt className="text-ink-500">Due date</dt>
            <dd className="text-right text-ink-950">{so.dueDate ? formatDate(so.dueDate) : "—"}</dd>
            <dt className="text-ink-500">Terms</dt>
            <dd className="text-right text-ink-950">{customer.creditDays} days</dd>
          </dl>
        </section>

        <table className="mt-6 w-full border-collapse text-[14px]">
          <thead>
            <tr className="border-b border-ink-200">
              <th scope="col" className="py-2 pr-2 text-left caption">
                #
              </th>
              <th scope="col" className="py-2 pr-2 text-left caption">
                Item
              </th>
              <th scope="col" className="py-2 pr-2 text-right caption">
                Qty
              </th>
              <th scope="col" className="py-2 pr-2 text-right caption">
                Rate
              </th>
              <th scope="col" className="py-2 text-right caption">
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {so.lines.map((l, i) => {
              const item = data.items[l.itemId]!;
              return (
                <tr key={l.itemId} className="border-b border-ink-100">
                  <td className="py-2.5 pr-2 align-top text-ink-500 tabular-nums">{i + 1}</td>
                  <td className="py-2.5 pr-2">
                    <div className="font-medium text-ink-950">{item.name}</div>
                    <div className="font-mono text-[12px] text-ink-500">{item.sku}</div>
                  </td>
                  <td className="py-2.5 pr-2 text-right align-top tabular-nums">
                    {formatNumber(l.qty)} {item.unit}
                  </td>
                  <td className="py-2.5 pr-2 text-right align-top tabular-nums">
                    {formatINR(l.unitPrice)}
                  </td>
                  <td className="py-2.5 text-right align-top font-medium text-ink-950 tabular-nums">
                    {formatINR(lineTotal(l))}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="mt-6 flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-sm text-small text-ink-700">
            <span className="caption">Amount in words</span>
            <p className="mt-1 font-medium text-ink-950">{rupeesInWords(t.total)}</p>
            {so.notes ? <p className="mt-3 text-ink-500">Note: {so.notes}</p> : null}
          </div>
          <dl className="grid w-full max-w-[300px] grid-cols-[1fr_auto] gap-y-2 text-[14px]">
            <dt className="text-ink-500">Subtotal</dt>
            <dd className="text-right tabular-nums">{formatINR(t.subtotal)}</dd>
            <dt className="text-ink-500">CGST 9%</dt>
            <dd className="text-right tabular-nums">{formatINR(t.gst / 2)}</dd>
            <dt className="text-ink-500">SGST 9%</dt>
            <dd className="text-right tabular-nums">{formatINR(t.gst - t.gst / 2)}</dd>
            <dt className="border-t border-ink-200 pt-2 font-semibold text-ink-950">Total</dt>
            <dd className="border-t border-ink-200 pt-2 text-right text-[18px] font-semibold text-ink-950 tabular-nums">
              {formatINR(t.total)}
            </dd>
          </dl>
        </div>

        <footer className="mt-10 flex flex-wrap items-end justify-between gap-6 border-t border-ink-200 pt-6 text-[12px] text-ink-500">
          <span>
            This is a computer-generated invoice from Godown sample data. No signature required.
          </span>
          <span className="text-right">
            For Kulkarni Home Distributors
            <br />
            <span className="mt-6 inline-block text-ink-700">Authorised signatory</span>
          </span>
        </footer>
      </article>
    </div>
  );
}

export function InvoicePrintView({ id }: { id: string }) {
  return (
    <Hydrated>
      <InvoiceContent id={id} />
    </Hydrated>
  );
}

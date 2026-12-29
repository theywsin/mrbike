import { Price } from "@/components/store-price";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/server/admin/access";
import { operations, operationRows } from "@/server/admin/dashboard";
import { orderDate } from "@/components/order-format";
import { asciiDigits, localPhone } from "@/components/phone";

const numbers = new Intl.NumberFormat("fa-IR");
const paymentStatus = { pending: "در انتظار", paid: "پرداخت شده", failed: "ناموفق", review: "نیازمند بررسی", refunded: "بازپرداخت شده" };

function cells(section, row) {
  switch (section) {
    case "inventory": return [
      <Link key="product" href={`/admin/catalog/${row.target}`}>{row.title}</Link>, <bdi key="sku">{row.sku}</bdi>,
      numbers.format(row.on_hand), numbers.format(row.reserved), numbers.format(row.available),
    ];
    case "customers": return [row.name, <bdi dir="ltr" key="phone">{localPhone(row.phone)}</bdi>, numbers.format(row.orders), orderDate(row.joined)];
    case "payments": return [
      <Link key="order" href={`/admin/orders/${row.target}`}>{row.provider}</Link>, <Price key="amount" rial={row.amount_irr} />,
      paymentStatus[row.status], <bdi key="reference">{row.reference || "—"}</bdi>, orderDate(row.created_at),
    ];
    default: return [row.name || "—", row.entity, row.action, <bdi key="entity">{row.entity_id}</bdi>, orderDate(row.created_at)];
  }
}

export default async function OperationsPage({ params, searchParams }) {
  await requireAdmin();
  const { section } = await params;
  if (!Object.hasOwn(operations, section)) notFound();
  const config = operations[section];
  const query = await searchParams;
  const search = typeof query.q === "string" ? asciiDigits(query.q.trim().slice(0, 100)).replaceAll("\0", "") : "";
  const page = Math.max(1, Math.min(10000, Number.parseInt(query.page, 10) || 1));
  const { rows, more } = await operationRows(config, search, page);
  const href = (next) => "?" + new URLSearchParams({ q: search, page: String(next) });
  return <>
    <h1 className="page-title">{config.title}</h1>
    <section className="manager-card">
      <form className="manager-search">
        <label htmlFor="operation-search">جست‌وجو</label>
        <input id="operation-search" name="q" defaultValue={search} maxLength={100} />
        <button className="button account-secondary">جست‌وجو</button>
      </form>
      {rows.length ? <div className="manager-table"><table>
        <thead><tr>{config.columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr></thead>
        <tbody>{rows.map((row) => <tr key={row.id}>{cells(section, row).map((cell, index) => <td key={config.columns[index]} data-label={config.columns[index]}><span>{cell}</span></td>)}</tr>)}</tbody>
      </table></div> : <p className="empty-message">رکوردی یافت نشد.</p>}
      {(page > 1 || (more && page < 10000)) && <nav className="pagination" aria-label="صفحات نتایج">
        {page > 1 && <Link href={href(page - 1)}>قبلی</Link>}
        {more && page < 10000 && <Link href={href(page + 1)}>بعدی</Link>}
      </nav>}
    </section>
  </>;
}

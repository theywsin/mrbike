import Link from "next/link";
import { customerAddresses, requireCustomer } from "@/server/customer";
import { AddressManager } from "@/components/customer-actions";

export default async function AddressesPage({ searchParams }) {
  const fromCheckout = (await searchParams).next === "checkout";
  const user = await requireCustomer();
  const addresses = await customerAddresses(user.id);
  return <>
    {fromCheckout && <Link className="account-text-button" href="/checkout">بازگشت به تسویه‌حساب</Link>}
    <h1 className="page-title">نشانی‌های من</h1>
    <AddressManager addresses={addresses} />
  </>;
}

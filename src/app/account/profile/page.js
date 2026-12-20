import { requireCustomer } from "@/server/customer";
import { localPhone } from "@/components/phone";

export default async function ProfilePage() {
  const user = await requireCustomer();
  return <>
    <h1 className="page-title">پروفایل کاربری</h1>
    <div className="account-panel">
      <h2>شمارهٔ موبایل تأییدشده</h2>
      <p><bdi dir="ltr">{localPhone(user.phone)}</bdi></p>
    </div>
  </>;
}

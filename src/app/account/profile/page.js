import { requireCustomer } from "@/server/customer";
import { localPhone } from "@/components/phone";
import ProfileForm from "./form";

export default async function ProfilePage() {
  const user = await requireCustomer();
  return <>
    <h1 className="page-title">پروفایل کاربری</h1>
    <div className="account-panel profile-panel">
      <ProfileForm initialName={user.name} />
      <dl className="profile-phone">
        <dt>شمارهٔ موبایل تأییدشده</dt>
        <dd><bdi dir="ltr">{localPhone(user.phone)}</bdi></dd>
      </dl>
    </div>
  </>;
}

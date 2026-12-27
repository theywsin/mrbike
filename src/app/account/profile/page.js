import { requireCustomer } from "@/server/customer";
import { localPhone } from "@/components/phone";
import ProfileForm from "./form";
import SmsPreferences from "./sms-preferences";
import { getDatabase } from "@/server/db";

export default async function ProfilePage() {
  const user = await requireCustomer();
  const { rows: [preferences] } = await getDatabase().query("SELECT reminders,marketing FROM commerce.sms_preferences WHERE user_id=$1", [user.id]);
  return <>
    <h1 className="page-title">پروفایل کاربری</h1>
    <div className="account-panel profile-panel">
      <ProfileForm initialName={user.name} />
      <dl className="profile-phone">
        <dt>شمارهٔ موبایل تأییدشده</dt>
        <dd><bdi dir="ltr">{localPhone(user.phone)}</bdi></dd>
      </dl>
    </div>
    <section className="account-panel"><h2>ترجیحات پیامکی</h2><SmsPreferences preferences={preferences ?? {}} /></section>
  </>;
}

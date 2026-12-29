import Link from "next/link";
import AdminForm from "@/components/admin-form";
import { asciiDigits, localPhone } from "@/components/phone";
import { orderDate } from "@/components/order-format";
import { number } from "@/components/store-format";
import { requireAdmin } from "@/server/admin/access";
import { rideDashboard } from "@/server/admin/ride";
import "./settings.css";

export const metadata = { title: "مدیریت بازی | مستربایک" };

function Field({ name, label, value, digits, ...props }) {
  return <label>{label}
    <input name={name} defaultValue={value} inputMode="numeric" dir="ltr" maxLength={digits}
      pattern="[0-9۰-۹٠-٩]+" title="عدد صحیح وارد کنید" required {...props} />
  </label>;
}

function Settings({ settings: {id, revision, rules} }) {
  return <section className="manager-card race-settings">
    <div className="manager-heading">
      <h2>تنظیمات مستر بایک</h2>
      <a href="#records">مشاهدهٔ رکوردها ↓</a>
    </div>
    <p>تغییرات از دور بعد اعمال می‌شوند. مبلغ و اعتبار کدهای قبلی تغییر نمی‌کند.</p>
    <AdminForm entity="ride_settings" fixed={{id, revision}} label="ذخیره تنظیمات بازی">
      <div className="race-grid" key={revision}>
        <fieldset>
          <legend>سرعت و سکه‌ها</legend>
          <p>سرعت طی ۸۰ ثانیه به حداکثر می‌رسد. بازهٔ مجاز ۸ تا ۴۰ متر بر ثانیه است.</p>
          <div className="race-pair">
            <Field label="سرعت شروع" name="startSpeed" value={rules.startSpeed} digits={2} />
            <Field label="حداکثر سرعت" name="maxSpeed" value={rules.maxSpeed} digits={2} />
          </div>
          <label>تعداد سکه در هر ۳۶ متر
            <select name="coinCount" defaultValue={rules.coinCount}>
              {[1,2,3,4].map(n => <option value={n} key={n}>{number(n)} سکه</option>)}
            </select>
          </label>
          <p>جایزهٔ اول باید به سکه‌های بیشتری از یک بخش نیاز داشته باشد.</p>
        </fieldset>
        <fieldset>
          <legend>سطح‌های تخفیف</legend>
          <p>سکه و مبلغ هر سطح را بیشتر از سطح قبلی وارد کنید. سقف هر سطح ۵۰۰ سکه و ۱۰٬۰۰۰٬۰۰۰ تومان است.</p>
          {rules.prizes.map(([min, amount], i) => <div key={i} className="race-pair">
            <Field name={"threshold"+i} label="حداقل سکه" aria-label={"حداقل سکه سطح "+number(i+1)} value={min} digits={3} />
            <Field name={"amount"+i} label="مبلغ (تومان)" aria-label={"مبلغ به تومان سطح "+number(i+1)} value={amount} digits={8} />
          </div>)}
        </fieldset>
      </div>
    </AdminForm>
  </section>;
}

function Player({ player }) {
  const {name, phone, best, score, coins, started, run, user_id} = player;
  const fixed = {id: run, user: user_id, previous: best};
  const identity = localPhone(phone) || name;
  return <li>
    <div className="race-line">
      <div><strong>{name || "بازیکن"}</strong><bdi dir="ltr">{localPhone(phone)}</bdi></div>
      <div>رکورد <strong>{number(best)}</strong></div>
      <div>آخرین دور · {orderDate(started)}
        <small>{score == null ? "نتیجه ثبت نشده" : number(score)+" امتیاز · "+number(coins)+" سکه"}</small>
      </div>
    </div>
    <details>
      <summary>ویرایش رکورد</summary>
      <div className="race-change">
        <AdminForm entity="ride_record" fixed={fixed} label="ثبت رکورد"
          confirmMessage={`رکورد بازیکن ${identity} تغییر کند؟`}>
          <Field key={best} label="امتیاز جدید" name="best" value={best} digits={6}/>
        </AdminForm>
        {best > 0 && <AdminForm entity="ride_record" fixed={{...fixed, best:0}} label="صفر کردن رکورد"
          confirmMessage={`رکورد ${number(best)} امتیازی ${identity} صفر شود؟ کد تخفیف و نتیجهٔ آخرین دور تغییر نمی‌کنند.`}>
          <span>بدون تغییر جایزه</span>
        </AdminForm>}
      </div>
    </details>
  </li>;
}

export default async function RideAdmin({ searchParams }) {
  await requireAdmin();
  const query = await searchParams;
  const search = typeof query.q === "string" ? asciiDigits(query.q.trim().slice(0,100)).replaceAll("\0","") : "";
  const page = Math.max(1, Math.min(10000, Number.parseInt(query.page,10) || 1));
  const {settings, totals, players, more} = await rideDashboard(search,page);
  const href = next => "?" + new URLSearchParams({ q:search, page:String(next) }) + "#records";
  return <>
    <div className="manager-heading">
      <h1 className="page-title">مدیریت بازی</h1>
      <Link href="/ride" className="button account-secondary">اجرای بازی ↗</Link>
    </div>
    <div className="manager-stats">
      {[["بازیکنان",totals.players],["بالاترین رکورد",totals.highest],["کدهای صادرشده",totals.issued],["کدهای مصرف‌شده",totals.used]].map(([label,count]) =>
        <div className="manager-card" key={label}>{label}<strong>{number(count)}</strong></div>)}
    </div>
    <Settings settings={settings} />
    <section className="manager-card race-records" id="records">
      <h2>رکورد بازیکنان</h2>
      <p>فقط کاربران واردشده، به ترتیب بیشترین امتیاز. تغییر رکورد، سکه یا کد تخفیف ایجاد نمی‌کند.</p>
      <form className="manager-search" action="/admin/ride#records">
        <input aria-label="جست‌وجوی بازیکن" name="q" placeholder="نام یا شماره موبایل" maxLength={100} defaultValue={search}/>
        <button className="button account-secondary">جست‌وجو</button>
        {search && <Link href="/admin/ride#records">پاک کردن جست‌وجو</Link>}
      </form>
      {players.length ? <ul>{players.map(player => <Player key={player.user_id} player={player}/>)}</ul> :
        <p className="empty-message">{search || page>1 ? "بازیکنی پیدا نشد." : "هنوز کسی با حساب کاربری بازی نکرده است."}</p>}
      {(page>1 || more) && <nav className="pagination" aria-label="صفحات رکوردها">
        {page>1 && <Link href={href(page-1)}>قبلی</Link>}
        {more && <Link href={href(page+1)}>بعدی</Link>}
      </nav>}
    </section>
  </>;
}

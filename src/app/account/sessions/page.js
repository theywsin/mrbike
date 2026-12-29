import { getDatabase } from "@/server/db";
import { requireCustomer } from "@/server/customer";
import { RideArt } from "@/components/ride-art";
import RevokeSession from "./revoke-session";

const date = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Tehran",
});

function deviceName(value = "") {
  const agent = value ?? "";
  const browser = /Edg(?:A|iOS)?\//.test(agent) ? "Edge" :
    /Firefox\/|FxiOS\//.test(agent) ? "Firefox" :
    /Chrome\/|CriOS\//.test(agent) ? "Chrome" : /Safari\//.test(agent) ? "Safari" : "";
  const platform = /Android/.test(agent) ? "اندروید" : /iPhone|iPad/.test(agent) ? "آیفون یا آیپد" :
    /Windows/.test(agent) ? "ویندوز" : /Macintosh/.test(agent) ? "مک" : /Linux/.test(agent) ? "لینوکس" : "";
  return [browser, platform].filter(Boolean).join(" · ") || "دستگاه ناشناس";
}

export default async function SessionsPage() {
  const customer = await requireCustomer();
  const { rows } = await getDatabase().query(`
    SELECT id, "createdAt", "expiresAt", "userAgent"
    FROM public.session WHERE "userId"=$1 AND "expiresAt">now()
    ORDER BY (id=$2) DESC, "createdAt" DESC, id
  `, [customer.id, customer.sessionId]);
  return <>
    <div className="customer-heading">
      <h1 className="page-title">نشست‌های فعال</h1>
      <RideArt name="shield" className="session-shield" />
    </div>
    <ul className="account-list">
      {rows.map((entry) => <li className="account-panel order-row" key={entry.id}>
        <div>
          <h2><bdi>{deviceName(entry.userAgent)}</bdi></h2>
          <p>زمان ورود <bdi>{date.format(entry.createdAt)}</bdi></p>
          <p>انقضا <bdi>{date.format(entry.expiresAt)}</bdi></p>
        </div>
        {entry.id === customer.sessionId ? <span className="customer-order-status">نشست فعلی</span> : <RevokeSession id={entry.id} />}
      </li>)}
    </ul>
  </>;
}

import { headers } from "next/headers";
import { customerFromHeaders } from "@/server/customer";
import { getDatabase } from "@/server/db";
import Ride from "./ride";
import "./ride.css";

export const metadata = { title:{absolute:"مستر بایک | بابل تا دریاکنار"} };

export default async function RidePage() {
  const user = await customerFromHeaders(await headers());
  const { rows: [settings] } = await getDatabase().query("SELECT rules FROM commerce.ride_settings");
  const profile = user && (await getDatabase().query(`
    SELECT coalesce((SELECT best FROM commerce.riders WHERE user_id=$1),0) AS best,
      (SELECT code FROM commerce.coupons WHERE ride_owner=$1 AND active AND redeemed_order IS NULL
      AND ends_at>now() ORDER BY ends_at DESC LIMIT 1) AS code`,[user.id])).rows[0];
  return <Ride initialRules={settings.rules} signed={Boolean(user)} best={profile?.best ?? 0} code={profile?.code ?? null} />;
}

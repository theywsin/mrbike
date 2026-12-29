import "server-only";
import { getDatabase } from "@/server/db";
import { CommerceError } from "@/server/commerce/cart";
import { inTransaction } from "@/server/commerce/reservations.mjs";
import { audit } from "./access";
import { integer, invalid, text, uuid } from "./fields";

function value(raw, min, max) {
  if (typeof raw !== "string" && typeof raw !== "number") invalid();
  const result = Number(integer(raw, max));
  if (result < min) invalid();
  return result;
}

export function saveRideSettings(actor, input) {
  const revision = value(input.revision, 1, 2147483647);
  // At 30 Hz a step must stay narrower than the 1.4 m obstacle hit zone.
  const startSpeed = value(input.startSpeed, 8, 40);
  const maxSpeed = value(input.maxSpeed, 8, 40);
  const coinCount = value(input.coinCount, 1, 4);
  if (startSpeed > maxSpeed) throw new CommerceError("RIDE_SPEED", 400);
  const prizes = [0, 1, 2].map(i => [
    value(input["threshold" + i], 1, 500),
    value(input["amount" + i], 1, 10000000),
  ]);
  if (prizes[0][0] <= coinCount) throw new CommerceError("RIDE_IDLE", 400);
  if (prizes.some(([min, amount], i) => i &&
    (min <= prizes[i-1][0] || amount <= prizes[i-1][1]))) throw new CommerceError("RIDE_TIERS", 400);
  const rules = { startSpeed, maxSpeed, coinCount, prizes };
  return inTransaction(getDatabase(), async client => {
    const { rows: [current] } = await client.query("SELECT * FROM commerce.ride_settings FOR UPDATE");
    if (revision !== current.revision) throw new CommerceError("RIDE_STALE");
    await client.query("UPDATE commerce.ride_settings SET rules=$1, revision=revision+1 WHERE id=$2", [rules, current.id]);
    await audit(client, actor, "ride_settings", current.id, "save_ride_settings", { before: current.rules, after: rules });
    return { id: current.id };
  });
}

export function saveRideRecord(actor, input) {
  const run = uuid(input.id);
  const user = text(input.user, 255);
  const before = value(input.previous, 0, 2147483647);
  const best = value(input.best, 0, 999999);
  return inTransaction(getDatabase(), async client => {
    const { rowCount } = await client.query(`
      UPDATE commerce.riders SET best=$1
      WHERE user_id=$2 AND run=$3 AND best=$4`, [best, user, run, before]);
    if (!rowCount) throw new CommerceError("RIDE_STALE");
    await audit(client, actor, "ride_record", run, best ? "edit_ride_record" : "reset_ride_record",
      { user, before, after: best });
    return { id: run };
  });
}

export async function rideDashboard(search, page) {
  const db = getDatabase();
  const [settings, totals, players] = await Promise.all([
    db.query("SELECT id, revision, rules FROM commerce.ride_settings"),
    db.query(`SELECT count(*) AS players, coalesce(max(best),0) AS highest,
      (SELECT count(*) FROM commerce.coupons WHERE ride_owner IS NOT NULL) AS issued,
      (SELECT count(*) FROM commerce.coupons WHERE ride_owner IS NOT NULL AND redeemed_order IS NOT NULL) AS used
      FROM commerce.riders`),
    db.query(`SELECT r.user_id, r.run, r.started, r.best, r.result->>'coins' AS coins,
        r.result->>'score' AS score, u.name, u."phoneNumber" AS phone
      FROM commerce.riders r JOIN public."user" u ON u.id=r.user_id
      WHERE strpos(lower(concat_ws(' ',u.name,u."phoneNumber",regexp_replace(u."phoneNumber",'^\\+98','0'))),lower($1)) > 0
      ORDER BY r.best DESC, r.user_id LIMIT 21 OFFSET $2`, [search, (page-1)*20]),
  ]);
  return { settings: settings.rows[0], totals: totals.rows[0], players: players.rows.slice(0,20), more: players.rows.length > 20 };
}

import { randomBytes, randomInt, randomUUID } from "node:crypto";
import { getDatabase } from "@/server/db";
import { customerFromHeaders } from "@/server/customer";
import { privateJson, isSameOrigin, readSmallJson } from "@/server/auth/http";
import { inTransaction } from "@/server/commerce/reservations.mjs";
import { replay, score, prize, hz } from "@/ride/engine.mjs";

export async function GET() {
  const { rows: [settings] } = await getDatabase().query("SELECT rules FROM commerce.ride_settings");
  return privateJson(settings.rules);
}

export async function POST(request) {
  if (!isSameOrigin(request)) return privateJson({},403);
  const user = await customerFromHeaders(request.headers);
  if (!user) return privateJson({},401);
  const input = await readSmallJson(request,400000);
  if (input?.action === "start") {
    const {rows:[run]} = await getDatabase().query(`
      INSERT INTO commerce.riders(user_id,run,seed,rules)
      SELECT $1,$2,$3,rules FROM commerce.ride_settings WHERE singleton
      ON CONFLICT(user_id) DO UPDATE SET run=excluded.run, seed=excluded.seed, rules=excluded.rules, started=now(), result=null
        WHERE commerce.riders.started < now()-interval '2 seconds'
      RETURNING run,seed,best,rules`,[user.id,randomUUID(),randomInt(2**32)]);
    return run ? privateJson({...run,seed:Number(run.seed)}) : privateJson({},429);
  }
  if (input?.action !== "finish" || typeof input.run !== "string") return privateJson({},400);
  return inTransaction(getDatabase(),async client => {
    const {rows:[row]} = await client.query(`
      SELECT *,extract(epoch from (now()-started)) AS elapsed FROM commerce.riders
      WHERE user_id=$1 FOR UPDATE`,[user.id]);
    if (!row || row.run !== input.run) return privateJson({},409);
    if (row.result) return privateJson({...row.result,best:row.best});
    if (row.elapsed>7200 || input.ticks>Math.floor(row.elapsed*hz)+2) return privateJson({},422);
    const state = replay(Number(row.seed),input.ticks,input.moves,row.rules);
    if (!state) return privateJson({},422);
    const result = {coins:state.coins, score:score(state), best:Math.max(row.best,score(state))};
    const amount = prize(state.coins,row.rules);
    if (amount) {
      const code = "RIDE-"+randomBytes(10).toString("hex").toUpperCase();
      const {rowCount} = await client.query(`
        INSERT INTO commerce.coupons(code,kind,value,minimum_irr,ends_at,active,ride_owner,ride_day)
        VALUES ($1,'fixed',$2,5000000,now()+interval '24 hours',true,$3,(now() AT TIME ZONE 'Asia/Tehran')::date)
        ON CONFLICT(ride_owner,ride_day) DO NOTHING`,[code,amount*10,user.id]);
      if (rowCount) Object.assign(result,{code,amount});
      else result.dailyLimit=true;
    }
    await client.query("UPDATE commerce.riders SET result=$2,best=$3 WHERE user_id=$1",[user.id,result,result.best]);
    return privateJson(result);
  });
}

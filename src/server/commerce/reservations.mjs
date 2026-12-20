export async function inTransaction(pool, run) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await run(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function settleReservation(client, orderId, sold) {
  const { rowCount } = await client.query(`
    UPDATE commerce.order_reservations SET state = $2
    WHERE order_id = $1 AND state = 'held'
  `, [orderId, sold ? "consumed" : "released"]);
  if (!rowCount) return false;

  // Inventory rows are always acquired in variant order, including at checkout.
  const { rows } = await client.query(`
    SELECT i.variant_id, oi.quantity FROM commerce.order_items oi
    JOIN commerce.inventory i ON i.variant_id = oi.variant_id
    WHERE oi.order_id = $1 ORDER BY i.variant_id FOR UPDATE OF i
  `, [orderId]);
  for (const { variant_id, quantity } of rows) {
    await client.query(`
      UPDATE commerce.inventory SET reserved = reserved - $2, on_hand = on_hand - $3
      WHERE variant_id = $1
    `, [variant_id, quantity, sold ? quantity : 0]);
  }
  return true;
}

export async function expireOrder(client, order) {
  if (order.status !== "pending" || !order.due) return false;
  await settleReservation(client, order.id, false);
  await client.query("UPDATE commerce.orders SET status = 'expired' WHERE id = $1", [order.id]);
  return true;
}

export async function expireReservations(pool, batch = 40) {
  let processed = 0;
  while (processed < batch) {
    const found = await inTransaction(pool, async (client) => {
      const { rows: [order] } = await client.query(`
        SELECT o.id, o.status, true AS due FROM commerce.orders o
        JOIN commerce.order_reservations r ON r.order_id = o.id AND r.state = 'held'
        WHERE o.status = 'pending' AND o.expires_at <= now()
        ORDER BY o.expires_at LIMIT 1 FOR UPDATE OF o SKIP LOCKED
      `);
      if (order) await expireOrder(client, order);
      return Boolean(order);
    });
    if (!found) break;
    processed++;
  }
  return processed;
}

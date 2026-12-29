import "server-only";
import { getDatabase } from "./db";
import { isUuid } from "./customer";
import { CommerceError } from "./commerce/cart";
import { inTransaction } from "./commerce/reservations.mjs";
import { audit } from "./admin/access";

function text(value) {
  const cleaned = typeof value === "string" ? value.trim() : "";
  return cleaned.length >= 5 && cleaned.length <= 1000 && !cleaned.includes("\0") ? cleaned : null;
}

export async function publishedFeedback(productId) {
  const { rows: [data] } = await getDatabase().query(`
    SELECT count(*) FILTER (WHERE kind = 'review')::int AS count,
      avg(rating)::float AS average,
      ARRAY(SELECT row_to_json(review) FROM (
        SELECT id, rating, body FROM commerce.product_feedback
        WHERE product_id = $1 AND kind = 'review' AND status = 'published'
        ORDER BY created_at DESC, id LIMIT 20
      ) review) AS reviews,
      ARRAY(SELECT row_to_json(question) FROM (
        SELECT id, body, answer FROM commerce.product_feedback
        WHERE product_id = $1 AND kind = 'question' AND status = 'published'
        ORDER BY created_at DESC, id LIMIT 20
      ) question) AS questions
    FROM commerce.product_feedback WHERE product_id = $1 AND status = 'published'
  `, [productId]);
  return data;
}

export async function recentPublishedReviews() {
  const { rows } = await getDatabase().query(`
    SELECT f.id, f.rating, left(f.body, 240) AS body, length(f.body) > 240 AS shortened, p.slug, p.title
    FROM commerce.product_feedback f JOIN commerce.products p ON p.id = f.product_id
    WHERE f.kind = 'review' AND f.status = 'published' AND p.active
      AND ($1 OR p.source IS DISTINCT FROM 'mrbike-sample')
    ORDER BY f.created_at DESC, f.id LIMIT 3
  `, [process.env.CATALOG_DEMO === "1"]);
  return rows;
}

export async function submitFeedback(userId, input) {
  const { productId, kind, rating } = input ?? {};
  const body = text(input?.body);
  if (!isUuid(productId) || !body || !["review", "question"].includes(kind) ||
      (kind === "review" && (!Number.isInteger(rating) || rating < 1 || rating > 5))) {
    throw new CommerceError("INVALID_INPUT", 400);
  }
  const result = await getDatabase().query(`
    INSERT INTO commerce.product_feedback (product_id, user_id, kind, rating, body)
    SELECT id, $2, $3, $4, $5 FROM commerce.products WHERE id = $1 AND active
  `, [productId, userId, kind, kind === "review" ? rating : null, body]);
  if (!result.rowCount) throw new CommerceError("NOT_FOUND", 404);
}

export async function moderationQueue(status, offset) {
  const { rows } = await getDatabase().query(`
    SELECT f.id, f.kind, f.rating, f.body, f.answer, p.title, p.slug
    FROM commerce.product_feedback f JOIN commerce.products p ON p.id = f.product_id
    WHERE f.status = $1 ORDER BY f.created_at DESC, f.id LIMIT 21 OFFSET $2
  `, [status, offset]);
  return rows;
}

export async function moderateFeedback(actor, input) {
  const { id, action } = input;
  const answer = text(input.answer);
  if (!isUuid(id) || !["publish", "reject"].includes(action)) throw new CommerceError("INVALID_INPUT", 400);
  const status = action === "publish" ? "published" : "rejected";
  return inTransaction(getDatabase(), async (client) => {
    const { rows: [entry] } = await client.query(`
      SELECT kind, status FROM commerce.product_feedback WHERE id = $1 FOR UPDATE
    `, [id]);
    if (!entry || (entry.status !== "pending" && !(entry.status === "published" && action === "reject"))) {
      throw new CommerceError("NOT_FOUND", 404);
    }
    if (entry.kind === "question" && action === "publish" && !answer) throw new CommerceError("INVALID_INPUT", 400);
    await client.query(`
      UPDATE commerce.product_feedback SET status = $2, answer = $3 WHERE id = $1
    `, [id, status, entry.kind === "question" && action === "publish" ? answer : null]);
    await audit(client, actor, "product_feedback", id, action, { before: entry.status, after: status });
  });
}

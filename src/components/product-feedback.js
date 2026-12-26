import Link from "next/link";
import ProductFeedbackForm from "./product-feedback-form";
import { number } from "./store-format";

export default function ProductFeedback({ product, feedback, canSubmit }) {
  const loginUrl = `/login?product=${encodeURIComponent(product.slug)}`;
  return <div className="product-feedback" id="product-feedback">
    <section aria-labelledby="product-reviews-title">
      <h2 id="product-reviews-title">امتیاز و دیدگاه کاربران</h2>
      {feedback.count > 0 ? <>
        <p><strong>{number(Math.round(feedback.average * 10) / 10)} از ۵</strong> · {number(feedback.count)} دیدگاه</p>
        {feedback.count > feedback.reviews.length && <p>نمایش {number(feedback.reviews.length)} دیدگاه اخیر</p>}
        <ul className="feedback-list">{feedback.reviews.map(({ id, rating, body }) => <li key={id}>
          <strong>{number(rating)} از ۵</strong><p dir="auto">{body}</p>
        </li>)}</ul>
      </> : <p>هنوز دیدگاهی منتشر نشده است.</p>}
      {canSubmit ? <ProductFeedbackForm productId={product.id} kind="review" /> :
        <Link className="button account-secondary" href={loginUrl}>ورود برای ثبت دیدگاه</Link>}
    </section>
    <section aria-labelledby="product-questions-title">
      <h2 id="product-questions-title">پرسش و پاسخ</h2>
      {feedback.questions.length ? <ul className="feedback-list">{feedback.questions.map(({ id, body, answer }) => <li key={id}>
        <strong>پرسش</strong><p dir="auto">{body}</p>
        <strong>پاسخ فروشگاه</strong><p dir="auto">{answer}</p>
      </li>)}</ul> : <p>هنوز پرسش و پاسخی منتشر نشده است.</p>}
      {canSubmit ? <ProductFeedbackForm productId={product.id} kind="question" /> :
        <Link className="button account-secondary" href={loginUrl}>ورود برای ثبت پرسش</Link>}
    </section>
  </div>;
}

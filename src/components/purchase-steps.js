import Link from "next/link";
import { Icon } from "./store-icon";
import { number } from "./store-format";
import "./purchase-steps.css";

const stages = ["سبد خرید", "نشانی", "ارسال", "پرداخت"];

export default function PurchaseSteps({ current, onBack, busy }) {
  return <nav aria-label="مراحل خرید" className="purchase-steps">
    <ol>{stages.map((label, index) => {
      const step = index + 1;
      const done = step < current;
      const content = <><span aria-hidden="true">{done ? <Icon name="check" size={18} /> : number(step)}</span>{label}</>;
      return <li key={label} className={done ? "done" : ""} aria-current={step === current ? "step" : undefined}>
        {done && !busy ? step === 1 ? <Link href="/cart">{content}</Link> :
          <button type="button" onClick={() => onBack(step)}>{content}</button> :
          <div>{content}</div>}
      </li>;
    })}</ol>
  </nav>;
}

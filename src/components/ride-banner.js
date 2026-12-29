import Link from "next/link";
import { number } from "./store-format";
import { RideArt, Riders } from "./ride-art";
import { Icon } from "./store-icon";
import "./ride-banner.css";

export default function RideBanner({ best }) {
  const account = best != null;
  return <Link className={account ? "ride-banner ride-personal" : "ride-banner"} href="/ride" prefetch={false}>
    <div className="ride-banner-copy">
      <span className="ride-route">مستر بایک</span>
      <h2>{account ? "رکورد شما در بازی" : <>رکاب بزن، <em>تخفیف بگیر</em></>}</h2>
      <p>{account ? <>{number(best)} امتیاز</> : "با سینا یا نیما از بابل تا دریاکنار رکاب بزن و برای تخفیف خریدت سکه جمع کن."}</p>
      <span className="ride-invite">{account && best ? "ادامهٔ رقابت" : "شروع بازی"}<Icon name="arrow" size={19} /></span>
    </div>
    <div className="ride-banner-art">
      <Riders cycling={account} />
      <RideArt name="coin" className="ride-gold" />
      {!account && <RideArt name="tilted" className="ride-glint" />}
    </div>
  </Link>;
}

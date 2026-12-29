import Link from "next/link";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { ProductCard, Icon } from "@/components/store-ui";
import { guideProducts } from "@/server/catalog";
import { number } from "@/components/store-format";
import "@kashi-ui/css/components/progress.css";
import "./finder.css";

const steps = [
  ["route","بیشتر کجا رکاب می‌زنید؟",[
    ["city","شهر و رفت‌وآمد روزانه"],["mountain","کوهستان و مسیر خاکی"],
    ["road","جاده و مسیر طولانی"],["any","هنوز مطمئن نیستم"]]],
  ["budget","تا چه مبلغی در نظر دارید؟",[
    ["20","تا ۲۰ میلیون تومان"],["40","تا ۴۰ میلیون تومان"],
    ["70","تا ۷۰ میلیون تومان"],["any","بدون سقف قیمت"]]],
  ["sort","کدام ویژگی برایتان مهم‌تر است؟",[
    ["price-up","قیمت کمتر"],["popular","محبوبیت بر اساس دیدگاه‌ها"],["latest","تازه‌ترین محصولات"]]],
];

function href(answers) {
  const params = new URLSearchParams(answers.map(([value],i) => [steps[i][0],value]));
  return "/guide" + (params.size ? "?" + params : "") + "#finder";
}

export default async function BikeFinder({ values }) {
  const answers = [];
  for (const [key,,options] of steps) {
    const answer = options.find(([value]) => value === values[key]);
    if (!answer) break;
    answers.push(answer);
  }
  const index = answers.length;
  const step = steps[index];
  const products = step ? [] : await guideProducts(values.route,
    values.budget === "any" ? null : Number(values.budget)*10000000, values.sort);
  return <Card id="finder" className="bike-finder">
    <CardHeader>
      <strong>{step ? "مرحلهٔ " + number(index+1) + " از ۳" : "نتیجهٔ انتخاب شما"}</strong>
      {index > 0 && <Link href={href(answers.slice(0,-1))}>مرحلهٔ قبل</Link>}
    </CardHeader>
    <div className="k-progress" role="progressbar" aria-label="پیشرفت انتخاب دوچرخه" aria-valuenow={Math.min(3,index+1)} aria-valuemin={0} aria-valuemax={3}>
      <div className="k-progress__bar" style={{"--k-value":Math.min(100,(index+1)*100/3)+"%"}} />
    </div>
    <CardContent>
      {index > 0 && <div className="finder-tags">{answers.map(([key,label],i)=>
        <Link key={steps[i][0]} href={href(answers.slice(0,i))} aria-label={"تغییر انتخاب "+label}>{label} ×</Link>)}</div>}
      <CardTitle>{step ? step[1] : products.length ? "دوچرخه‌های موجود برای شما" : "مدل موجودی با این انتخاب‌ها پیدا نشد"}</CardTitle>
      {step ? <div className="finder-options">{step[2].map(option =>
        <Link key={option[0]} prefetch={false} href={href([...answers,option])}>{option[1]}<Icon name="arrow" size={18}/></Link>
      )}</div> : <>
        {products.length ? <div className="product-grid">{products.map(product =>
          <ProductCard key={product.slug} product={product} matchVariant />
        )}</div> : <p>مسیر یا سقف قیمت را از برچسب‌های بالا تغییر دهید.</p>}
        <Link className="button account-secondary" href={href([])}>انتخاب دوباره</Link>
      </>}
    </CardContent>
  </Card>;
}

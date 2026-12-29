import Image from "next/image";

export default function EmptyCartArt() {
  return <div className="cart-scene" aria-hidden="true">
    <svg viewBox="0 0 400 180" fill="none">
      <circle cx="200" cy="90" r="85" fill="currentColor" opacity=".1"/>
      <circle cx="200" cy="90" r="71" fill="currentColor" opacity=".1"/>
      <path d="M8 144C78 140 12 70 87 90C144 105 85 12 165 38S253 154 346 111Q383 93 349 66"
        stroke="currentColor" strokeWidth="2" strokeDasharray="5 6" strokeLinecap="round" opacity=".65"/>
      <path d="M348 65Q321 43 333 29C341 18 359 21 364 34Q369 47 348 65" fill="currentColor"/>
      <circle cx="348" cy="38" r="6" fill="white"/>
      <path d="M60 42h15m-7-7v14m241 86h12m-6-6v12" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/>
    </svg>
    <div><Image src="/ride/bikes-transparent.png" alt="" width={1774} height={887} sizes="800px" /></div>
  </div>;
}

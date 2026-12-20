export default function Loading() {
  return <div className="store-container page-shell brand-loading" role="status">
    <span className="brand-loading-word" dir="ltr" aria-hidden="true">
      {["MR", "BIKE"].map((word) => <span key={word}>{[...word].map((letter, index) =>
        <span key={letter} style={{ "--letter": index + (word === "MR" ? 0 : 2) }}>{letter}</span>)}</span>)}
    </span>
    <span className="sr-only">در حال بارگذاری مستربایک…</span>
  </div>;
}

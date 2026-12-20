export default function StoreProgress({ children }) {
  return <>
    <span className="store-cradle" aria-hidden="true"><span /><span /><span /><span /></span>
    <span>{children}</span>
  </>;
}

export default function OrderVariant({ attributes }) {
  const values = Object.entries(attributes ?? {});
  if (!values.length) return null;
  return <small>({values.map(([label, value]) => label + " " + String(value)).join("، ")})</small>;
}

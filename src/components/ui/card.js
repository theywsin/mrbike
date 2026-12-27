// Adapted from shadcn/ui (new-york-v4/card) for the store's CSS tokens.
export function Card({ className = "", ...props }) {
  return <section data-slot="card" className={`account-panel ${className}`} {...props} />;
}

export function CardHeader(props) {
  return <header data-slot="card-header" className="flex flex-wrap items-center justify-between gap-2" {...props} />;
}

export function CardTitle(props) {
  return <h2 data-slot="card-title" className="font-semibold" {...props} />;
}

export function CardContent(props) {
  return <div data-slot="card-content" className="min-w-0" {...props} />;
}

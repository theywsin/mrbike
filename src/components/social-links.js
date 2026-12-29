function SocialIcon({ href }) {
  const host = new URL(href).hostname.replace(/^www\./, "");
  let icon;
  if (host === "instagram.com") {
    icon = <>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4.25" />
      <circle cx="17.4" cy="6.7" r="1.15" fill="currentColor" stroke="none" />
    </>;
  } else if (host === "t.me" || host === "telegram.me") {
    icon = <path fill="currentColor" stroke="none" d="M2.2 10.7 20.6 3.5q2-.7 1.5 1.6l-3 14.4q-.4 1.9-2 1L11 16q-.9-.7.1-1.6l7.2-7q.5-.6-.3-.2L8.3 13.4q-.9.6-2 .2l-4.1-1.3q-2-.7 0-1.6Z"/>;
  } else if (host === "wa.me" || host === "whatsapp.com" || host.endsWith(".whatsapp.com")) {
    icon = <>
      <path d="M3 21.3 4.4 16.5a9.3 9.3 0 1 1 3.3 3.3Z" />
      <path stroke="none" fill="currentColor" d="M8 7q1.2-.8 1.7.2l1.1 2.4q.2.5-.8 1.5-.3.3.1.9 1.1 1.8 3.3 2.6.4.2.7-.2l1-1.2q.3-.3.8-.1l2.2 1.1q.5.2.2 1.3-.6 2.1-3.1 1.9-3.5-.5-6.5-3.9Q5.3 9.1 8 7Z" />
    </>;
  } else return null;
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">{icon}</svg>;
}

export default function SocialLinks({ links }) {
  if (!links.length) return null;
  return <nav className="footer-social" aria-label="شبکه‌های اجتماعی">
    {links.map(({ label, href }, i) => <a key={href+i} href={href} title={label} aria-label={label} target="_blank" rel="noopener noreferrer">
      <SocialIcon href={href} /><span>{label}</span>
    </a>)}
  </nav>;
}

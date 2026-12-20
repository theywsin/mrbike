const paths = {
  home: "m3 10 9-7 9 7v10h-6v-6H9v6H3Z",
  arrow: "M19 12H5m7-7-7 7 7 7",
  search: "m21 21-4.4-4.4M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z",
  cart: "M3 4h2l2.5 11h11l3-7H6m3 12h.01m9 0h.01",
  user: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m12-13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  menu: "M4 6h16M4 12h16M4 18h16",
  chevron: "m15 6-6 6 6 6",
  bike: "M5.5 18a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm13 0a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM5.5 14.5l4-7h4l5 7m-13 0H13l2.5-4M7 7.5h3m5-2h2l1.5 3",
  pin: "M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z",
  headset: "M4 13v-2a8 8 0 0 1 16 0v5a4 4 0 0 1-4 4h-3M4 13H3v4h4v-4Zm13 0h4v4h-4Z",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2",
  check: "m5 12 4 4L19 6",
  tools: "m15 6 3-3a5 5 0 0 1-6 7L5 17a2 2 0 1 0 3 3l7-7a5 5 0 0 0 7-6l-3 3-4-4Z",
  layers: "m12 3 9 5-9 5-9-5 9-5Zm9 9-9 5-9-5m18 4-9 5-9-5",
};

export function Icon({ name, size = 22 }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}


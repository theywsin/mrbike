import Image from "next/image";

// Crop each transparent sprite using its original pixel bounds.
const items = {
  coin: [422, 796, 143, 152],
  tilted: [223, 794, 121, 151],
  cone: [1249, 146, 99, 150],
  barrier: [1018, 65, 227, 244],
  car: [22, 34, 541, 271],
  crate: [700, 323, 168, 155],
  truck: [1103, 514, 411, 240],
  magnet: [837, 788, 153, 168],
  shield: [1044, 782, 140, 173],
  turn: [1325, 347, 186, 161],
};

export function RideArt({ name, className = "", large = false }) {
  const [x, y, width, height] = items[name];
  return <span aria-hidden="true" className={`ride-art ${className}`} style={{
    display: "block", width: "var(--art-width, 5rem)", aspectRatio: `${width}/${height}`,
    filter: "drop-shadow(var(--art-shadow, 0 6px 5px #0e14232b))",
  }}>
    <span style={{ display: "block", height: "100%", position: "relative", overflow: "hidden" }}>
      <Image src="/ride/items-transparent.png" alt="" width={1536} height={1024} sizes={large ? "1280px" : "768px"} draggable={false}
        style={{ position: "absolute", maxWidth: "none", width: 153600 / width + "%", height: "auto",
          left: -100 * x / width + "%", top: -100 * y / height + "%" }} />
    </span>
  </span>;
}

// The lower right corner of the riders sheet shows both cyclists in motion.
export function Riders({ cycling = false }) {
  return <span aria-hidden="true" style={{
    display: "block", overflow: "hidden", position: "relative",
    aspectRatio: cycling ? "440/417" : "1254/823",
  }}>
    <Image alt="" width={1254} height={1254} src="/ride/riders-transparent.png" sizes={cycling ? "640px" : "(max-width: 46rem) 96vw, 560px"}
      draggable={false} style={{ maxWidth: "none", height: "auto", position: "absolute",
        width: cycling ? "285%" : "100%", left: cycling ? "-185%" : 0, top: cycling ? "-198%" : 0 }} />
  </span>;
}

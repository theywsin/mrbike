"use client";

import { DotLottieReact } from "@lottiefiles/dotlottie-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Icon } from "./store-icon";

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)");
function subscribe(callback) {
  const preference = reducedMotion();
  preference.addEventListener("change", callback);
  return () => preference.removeEventListener("change", callback);
}

export default function EmptyCartArt() {
  const reduce = useSyncExternalStore(subscribe, () => reducedMotion().matches, () => true);
  const [player, setPlayer] = useState(null);
  const [loadedPlayer, setLoadedPlayer] = useState(null);

  useEffect(() => {
    if (!player) return;
    const loaded = () => setLoadedPlayer(player);
    const failed = () => setLoadedPlayer(null);
    player.addEventListener("load", loaded);
    player.addEventListener("loadError", failed);
    if (player.isLoaded) loaded();
    return () => {
      player.removeEventListener("load", loaded);
      player.removeEventListener("loadError", failed);
    };
  }, [player]);

  return <div aria-hidden="true" className="empty-cart-art relative grid size-40 place-items-center text-[var(--muted)]">
    {(reduce || !player || loadedPlayer !== player) && <Icon name="cart" size={56} />}
    {!reduce && <DotLottieReact
      className="absolute inset-0 size-full"
      src="/empty-cart.lottie"
      dotLottieRefCallback={setPlayer}
      autoplay
      loop
    />}
  </div>;
}

import { useEffect, useState } from "react";
import credits from "./data/photoCredits.json";

// Only CC BY / CC0 photos from iNaturalist (credit shown on screen). Do not add NC or unlicensed images: this app is distributed.
export default function PhotoHero() {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((n) => (n + 1) % credits.length), 7000);
    return () => clearInterval(t);
  }, []);
  const c = credits[i];
  return (
    <>
      {credits.map((p, k) => (
        <img key={p.file} src={`${import.meta.env.BASE_URL}photos/${p.file}`} alt={k === i ? "Crown-of-thorns starfish on a reef" : ""} aria-hidden={k !== i}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${k === i ? "opacity-100" : "opacity-0"}`} />
      ))}
      <div className="absolute inset-0 bg-gradient-to-b from-brand-dark/90 via-brand-dark/40 to-brand-dark/85" />
      <p className="absolute bottom-3 left-12 right-4 z-10 text-xs text-white/80">
        Photo: {c.author.replace("(c) ", "").replace(", some rights reserved", "")} · {c.place} ·{" "}
        <a className="underline" style={{ minHeight: 0 }} href={c.page} target="_blank" rel="noreferrer">iNaturalist</a>
      </p>
    </>
  );
}

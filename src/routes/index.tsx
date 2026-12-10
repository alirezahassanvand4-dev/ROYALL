import { createFileRoute } from "@tanstack/react-router";
import { Lobby } from "@/game/lobby";
import cover from "@/assets/mafia-cover.asset.json";
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "مافیا رویال | بازی آنلاین مافیا در GAME NET" },
      {
        name: "description",
        content: "ساخت اتاق، نقش‌های مخفی و بازی چندنفره آنلاین مافیا برای ۵ تا ۳۰ نفر",
      },
      { property: "og:title", content: "MAFIA ROYALE | GAME NET" },
      {
        property: "og:description",
        content: "شهر در خواب است. مافیا بیدار. با دوستان خود آنلاین بازی کنید.",
      },
      { property: "og:type", content: "website" },
      { property: "og:image", content: cover.url },
      { name: "twitter:image", content: cover.url },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Lobby,
});

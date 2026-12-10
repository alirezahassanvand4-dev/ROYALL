import { createFileRoute } from "@tanstack/react-router";
import { Match } from "@/game/match";
export const Route = createFileRoute("/room/$roomId")({
  head: () => ({
    meta: [
      { title: "اتاق مافیا رویال | GAME NET" },
      { name: "description", content: "اتاق چندنفره مافیا با نقش‌های مخفی و رأی‌گیری زنده" },
      { property: "og:title", content: "اتاق مافیا رویال | GAME NET" },
      { property: "og:description", content: "با دوستان خود مافیا بازی کنید." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RoomPage,
});
function RoomPage() {
  const { roomId } = Route.useParams();
  return <Match roomId={roomId} />;
}

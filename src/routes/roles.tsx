import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Crown, ChevronLeft } from "lucide-react";
import { GameHeader, SignIn, Footer } from "@/game/lobby";
import { portraits } from "@/game/portraits";
import { factions } from "@/game/rules";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
export const Route = createFileRoute("/roles")({
  head: () => ({
    meta: [
      { title: "۲۱ نقش مافیا رویال | GAME NET" },
      {
        name: "description",
        content: "توانایی‌ها، محدودیت‌ها و شرایط پیروزی شهروندان، مافیا و نقش‌های مستقل",
      },
      { property: "og:title", content: "نقش‌های مافیا رویال" },
      {
        property: "og:description",
        content: "هر نقش یک راز؛ توانایی و شرط پیروزی خود را بشناسید.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Roles,
});
function Roles() {
  const [auth, setAuth] = useState(false);
  const [filter, setFilter] = useState("all");
  const {
    data: roles = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: ["roles"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("mafia_roles")
        .select("*")
        .order("portrait_index")
        .limit(30);
      if (error) throw error;
      return data ?? [];
    },
    staleTime: Infinity,
  });
  return (
    <>
      <GameHeader active="roles" onProfile={() => setAuth(true)} />
      <main className="page-wrap">
        <div className="crumb">
          مافیا رویال
          <ChevronLeft size={12} />
          نقش‌ها
        </div>
        <h1 className="section-title mb-6">
          <Crown />
          نقش‌های مافیا رویال
        </h1>
        <div className="filter-strip">
          {Object.entries({ all: "همه نقش‌ها", ...factions })
            .filter(([k]) => ["all", "town", "mafia", "independent"].includes(k))
            .map(([k, v]) => (
              <Button
                key={k}
                variant={filter === k ? "secondary" : "ghost"}
                onClick={() => setFilter(k)}
              >
                {v}
              </Button>
            ))}
        </div>
        {isLoading ? (
          <div className="empty-state">در حال دریافت نقش‌ها…</div>
        ) : error ? (
          <div className="empty-state">دریافت نقش‌ها ممکن نشد.</div>
        ) : (
          <div className="role-gallery">
            {roles
              .filter((r) => filter === "all" || r.faction === filter)
              .map((r) => (
                <article key={r.id} className="role-item">
                  <img className="role-portrait" src={portraits[r.portrait_index]} alt={r.name} />
                  <div className="role-info">
                    <div className="flex justify-between gap-2 items-center">
                      <h2 className="font-bold text-sm">{r.name}</h2>
                      <span className={`pill ${r.faction === "mafia" ? "pill-gold" : ""}`}>
                        {factions[r.faction]}
                      </span>
                    </div>
                    <p className="small-copy mt-3">{r.description}</p>
                    <p className="text-xs mt-3 text-gold">
                      {r.max_uses === null
                        ? "بدون محدودیت تعداد استفاده"
                        : `${r.max_uses} بار استفاده`}
                    </p>
                    <p className="small-copy mt-2">
                      پیروزی:{" "}
                      {r.faction === "town"
                        ? "حذف تمام مافیا و قاتل زنجیره‌ای"
                        : r.faction === "mafia"
                          ? "رسیدن به اکثریت و حذف قاتل زنجیره‌ای"
                          : r.id === "jester"
                            ? "حذف با رأی روز"
                            : r.id === "serial_killer"
                              ? "آخرین بازمانده شدن"
                              : "زنده ماندن تا پایان"}
                    </p>
                  </div>
                </article>
              ))}
          </div>
        )}
        <Footer />
      </main>
      <SignIn open={auth} onOpenChange={setAuth} />
    </>
  );
}

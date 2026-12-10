export const modes = {
  classic: "مافیای کلاسیک",
  advanced: "مافیای پیشرفته",
  custom: "نقش‌های سفارشی",
  fast: "مافیای سریع",
};
export const phases: Record<string, string> = {
  waiting: "در انتظار بازیکنان",
  night: "شب",
  discussion: "گفت‌وگوی روز",
  voting: "رأی‌گیری",
  finished: "پایان بازی",
};
export const factions: Record<string, string> = {
  town: "شهروند",
  mafia: "مافیا",
  independent: "مستقل",
  jester: "دلقک",
  serial_killer: "قاتل زنجیره‌ای",
  closed: "بازی پایان یافت",
};
export function recommendRoles(count: number, mode: string): string[] {
  if (!Number.isInteger(count) || count < 5 || count > 30)
    throw new Error("ظرفیت باید بین ۵ تا ۳۰ باشد");
  const mafia = Math.max(1, Math.floor(count / 3));
  const deck = ["godfather", "detective", "doctor", ...Array<string>(mafia - 1).fill("mafia")];
  if (["advanced", "custom"].includes(mode) && count >= 8) deck.push("sniper");
  if (["advanced", "custom"].includes(mode) && count >= 10) deck.push("mayor");
  return [...deck, ...Array<string>(count - deck.length).fill("citizen")];
}
export function voiceAllowed(phase: string, alive: boolean, silenced: boolean) {
  return alive && !silenced && ["waiting", "discussion"].includes(phase);
}

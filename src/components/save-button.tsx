"use client";
import { toggleIn, userStore, type UserState } from "@/lib/client/user-store";
import { track } from "@/lib/client/actions";
import { cx } from "./ui";

type ListKey = "favorites" | "savedSpecials" | "savedEvents";

export function SaveButton({ list, id, establishmentId, label, className, icon = "heart" }: { list: ListKey; id: string; establishmentId: string; label: string; className?: string; icon?: "heart" | "bookmark" }) {
  const saved = userStore.useStore((s: UserState) => s[list].includes(id));
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={`${saved ? "Remove" : "Save"} ${label}`}
      onClick={() => {
        userStore.set((s) => ({ ...s, [list]: toggleIn(s[list], id) }));
        if (!saved && list === "favorites") track(establishmentId, "favorite_add");
      }}
      className={cx("grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line bg-surface transition-colors hover:bg-surface-2", saved && "border-gold text-gold", className)}
    >
      {icon === "heart" ? (
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="M12 20s-7-4.35-7-10a4 4 0 0 1 7-2.65A4 4 0 0 1 19 10c0 5.65-7 10-7 10z" strokeLinejoin="round" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="M6 4h12v16l-6-4-6 4z" strokeLinejoin="round" />
        </svg>
      )}
    </button>
  );
}

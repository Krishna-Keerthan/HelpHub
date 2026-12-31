"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { LogoutButton } from "@/components/LogoutButton";
import { UsersNavLink } from "@/components/UsersNavLink";
import { buttonClass, captionClass } from "@/components/ui/styles";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { useMe } from "@/lib/query/hooks";

/** One look for every row: same indent, left aligned, full width. */
const ITEM = `${buttonClass({ variant: "ghost" })} w-full justify-start! px-3!`;

/**
 * Everything that is not daily work: who is signed in, the admin page, the public home page, theme and Log out.
 * A disclosure (a button and a panel of ordinary links and buttons), closed by Escape, a click outside, or
 * moving to another page.
 */
export function AccountMenu() {
  const me = useMe();
  const pathname = usePathname() ?? "";
  // Remembering where it was opened closes the menu on navigation without an effect.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpenOn(null);
      trigger.current?.focus();
    };
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpenOn(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  const role = me.data?.role;
  return (
    <div ref={root} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpenOn(open ? null : pathname)}
        className={buttonClass({ variant: "ghost" })}
      >
        <span className="capitalize">{role ?? "Account"}</span>
        <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div id={panelId} className="absolute right-0 top-full z-30 mt-1 flex w-60 flex-col gap-1 rounded-lg border border-line bg-surface-raised p-2 shadow-lg">
          {me.data?.email && <p className={`truncate px-3 py-1 ${captionClass}`}>{me.data.email}</p>}
          {/* The shared nav link (it marks the current page), restyled as a menu row. */}
          <div className="flex flex-col [&_a]:px-3 [&_a]:text-fg">
            <UsersNavLink />
          </div>
          <Link href="/home" className={ITEM}>
            About HelpHub
          </Link>
          <div className="flex items-center justify-between pl-3">
            <span className="text-sm font-medium">Theme</span>
            <ThemeToggle />
          </div>
          <div className="flex flex-col border-t border-line pt-1">
            <LogoutButton className={ITEM} />
          </div>
        </div>
      )}
    </div>
  );
}

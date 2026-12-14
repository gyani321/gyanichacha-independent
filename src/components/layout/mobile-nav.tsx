"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { PRIMARY_NAV } from "@/config";
import { buttonStyles } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { LanguageSwitcher } from "./language-switcher";
import { useAuth } from "@/components/auth/auth-provider";

export function MobileNav() {
  const t = useTranslations("nav");
  const tc = useTranslations("common");
  const { status } = useAuth();
  const signedIn = status === "authenticated" || status === "verification-required";
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
        return;
      }
      if (event.key === "Tab" && panelRef.current) {
        // Simple focus trap: keep Tab cycling inside the open panel.
        const focusables = Array.from(
          panelRef.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])"),
        ).filter((el) => el.offsetParent !== null);
        if (focusables.length === 0) return;
        const first = focusables[0]!;
        const last = focusables[focusables.length - 1]!;
        const active = document.activeElement;
        if (event.shiftKey && (active === first || !panelRef.current.contains(active))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && active === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    const firstLink = panelRef.current?.querySelector<HTMLElement>("a, button");
    firstLink?.focus();

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  return (
    <div className="xl:hidden">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="mobile-menu"
        aria-label={open ? tc("closeMenu") : tc("openMenu")}
        className="grid size-10 place-items-center rounded-lg border border-border bg-surface text-ink"
      >
        <Icon name={open ? "close" : "menu"} size={20} />
      </button>

      {open ? (
        <div
          ref={panelRef}
          id="mobile-menu"
          className="absolute inset-x-0 top-full max-h-[calc(100dvh-4.5rem)] overflow-y-auto border-b border-border bg-canvas shadow-raised"
        >
          <nav aria-label={tc("mainNav")} className="container-page py-4">
            <ul className="space-y-1">
              {PRIMARY_NAV.map((item) => (
                <li key={item.labelKey}>
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className="flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-ink hover:bg-surface-muted"
                  >
                    {t(item.labelKey)}
                  </Link>
                </li>
              ))}
            </ul>

            <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4">
              <LanguageSwitcher className="self-start" />

              {signedIn ? (
                <Link
                  href="/account"
                  onClick={() => setOpen(false)}
                  className={buttonStyles({ variant: "primary", size: "md", className: "w-full" })}
                >
                  {t("account")}
                  <Icon name="arrow-right" size={18} />
                </Link>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setOpen(false)}
                    className={buttonStyles({
                      variant: "secondary",
                      size: "md",
                      className: "w-full",
                    })}
                  >
                    {t("signIn")}
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setOpen(false)}
                    className={buttonStyles({
                      variant: "primary",
                      size: "md",
                      className: "w-full",
                    })}
                  >
                    {t("startLearning")}
                    <Icon name="arrow-right" size={18} />
                  </Link>
                </>
              )}
            </div>
          </nav>
        </div>
      ) : null}
    </div>
  );
}

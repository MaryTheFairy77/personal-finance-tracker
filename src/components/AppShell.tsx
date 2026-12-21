"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useFinance } from "./FinanceProvider";
import { LoginScreen } from "./LoginScreen";
import { todayISO } from "@/lib/finance";

const NAV = [
  { href: "/", label: "Home", icon: "◔" },
  { href: "/history", label: "Activity", icon: "☰" },
  { href: "/add", label: "Add", icon: "+" },
  { href: "/mappy", label: "Mappy", icon: "💬" },
  { href: "/plan", label: "Plan", icon: "◎" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { session, authReady, planItems } = useFinance();
  const pathname = usePathname();

  if (!authReady) {
    return <div className="flex min-h-dvh items-center justify-center text-sm text-ink-soft">Loading…</div>;
  }
  if (!session) return <LoginScreen />;
  const today = todayISO();
  const dueCount = planItems.filter((p) => !p.done_on && p.due_on <= today).length;

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col">
      <main className="flex-1 px-4 pb-28 pt-[max(1rem,env(safe-area-inset-top))]">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-card/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
        <ul className="mx-auto grid max-w-md grid-cols-5">
          {NAV.map((item) => {
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            const isAdd = item.href === "/add";
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={`relative flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${
                    active ? "text-ink" : "text-ink-soft"
                  }`}
                >
                  <span
                    className={
                      isAdd
                        ? "flex h-9 w-9 items-center justify-center rounded-full bg-ink text-xl leading-none text-card"
                        : "flex h-9 items-center text-xl leading-none"
                    }
                    aria-hidden
                  >
                    {item.href === "/mappy" ? (
                      <svg viewBox="0 0 22 20" width="22" height="20" fill="var(--color-investment)">
                        <path d="M1 3a3 3 0 0 1 3-3h14a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-8l-6 5v-5a3 3 0 0 1-3-3z" />
                        <g fill="#fff"><circle cx="7" cy="7.5" r="1.5" /><circle cx="11" cy="7.5" r="1.5" /><circle cx="15" cy="7.5" r="1.5" /></g>
                      </svg>
                    ) : (
                      item.icon
                    )}
                  </span>
                  {item.label}
                  {item.href === "/plan" && dueCount > 0 && (
                    <span className="absolute top-1 right-[calc(50%-18px)] flex h-4 min-w-4 items-center justify-center rounded-full bg-expense px-1 text-[10px] font-bold text-white">
                      {dueCount}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

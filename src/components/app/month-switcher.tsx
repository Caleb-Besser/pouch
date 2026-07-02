"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";
import { Button } from "@/components/ui/button";

type MonthSwitcherProps = {
  monthKey: string;
  categoryId?: string | null;
  budgetHalf?: "1" | "2";
};

function buildMonthHref(monthKey: string, categoryId?: string | null, budgetHalf?: "1" | "2") {
  const params = new URLSearchParams({ month: monthKey });
  if (categoryId) params.set("categoryId", categoryId);
  if (budgetHalf) params.set("half", budgetHalf);
  return `/finance?${params.toString()}`;
}

function adjacentMonthKey(monthKey: string, offset: -1 | 1) {
  const [year, month] = monthKey.split("-").map(Number);
  const monthIndex = year * 12 + month - 1 + offset;
  const adjacentYear = Math.floor(monthIndex / 12);
  const adjacentMonth = monthIndex - adjacentYear * 12 + 1;
  return `${adjacentYear}-${String(adjacentMonth).padStart(2, "0")}`;
}

export function MonthSwitcher({ monthKey, categoryId, budgetHalf }: MonthSwitcherProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const navigating = useRef(false);
  const previousHref = buildMonthHref(adjacentMonthKey(monthKey, -1), categoryId, budgetHalf);
  const nextHref = buildMonthHref(adjacentMonthKey(monthKey, 1), categoryId, budgetHalf);

  useEffect(() => {
    navigating.current = false;
    router.prefetch(previousHref);
    router.prefetch(nextHref);
  }, [nextHref, previousHref, router]);

  function navigate(href: string) {
    if (isPending || navigating.current) return;
    navigating.current = true;
    startTransition(() => router.push(href, { scroll: false }));
  }

  return (
    <div className="flex items-center gap-2">
      <Button type="button" size="icon" variant="outline" disabled={isPending} onClick={() => navigate(previousHref)}>
        <ChevronLeft className={`size-5 ${isPending ? "animate-pulse" : ""}`} />
        <span className="sr-only">Previous month</span>
      </Button>
      <Button type="button" size="icon" variant="outline" disabled={isPending} onClick={() => navigate(nextHref)}>
        <ChevronRight className={`size-5 ${isPending ? "animate-pulse" : ""}`} />
        <span className="sr-only">Next month</span>
      </Button>
    </div>
  );
}

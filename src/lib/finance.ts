import { addMonths, format, isValid, parse, startOfMonth } from "date-fns";
import { WARNING_THRESHOLD } from "./constants";

const FINANCE_TIME_ZONE = "America/Los_Angeles";

export function formatCurrency(cents: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

export function parseCurrencyToCents(value: string) {
  const normalized = value.trim().replace(/[$,\s]/g, "");
  const amount = Number(normalized);

  if (!Number.isFinite(amount) || amount < 0) {
    return null;
  }

  return Math.round(amount * 100);
}

export function parseMonthKey(rawMonth?: string) {
  if (!rawMonth) {
    return startOfMonth(new Date());
  }

  const parsed = parse(rawMonth, "yyyy-MM", new Date());
  return isValid(parsed) ? startOfMonth(parsed) : startOfMonth(new Date());
}

export function getMonthKey(date: Date) {
  return format(date, "yyyy-MM");
}

export function getMonthLabel(date: Date) {
  return format(date, "MMMM yyyy");
}

export function toDateInputValue(date: Date) {
  return format(date, "yyyy-MM-dd");
}

export function getMonthBounds(month: Date) {
  const monthKey = getMonthKey(month);
  const [year, monthNumber] = monthKey.split("-").map(Number);
  const monthStart = zonedDateTimeToUtc(year, monthNumber, 1);
  const nextMonth = monthNumber === 12
    ? { year: year + 1, month: 1 }
    : { year, month: monthNumber + 1 };
  const monthEnd = zonedDateTimeToUtc(nextMonth.year, nextMonth.month, 1);

  return {
    monthStart,
    monthEnd,
  };
}

function zonedDateTimeToUtc(year: number, month: number, day: number) {
  const utcGuess = Date.UTC(year, month - 1, day);
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: FINANCE_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const parts = Object.fromEntries(
    formatter
      .formatToParts(new Date(utcGuess))
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, Number(part.value)])
  );
  const representedAsUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  const offset = representedAsUtc - utcGuess;
  return new Date(utcGuess - offset);
}

export function getBudgetPacing(month: Date, today = new Date()) {
  const monthStart = startOfMonth(month);
  const monthEnd = addMonths(monthStart, 1);
  const daysInMonth = Math.round(
    (monthEnd.getTime() - monthStart.getTime()) / (1000 * 60 * 60 * 24)
  );
  const budgetWeekCount = Math.ceil(daysInMonth / 7);
  const isBeforeMonth = today < monthStart;
  const isAfterMonth = today >= monthEnd;
  const dayOfMonth = isBeforeMonth
    ? 1
    : isAfterMonth
      ? daysInMonth
      : today.getDate();
  const currentBudgetWeek = Math.min(Math.ceil(dayOfMonth / 7), budgetWeekCount);

  return {
    budgetWeekCount,
    currentBudgetWeek,
  };
}

export type BudgetStatus = "healthy" | "warning" | "over";

export function getBudgetStatus(spentCents: number, budgetCents: number): BudgetStatus {
  if (budgetCents <= 0 && spentCents > 0) {
    return "over";
  }

  if (spentCents > budgetCents) {
    return "over";
  }

  if (budgetCents > 0 && spentCents / budgetCents >= WARNING_THRESHOLD) {
    return "warning";
  }

  return "healthy";
}

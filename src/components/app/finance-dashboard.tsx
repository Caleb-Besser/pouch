"use client";

import Link from "next/link";
import { endOfMonth, format, setDate } from "date-fns";
import type { LucideIcon } from "lucide-react";
import { ArrowDown, ArrowLeft, ArrowUp, ArrowUpDown, CalendarDays, Check, CircleDollarSign, CreditCard, Landmark, PiggyBank, Settings2, WalletCards } from "lucide-react";
import { useMemo, useState } from "react";
import { categorizeTransactionAction } from "@/actions/finance-actions";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatCurrency } from "@/lib/finance";
import type { getFinanceDashboard } from "@/lib/finance-dashboard";
import type { AwaitedReturn } from "@/lib/types";
import { CategoryIcon } from "./category-icon";
import { MonthSwitcher } from "./month-switcher";
import { SyncNowButton } from "./sync-now-button";

type Dashboard = AwaitedReturn<typeof getFinanceDashboard>;
type Category = Dashboard["categories"][number];
type RecurringCadence = "MONTHLY" | "WEEKLY" | "YEARLY";
type RecurringSortKey = "name" | "type" | "amount" | "due" | "status";
type SortDirection = "asc" | "desc";

const chartColors = ["#7c3aed", "#f59e0b", "#3b82f6", "#34d399", "#f472b6", "#2dd4bf", "#8b5cf6"];

export function FinanceDashboard({ data }: { data: Dashboard }) {
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [recurringSort, setRecurringSort] = useState<{ key: RecurringSortKey; direction: SortDirection }>({ key: "due", direction: "asc" });
  const recurringTotal = data.recurringPayments.reduce((sum, item) => sum + item.amountCents, 0);
  const recurringPaid = data.recurringPayments.filter((item) => item.paid).reduce((sum, item) => sum + item.amountCents, 0);
  const sortedRecurringPayments = useMemo(
    () => [...data.recurringPayments].sort((a, b) => compareRecurringPayments(a, b, recurringSort.key, recurringSort.direction)),
    [data.recurringPayments, recurringSort]
  );
  const categoryMonthSpent = data.categories.reduce((sum, category) => sum + category.spentCents, 0);
  const totalBudget = data.categories.reduce((sum, category) => sum + category.budgetCents, 0);
  const totalPaycheckBudget = data.categories.reduce((sum, category) => sum + category.paycheckBudgetCents, 0);
  const totalPaycheckSpent = data.categories.reduce((sum, category) => sum + category.paycheckSpentCents, 0);
  const totalPaycheckLeft = totalPaycheckBudget - totalPaycheckSpent;
  const savings = accountTotal(data.accounts, ["SAVINGS"]);
  const checking = accountTotal(data.accounts, ["CHECKING", "CASH"], true);
  const creditCard = accountTotal(data.accounts, ["CREDIT_CARD"]);
  const selectedCategory = data.categories.find((category) => category.id === selectedCategoryId) ?? null;
  const selectedCategoryIndex = selectedCategory
    ? data.categories.findIndex((category) => category.id === selectedCategory.id)
    : -1;
  const selectedCategoryColor =
    selectedCategory?.color ?? chartColors[Math.max(selectedCategoryIndex, 0) % chartColors.length];
  const selectedCategoryTotal = selectedCategory
    ? selectedCategory.transactions.reduce((sum, transaction) => sum + Math.abs(transaction.amountCents), 0)
    : 0;
  const toggleRecurringSort = (key: RecurringSortKey) => {
    setRecurringSort((current) => ({ key, direction: current.key === key && current.direction === "asc" ? "desc" : "asc" }));
  };

  return (
    <main className="mx-auto flex w-full max-w-[1880px] flex-col gap-2.5 px-4 py-3 sm:px-5 lg:px-7">
      <header className="flex flex-wrap items-center justify-between gap-3 py-1">
        <div className="flex min-w-0 items-center gap-3">
          <h1 className="truncate text-[clamp(1.9rem,2.5vw,2.45rem)] font-semibold leading-none tracking-normal">{data.monthLabel}</h1>
          <MonthSwitcher monthKey={data.monthKey} />
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <span className="hidden text-xs text-[color:var(--muted-foreground)] md:inline">{data.connection?.lastSuccessfulSyncAt ? `Synced ${data.connection.lastSuccessfulSyncAt.toLocaleString()}` : "SimpleFIN not synced"}</span>
          <SyncNowButton connected={Boolean(data.connection)} lastSyncedAt={data.connection?.lastSuccessfulSyncAt ?? null} />
          <Button asChild variant="outline" size="sm" className="rounded-full">
            <Link href="/finance/settings"><Settings2 className="size-4" />Settings</Link>
          </Button>
        </div>
      </header>

      <section className="grid gap-2.5 min-[1400px]:grid-cols-[minmax(0,1fr)_300px]">
      <section className="dashboard-panel min-w-0 overflow-hidden">
        <PanelTitle icon={CircleDollarSign} title="Categories" />
        <div className="md:hidden">
          {selectedCategory ? (
            <MobileCategoryTransactions category={selectedCategory} categoryOptions={data.categoryOptions} onBack={() => setSelectedCategoryId(null)} />
          ) : (
            <>
              <div className="divide-y">
                {data.categories.map((category, index) => (
                  <MobileCategoryCard key={category.id} category={category} color={chartColors[index % chartColors.length]} onSelect={() => setSelectedCategoryId(category.id)} />
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3 border-t bg-[color:var(--card-muted)]/35 p-4 text-sm">
                <MobileMetric label="Monthly spent" value={formatCurrency(categoryMonthSpent)} detail={`${percent(categoryMonthSpent, totalBudget)}% of ${formatCurrency(totalBudget)}`} />
                <MobileMetric label="Paycheck spent" value={formatCurrency(totalPaycheckSpent)} detail={`${formatCurrency(totalPaycheckLeft)} remaining`} tone={totalPaycheckLeft < 0 ? "danger" : "success"} />
              </div>
            </>
          )}
        </div>
        <div className="hidden overflow-hidden md:block">
          <table className="w-full table-fixed text-sm">
            <thead className="border-y bg-[color:var(--card-muted)]/55 text-left text-xs text-[color:var(--muted-foreground)]">
              <tr>
                <th className="w-[20%] px-4 py-3 font-medium text-[color:var(--foreground)] min-[1500px]:px-6">Category</th>
                <th className="w-[12%] px-2 py-3 font-medium">Spent</th>
                <th className="w-[11%] px-2 py-3 font-medium">Budget</th>
                {selectedCategory ? (
                  <th className="w-[56%] border-l border-dashed px-5 py-2 font-medium" colSpan={4}>
                    <div className="flex items-center justify-between gap-3">
                      <span className="flex min-w-0 items-center gap-2 text-[color:var(--foreground)]">
                        <CategoryIcon icon={selectedCategory.icon} color={selectedCategoryColor} className="size-7 shrink-0 rounded-md [&_svg]:size-3.5" />
                        <span className="truncate">{selectedCategory.isUncategorized ? "Choose categories" : `${displayCategory(selectedCategory.name)} transactions`}</span>
                        <span className="shrink-0 font-mono text-sm">{formatCurrency(selectedCategoryTotal)}</span>
                      </span>
                      <Button type="button" variant="ghost" size="sm" className="h-8 rounded-full" onClick={() => setSelectedCategoryId(null)}>
                        <ArrowLeft className="size-4" />
                        Back
                      </Button>
                    </div>
                  </th>
                ) : (
                  <>
                    <th className="w-[14%] border-l border-dashed px-4 py-3 font-medium">Spent</th>
                    <th className="w-[14%] px-2 py-3 font-medium">Paycheck Budget</th>
                    <th className="w-[12%] px-2 py-3 font-medium">Remaining</th>
                    <th className="w-[17%] px-2 py-3 font-medium">Status</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {data.categories.map((category, index) => (
                <CategoryRow
                  key={category.id}
                  category={category}
                  color={chartColors[index % chartColors.length]}
                  onSelect={() => setSelectedCategoryId(category.id)}
                  transactionPane={index === 0 && selectedCategory ? (
                    <CategoryTransactionPane
                      category={selectedCategory}
                      categoryOptions={data.categoryOptions}
                      rowSpan={data.categories.length + 1}
                    />
                  ) : null}
                  showPaycheckColumns={!selectedCategory}
                />
              ))}
              <tr className="bg-[color:var(--card-muted)]/35 text-sm font-semibold">
                <td className="px-4 py-3 uppercase min-[1500px]:px-6">Total</td>
                <td className="px-2 py-3 font-mono">{formatCurrency(categoryMonthSpent)} <span className={percentTone(categoryMonthSpent, totalBudget)}>{percent(categoryMonthSpent, totalBudget)}%</span></td>
                <td className="px-2 py-3 font-mono">{formatCurrency(totalBudget)}</td>
                {!selectedCategory ? (
                  <>
                    <td className="border-l border-dashed px-5 py-3 font-mono">{formatCurrency(totalPaycheckSpent)} <span className={percentTone(totalPaycheckSpent, totalPaycheckBudget)}>{percent(totalPaycheckSpent, totalPaycheckBudget)}%</span></td>
                    <td className="px-2 py-3 font-mono">{formatCurrency(totalPaycheckBudget)}</td>
                    <td className={totalPaycheckLeft < 0 ? "px-2 py-3 font-mono text-[color:var(--danger)]" : "px-2 py-3 font-mono text-[color:var(--success)]"}>{formatCurrency(totalPaycheckLeft)}</td>
                    <td className="px-2 py-3" />
                  </>
                ) : null}
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="dashboard-panel min-w-0 overflow-hidden">
        <PanelTitle icon={WalletCards} title="Account Balances" />
        <div className="grid gap-3 p-3">
          <BalanceCard icon={PiggyBank} label="Savings" amount={savings} detail="Available" tone="success" trend="savings" />
          <BalanceCard icon={Landmark} label="Checking" amount={checking} detail="Available" tone="cyan" trend="checking" />
          <BalanceCard icon={CreditCard} label="Credit Card" amount={-Math.abs(creditCard)} detail="Balance" secondary={`${formatCurrency(data.discoverAvailableCreditCents)} available credit`} tone="violet" trend="flat" />
        </div>
        <div className="flex items-center justify-between gap-3 border-t px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[color:var(--success-soft)] text-[color:var(--success)]">
              <CircleDollarSign className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium">Last paycheck</p>
              <p className="text-xs text-[color:var(--muted-foreground)]">
                {data.lastPaycheck ? format(data.lastPaycheck.postedAt, "MMM d, yyyy") : "No paycheck synced yet"}
              </p>
            </div>
          </div>
          {data.lastPaycheck ? (
            <p className="shrink-0 font-mono text-sm font-semibold text-[color:var(--success)]">
              {formatCurrency(data.lastPaycheck.amountCents)}
            </p>
          ) : null}
        </div>
      </section>
      </section>

      <section className="grid gap-3 xl:grid-cols-[1fr_1fr]">
        <section className="dashboard-panel overflow-hidden">
          <div className="flex flex-col gap-2 border-b px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <PanelTitleBare icon={CalendarDays} title="Recurring Payments" />
            <div className="text-sm sm:text-right"><span className="text-[color:var(--muted-foreground)]">Amount paid</span><span className="ml-2 font-mono font-semibold text-[color:var(--success)]">{formatCurrency(recurringPaid)}</span><span className="font-mono text-[color:var(--muted-foreground)]"> / {formatCurrency(recurringTotal)}</span></div>
          </div>
          <div className="border-b bg-[color:var(--card-muted)]/35 p-3 md:hidden">
            <p className="mb-2 text-xs font-medium uppercase text-[color:var(--muted-foreground)]">Sort by</p>
            <div className="grid grid-cols-3 gap-2">
              <MobileSortButton label="Item" sortKey="name" activeSort={recurringSort} onSort={toggleRecurringSort} />
              <MobileSortButton label="Type" sortKey="type" activeSort={recurringSort} onSort={toggleRecurringSort} />
              <MobileSortButton label="Amount" sortKey="amount" activeSort={recurringSort} onSort={toggleRecurringSort} />
              <MobileSortButton label="Due" sortKey="due" activeSort={recurringSort} onSort={toggleRecurringSort} />
              <MobileSortButton label="Status" sortKey="status" activeSort={recurringSort} onSort={toggleRecurringSort} />
            </div>
          </div>
          <div className="divide-y md:hidden">
            {sortedRecurringPayments.map((item) => <MobileRecurringCard key={item.key} item={item} month={data.month} />)}
            {!sortedRecurringPayments.length ? <p className="px-5 py-8 text-center text-sm text-[color:var(--muted-foreground)]">No recurring payments configured.</p> : null}
          </div>
          <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-full table-fixed text-sm">
              <thead className="border-b bg-[color:var(--card-muted)]/45 text-left text-xs text-[color:var(--muted-foreground)]">
                <tr>
                  <SortableHeader className="w-[34%] px-5" label="Item" sortKey="name" activeSort={recurringSort} onSort={toggleRecurringSort} />
                  <SortableHeader className="w-[18%] px-2" label="Type" sortKey="type" activeSort={recurringSort} onSort={toggleRecurringSort} />
                  <SortableHeader className="w-[16%] px-2" label="Amount" sortKey="amount" activeSort={recurringSort} onSort={toggleRecurringSort} />
                  <SortableHeader className="w-[17%] px-2" label="Due" sortKey="due" activeSort={recurringSort} onSort={toggleRecurringSort} />
                  <SortableHeader className="w-[15%] px-2" label="Status" sortKey="status" activeSort={recurringSort} onSort={toggleRecurringSort} />
                </tr>
              </thead>
              <tbody>
                {sortedRecurringPayments.map((item) => <RecurringRow key={item.key} item={item} month={data.month} />)}
                {!data.recurringPayments.length ? <tr><td className="px-5 py-8 text-center text-[color:var(--muted-foreground)]" colSpan={5}>No recurring payments configured.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </section>

        <section className="dashboard-panel overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
            <PanelTitleBare icon={CircleDollarSign} title="Spending Breakdown" />
            <span className="text-xs text-[color:var(--muted-foreground)]">Month</span>
          </div>
          <div className="grid items-center gap-6 p-6 md:grid-cols-[330px_minmax(0,1fr)]">
            <DonutChart categories={data.categories} total={categoryMonthSpent} />
            <BreakdownLegend categories={data.categories} total={categoryMonthSpent} />
          </div>
        </section>
      </section>
    </main>
  );
}

function PanelTitle({ icon, title }: { icon: LucideIcon; title: string }) {
  return <div className="border-b px-5 py-3"><PanelTitleBare icon={icon} title={title} /></div>;
}

function PanelTitleBare({ icon: Icon, title }: { icon: LucideIcon; title: string }) {
  return <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-normal"><Icon className="size-4 text-[color:var(--success)]" />{title}</h2>;
}

function CategoryRow({ category, color, onSelect, transactionPane, showPaycheckColumns }: { category: Category; color: string; onSelect: () => void; transactionPane: React.ReactNode; showPaycheckColumns: boolean }) {
  const over = category.paycheckLeftCents < 0 || category.leftCents < 0;
  const tone = statusTone(category.status);
  return (
    <tr className="border-b transition-colors hover:bg-[color:var(--card-muted)]/30 last:border-b-0">
      <td className="px-4 py-2 min-[1500px]:px-6">
        <button type="button" onClick={onSelect} className="flex min-w-0 items-center gap-3 text-left hover:text-[color:var(--success)]">
          <CategoryIcon icon={category.icon} color={category.color ?? color} className="size-8 shrink-0 rounded-md [&_svg]:size-4" />
          <strong className="truncate font-medium">{displayCategory(category.name)}</strong>
        </button>
      </td>
      <td className="px-2 py-2 font-mono">{formatCurrency(category.spentCents)} <span className={percentTone(category.spentCents, category.budgetCents)}>{category.percent}%</span></td>
        <td className="px-2 py-2 font-mono">{category.isOneTime ? "As needed" : formatCurrency(category.budgetCents)}</td>
      {showPaycheckColumns && (category.isUncategorized || category.isOneTime) ? (
        <td className="border-l border-dashed px-5 py-2 text-sm text-[color:var(--muted-foreground)]" colSpan={4}>
          <button type="button" onClick={onSelect} className="text-left hover:text-[color:var(--success)]">
            {category.isOneTime
              ? `${category.transactions.length} ${category.name === "Car" ? "car" : "one-time"} expense${category.transactions.length === 1 ? "" : "s"} this month`
              : category.transactions.length
              ? `${category.transactions.length} transaction${category.transactions.length === 1 ? "" : "s"} to categorize`
              : "No uncategorized transactions"}
          </button>
        </td>
      ) : showPaycheckColumns ? (
        <>
          <td className="border-l border-dashed px-5 py-2 font-mono">{formatCurrency(category.paycheckSpentCents)} <span className={percentTone(category.paycheckSpentCents, category.paycheckBudgetCents)}>{category.paycheckPercent}%</span></td>
          <td className="px-2 py-2">
            <span className="block font-mono">{formatCurrency(category.paycheckBudgetCents)}</span>
            {category.paycheckCarryoverCents !== 0 ? (
              <span className={`block text-xs ${category.paycheckCarryoverCents > 0 ? "text-[color:var(--success)]" : "text-[color:var(--danger)]"}`}>
                {formatSignedCurrency(category.paycheckCarryoverCents)}
              </span>
            ) : null}
          </td>
          <td className={over ? "px-2 py-2 font-mono text-[color:var(--danger)]" : "px-2 py-2 font-mono text-[color:var(--success)]"}>{formatCurrency(category.paycheckLeftCents)}</td>
          <td className="px-2 py-2">
            <div className="flex min-w-0 items-center justify-between gap-1.5">
              <span className={`shrink-0 font-mono ${tone.text}`}>{category.paycheckPercent}%</span>
              <span className={`min-w-0 whitespace-nowrap rounded px-2 py-1 text-xs font-medium ${tone.badge}`}>{category.status}</span>
            </div>
          </td>
        </>
      ) : (
        transactionPane
      )}
    </tr>
  );
}

function MobileCategoryCard({ category, color, onSelect }: { category: Category; color: string; onSelect: () => void }) {
  const tone = statusTone(category.status);
  const isFlexible = category.isOneTime || category.isUncategorized;
  return (
    <button type="button" onClick={onSelect} className="block w-full p-4 text-left transition-colors hover:bg-[color:var(--card-muted)]/35">
      <div className="flex items-start gap-3">
        <CategoryIcon icon={category.icon} color={category.color ?? color} className="size-10 shrink-0 rounded-lg [&_svg]:size-5" />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <strong className="min-w-0 text-base font-semibold leading-tight">{displayCategory(category.name)}</strong>
            <span className={`shrink-0 rounded px-2 py-1 text-xs font-medium ${tone.badge}`}>{category.status}</span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
            <MobileMetric label="Monthly spent" value={formatCurrency(category.spentCents)} detail={category.isOneTime ? undefined : `${category.percent}% used`} />
            <MobileMetric label="Monthly budget" value={category.isOneTime ? "As needed" : formatCurrency(category.budgetCents)} />
            {isFlexible ? (
              <p className="col-span-2 text-sm text-[color:var(--muted-foreground)]">
                {category.isUncategorized
                  ? category.transactions.length ? `${category.transactions.length} transaction${category.transactions.length === 1 ? "" : "s"} to categorize` : "No uncategorized transactions"
                  : `${category.transactions.length} ${category.name === "Car" ? "car" : "one-time"} expense${category.transactions.length === 1 ? "" : "s"} this month`}
              </p>
            ) : (
              <>
                <MobileMetric label="Paycheck spent" value={formatCurrency(category.paycheckSpentCents)} detail={`${category.paycheckPercent}% of ${formatCurrency(category.paycheckBudgetCents)}`} />
                <MobileMetric label="Remaining" value={formatCurrency(category.paycheckLeftCents)} tone={category.paycheckLeftCents < 0 ? "danger" : "success"} detail={category.paycheckCarryoverCents !== 0 ? `${formatSignedCurrency(category.paycheckCarryoverCents)} carryover` : undefined} />
              </>
            )}
          </div>
        </div>
      </div>
    </button>
  );
}

function MobileMetric({ label, value, detail, tone }: { label: string; value: string; detail?: string; tone?: "success" | "danger" }) {
  const valueTone = tone === "danger" ? "text-[color:var(--danger)]" : tone === "success" ? "text-[color:var(--success)]" : "text-[color:var(--foreground)]";
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-medium uppercase tracking-wide text-[color:var(--muted-foreground)]">{label}</p>
      <p className={`mt-0.5 font-mono text-sm font-semibold ${valueTone}`}>{value}</p>
      {detail ? <p className="mt-0.5 text-xs text-[color:var(--muted-foreground)]">{detail}</p> : null}
    </div>
  );
}

function MobileCategoryTransactions({ category, categoryOptions, onBack }: { category: Category; categoryOptions: Dashboard["categoryOptions"]; onBack: () => void }) {
  return (
    <div>
      <div className="flex items-center justify-between gap-3 border-b p-4">
        <div className="min-w-0">
          <p className="truncate font-semibold">{category.isUncategorized ? "Choose categories" : `${displayCategory(category.name)} transactions`}</p>
          <p className="font-mono text-sm text-[color:var(--muted-foreground)]">{formatCurrency(category.transactions.reduce((sum, transaction) => sum + Math.abs(transaction.amountCents), 0))}</p>
        </div>
        <Button type="button" variant="ghost" size="sm" className="shrink-0 rounded-full" onClick={onBack}><ArrowLeft className="size-4" />Back</Button>
      </div>
      {category.transactions.length ? category.transactions.map((transaction) => (
        <TransactionCategoryForm key={`mobile-${transaction.id}-${transaction.categoryId ?? "uncategorized"}-${transaction.recurringFrequency ?? "once"}`} transaction={transaction} categoryOptions={categoryOptions} />
      )) : (
        <div className="px-5 py-10 text-center text-sm text-[color:var(--muted-foreground)]">
          <p className="font-medium text-[color:var(--foreground)]">No transactions yet</p>
          <p className="mt-1">Nothing in this category for the selected month.</p>
        </div>
      )}
    </div>
  );
}

function CategoryTransactionPane({ category, categoryOptions, rowSpan }: { category: Category; categoryOptions: Dashboard["categoryOptions"]; rowSpan: number }) {
  return (
    <td className="border-l border-dashed p-0 align-top" colSpan={4} rowSpan={rowSpan}>
      <div className="h-[360px] overflow-hidden">
        <div className="h-full overflow-y-auto [scrollbar-color:var(--muted)_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[color:var(--muted)] [&::-webkit-scrollbar-track]:bg-transparent">
          {category.transactions.length ? (
            category.transactions.map((transaction) => (
              <TransactionCategoryForm key={`${transaction.id}-${transaction.categoryId ?? "uncategorized"}-${transaction.recurringFrequency ?? "once"}`} transaction={transaction} categoryOptions={categoryOptions} />
            ))
          ) : (
            <div className="grid min-h-48 place-items-center px-5 py-10 text-center text-sm text-[color:var(--muted-foreground)]">
              <div className="min-w-0">
                <p className="font-medium text-[color:var(--foreground)]">No transactions yet</p>
                <p className="mt-1">Nothing in this category for the selected month.</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </td>
  );
}

function TransactionCategoryForm({ transaction, categoryOptions }: { transaction: Category["transactions"][number]; categoryOptions: Dashboard["categoryOptions"] }) {
  const isRefund = transaction.amountCents > 0 || transaction.transactionKind === "REFUND";
  const [categoryId, setCategoryId] = useState(transaction.categoryId ?? "");
  const initialRecurringFrequency: RecurringCadence =
    transaction.recurringFrequency === "WEEKLY" || transaction.recurringFrequency === "YEARLY" ? transaction.recurringFrequency : "MONTHLY";
  const [recurringFrequency, setRecurringFrequency] = useState<RecurringCadence>(initialRecurringFrequency);
  const isRecurringCategory = categoryOptions.some((option) => option.id === categoryId && option.isRecurring);
  const initialCategoryId = transaction.categoryId ?? "";
  const isDirty = categoryId !== initialCategoryId || (isRecurringCategory && recurringFrequency !== initialRecurringFrequency);

  return (
    <form action={categorizeTransactionAction} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2 border-b px-4 py-3 last:border-b-0 md:grid-cols-[minmax(0,1fr)_56px_78px_62px] md:px-5 md:py-2.5">
      <input type="hidden" name="transactionId" value={transaction.id} />
      <input type="hidden" name="transactionKind" value={isRefund ? "REFUND" : "EXPENSE"} />
      {!isRefund && isRecurringCategory ? <input type="hidden" name="markRecurring" value="on" /> : null}
      <div className="min-w-0">
        <p className="truncate font-medium">{transaction.merchantName || transaction.description}</p>
        <p className="truncate text-xs text-[color:var(--muted-foreground)]">{transaction.accountName}</p>
      </div>
      <span className="hidden font-mono text-xs text-[color:var(--muted-foreground)] md:block">{format(new Date(transaction.postedAt), "MMM d")}</span>
      <span className={isRefund ? "text-right font-mono text-[color:var(--success)]" : "text-right font-mono"}>{formatCurrency(Math.abs(transaction.amountCents))}</span>
      {isDirty ? <Button size="sm" className="col-span-2 h-9 justify-self-end md:col-span-1">Save</Button> : <span className="hidden md:block" aria-hidden="true" />}
      <div className="col-span-2 grid min-w-0 grid-cols-1 gap-2 md:col-span-3 md:grid-cols-[minmax(150px,220px)_minmax(130px,170px)]">
      <Select name="categoryId" value={categoryId} onValueChange={setCategoryId} required>
        <SelectTrigger className="h-9 rounded-lg px-3 text-xs">
          <SelectValue placeholder="Category" />
        </SelectTrigger>
        <SelectContent>
          {categoryOptions.map((option) => (
            <SelectItem key={option.id} value={option.id}>{displayCategory(option.name)}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <div className="min-w-0">
        {!isRefund && isRecurringCategory ? (
          <Select name="recurringFrequency" value={recurringFrequency} onValueChange={(value) => setRecurringFrequency(value as RecurringCadence)}>
            <SelectTrigger className="h-9 rounded-lg px-3 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="MONTHLY">Monthly</SelectItem>
              <SelectItem value="WEEKLY">Weekly</SelectItem>
              <SelectItem value="YEARLY">Yearly</SelectItem>
            </SelectContent>
          </Select>
        ) : (
          <span aria-hidden="true" />
        )}
      </div>
      </div>
    </form>
  );
}

function BalanceCard({ icon: Icon, label, amount, detail, secondary, tone, trend }: { icon: LucideIcon; label: string; amount: number; detail: string; secondary?: string; tone: "success" | "cyan" | "violet"; trend: "savings" | "checking" | "flat" }) {
  const toneClass = tone === "success" ? "text-[color:var(--success)] bg-[color:var(--success-soft)]" : tone === "cyan" ? "text-cyan-400 bg-cyan-400/12" : "text-violet-300 bg-violet-400/16";
  const valueClass = amount < 0 ? "text-[color:var(--danger)]" : tone === "cyan" ? "text-cyan-400" : "text-[color:var(--success)]";
  return (
    <div className="grid min-h-24 grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-xl border bg-[color:var(--card-muted)]/35 px-4 py-3">
      <span className={`grid size-11 place-items-center rounded-xl ${toneClass}`}><Icon className="size-5" /></span>
      <div className="min-w-0">
        <p className={`text-xs font-semibold uppercase ${tone === "violet" ? "text-violet-300" : tone === "cyan" ? "text-cyan-400" : "text-[color:var(--success)]"}`}>{label}</p>
        <p className={`truncate font-mono text-xl font-semibold ${valueClass}`}>{formatCurrency(amount)}</p>
        <p className="text-xs text-[color:var(--muted-foreground)]">{detail}</p>
        {secondary ? <p className="mt-1 text-xs text-[color:var(--muted-foreground)]">{secondary}</p> : null}
      </div>
      {!secondary ? <div className="col-span-2 hidden sm:block min-[1400px]:hidden"><Sparkline tone={tone} trend={trend} /></div> : null}
    </div>
  );
}

function Sparkline({ tone, trend }: { tone: "success" | "cyan" | "violet"; trend: "savings" | "checking" | "flat" }) {
  const color = tone === "cyan" ? "#22d3ee" : tone === "violet" ? "#a78bfa" : "#55d6a8";
  const points = trend === "checking" ? "2,36 18,32 28,27 43,25 58,18 72,15 84,28 100,10 111,18 124,8" : trend === "savings" ? "2,39 18,31 30,33 43,26 56,29 70,16 82,22 96,12 109,6 124,0" : "0,26 124,26";
  return <svg viewBox="0 0 126 42" className="h-14 w-full" aria-hidden="true"><polyline points={points} fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function MobileSortButton({ label, sortKey, activeSort, onSort }: { label: string; sortKey: RecurringSortKey; activeSort: { key: RecurringSortKey; direction: SortDirection }; onSort: (key: RecurringSortKey) => void }) {
  const active = activeSort.key === sortKey;
  const SortIcon = !active ? ArrowUpDown : activeSort.direction === "asc" ? ArrowUp : ArrowDown;
  return (
    <button type="button" onClick={() => onSort(sortKey)} className={active ? "flex h-9 items-center justify-center gap-1 rounded-lg border border-[color:var(--success)]/40 bg-[color:var(--success-soft)] px-2 text-xs font-medium text-[color:var(--success)]" : "flex h-9 items-center justify-center gap-1 rounded-lg border px-2 text-xs text-[color:var(--muted-foreground)]"}>
      {label}<SortIcon className="size-3.5" />
    </button>
  );
}

function MobileRecurringCard({ item, month }: { item: Dashboard["recurringPayments"][number]; month: Date }) {
  const dueDate = recurringDueDate(item, month);
  const cadence = recurringCadence(item.frequency);
  return (
    <article className="p-4">
      <div className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 text-base font-semibold leading-snug">{item.name}</h3>
        <span className={item.paid ? "inline-flex shrink-0 items-center gap-1 rounded-md bg-[color:var(--success-soft)] px-2.5 py-1 text-xs font-semibold text-[color:var(--success)]" : "inline-flex shrink-0 rounded-md bg-[color:var(--danger-soft)] px-2.5 py-1 text-xs font-semibold text-[color:var(--danger)]"}>{item.paid ? <>Paid <Check className="size-3" /></> : "Unpaid"}</span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-4">
        <MobileMetric label="Amount" value={formatCurrency(item.amountCents)} />
        <MobileMetric label="Due" value={dueDate} />
        <MobileMetric label="Frequency" value={cadence} />
        <MobileMetric label="Type" value={item.paymentType} />
      </div>
    </article>
  );
}

function SortableHeader({ className, label, sortKey, activeSort, onSort }: { className: string; label: string; sortKey: RecurringSortKey; activeSort: { key: RecurringSortKey; direction: SortDirection }; onSort: (key: RecurringSortKey) => void }) {
  const active = activeSort.key === sortKey;
  const SortIcon = !active ? ArrowUpDown : activeSort.direction === "asc" ? ArrowUp : ArrowDown;
  return (
    <th className={`${className} py-2 font-medium`} aria-sort={active ? (activeSort.direction === "asc" ? "ascending" : "descending") : "none"}>
      <button type="button" className="flex w-full items-center gap-1.5 text-left transition-colors hover:text-[color:var(--foreground)]" onClick={() => onSort(sortKey)}>
        {label}
        <SortIcon className={active ? "size-3.5 text-[color:var(--success)]" : "size-3.5 opacity-45"} />
      </button>
    </th>
  );
}

function compareRecurringPayments(a: Dashboard["recurringPayments"][number], b: Dashboard["recurringPayments"][number], key: RecurringSortKey, direction: SortDirection) {
  const cadenceLabel = (frequency: string) => frequency === "YEARLY" ? "Yearly" : frequency === "WEEKLY" ? "Weekly" : frequency === "CUSTOM" ? "Custom" : "Monthly";
  const dueValue = (item: Dashboard["recurringPayments"][number]) => item.nextDueDate?.getTime() ?? item.dueDay ?? Number.MAX_SAFE_INTEGER;
  let comparison = 0;
  if (key === "name") comparison = a.name.localeCompare(b.name);
  if (key === "type") comparison = cadenceLabel(a.frequency).localeCompare(cadenceLabel(b.frequency)) || a.paymentType.localeCompare(b.paymentType);
  if (key === "amount") comparison = a.amountCents - b.amountCents;
  if (key === "due") comparison = dueValue(a) - dueValue(b);
  if (key === "status") comparison = Number(a.paid) - Number(b.paid);
  const stableComparison = comparison || a.name.localeCompare(b.name);
  return direction === "asc" ? stableComparison : -stableComparison;
}

function RecurringRow({ item, month }: { item: Dashboard["recurringPayments"][number]; month: Date }) {
  const dueDate = recurringDueDate(item, month);
  const cadence = recurringCadence(item.frequency);
  return (
    <tr className="border-b last:border-b-0">
      <td className="px-5 py-2 font-medium">{item.name}</td>
      <td className="px-2 py-2 text-xs text-[color:var(--muted-foreground)]"><span className="block truncate">{item.paymentType}</span><span className="block font-medium text-[color:var(--foreground)]">{cadence}</span></td>
      <td className="px-2 py-2 font-mono">{formatCurrency(item.amountCents)}</td>
      <td className="px-2 py-2 font-mono text-[color:var(--muted-foreground)]">{dueDate}</td>
      <td className="px-2 py-2"><span className={item.paid ? "inline-flex items-center gap-1 rounded-md bg-[color:var(--success-soft)] px-3 py-1 text-xs font-semibold text-[color:var(--success)]" : "inline-flex rounded-md bg-[color:var(--danger-soft)] px-3 py-1 text-xs font-semibold text-[color:var(--danger)]"}>{item.paid ? <>Paid <Check className="size-3" /></> : "Unpaid"}</span></td>
    </tr>
  );
}

function recurringDueDate(item: Dashboard["recurringPayments"][number], month: Date) {
  return item.nextDueDate ? format(item.nextDueDate, "MMM d, yyyy") : item.dueDay ? format(setDate(month, Math.min(item.dueDay, endOfMonth(month).getDate())), "MMM d, yyyy") : "No date";
}

function recurringCadence(frequency: string) {
  return frequency === "YEARLY" ? "Yearly" : frequency === "WEEKLY" ? "Weekly" : frequency === "CUSTOM" ? "Custom" : "Monthly";
}

function DonutChart({ categories, total }: { categories: Category[]; total: number }) {
  const segments = categories.filter((category) => category.spentCents > 0);
  let cursor = 0;
  const gradient = segments.length ? segments.map((category, index) => {
    const start = cursor;
    const size = total > 0 ? category.spentCents / total * 100 : 0;
    cursor += size;
    const color = category.color ?? chartColors[index % chartColors.length];
    return `${color} ${start}% ${cursor}%`;
  }).join(", ") : "var(--muted) 0 100%";
  return (
    <div className="mx-auto grid aspect-square w-full max-w-[300px] place-items-center rounded-full" style={{ background: `conic-gradient(${gradient})` }}>
      <div className="grid size-[54%] place-items-center rounded-full bg-[color:var(--card)] text-center shadow-[inset_0_0_24px_rgba(0,0,0,0.42)]">
        <div><p className="text-xs uppercase text-[color:var(--muted-foreground)]">Spent</p><p className="mt-2 font-mono text-2xl">{formatCurrency(total)}</p><p className="mt-1 text-xs text-[color:var(--muted-foreground)]">Month</p></div>
      </div>
    </div>
  );
}

function BreakdownLegend({ categories, total }: { categories: Category[]; total: number }) {
  return (
    <div className="min-w-0">
      <div className="grid grid-cols-[minmax(0,1fr)_110px_80px] gap-3 pb-2 text-xs text-[color:var(--muted-foreground)]"><span /> <span className="text-right">Spent</span><span className="text-right">% of Total</span></div>
      {categories.map((category, index) => <div key={category.id} className="grid grid-cols-[minmax(0,1fr)_110px_80px] items-center gap-3 py-1 text-sm"><span className="flex min-w-0 items-center gap-2"><span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: category.color ?? chartColors[index % chartColors.length] }} /><span className="truncate">{displayCategory(category.name)}</span></span><span className="text-right font-mono">{formatCurrency(category.spentCents)}</span><span className="text-right font-mono">{percent(category.spentCents, total)}%</span></div>)}
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_110px_80px] gap-3 border-t pt-3 text-sm"><strong>Total</strong><span className="text-right font-mono">{formatCurrency(total)}</span><span className="text-right font-mono">100%</span></div>
    </div>
  );
}

function accountTotal(accounts: Dashboard["accounts"], types: string[], available = false) {
  return accounts.filter((account) => types.includes(account.accountType)).reduce((sum, account) => sum + (available ? account.availableBalanceCents ?? account.currentBalanceCents : account.currentBalanceCents), 0);
}

function percent(amount: number, total: number) {
  return total > 0 ? Math.round(amount / total * 100) : 0;
}

function percentTone(amount: number, total: number) {
  return amount > total ? "ml-3 text-[color:var(--danger)]" : amount >= total * 0.9 ? "ml-3 text-[color:var(--warning)]" : "ml-3 text-[color:var(--success)]";
}

function formatSignedCurrency(cents: number) {
  return cents > 0 ? `+${formatCurrency(cents)}` : formatCurrency(cents);
}

function statusTone(status: string) {
  if (status === "Over budget") return { text: "text-[color:var(--danger)]", bar: "bg-[color:var(--danger)]", badge: "bg-[color:var(--danger-soft)] text-[color:var(--danger)]" };
  if (status === "Near limit" || status === "Watch it" || status === "Needs review") return { text: "text-[color:var(--warning)]", bar: "bg-[color:var(--warning)]", badge: "bg-[color:var(--warning-soft)] text-[color:var(--warning)]" };
  return { text: "text-[color:var(--success)]", bar: "bg-[color:var(--success)]", badge: "bg-[color:var(--success-soft)] text-[color:var(--success)]" };
}

function displayCategory(name: string) {
  if (name === "Shopping") return "General Shopping";
  return name;
}

import { prisma } from "./prisma";
import {
  CATEGORY_KIND,
  DEFAULT_USER_CATEGORIES,
  DEFAULT_SINKING_FUNDS,
  DEFAULT_USER_EMAIL,
  DEFAULT_USER_NAME,
  SYSTEM_CATEGORIES,
} from "./constants";

declare global {
  var budgetWorkspacePromise: Promise<Awaited<ReturnType<typeof ensureDefaultUser>>> | undefined;
  var budgetWorkspaceVersion: string | undefined;
}

const BUDGET_WORKSPACE_VERSION = "2026-07-car-category-and-zelle-review";

export async function ensureDefaultUser() {
  return prisma.user.upsert({
    where: { email: DEFAULT_USER_EMAIL },
    update: { name: DEFAULT_USER_NAME },
    create: { email: DEFAULT_USER_EMAIL, name: DEFAULT_USER_NAME },
  });
}

export async function ensureBaseCategories(userId: string) {
  await prisma.$transaction([
    ...SYSTEM_CATEGORIES.map((category) =>
      prisma.category.upsert({
        where: { userId_systemKey: { userId, systemKey: category.key } },
        update: {
          name: category.name,
          icon: category.icon,
          color: category.color,
          sortOrder: category.sortOrder,
          monthlyBudgetCents: 0,
          kind: CATEGORY_KIND.SYSTEM,
          isArchived: false,
        },
        create: {
          userId,
          name: category.name,
          icon: category.icon,
          color: category.color,
          monthlyBudgetCents: 0,
          kind: CATEGORY_KIND.SYSTEM,
          systemKey: category.key,
          sortOrder: category.sortOrder,
        },
      })
    ),
    ...DEFAULT_USER_CATEGORIES.map((category) =>
      prisma.category.upsert({
        where: { userId_name: { userId, name: category.name } },
        update: {
          icon: category.icon,
          color: category.color,
          sortOrder: category.sortOrder,
          kind: CATEGORY_KIND.USER,
          isArchived: false,
        },
        create: {
          userId,
          name: category.name,
          icon: category.icon,
          color: category.color,
          monthlyBudgetCents: category.monthlyBudgetCents,
          sortOrder: category.sortOrder,
          kind: CATEGORY_KIND.USER,
        },
      })
    ),
  ]);
}

export async function ensureBudgetWorkspace() {
  if (global.budgetWorkspacePromise && global.budgetWorkspaceVersion === BUDGET_WORKSPACE_VERSION) {
    return global.budgetWorkspacePromise;
  }

  global.budgetWorkspacePromise = ensureBudgetWorkspaceUncached().catch((error) => {
    global.budgetWorkspacePromise = undefined;
    global.budgetWorkspaceVersion = undefined;
    throw error;
  });
  global.budgetWorkspaceVersion = BUDGET_WORKSPACE_VERSION;

  return global.budgetWorkspacePromise;
}

async function ensureBudgetWorkspaceUncached() {
  const user = await ensureDefaultUser();
  await prisma.sinkingFund.updateMany({
    where: { userId: user.id, name: "Car Upkeep" },
    data: { isActive: false },
  });
  await ensureBaseCategories(user.id);
  await mergeLegacyCategory(user.id, "One-Time Expenses", ["Car Upkeep"]);
  await mergeLegacyCategory(user.id, "Bills", ["Subscriptions", "Required Bills"]);
  const removedCategories = await prisma.category.findMany({
    where: { userId: user.id, name: { in: ["Cash & Miscellaneous"] } },
    select: { id: true },
  });
  if (removedCategories.length) {
    const removedIds = removedCategories.map(({ id }) => id);
    await prisma.$transaction([
      prisma.category.updateMany({ where: { id: { in: removedIds } }, data: { isArchived: true } }),
      prisma.transactionRule.updateMany({ where: { categoryId: { in: removedIds } }, data: { isActive: false } }),
    ]);
  }
  await prisma.$transaction(
    DEFAULT_SINKING_FUNDS.map((fund) =>
      prisma.sinkingFund.upsert({
        where: { userId_name: { userId: user.id, name: fund.name } },
        update: {
          monthlyContributionCents: fund.monthlyContributionCents,
          icon: fund.icon,
          color: fund.color,
          sortOrder: fund.sortOrder,
          isActive: true,
        },
        create: { userId: user.id, ...fund },
      })
    )
  );
  return user;
}

async function mergeLegacyCategory(userId: string, targetName: string, legacyNames: string[]) {
  const target = await prisma.category.findUnique({ where: { userId_name: { userId, name: targetName } } });
  if (!target) return;
  const legacy = await prisma.category.findMany({
    where: { userId, name: { in: legacyNames }, id: { not: target.id } },
    select: { id: true },
  });
  if (!legacy.length) return;
  const legacyIds = legacy.map(({ id }) => id);
  await prisma.$transaction([
    prisma.transaction.updateMany({ where: { categoryId: { in: legacyIds } }, data: { categoryId: target.id } }),
    prisma.transactionRule.updateMany({ where: { categoryId: { in: legacyIds } }, data: { categoryId: target.id } }),
    prisma.recurringExpense.updateMany({ where: { categoryId: { in: legacyIds } }, data: { categoryId: target.id } }),
    prisma.expense.updateMany({ where: { categoryId: { in: legacyIds } }, data: { categoryId: target.id } }),
    prisma.merchantRule.updateMany({ where: { categoryId: { in: legacyIds } }, data: { categoryId: target.id } }),
    prisma.category.updateMany({ where: { id: { in: legacyIds } }, data: { isArchived: true } }),
  ]);
}

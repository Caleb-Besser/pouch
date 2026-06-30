import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pouch",
};

export default function FinanceLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <div className="finance-shell">{children}</div>;
}

import { permanentRedirect } from "next/navigation";

type PageProps = { searchParams?: Promise<{ month?: string }> };

export default async function FinancePage({ searchParams }: PageProps) {
  const params = await searchParams;
  const nextSearchParams = new URLSearchParams();

  if (params?.month) {
    nextSearchParams.set("month", params.month);
  }

  permanentRedirect(`/${nextSearchParams.toString() ? `?${nextSearchParams.toString()}` : ""}`);
}

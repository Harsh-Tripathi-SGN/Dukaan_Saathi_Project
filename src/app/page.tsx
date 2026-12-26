import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { DukaanApp } from "@/components/DukaanApp";
import { LoginScreen } from "@/components/AuthScreens";
import { erpService } from "@/lib/erp/service";
import { getAuthenticatedUser } from "@/lib/security/guard";

async function DukaanLoader({
  searchParams,
}: {
  searchParams: Promise<{
    code?: string;
    token_hash?: string;
    type?: string;
    next?: string;
  }>;
}) {
  await connection();
  const params = await searchParams;

  if (params.code || (params.token_hash && params.type)) {
    const qs = new URLSearchParams();
    if (params.code) qs.set("code", params.code);
    if (params.token_hash) qs.set("token_hash", params.token_hash);
    if (params.type) qs.set("type", params.type);
    if (params.next === "/reset-password" || params.next === "/") {
      qs.set("next", params.next);
    }
    redirect(`/auth/callback?${qs.toString()}`);
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    return <LoginScreen />;
  }

  const initialSnapshot = await erpService.getSnapshot(user.id, undefined, {
    ownerName: user.ownerName,
    shopName: user.shopName,
  });

  return (
    <DukaanApp
      initialSnapshot={initialSnapshot}
      initialSession={{
        userId: user.id,
        email: user.email,
        ownerName: user.ownerName,
        shopName: user.shopName,
      }}
    />
  );
}

export default function HomePage({
  searchParams,
}: {
  searchParams: Promise<{
    code?: string;
    token_hash?: string;
    type?: string;
    next?: string;
  }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-[#fff8f0] text-[#111315]">
          <div className="glass-card px-6 py-4 text-[15px] font-semibold">
            Loading Dukaan Saathi...
          </div>
        </div>
      }
    >
      <DukaanLoader searchParams={searchParams} />
    </Suspense>
  );
}

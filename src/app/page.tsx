import { Suspense } from "react";
import { connection } from "next/server";
import { DukaanApp } from "@/components/DukaanApp";
import { erpService } from "@/lib/erp/service";

async function DukaanLoader() {
  await connection();
  const initialSnapshot = await erpService.getSnapshot();
  return <DukaanApp initialSnapshot={initialSnapshot} />;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#efefec] text-[#111315]">
          <div className="glass-card px-6 py-4 text-[15px] font-semibold">
            Loading Dukaan Saathi...
          </div>
        </div>
      }
    >
      <DukaanLoader />
    </Suspense>
  );
}

"use client";

import React from "react";
import { useParams } from "next/navigation";
import { TenantPortalPage, useTenantPortal } from "@/components/portal/TenantPortal";

export default function PublicPortal() {
  const { slug } = useParams<{ slug: string }>();
  const { data, error } = useTenantPortal(slug);
  if (error) {
    return (
      <main className="min-h-dvh grid place-items-center p-6 bg-bg">
        <div className="surface-card p-8 text-center max-w-sm">
          <p className="font-extrabold text-ink">صفحه پیدا نشد</p>
          <p className="mt-2 text-sm text-ink-2">{error}</p>
        </div>
      </main>
    );
  }
  if (!data) {
    return (
      <main className="min-h-dvh bg-bg">
        <div className="h-56 skeleton" />
        <div className="max-w-4xl mx-auto px-4 -mt-8 space-y-3">
          {[0, 1, 2].map((i) => <div key={i} className="skeleton h-20 rounded-2xl" />)}
        </div>
      </main>
    );
  }
  return <TenantPortalPage data={data} />;
}

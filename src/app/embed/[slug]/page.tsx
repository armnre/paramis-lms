"use client";

import React from "react";
import { useParams } from "next/navigation";
import { TenantEmbedWidget, useTenantPortal } from "@/components/portal/TenantPortal";

export default function EmbedWidget() {
  const { slug } = useParams<{ slug: string }>();
  const { data, error } = useTenantPortal(slug);
  if (error) return <p className="p-4 text-center text-xs text-ink-2">{error}</p>;
  if (!data) return <div className="p-4 space-y-2">{[0, 1].map((i) => <div key={i} className="skeleton h-16 rounded-xl" />)}</div>;
  return <TenantEmbedWidget data={data} />;
}

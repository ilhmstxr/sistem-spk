"use client";

import { ArrowRight, Lock } from "lucide-react";
import Link from "next/link";

interface StepGateProps {
  title: string;
  description: string;
  actionHref: string;
  actionLabel: string;
}

export function StepGate({
  title,
  description,
  actionHref,
  actionLabel,
}: StepGateProps) {
  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
        <Lock className="h-5 w-5" />
      </div>
      <h2 className="mt-4 text-lg font-bold text-slate-900">{title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-slate-500">{description}</p>
      <div className="mt-6">
        <Link
          href={actionHref}
          className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-all hover:bg-teal-800 active:scale-[0.98]"
        >
          <span>{actionLabel}</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}

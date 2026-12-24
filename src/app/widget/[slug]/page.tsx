import type { Metadata } from "next";
import { getWidgetData } from "@/actions/widget";
import { Star } from "lucide-react";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const revalidate = 300;

function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} size={size} className={i <= Math.round(value) ? "fill-amber-400 text-amber-400" : "text-slate-300"} />
      ))}
    </span>
  );
}

export default async function WidgetPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await getWidgetData(slug);

  if (!data) return <div className="p-6 text-center text-sm text-slate-400">This widget isn&apos;t available.</div>;

  const { business, reviews, average, count } = data;
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "";

  return (
    <div className="min-h-screen bg-white p-4 font-sans text-slate-800">
      <header className="mb-4 flex flex-wrap items-center gap-3">
        <div className="font-heading text-3xl font-bold leading-none">{average ? average.toFixed(1) : "–"}</div>
        <div>
          <Stars value={average} size={18} />
          <p className="text-xs text-slate-500">{count} review{count === 1 ? "" : "s"} for {business.name}</p>
        </div>
      </header>

      {reviews.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-400">Reviews will appear here soon.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {reviews.map((r) => (
            <li key={r.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="mb-2 flex items-center justify-between">
                <Stars value={r.rating} />
                <span className="text-[11px] text-slate-400">{r.source}</span>
              </div>
              <p className="line-clamp-6 text-sm leading-relaxed text-slate-700">&ldquo;{r.text}&rdquo;</p>
              <p className="mt-3 text-xs font-medium text-slate-500">— {r.author}</p>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-4 text-center text-[11px] text-slate-400">
        Powered by <a href={base || "/"} target="_blank" rel="noreferrer" className="underline">Spot AI Review</a>
      </p>
    </div>
  );
}

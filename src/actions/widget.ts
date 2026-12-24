"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireBusinessAccess } from "@/lib/rbac";
import type { ActionResult } from "./auth";

export type WidgetReview = { id: string; author: string; rating: number; text: string; source: string; photoUrl?: string | null; date: Date };

async function requireManager(businessId: string) {
  const { membership, business } = await requireBusinessAccess(businessId);
  if (membership && membership.role === "STAFF") throw new Error("You don't have permission to change the widget.");
  return business;
}

/** Public — powers /widget/[slug]. Only reveals anything once the owner has switched the widget on. */
export async function getWidgetData(slug: string) {
  const business = await prisma.business.findUnique({
    where: { slug },
    select: { id: true, name: true, logoUrl: true, widgetEnabled: true, widgetMinRating: true, status: true, buttonColor: true, primaryColor: true },
  });
  if (!business || business.status !== "ACTIVE" || !business.widgetEnabled) return null;

  const [google, manual] = await Promise.all([
    prisma.googleReview.findMany({
      where: { businessId: business.id, starRating: { gte: business.widgetMinRating }, comment: { not: null } },
      orderBy: { reviewCreatedAt: "desc" },
      take: 20,
    }),
    prisma.testimonial.findMany({ where: { businessId: business.id, rating: { gte: business.widgetMinRating } }, orderBy: { createdAt: "desc" }, take: 20 }),
  ]);

  const reviews: WidgetReview[] = [
    ...google
      .filter((r) => r.comment && r.comment.trim().length > 0)
      .map((r) => ({ id: r.id, author: r.reviewerName, rating: r.starRating, text: r.comment!.trim(), source: "Google", photoUrl: r.reviewerPhotoUrl, date: r.reviewCreatedAt })),
    ...manual.map((t) => ({ id: t.id, author: t.authorName, rating: t.rating, text: t.text, source: t.source || "Customer", date: t.createdAt })),
  ]
    .sort((a, b) => +b.date - +a.date)
    .slice(0, 9);

  const stats = await prisma.googleReview.aggregate({ where: { businessId: business.id }, _avg: { starRating: true }, _count: true });
  const manualAll = await prisma.testimonial.aggregate({ where: { businessId: business.id }, _avg: { rating: true }, _count: true });
  const count = stats._count + manualAll._count;
  const average = count ? ((stats._avg.starRating ?? 0) * stats._count + (manualAll._avg.rating ?? 0) * manualAll._count) / count : 0;

  return { business, reviews, average: Math.round(average * 10) / 10, count };
}

export async function getWidgetSettings(businessId: string) {
  const { business } = await requireBusinessAccess(businessId);
  const testimonials = await prisma.testimonial.findMany({ where: { businessId }, orderBy: { createdAt: "desc" } });
  return { slug: business.slug, enabled: business.widgetEnabled, minRating: business.widgetMinRating, testimonials };
}

export async function updateWidgetSettings(businessId: string, input: { enabled: boolean; minRating: number }): Promise<ActionResult> {
  try {
    await requireManager(businessId);
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  const minRating = Math.min(5, Math.max(1, Math.round(input.minRating)));
  await prisma.business.update({ where: { id: businessId }, data: { widgetEnabled: input.enabled, widgetMinRating: minRating } });
  revalidatePath("/dashboard/widget");
  return { ok: true, data: undefined };
}

export async function addTestimonial(businessId: string, input: { authorName: string; rating: number; text: string; source?: string }): Promise<ActionResult> {
  try {
    await requireManager(businessId);
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  const authorName = input.authorName.trim().slice(0, 80);
  const text = input.text.trim().slice(0, 600);
  if (!authorName || !text) return { ok: false, error: "Add the customer's name and their review." };
  await prisma.testimonial.create({
    data: { businessId, authorName, text, rating: Math.min(5, Math.max(1, Math.round(input.rating))), source: input.source?.trim().slice(0, 40) || null },
  });
  revalidatePath("/dashboard/widget");
  return { ok: true, data: undefined };
}

export async function deleteTestimonial(businessId: string, id: string): Promise<ActionResult> {
  try {
    await requireManager(businessId);
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  await prisma.testimonial.deleteMany({ where: { id, businessId } });
  revalidatePath("/dashboard/widget");
  return { ok: true, data: undefined };
}

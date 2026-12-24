import { listMyBusinesses } from "@/actions/business";
import { getWidgetSettings } from "@/actions/widget";
import { PageHeader } from "@/components/dashboard/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { BusinessSwitcher } from "@/components/dashboard/business-switcher";
import { WidgetManager } from "@/components/dashboard/widget-manager";
import { Code2 } from "lucide-react";

export default async function WidgetPage({ searchParams }: { searchParams: Promise<{ businessId?: string }> }) {
  const [businesses, params] = await Promise.all([listMyBusinesses(), searchParams]);
  const business = businesses.find((b) => b.id === params.businessId) ?? businesses[0];

  if (!business) {
    return (
      <div>
        <PageHeader title="Review Widget" description="Show your best reviews on your own website." />
        <EmptyState icon={Code2} title="Add a business first" description="Create a business to get your embeddable review widget." />
      </div>
    );
  }

  const settings = await getWidgetSettings(business.id);
  return (
    <div>
      <PageHeader
        title="Review Widget"
        description="A &ldquo;wall of love&rdquo; for your website. Social proof converts visitors into customers."
        action={businesses.length > 1 ? <BusinessSwitcher businesses={businesses} value={business.id} basePath="/dashboard/widget" /> : undefined}
      />
      <WidgetManager
        businessId={business.id}
        slug={settings.slug}
        enabled={settings.enabled}
        minRating={settings.minRating}
        testimonials={JSON.parse(JSON.stringify(settings.testimonials))}
        baseUrl={process.env.NEXT_PUBLIC_APP_URL ?? ""}
      />
    </div>
  );
}

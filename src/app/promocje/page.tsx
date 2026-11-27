import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatPrice } from "@/lib/utils";
import { getLiveCampaigns } from "@/lib/promo";
import { Countdown } from "@/components/promo/Countdown";
import { CopyCode } from "@/components/promo/CopyCode";
import { thumbUrl } from "@/lib/images";

export const metadata: Metadata = {
  title: "Promocje i kody rabatowe",
  description: "Aktualne promocje i kody rabatowe Wrednego Kubka.",
  alternates: { canonical: "/promocje" },
};

export const dynamic = "force-dynamic";

type Product = {
  slug: string;
  title: string;
  price_grosze: number;
  sale_price_grosze: number | null;
  images: string[] | null;
};

export default async function PromotionsPage() {
  const supabase = createSupabaseServerClient();
  const campaigns = await getLiveCampaigns(supabase);

  // Produkty dla promocji z wybranymi produktami
  const selectedIds = campaigns.filter((c) => !c.all_products).map((c) => c.id);
  const productsByCampaign = new Map<string, Product[]>();
  if (selectedIds.length) {
    const { data: links } = await supabase
      .from("promo_campaign_products")
      .select("campaign_id, product_slug")
      .in("campaign_id", selectedIds);
    const slugs = Array.from(new Set((links ?? []).map((l) => l.product_slug as string)));
    if (slugs.length) {
      const { data: prods } = await supabase
        .from("shop_products")
        .select("slug, title, price_grosze, sale_price_grosze, images")
        .eq("is_published", true)
        .in("slug", slugs);
      const bySlug = new Map((prods ?? []).map((p) => [p.slug as string, p as Product]));
      for (const l of links ?? []) {
        const p = bySlug.get(l.product_slug as string);
        if (!p) continue;
        const arr = productsByCampaign.get(l.campaign_id as string) ?? [];
        arr.push(p);
        productsByCampaign.set(l.campaign_id as string, arr);
      }
    }
  }

  return (
    <>
      <header className="border-b border-rose-500/20 bg-gradient-to-b from-rose-500/10 to-background">
        <div className="container mx-auto px-5 py-10 text-center sm:px-6 md:py-14">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-rose-500 to-red-600 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-white shadow">
            🔥 Promocje
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Promocje i kody rabatowe
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
            Skopiuj kod i wpisz go w koszyku. Spiesz się — zegar tyka.
          </p>
        </div>
      </header>

      <section className="container mx-auto max-w-5xl space-y-8 px-5 py-10 sm:px-6">
        {campaigns.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center">
            <p className="text-lg font-semibold">Aktualnie nie ma żadnych promocji.</p>
            <p className="mt-2 text-muted-foreground">Wpadnij niedługo — coś się szykuje.</p>
            <Link
              href="/sklep"
              className="mt-4 inline-block font-semibold text-primary underline-offset-4 hover:underline"
            >
              Przejdź do sklepu →
            </Link>
          </div>
        ) : (
          campaigns.map((c) => {
            const products = productsByCampaign.get(c.id) ?? [];
            return (
              <article
                key={c.id}
                className="overflow-hidden rounded-2xl border-2 border-rose-500/40 bg-card shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-rose-500 to-red-600 px-5 py-3 text-white">
                  <h2 className="text-lg font-bold sm:text-xl">{c.title}</h2>
                  {c.ends_at && (
                    <span className="text-xs font-medium sm:text-sm">
                      Kończy się:{" "}
                      {new Date(c.ends_at).toLocaleString("pl-PL", {
                        day: "numeric",
                        month: "long",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  )}
                </div>

                {c.image_url && (
                  <div className="relative aspect-[16/7] w-full bg-muted">
                    <Image src={c.image_url} alt={c.title} fill className="object-cover" unoptimized />
                  </div>
                )}

                <div className="space-y-4 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-2">
                      {c.description && (
                        <p className="whitespace-pre-line text-foreground/90">{c.description}</p>
                      )}
                      {c.code && (
                        <div className="flex flex-wrap items-center gap-2 text-sm">
                          <span className="text-muted-foreground">Kod:</span>
                          <CopyCode code={c.code} />
                        </div>
                      )}
                    </div>
                    {c.show_countdown && c.ends_at && (
                      <Countdown endsAt={c.ends_at} variant="boxes" className="text-rose-600" />
                    )}
                  </div>

                  {c.all_products ? (
                    <Link
                      href="/sklep"
                      className="inline-block font-semibold text-primary underline-offset-4 hover:underline"
                    >
                      Dotyczy wszystkich produktów — przejdź do sklepu →
                    </Link>
                  ) : products.length > 0 ? (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                      {products.map((p) => {
                        const cover = p.images?.[0];
                        const onSale =
                          p.sale_price_grosze != null && p.sale_price_grosze < p.price_grosze;
                        return (
                          <Link
                            key={p.slug}
                            href={`/sklep/${p.slug}`}
                            className="group overflow-hidden rounded-xl border border-border bg-background transition hover:border-rose-500/60 hover:shadow-md"
                          >
                            <div className="relative aspect-square bg-muted">
                              {cover && (
                                <Image
                                  src={thumbUrl(cover)}
                                  alt={p.title}
                                  fill
                                  className="object-cover transition group-hover:scale-105"
                                  sizes="(min-width: 1024px) 25vw, 50vw"
                                  unoptimized
                                />
                              )}
                            </div>
                            <div className="p-3">
                              <p className="line-clamp-2 text-sm font-semibold">{p.title}</p>
                              <p className="mt-1 text-sm font-bold text-rose-600">
                                {formatPrice(onSale ? p.sale_price_grosze! : p.price_grosze)}
                              </p>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              </article>
            );
          })
        )}
      </section>
    </>
  );
}

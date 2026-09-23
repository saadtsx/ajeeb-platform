import { locationSelectorBootstrapScript } from "@/lib/location/selector-cookie";

export const dynamic = "force-dynamic";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function LocationSelectorBootstrapPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return (
    <>
      <script
        dangerouslySetInnerHTML={{ __html: locationSelectorBootstrapScript() }}
      />
      <noscript>
        <p>
          Enable JavaScript to apply your saved delivery location, or{" "}
          <a href={`/${locale}/select-location`}>set a delivery address</a>.
        </p>
      </noscript>
    </>
  );
}

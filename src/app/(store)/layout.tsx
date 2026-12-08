import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { getStoreSettings } from "@/lib/services/admin-settings";

export default async function StoreLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const settings = await getStoreSettings();

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip">
      <Header announcementText={settings.announcementText} />
      <main className="flex-1">{children}</main>
      <Footer
        contactEmail={settings.contactEmail}
        contactPhone={settings.contactPhone}
        storeAddress={settings.storeAddress}
      />
    </div>
  );
}

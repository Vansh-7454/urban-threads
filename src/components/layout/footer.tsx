import Link from "next/link";
import { Instagram, Mail, MapPin, Phone } from "lucide-react";
import { SITE_CONFIG } from "@/config/site";
import { BrandLogo } from "@/components/ui/brand-logo";

interface FooterProps {
  contactEmail?: string;
  contactPhone?: string;
  storeAddress?: string;
}

export function Footer({
  contactEmail = "care@urbanthreads.in",
  contactPhone = "+91 22 4890 2100 (Mon–Sat, 10 AM – 7 PM)",
  storeAddress = "Studio 4, Kala Ghoda Design Precinct, Fort, Mumbai, Maharashtra – 400001",
}: FooterProps = {}) {
  return (
    <footer className="relative border-t border-[#DCEEF9] bg-gradient-to-b from-[#F8FBFE] via-white to-[#FFF5C7]/25 text-[#242424]">
      <div
        aria-hidden="true"
        className="h-1 w-full bg-gradient-to-r from-[#2399DC] via-[#FFD52E] to-[#EF3D45]"
      />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-14">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <Link href="/" aria-label="Urban Threads Home">
              <BrandLogo variant="stacked" theme="dark" />
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#526071]">
              Vibrant contemporary Indian fashion crafted from breathable flax linen and pure organic cotton for effortless everyday expression.
            </p>
            <div className="mt-5 flex items-center gap-3">
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noreferrer"
                aria-label="Urban Threads on Instagram"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#D6E4F0] bg-[#E8F5FC] text-[#1677BB] transition-colors hover:bg-[#2399DC] hover:text-white"
              >
                <Instagram className="h-4 w-4" />
              </a>
              <a
                href={`mailto:${contactEmail}`}
                aria-label="Email Urban Threads"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#FCE7E8] bg-[#FCE7E8] text-[#EF3D45] transition-colors hover:bg-[#EF3D45] hover:text-white"
              >
                <Mail className="h-4 w-4" />
              </a>
            </div>
          </div>

          <div className="lg:col-span-2">
            <h3 className="font-serif text-base font-bold text-[#1677BB]">Shop</h3>
            <ul className="mt-3.5 space-y-2.5 text-sm text-[#526071]">
              <li>
                <Link href="/shop" className="hover:text-[#2399DC]">
                  Shop All
                </Link>
              </li>
              <li>
                <Link href="/collections/new-arrivals" className="hover:text-[#2399DC]">
                  New Arrivals
                </Link>
              </li>
              <li>
                <Link href="/category/men" className="hover:text-[#2399DC]">
                  Men&apos;s Collection
                </Link>
              </li>
              <li>
                <Link href="/category/women" className="hover:text-[#2399DC]">
                  Women&apos;s Collection
                </Link>
              </li>
              <li>
                <Link href="/collections/bestsellers" className="hover:text-[#2399DC]">
                  Bestsellers
                </Link>
              </li>
              <li>
                <Link href="/category/accessories" className="hover:text-[#2399DC]">
                  Accessories
                </Link>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-3">
            <h3 className="font-serif text-base font-bold text-[#1677BB]">
              Information &amp; Support
            </h3>
            <ul className="mt-3.5 space-y-2.5 text-sm text-[#526071]">
              <li>
                <Link href="/#brand-story" className="hover:text-[#2399DC]">
                  About Us
                </Link>
              </li>
              <li>
                <Link href="/support" className="hover:text-[#2399DC]">
                  Contact &amp; Help Center
                </Link>
              </li>
              <li>
                <Link href="/support#faqs" className="hover:text-[#2399DC]">
                  FAQs
                </Link>
              </li>
              <li>
                <Link href="/account/orders" className="hover:text-[#2399DC]">
                  Shipping &amp; Order Tracking
                </Link>
              </li>
              <li>
                <Link href="/account/returns" className="hover:text-[#2399DC]">
                  Returns &amp; Exchanges
                </Link>
              </li>
              <li>
                <Link href="/support#policies" className="hover:text-[#2399DC]">
                  Privacy Policy &amp; Terms
                </Link>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-3">
            <h3 className="font-serif text-base font-bold text-[#1677BB]">
              Customer Care &amp; Payment
            </h3>
            <ul className="mt-3.5 space-y-3 text-sm text-[#526071]">
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#2399DC]" />
                <span>{storeAddress}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-[#2399DC]" />
                <span>{contactPhone}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-[#EF3D45]" />
                <span>{contactEmail}</span>
              </li>
            </ul>
            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-[#D6E4F0] bg-[#E8F5FC] px-3 py-1 text-xs font-semibold text-[#1677BB]">
              Cash on Delivery Across India
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-[#E2E8F0] pt-6 text-xs text-[#526071] sm:flex-row">
          <p>
            © {new Date().getFullYear()} {SITE_CONFIG.name}. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/account" className="hover:text-[#2399DC]">
              My Account
            </Link>
            <Link href="/wishlist" className="hover:text-[#EF3D45]">
              Wishlist
            </Link>
            <Link href="/cart" className="hover:text-[#2399DC]">
              Shopping Bag
            </Link>
            <Link href="/admin/login" className="font-semibold text-[#1677BB] hover:text-[#2399DC]">
              Admin Panel
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

import type { MetadataRoute } from "next";
import { getAppUrl } from "@/config/env";

export default function Robots(): MetadataRoute.Robots {
  const baseUrl = getAppUrl().replace(/\/+$/, "");

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/shop", "/category/", "/collections/", "/product/", "/search"],
        disallow: [
          "/admin",
          "/admin/",
          "/api/",
          "/account",
          "/account/",
          "/checkout",
          "/cart",
          "/wishlist",
          "/login",
          "/register",
          "/forgot-password",
          "/reset-password",
          "/order-success/",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}

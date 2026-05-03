import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Air Enterprise",
    short_name: "Air Enterprise",
    description:
      "Рабочее приложение авиастроительного предприятия с ролевым доступом, производством, испытаниями и аналитикой.",
    start_url: "/",
    display: "standalone",
    orientation: "landscape",
    background_color: "#09131b",
    theme_color: "#10324a",
    categories: ["business", "productivity"],
    icons: [
      {
        src: "/icons/air-enterprise-mark-192.svg",
        sizes: "192x192",
        type: "image/svg+xml",
      },
      {
        src: "/icons/air-enterprise-mark-512.svg",
        sizes: "512x512",
        type: "image/svg+xml",
      },
    ],
  };
}

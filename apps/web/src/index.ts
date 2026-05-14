import type { Locale } from "@medora/shared";

export const webAppPlaceholder = {
  name: "@medora/web",
  defaultLocale: "en" satisfies Locale,
  status: "skeleton-only",
} as const;

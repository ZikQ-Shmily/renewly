import merchantCatalog from "./merchant-icons.json" with { type: "json" };
import { googleAppIcons } from "../../shared/google-app-icons.js";

export const maxUploadBytes = 64 * 1024;
const rasterData = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const nameSegmenter = typeof Intl.Segmenter === "function"
  ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
  : null;

export function appIconInitial(name: string): string {
  const normalized = name.trim().normalize("NFC");
  if (!normalized) return "云";
  return nameSegmenter?.segment(normalized)[Symbol.iterator]().next().value?.segment
    ?? Array.from(normalized)[0]
    ?? "云";
}

export const appIconPresets = [
  { key: "notion", label: "Notion", domains: ["notion.so", "notion.com"], names: /\bnotion\b/i, color: "currentColor" },
  { key: "spotify", label: "Spotify", domains: ["spotify.com"], names: /\bspotify\b/i, color: "#1db954" },
  { key: "icloud", label: "iCloud+", domains: ["icloud.com"], names: /\bicloud\b/i, color: "#3690f6" },
  { key: "1password", label: "1Password", domains: ["1password.com", "1password.eu", "1password.ca"], names: /\b1password\b/i, color: "#1979f5" },
  { key: "netflix", label: "Netflix", domains: ["netflix.com"], names: /\bnetflix\b/i, color: "#e72c3b" },
  { key: "youtube", label: "YouTube", domains: ["youtube.com", "youtu.be"], names: /\byoutube\b/i, color: "#ed3542" },
  { key: "microsoft", label: "Microsoft", domains: ["microsoft.com", "office.com", "office365.com", "live.com"], names: /\b(?:microsoft|office\s*365|microsoft\s*365)\b/i, color: "#518ee2" },
  { key: "adobe", label: "Adobe", domains: ["adobe.com"], names: /\badobe\b/i, color: "#e7353d" },
  { key: "chatgpt", label: "ChatGPT", domains: ["chatgpt.com", "openai.com"], names: /\b(?:chatgpt|openai)\b/i, color: "currentColor" },
  { key: "github", label: "GitHub", domains: ["github.com"], names: /\bgithub\b/i, color: "currentColor" },
] as const;

export interface IconPreset {
  key: string;
  label: string;
  domains: readonly string[];
  names: RegExp;
  color: string;
  enabled?: boolean;
  website?: string;
  aliases?: readonly string[];
  categories?: readonly ("cloud" | "app" | "domain")[];
  image?: { light: string; dark: string };
}

export function merchantName(value: string) {
  return value.normalize("NFKC").toLowerCase().replace(/\s+/g, "");
}

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function merchantAliasPattern(aliases: readonly string[]) {
  const patterns = aliases.flatMap(alias => {
    const normalized = merchantName(alias);
    if (!normalized) return [];
    // Short aliases (CC, AK, etc.) only match the complete merchant field.
    if (normalized.length <= 2) return [`^${escapeRegex(normalized)}$`];
    const words = alias.normalize("NFKC").trim().split(/\s+/).map(escapeRegex).join("\\s*");
    return [`(?:^|[^a-z0-9])${words}(?=$|[^a-z0-9])`];
  });
  return new RegExp(patterns.join("|") || "(?!)", "i");
}

export const merchantIconPresets: IconPreset[] = merchantCatalog.map(merchant => ({
  key: merchant.key,
  label: merchant.label,
  domains: merchant.domains,
  names: merchantAliasPattern(merchant.aliases),
  color: "currentColor",
  image: { light: merchant.light, dark: merchant.dark },
}));

const allIconPresets: readonly IconPreset[] = [
  ...appIconPresets,
  ...merchantIconPresets,
  ...googleAppIcons.map(preset => ({ ...preset, names: merchantAliasPattern(preset.aliases) })),
];
const googleIconKeys = new Set(googleAppIcons.map(preset => preset.key));
export const builtinIconPresets = allIconPresets;

function websiteUrl(website: string) {
  try {
    const url = new URL(website);
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

export function matchedAppIcon(name: string, website: string, catalog: readonly IconPreset[] = allIconPresets): IconPreset | undefined {
  const host = websiteUrl(website)?.hostname.toLowerCase().replace(/\.$/, "");
  const fullName = name.normalize("NFKC");
  const compactName = merchantName(name);
  const matchesDomain = (preset: IconPreset) => !!host && preset.domains.some(domain => host === domain || host.endsWith(`.${domain}`));
  const matchesName = (preset: IconPreset) => preset.names.test(fullName) || preset.names.test(compactName);
  const active = catalog.filter(preset => preset.enabled !== false);
  // Keep existing matches for custom merchants and subscriptions using Google billing URLs.
  const existing = active.filter(preset => !googleIconKeys.has(preset.key));
  return existing.find(matchesDomain) ?? existing.find(matchesName)
    ?? active.find(preset => matchesDomain(preset) || matchesName(preset));
}

/** Only attempt merchant favicons in the browser; never proxy arbitrary URLs. */
export function appFaviconUrl(website: string): string | null {
  const url = websiteUrl(website);
  if (!url || url.protocol !== "https:" || (url.port && url.port !== "443")) return null;
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (
    !host.includes(".") || /[:\[\]]/.test(host) || /^[\d.]+$/.test(host) ||
    /(?:^|\.)(?:localhost|local|internal|invalid|test|lan|home)$/.test(host)
  ) return null;
  return `${url.origin}/favicon.ico`;
}

export function isUploadedAppIcon(value: string) {
  if (!rasterData.test(value)) return false;
  const payload = value.slice(value.indexOf(",") + 1);
  if (payload.length % 4 !== 0) return false;
  const padding = payload.endsWith("==") ? 2 : payload.endsWith("=") ? 1 : 0;
  return payload.length / 4 * 3 - padding <= maxUploadBytes;
}

export function resolveAppIcon(name: string, website: string, value = "auto", catalog: readonly IconPreset[] = allIconPresets) {
  const manual = catalog.find(preset => preset.key === value);
  const automatic = value === "auto" || value === "";
  const preset = manual || (automatic ? matchedAppIcon(name, website, catalog) : undefined);
  const src = isUploadedAppIcon(value) ? value : automatic && !preset ? appFaviconUrl(website) : null;
  return { preset, src };
}

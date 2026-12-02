export const googleAppIcons = [
  { key: "google-one", label: "Google One", domains: ["one.google.com"], aliases: ["Google One", "谷歌 One"], website: "https://one.google.com/", src: "/app-icons/google-one.png" },
  { key: "google", label: "Google", domains: ["google.com"], aliases: ["Google", "谷歌"], website: "https://www.google.com/", src: "/app-icons/google.svg" },
].map(({ src, ...preset }) => ({
  ...preset,
  categories: ["app"] as const,
  color: "currentColor",
  image: { light: src, dark: src },
}));

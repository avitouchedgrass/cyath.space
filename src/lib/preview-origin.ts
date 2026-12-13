export function configuredPreviewOrigin() {
  const value = process.env.NEXT_PUBLIC_PREVIEW_ORIGIN;
  if (!value) return null;
  try {
    const url = new URL(value);
    const appOrigin = new URL(process.env.NEXT_PUBLIC_APP_URL || "https://cyath.space").origin;
    return url.protocol === "https:" && url.href === `${url.origin}/` && url.origin !== appOrigin ? url.origin : null;
  } catch {
    return null;
  }
}

export function previewFrameSource(target: string, mode?: "card") {
  const origin = configuredPreviewOrigin();
  const params = new URLSearchParams({ url: target, mute: "1" });
  if (mode) params.set("mode", mode);
  return `${origin || ""}/api/proxy?${params}`;
}

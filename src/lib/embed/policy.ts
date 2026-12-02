// Pure policy helpers for the embed widget. No I/O — safe to unit test.

function hostOf(value: string): string | null {
  try {
    // Allow bare "acme.com" by giving it a scheme for parsing.
    const withScheme = /^https?:\/\//i.test(value) ? value : `https://${value}`;
    return new URL(withScheme).hostname.toLowerCase();
  } catch {
    return null;
  }
}

const PRIVATE_HOST_PATTERNS: RegExp[] = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./, // 172.16.0.0 – 172.31.255.255
  /\.internal$/i,
  /\.local$/i,
  /^0\.0\.0\.0$/,
  /^\[/, // any IPv6 literal — reject to be safe for a pilot
];

/** Embed garment URLs come from third-party pages — must be an absolute http(s) URL to a public host. */
export function isSafeExternalGarmentUrl(value: string): boolean {
  if (!value || typeof value !== "string") return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false; // relative paths and garbage land here
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return false;
  const host = url.hostname.toLowerCase();
  if (!host) return false;
  return !PRIVATE_HOST_PATTERNS.some((re) => re.test(host));
}

/** The request must come from the shop's registered domain (apex or any subdomain). Light-touch misuse deterrent. */
export function originAllowed(
  originHeader: string | null,
  refererHeader: string | null,
  registeredDomain: string,
): boolean {
  const domainHost = hostOf(registeredDomain);
  if (!domainHost) return false;
  const reqHost = hostOf(originHeader || "") || hostOf(refererHeader || "");
  if (!reqHost) return false;
  return reqHost === domainHost || reqHost.endsWith(`.${domainHost}`);
}

export function quotaLeft(shop: { quota: number; used: number }): number {
  return Math.max(0, (shop.quota || 0) - (shop.used || 0));
}

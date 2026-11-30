/**
 * Static assets the mock serves so the app works fully offline: client logos and
 * proof-of-delivery "photos" (illustrations, so no real home is shown).
 */

const logos: Record<string, string> = {
  northwind: wordmark('Northwind', '#FFE14D', '#3b3000'),
  atlas: wordmark('ATLAS HOME', '#0B1F3A', '#ffffff'),
  kestrel: wordmark('Kestrel', '#E4572E', '#ffffff'),
  maple: wordmark('Maple & Co.', '#2E7D32', '#ffffff'),
};

function wordmark(text: string, background: string, foreground: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 40" width="160" height="40">
  <rect width="160" height="40" rx="8" fill="${background}"/>
  <text x="80" y="26" text-anchor="middle" font-family="Georgia, serif" font-size="17" font-weight="700" fill="${foreground}">${text}</text>
</svg>`;
}

export function logoSvg(slug: string): string | undefined {
  return logos[slug];
}

export function proofOfDeliverySvg(code: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300" role="img" aria-label="Package left at the door">
  <rect width="400" height="300" fill="#d9cbb3"/>
  <rect x="0" y="230" width="400" height="70" fill="#8b7d6b"/>
  <rect x="130" y="40" width="140" height="190" rx="4" fill="#5b3a29"/>
  <circle cx="250" cy="140" r="6" fill="#e0c060"/>
  <rect x="150" y="60" width="100" height="70" rx="3" fill="#6d4a37"/>
  <rect x="160" y="185" width="90" height="65" fill="#c8955c" stroke="#8a6238" stroke-width="3"/>
  <rect x="198" y="185" width="14" height="65" fill="#e9d3a6"/>
  <text x="20" y="285" font-family="monospace" font-size="14" fill="#fff">${code} · Jitsu POD</text>
</svg>`;
}

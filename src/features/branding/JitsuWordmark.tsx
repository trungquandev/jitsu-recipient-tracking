/** Jitsu's wordmark. No router dependency, so the widget can use it too. */
export function JitsuWordmark() {
  return (
    <svg width="78" height="24" viewBox="0 0 78 24" aria-hidden="true">
      <text
        x="0"
        y="19"
        fontFamily="system-ui, sans-serif"
        fontSize="21"
        fontWeight="800"
        fill="currentColor"
      >
        Jitsu
      </text>
      <path
        d="M62 6l6 6-6 6"
        fill="none"
        stroke="#2fbf71"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

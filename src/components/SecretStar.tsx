/** An ordinary-looking warm star: the hidden way into the admin panel. */
export default function SecretStar({ onOpen }: { onOpen: () => void }) {
  return (
    <button type="button" tabIndex={-1} aria-label="star" onClick={onOpen} className="secret-star">
      <svg viewBox="0 0 9 9" width="12" height="12" shapeRendering="crispEdges" aria-hidden>
        <path d="M4 0h1v3h1v1h3v1H6v1H5v3H4V6H3V5H0V4h3V3h1z" fill="#ffe8ad" />
        <path d="M4 4h1v1H4z" fill="#fff7df" />
      </svg>
    </button>
  );
}

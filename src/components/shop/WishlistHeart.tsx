export default function WishlistHeart({
  filled,
  popKey,
  size = 20,
}: {
  filled: boolean;
  popKey: number;
  size?: number;
}) {
  return (
    <svg
      key={popKey}
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      className={popKey > 0 ? 'animate-heart-pop' : undefined}
    >
      <path
        d="M12 21s-7.5-4.6-9.5-9.2C1.2 8.6 3 5 6.4 5c2 0 3.6 1.1 5.6 3.2C14 6.1 15.6 5 17.6 5 21 5 22.8 8.6 21.5 11.8 19.5 16.4 12 21 12 21z"
        fill={filled ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

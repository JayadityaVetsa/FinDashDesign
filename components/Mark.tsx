export default function Mark({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      aria-hidden="true"
      className="fd-mark"
    >
      <rect width="36" height="36" rx="10" fill="#10695b" />
      <path fill="#f9fbef" d="M7 26V15l6-4v15zm8 0V10l6-4v20z" />
      <path fill="#a4ebba" d="M23 26V14l6-4v16z" />
    </svg>
  );
}

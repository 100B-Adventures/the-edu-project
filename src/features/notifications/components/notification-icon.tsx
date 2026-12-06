/** 시안 _shell.js 의 bell 선 아이콘(stroke 1.8). 색은 글자색(currentColor)을 따르고, 안 읽은 알림이 있으면 오른쪽 위에 주황 점. */
export default function NotificationIcon({
  hasNotifications,
}: {
  hasNotifications: boolean;
}) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M6 9a6 6 0 1 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9" />
      <path d="M10 20a2 2 0 0 0 4 0" />
      {hasNotifications && (
        <circle
          cx="18.5"
          cy="5.5"
          r="3.5"
          fill="var(--orange-7)"
          stroke="none"
        />
      )}
    </svg>
  );
}

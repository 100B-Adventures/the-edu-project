/** 시안 _shell.js 'board' 그림(네모 판에 줄 셋). 풀이노트를 뜻하는 아이콘. */
export const BoardIcon = ({ size = 20 }: { size?: number }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect
      x="3"
      y="4"
      width="18"
      height="16"
      rx="2"
    />
    <path d="M3 9h18M8 13h3M8 16h6" />
  </svg>
);

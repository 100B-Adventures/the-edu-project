import { cn } from '@/shared/lib';

/** 학생 1:1 수업 오른쪽 칸의 카드(시안 t-lesson.html `.rbx` · `.memo2`). */
export const LessonSideBox = ({
  title,
  aside,
  trailing,
  icon,
  children,
  testId,
  tone,
  quietTitle = false,
}: {
  title: string;
  /** 제목 바로 옆 작은 글(시안 `.by`). */
  aside?: string;
  /** 제목 줄 오른쪽 끝 글(시안 `.cnt`). */
  trailing?: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
  testId?: string;
  tone?: 'memo';
  /** 제목을 작은 회색 표지로(시안 `.nxc small`). 큰 값이 아래에 오는 칸에 쓴다. */
  quietTitle?: boolean;
}) => (
  <section
    aria-label={title}
    data-testid={testId}
    className={cn(
      'lesson-box gap-content-gap flex flex-col border',
      tone === 'memo' ? 'lesson-box-memo' : 'border-line-line1 bg-white'
    )}
  >
    <div className="gap-inline-gap flex flex-wrap items-center">
      <h3
        className={cn(
          'gap-inline-gap flex items-center',
          quietTitle
            ? 'lesson-box-title-quiet text-gray-9'
            : 'lesson-box-title text-text-main'
        )}
      >
        {icon}
        {title}
      </h3>
      {aside && <small className="lesson-box-aside text-gray-9">{aside}</small>}
      {trailing && (
        <span className="lesson-box-count text-orange-9 ml-auto">
          {trailing}
        </span>
      )}
    </div>
    {children}
  </section>
);

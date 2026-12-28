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
      <h3 className="lesson-box-title text-text-main gap-inline-gap flex items-center">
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

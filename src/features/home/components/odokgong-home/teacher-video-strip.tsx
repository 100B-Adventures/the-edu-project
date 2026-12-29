import Link from 'next/link';

import { TEACHER_VIDEOS } from '@/features/home/content/odokgong-home';
import { OdokImage } from '@/shared/assets/odok-image';
import { SectionTitle } from '@/shared/components/ui/page-title';
import { PUBLIC, TEACHER } from '@/shared/constants';
import { CirclePlay } from 'lucide-react';

type TeacherVideo = (typeof TEACHER_VIDEOS)[number];

/** 시안 home.html `.vb`: 선생님 영상 카드. 1023 이하는 두 칸(세 번째는 숨김), 1024 부터 세 칸. 영상이 0개면 한 줄 빈 상태. */
export const TeacherVideoStrip = ({
  videos = TEACHER_VIDEOS,
}: {
  videos?: readonly TeacherVideo[];
}) => {
  // D-142: 영상이 0건이면 칸 전체를 그리지 않는다(빈 상태 문구도 없다).
  if (videos.length === 0) return null;
  return (
    <section
      aria-label="선생님 영상"
      data-testid="teacher-video-strip"
      className="gap-content-gap shell:border-line-line2 shell:border-r shell:pr-7 flex flex-col pt-7 pb-6"
    >
      <div className="flex items-baseline justify-between">
        <SectionTitle className="max-shell:text-odok-section">
          {TEACHER.honorific} 영상
        </SectionTitle>
        <Link
          href={PUBLIC.COMMUNITY.BASE}
          className="min-h-touch-min font-label-heading text-gray-12 inline-flex items-center"
        >
          전체 보기
        </Link>
      </div>
      {
        <ul className="gap-column-gap shell:grid-cols-3 grid grid-cols-2">
          {videos.map((video, index) => (
            <li
              key={video.id}
              className={index === 2 ? 'shell:block hidden' : undefined}
            >
              <Link
                href={PUBLIC.COMMUNITY.BASE}
                className="group block"
              >
                <span className="bg-gray-12 rounded-card relative block aspect-video overflow-hidden">
                  <OdokImage
                    src={video.img}
                    alt=""
                    data-testid="teacher-video-image"
                    className="size-full object-cover opacity-90 transition-transform group-hover:scale-105"
                  />
                  <span className="absolute inset-0 m-auto grid size-13 place-items-center rounded-full bg-white/90">
                    <CirclePlay
                      size={20}
                      strokeWidth={1.8}
                      aria-hidden="true"
                      className="text-gray-12"
                    />
                  </span>
                  <time className="font-caption-heading rounded-control-compact bg-gray-12/80 absolute right-2 bottom-2 px-1.5 py-0.5 text-white">
                    {video.duration}
                  </time>
                </span>
                <b className="font-body2-heading text-text-main mt-2.5 block break-keep">
                  {video.title}
                </b>
                <small className="font-caption-normal text-gray-9">
                  {video.teacher}
                </small>
              </Link>
            </li>
          ))}
        </ul>
      }
    </section>
  );
};

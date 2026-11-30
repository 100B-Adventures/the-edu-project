import Link from 'next/link';

import { TEACHER_VIDEOS } from '@/features/home/content/odokgong-home';
import { OdokImage } from '@/shared/assets/odok-image';
import { PUBLIC } from '@/shared/constants';
import { Play } from 'lucide-react';

type TeacherVideo = (typeof TEACHER_VIDEOS)[number];

/** 시안 home.html `.vb`: 선생님 영상 카드. 휴대폰은 두 칸(세 번째는 숨김), 태블릿부터 세 칸. 영상이 0개면 한 줄 빈 상태. */
export const TeacherVideoStrip = ({
  videos = TEACHER_VIDEOS,
}: {
  videos?: readonly TeacherVideo[];
}) => (
  <section
    aria-label="선생님 영상"
    data-testid="teacher-video-strip"
    className="gap-content-gap flex flex-col"
  >
    <div className="flex items-baseline justify-between">
      <h2 className="font-headline2-heading text-text-main">
        조성진 선생님 영상
      </h2>
      <Link
        href={PUBLIC.COMMUNITY.BASE}
        className="min-h-touch-min font-label-heading text-gray-12 inline-flex items-center"
      >
        전체 보기
      </Link>
    </div>
    {videos.length === 0 ? (
      <p
        data-testid="teacher-video-empty"
        className="border-line-line1 rounded-card p-card-pad font-body2-normal text-gray-9 border bg-white"
      >
        아직 없어요
      </p>
    ) : (
      <ul className="gap-column-gap tablet:grid-cols-3 grid grid-cols-2">
        {videos.map((video, index) => (
          <li
            key={video.id}
            className={index === 2 ? 'tablet:block hidden' : undefined}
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
                  <Play
                    size={22}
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
    )}
  </section>
);

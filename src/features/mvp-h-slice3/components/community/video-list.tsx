import { TEACHER_VIDEOS } from '@/features/home/content/odokgong-home';
import { OdokImage } from '@/shared/assets/odok-image';
import { Play } from 'lucide-react';

/**
 * 커뮤니티 영상 탭(시안 3.1.9 pub.feed 영상 탭, A047). 홈의 선생님 영상 칸과 같은 영상 목록을 카드로 보인다.
 * 영상 원문 주소가 아직 서버에 없어 카드는 보기만 하고, 눌러서 가는 곳을 지어내지 않는다.
 */
export const VideoList = () => (
  <ul
    data-testid="feed-video-list"
    className="gap-grid-gap tablet:grid-cols-3 grid grid-cols-2"
  >
    {TEACHER_VIDEOS.map((video) => (
      <li key={video.id}>
        <figure className="m-0">
          <span className="bg-gray-12 rounded-card relative block aspect-video overflow-hidden">
            <OdokImage
              src={video.img}
              alt=""
              className="size-full object-cover opacity-90"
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
          <figcaption className="mt-2.5">
            <b className="font-body2-heading text-text-main block break-keep">
              {video.title}
            </b>
            <small className="font-caption-normal text-gray-9">
              {video.teacher}
            </small>
          </figcaption>
        </figure>
      </li>
    ))}
  </ul>
);

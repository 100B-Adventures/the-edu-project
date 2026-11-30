import { HOME_AD } from '@/features/home/content/odokgong-home';
import { OdokImage } from '@/shared/assets/odok-image';

/** 시안 home.html `.ad`: 정적 광고 칸. 외부 광고 스크립트는 쓰지 않는다(D-096). */
export const HomeAdSlot = () => (
  <aside
    aria-label="광고"
    data-testid="home-ad-slot"
    className="border-line-line2 rounded-card relative grid grid-cols-[6rem_1fr] items-center gap-4 border border-dashed bg-white px-4 py-3"
  >
    <span className="font-caption-heading text-gray-8 absolute top-2 right-3">
      광고
    </span>
    <OdokImage
      src={HOME_AD.img}
      alt=""
      data-testid="home-ad-image"
      className="rounded-fan-image h-16 w-24 object-cover"
    />
    <div>
      <b className="font-body2-heading text-text-main">{HOME_AD.title}</b>
      <small className="font-caption-normal text-gray-9 block">
        {HOME_AD.source}
      </small>
    </div>
  </aside>
);

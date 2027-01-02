import { clearPendingInvite } from '@/features/invite/lib/pending-invite';
import { discardOwnedLevelDevice } from '@/features/mvp-h-slice3/model/level-device';
import { forgetJustConnected } from '@/features/study-room-join/model/just-connected';
import { resetFunnelSession } from '@/shared/lib/analytics/funnel';

/** 로그아웃·탈퇴 때 이 기기에 남은 그 회원의 것을 지운다. 같은 기기의 다음 사람에게 보이지 않게. */
export const clearSessionLeftovers = () => {
  resetFunnelSession();
  clearPendingInvite();
  forgetJustConnected();
  discardOwnedLevelDevice();
};

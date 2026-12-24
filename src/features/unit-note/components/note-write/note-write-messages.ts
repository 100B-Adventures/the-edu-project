import { LIMIT_TEXT } from '@/features/unit-note/lib/page-ops';

/** 노트 쓰기에서 저장본을 아직 못 읽었을 때 저장·사진·쪽 추가를 막으며 띄우는 안내. */
export const LOAD_FAILED_MESSAGE =
  "쓴 것을 다 불러오지 못했어요. '다시 불러오기'를 누른 뒤에 이어 주세요.";
export const LOADING_MESSAGE =
  '쓴 것을 불러오는 중이에요. 잠시 뒤에 다시 눌러 주세요.';
export const DRAFT_PENDING_MESSAGE =
  "저장하지 않은 초안이 있어요. 위에서 '이어 쓰기'나 '지우기'를 먼저 눌러 주세요.";
export const DRAFT_FAILED_MESSAGE =
  "초안 사진을 되살리지 못했어요. 새로고침해 다시 이어 쓰거나 '지우기'를 누른 뒤에 쪽을 넣어 주세요.";
/** 쪽 추가를 막은 까닭. 막을 것이 없으면 null. */
export const addBlockedMessage = (state: {
  loadFailed: boolean;
  restoreFailed: boolean;
  loading: boolean;
  draftPending: boolean;
  draftFailed: boolean;
  full: boolean;
}) => {
  if (state.loadFailed) return LOAD_FAILED_MESSAGE;
  if (state.restoreFailed)
    return '쓴 것을 다 불러오지 못했어요. 새로고침한 뒤에 쪽을 넣어 주세요.';
  if (state.loading) return LOADING_MESSAGE;
  if (state.draftPending)
    return state.draftFailed ? DRAFT_FAILED_MESSAGE : DRAFT_PENDING_MESSAGE;
  return state.full ? LIMIT_TEXT : null;
};

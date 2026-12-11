import { showBottomToast } from '@/shared/components/ui/bottom-toast';

/** 시안 pay-done·library `data-dl`: 누르면 문구가 뜨고 화면은 그대로다(A041·A045). 파일이 없는 동안 내려받는다고 말하지 않는다. */
export const EBOOK_PDF_TOAST =
  '이론편 PDF 파일은 아직 준비 중이에요 · 본문은 내 서재에서 바로 읽을 수 있어요';

/**
 * 이론편 PDF 내려받기. 서명된 단기 주소(AC-63j)를 내주는 서버 API 는 FDD §10.5 밖이라 아직 없다.
 * 그 API 가 생기면 이 함수에서 주소를 받아 내려받는다. 지금은 파일이 준비 중이라는 사실만 알린다. 서버에 PDF 파일 위치(ebook_asset 에 파일 키 열 없음, FDD §10.5 에 내려받기 API 정의 없음)가 없다.
 */
export const startEbookPdfDownload = () => showBottomToast(EBOOK_PDF_TOAST);

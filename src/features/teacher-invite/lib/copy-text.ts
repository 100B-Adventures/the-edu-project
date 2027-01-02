import { showBottomToast } from '@/shared/components/ui/bottom-toast';

/** 복사하고 알린다. 브라우저가 막으면 화면의 글자를 직접 고르게 안내한다. */
export const copyText = async (text: string, done: string) => {
  try {
    await navigator.clipboard.writeText(text);
    showBottomToast(done, { plain: true });
  } catch {
    showBottomToast('복사하지 못했어요. 글자를 길게 눌러 복사해 주세요', {
      plain: true,
    });
  }
};

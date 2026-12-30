'use client';

import { useCallback, useRef, useState } from 'react';

import { handwritingRepository } from '@/entities/handwriting';
import { showBottomToast } from '@/shared/components/ui';
import { withTimeout } from '@/shared/lib/with-timeout';

import { HandwritingConsentDialog } from './components/handwriting-consent-dialog';

export const HANDWRITING_CONSENT_TYPE = 'HANDWRITING_STORE';

/**
 * 손필기 저장 동의를 업로드보다 먼저 확인한다(D-128).
 * ensureConsent 는 이미 동의했으면 바로 true, 아니면 창을 열어 묻고 동의하면 기록한 뒤 true,
 * "나중에" 이거나 기록에 실패하면 false 를 돌려준다(실패는 안내 문구로 알린다).
 * 창이 이미 떠 있으면 같은 질문을 같이 기다린다(두 번째 창이 첫 번째 약속을 덮어쓰지 않는다).
 */
export const useHandwritingConsent = (options?: {
  description?: string;
  /** 자기 안내문이 있는 화면만 켠다. 동의 조회·기록의 5xx 공통 토스트를 끈다. */
  quietErrors?: boolean;
}) => {
  // 끄라고 한 화면만 옵션을 넘긴다. 다른 화면의 호출 모양은 그대로다.
  const quietErrors = options?.quietErrors;
  const resolverRef = useRef<((agreed: boolean) => void) | null>(null);
  const askingRef = useRef<Promise<boolean> | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, setIsPending] = useState(false);

  const ask = useCallback((): Promise<boolean> => {
    if (askingRef.current) return askingRef.current;
    const promise = new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
      setIsOpen(true);
    }).finally(() => {
      askingRef.current = null;
    });
    askingRef.current = promise;
    return promise;
  }, []);

  const ensureConsent = useCallback(
    async (force = false): Promise<boolean> => {
      if (!force) {
        try {
          // 조회가 끝나지 않으면(서버 지연) 제출이 요청도 없이 멈춘다. 8초 뒤에는 모른다고 보고 직접 묻는다.
          const status = await withTimeout(
            handwritingRepository.getConsent(
              HANDWRITING_CONSENT_TYPE,
              ...(quietErrors ? [{ quietErrors }] : [])
            ),
            8_000,
            '동의 조회 시간 초과'
          );
          if (status.granted) return true;
        } catch {
          // 상태를 못 읽으면 학생에게 직접 묻는다.
        }
      }
      const agreed = await ask();
      if (!agreed) {
        setIsOpen(false);
        return false;
      }
      try {
        await handwritingRepository.grantConsent(
          HANDWRITING_CONSENT_TYPE,
          ...(quietErrors ? [{ quietErrors }] : [])
        );
        return true;
      } catch {
        showBottomToast('동의를 저장하지 못했어요. 다시 시도해 주세요.');
        return false;
      } finally {
        setIsPending(false);
        setIsOpen(false);
      }
    },
    [ask, quietErrors]
  );

  const consentDialog = (
    <HandwritingConsentDialog
      isOpen={isOpen}
      isPending={isPending}
      description={options?.description}
      onAgree={() => {
        setIsPending(true);
        resolverRef.current?.(true);
      }}
      onDecline={() => {
        setIsOpen(false);
        resolverRef.current?.(false);
      }}
    />
  );

  return { ensureConsent, consentDialog };
};

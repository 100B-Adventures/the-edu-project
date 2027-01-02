'use client';

import { useEffect, useRef, useState } from 'react';

import {
  type AlimtalkConsent,
  type AlimtalkConsentInput,
  alimtalkConsentKey,
  alimtalkConsentRepository,
} from '@/entities/alimtalk-consent';
import { ErrorText } from '@/features/password-reset/components/parts';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import { Button } from '@/shared/components/ui/button';
import { Toggle } from '@/shared/components/ui/toggle';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageCircle } from 'lucide-react';

import {
  type ConsentFieldError,
  checkConsent,
  consentFieldErrorOf,
  consentSaveFailure,
  formatPhone,
  maskPhone,
  toDigits,
} from '../lib/consent';
import { ALIMTALK_NOTICE, type AlimtalkRole } from '../lib/notice';
import { ConsentFields } from './consent-fields';

const HeadRow = ({
  detail,
  children,
}: {
  detail: React.ReactNode;
  children?: React.ReactNode;
}) => (
  <div className="min-h-row-min gap-content-gap flex items-center py-3">
    <MessageCircle
      aria-hidden
      className="text-gray-9 size-5 shrink-0"
    />
    <span className="grid min-w-0 flex-1 gap-0.5 break-keep">
      <b className="text-gray-12 text-base">카카오톡 알림</b>
      <small className="text-gray-8 text-sm font-medium">{detail}</small>
    </span>
    {children}
  </div>
);

const EditForm = ({
  role,
  saved,
  onClose,
  onSaved,
}: {
  role: AlimtalkRole;
  saved: AlimtalkConsent;
  onClose: () => void;
  onSaved: (consent: AlimtalkConsent) => void;
}) => {
  const [phone, setPhone] = useState(formatPhone(saved.phoneNumber ?? ''));
  // 옛 안내에 한 동의는 켜진 채로 보이지 않는다.
  const [consented, setConsented] = useState(
    saved.consented && saved.noticeVersion === ALIMTALK_NOTICE.version
  );
  const [fieldError, setFieldError] = useState<ConsentFieldError | null>(null);
  const queryClient = useQueryClient();
  const [attempt, setAttempt] = useState(0);
  const save = useMutation({
    mutationFn: (body: AlimtalkConsentInput) =>
      alimtalkConsentRepository.change(body),
    // 먼저 보낸 조회가 늦게 와서 저장 결과를 덮지 않게 한다.
    onMutate: () => queryClient.cancelQueries({ queryKey: alimtalkConsentKey }),
    onSuccess: (consent) => {
      onSaved(consent);
      showBottomToast('번호를 저장했어요');
    },
    onError: (error) => {
      const next = consentFieldErrorOf(error);
      if (next === 'old') setConsented(false);
      setFieldError(next);
    },
  });
  const failure =
    save.error && !consentFieldErrorOf(save.error)
      ? consentSaveFailure(save.error)
      : null;

  return (
    <form
      noValidate
      className="gap-block-gap grid max-w-lg pb-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (save.isPending) return;
        save.reset();
        setAttempt((count) => count + 1);
        const invalid = checkConsent(phone, consented);
        setFieldError(invalid);
        if (invalid) return;
        save.mutate({
          consented: true,
          phoneNumber: toDigits(phone),
          noticeVersion: ALIMTALK_NOTICE.version,
        });
      }}
    >
      <ConsentFields
        role={role}
        place="mypage"
        autoFocus
        phone={phone}
        consented={consented}
        error={fieldError}
        attempt={attempt}
        preparing={!saved.sendingAvailable}
        onPhoneChange={(value) => {
          setPhone(value);
          setFieldError((now) => (now === 'old' ? now : null));
        }}
        onConsentChange={(value) => {
          setConsented(value);
          setFieldError(null);
        }}
      />
      {fieldError === 'old' && (
        <Button
          variant="outlined"
          size="small"
          onClick={() => window.location.reload()}
        >
          새 안내 불러오기
        </Button>
      )}
      {failure && (
        <ErrorText className="text-system-warning-text font-bold">
          {failure}
        </ErrorText>
      )}
      <div className="gap-content-gap flex">
        <Button
          variant="outlined"
          size="cta"
          onClick={onClose}
          disabled={save.isPending}
        >
          닫기
        </Button>
        <Button
          type="submit"
          variant="key"
          size="cta"
          className="flex-1"
          isLoading={save.isPending}
          loadingText="저장하는 중"
        >
          저장하기
        </Button>
      </div>
    </form>
  );
};

/** 마이페이지 알림 칸의 카카오톡 줄(시안 `KT`). 학생과 선생님이 함께 쓴다. */
export const AlimtalkConsentRow = ({ role }: { role: AlimtalkRole }) => {
  const queryClient = useQueryClient();
  const consent = useQuery({
    queryKey: alimtalkConsentKey,
    queryFn: alimtalkConsentRepository.get,
  });
  const [editing, setEditing] = useState(false);
  const openRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);
  const store = (next: AlimtalkConsent) => {
    queryClient.setQueryData(alimtalkConsentKey, next);
    returnFocus.current = true;
  };
  const turnOff = useMutation({
    mutationFn: () =>
      alimtalkConsentRepository.change({
        consented: false,
        phoneNumber: null,
        noticeVersion: ALIMTALK_NOTICE.version,
      }),
    onMutate: () => queryClient.cancelQueries({ queryKey: alimtalkConsentKey }),
    onSuccess: (next) => {
      store(next);
      // 열린 칸이 있으면 끄기 전의 동의가 남으므로 닫는다.
      setEditing(false);
      showBottomToast('카카오톡 알림을 끄고 알림용 번호를 지웠어요');
    },
  });

  // 칸을 접은 뒤 키보드 초점이 화면 처음으로 돌아가지 않게 줄의 버튼으로 돌린다.
  useEffect(() => {
    if (editing || !returnFocus.current) return;
    returnFocus.current = false;
    openRef.current?.focus();
  }, [editing, consent.data]);

  const data = consent.data;
  const isOn = data?.consented === true && !!data.phoneNumber;
  const open = () => {
    turnOff.reset();
    setEditing(true);
  };

  const body = () => {
    if (!data) {
      if (!consent.isError) return <HeadRow detail="불러오는 중이에요" />;
      return (
        <HeadRow detail="카카오톡 알림 설정을 불러오지 못했어요">
          <Button
            variant="outlined"
            size="small"
            onClick={() => void consent.refetch()}
          >
            다시 불러오기
          </Button>
        </HeadRow>
      );
    }
    if (editing)
      return (
        <>
          <HeadRow detail="번호와 동의를 남겨 주세요" />
          <EditForm
            role={role}
            saved={data}
            onClose={() => {
              returnFocus.current = true;
              setEditing(false);
            }}
            onSaved={(next) => {
              store(next);
              setEditing(false);
            }}
          />
        </>
      );
    if (!isOn)
      return (
        <HeadRow detail="받지 않아요">
          <Button
            ref={openRef}
            variant="outlined"
            size="small"
            onClick={open}
          >
            번호 넣기
          </Button>
        </HeadRow>
      );
    return (
      <>
        <HeadRow
          detail={
            <>
              <span
                className="block"
                data-clarity-mask="true"
              >
                {maskPhone(data.phoneNumber!)}
              </span>
              {!data.sendingAvailable && (
                <span className="block">알림은 아직 준비 중이에요</span>
              )}
              <span className="block">끄면 알림용으로 받은 번호를 지워요</span>
            </>
          }
        >
          <Button
            ref={openRef}
            variant="outlined"
            size="small"
            aria-label="번호 바꾸기"
            disabled={turnOff.isPending}
            onClick={open}
          >
            바꾸기
          </Button>
          <Toggle
            aria-label="카카오톡 알림 받기"
            look="ink"
            checked
            disabled={turnOff.isPending}
            onCheckedChange={() => turnOff.mutate()}
          />
        </HeadRow>
        {turnOff.isPending && (
          <p
            role="status"
            className="text-gray-8 pb-3 text-sm"
          >
            끄는 중이에요
          </p>
        )}
        {turnOff.isError && (
          <div className="pb-3">
            <ErrorText className="text-system-warning-text font-bold">
              {consentSaveFailure(turnOff.error)}
            </ErrorText>
          </div>
        )}
      </>
    );
  };

  return <div data-testid="alimtalk-consent-row">{body()}</div>;
};

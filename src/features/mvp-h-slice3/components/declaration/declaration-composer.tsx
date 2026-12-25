'use client';

import { useEffect, useRef, useState } from 'react';

import Link from 'next/link';

import { Button } from '@/shared/components/ui/button';
import { StatusBadge } from '@/shared/components/ui/status-badge';
import { Textarea } from '@/shared/components/ui/textarea';
import { TouchCheckbox } from '@/shared/components/ui/touch-checkbox';
import axios from 'axios';

import { slice3Repository } from '../../api/slice3.repository';
import type { Declaration, DeclarationKind } from '../../model/types';
import { DECLARATION_KINDS, declarationKindLabel } from './declaration-kinds';

export const declarationEvaluation = (
  declaration: Declaration,
  aiConsent: boolean
) => {
  if (!aiConsent)
    return {
      badge: '평가 미신청',
      title: 'AI 평가 없이 저장했어요',
      description: '공개 여부는 평가와 관계없이 직접 정할 수 있어요.',
      warning: false,
    };
  if (declaration.evalStatus === 'COMPLETED' && declaration.evaluation)
    return {
      badge: '평가 완료',
      title: '다짐 평가가 도착했어요',
      description: declaration.evaluation,
      warning: false,
    };
  if (declaration.evalStatus === 'QUEUED')
    return {
      badge: '평가 중',
      title: '다짐 평가를 준비하고 있어요',
      description: '선언은 저장됐고, 평가가 끝나면 여기에 보여요.',
      warning: false,
    };
  if (declaration.evalStatus === 'WAITING')
    return {
      badge: '평가 지연',
      title: '평가는 나중에 붙어요',
      description:
        '선언은 안전하게 저장됐어요. 공개 여부는 직접 정할 수 있어요.',
      warning: true,
    };
  return {
    badge: '상태 확인 필요',
    title: '평가 상태를 확인할 수 없어요',
    description:
      '선언은 비공개로 저장됐어요. 현재 평가 상태는 확인할 수 없어 공개 전에 다시 확인해 주세요.',
    warning: true,
  };
};

const LAST_SAVED_KEY = 'declare-last-saved-id';
const rememberSaved = (id: number | null) => {
  try {
    if (id === null) sessionStorage.removeItem(LAST_SAVED_KEY);
    else sessionStorage.setItem(LAST_SAVED_KEY, String(id));
  } catch {
    /* 저장소를 못 쓰는 환경이면 새로고침 복원만 건너뛴다 */
  }
};
const recallSaved = (): number | null => {
  try {
    const id = Number(sessionStorage.getItem(LAST_SAVED_KEY));
    return Number.isInteger(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
};

/** 학교 밖 학생의 공개 표기(AC-68e). "자퇴"·"학교 밖"·"N수" 같은 낱말은 쓰지 않는다. */
const NAME_CHIPS = ['수능 준비', '검정고시 준비', '고등 수학'] as const;

const PHOTO_MAX_BYTES = 10 * 1024 * 1024;

/** 저장 응답에 사진 주소가 비어 있으면 한 건 조회로 채운다(D9-01). 실패해도 저장 결과는 그대로 쓴다. */
const withPhotoUrl = async (declaration: Declaration): Promise<Declaration> => {
  if (!declaration.photoMediaId || declaration.photoUrl) return declaration;
  try {
    const fresh = await slice3Repository.getDeclaration(declaration.id);
    return { ...declaration, photoUrl: fresh.photoUrl ?? null };
  } catch {
    return declaration;
  }
};

type DeclarationComposerProps = {
  kind: DeclarationKind;
  onKindChange: (kind: DeclarationKind) => void;
  /** 저장·공개가 끝나면 왼쪽 목록을 다시 읽게 한다. */
  onChanged: () => void;
  /** 레벨 테스트에서 왔으면 저장한 뒤 레벨 테스트(AI 분석)로 돌아가는 길을 보인다(M99). */
  returnToLevel?: boolean;
};

export const DeclarationComposer = ({
  kind,
  onKindChange,
  onChanged,
  returnToLevel = false,
}: DeclarationComposerProps) => {
  const [body, setBody] = useState('');
  const [under14, setUnder14] = useState(false);
  const [saved, setSaved] = useState<Declaration | null>(null);
  const [savedAiConsent, setSavedAiConsent] = useState(false);
  // 누른 버튼 이름. 회전 표시는 그 버튼에만, 잠금(busy)은 저장·공개·내리기 버튼 전부에 둔다.
  const [action, setAction] = useState<
    'public' | 'private' | 'publish' | 'unpublish' | 'weekly' | null
  >(null);
  const busy = action !== null;
  const [message, setMessage] = useState('');
  // 시안 de=empty: 비어 있는 채로 저장을 누르면 칸 아래에 '한 줄 이상 써요'(E-DCL-1).
  const [emptyTried, setEmptyTried] = useState(false);
  const [notice, setNotice] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoConfirmed, setPhotoConfirmed] = useState(false);
  const [savedConfirmed, setSavedConfirmed] = useState(false);
  // A053: 이번 주 기록 함께 보이기. 기본 꺼짐, 저장하기 전에도 미리보기에서 켠다.
  const [weeklyLog, setWeeklyLog] = useState(false);
  // A211: 공개 이름 칩(미리보기 표기). null 이면 "익명"만.
  const [nameChip, setNameChip] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  /** 새로고침해도 방금 저장한 선언(사진 포함)이 본인 화면에 다시 보이게 한다(D9-01). */
  useEffect(() => {
    const id = recallSaved();
    if (!id) return;
    let alive = true;
    slice3Repository
      .getDeclaration(id)
      .then((declaration) => {
        if (!alive) return;
        setSaved(declaration);
        setSavedAiConsent(declaration.evalStatus !== 'NONE');
      })
      .catch(() => rememberSaved(null));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!photo) return setPhotoPreview(null);
    const url = URL.createObjectURL(photo);
    setPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const pickPhoto = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      return setMessage('사진 파일(JPG·PNG)만 올릴 수 있어요.');
    }
    if (file.size > PHOTO_MAX_BYTES) {
      return setMessage('사진은 10MB 까지 올릴 수 있어요.');
    }
    setMessage('');
    setPhotoConfirmed(false);
    setPhoto(file);
  };
  const clearPhoto = () => {
    setPhoto(null);
    setPhotoConfirmed(false);
    if (fileInput.current) fileInput.current.value = '';
  };
  /** 사진을 붙였으면 가려진 모습을 확인해야 공개로 저장할 수 있다(시안 declare.html #cfm). */
  const publishBlocked = Boolean(photo) && !photoConfirmed;

  const publishSaved = async (id: number) => {
    try {
      setSaved(await slice3Repository.publishDeclaration(id));
      onChanged();
      return true;
    } catch (error) {
      // 403 만 나이 제한이다(MINOR_PUBLIC_NOT_ALLOWED). 통신 실패는 다시 누를 수 있어야 한다.
      if (axios.isAxiosError(error) && error.response?.status === 403) {
        setUnder14(true);
        setMessage(
          '공개할 수 없어요. 만 14세 미만 계정은 비공개로만 저장돼요.'
        );
      } else setMessage('공개하지 못했어요. 다시 눌러 주세요.');
      return false;
    }
  };
  /** 시안 declare.html: '공개하고 다짐하기'(#pubgo) 와 '나만 보기로 저장'(#save) 두 버튼이 각자 저장한다. */
  const save = async (wantPublic: boolean) => {
    if (!body.trim()) return setEmptyTried(true);
    setAction(wantPublic ? 'public' : 'private');
    setMessage('');
    setNotice('');
    try {
      const photoMediaId = photo
        ? await slice3Repository.uploadDeclarationPhoto(photo)
        : null;
      const declaration = await slice3Repository.createDeclaration(
        kind,
        body,
        // PRD AC-87a: 자기선언에는 AI 다면 평가가 없다. 새 글은 평가를 신청하지 않는다.
        false,
        photoMediaId
      );
      const stored = weeklyLog
        ? await slice3Repository.setDeclarationWeeklyLog(
            declaration.id,
            declaration.visibility,
            true
          )
        : declaration;
      setSaved(await withPhotoUrl({ ...declaration, ...stored }));
      rememberSaved(declaration.id);
      setSavedAiConsent(false);
      setSavedConfirmed(photoConfirmed);
      clearPhoto();
      if (wantPublic) await publishSaved(declaration.id);
      else {
        onChanged();
        setNotice('나만 보기로 저장했어요');
      }
    } catch {
      setMessage('선언을 저장하지 못했어요. 작성한 내용은 화면에 남아 있어요.');
    } finally {
      setAction(null);
    }
  };
  const publish = async () => {
    if (!saved) return;
    setAction('publish');
    await publishSaved(saved.id);
    setAction(null);
  };
  const isPending = saved?.visibility === 'PUBLIC_ANON' && !saved.approved;
  const isLive = saved?.visibility === 'PUBLIC_ANON' && saved.approved === true;
  const unpublish = async () => {
    if (!saved) return;
    setAction('unpublish');
    try {
      setSaved(await slice3Repository.unpublishDeclaration(saved.id));
      onChanged();
      setNotice('나만 보기로 돌렸어요');
    } catch {
      setMessage('내리지 못했어요. 다시 눌러 주세요.');
    } finally {
      setAction(null);
    }
  };
  // 이 요청은 공개 상태도 같이 보낸다(서버 필수값). 다른 요청과 겹치면 옛 상태로 되돌리므로 서로 잠근다.
  const changeWeeklyLog = async (show: boolean) => {
    if (!saved || busy) return;
    setAction('weekly');
    try {
      setSaved(
        await slice3Repository.setDeclarationWeeklyLog(
          saved.id,
          saved.visibility,
          show
        )
      );
    } catch {
      setMessage('바꾸지 못했어요. 다시 눌러 주세요.');
    } finally {
      setAction(null);
    }
  };
  const evaluation = saved
    ? declarationEvaluation(saved, savedAiConsent)
    : null;

  return (
    <aside
      aria-label="내 자기선언 올리기"
      data-testid="declare-composer"
      className="border-line-line1 rounded-card p-card-pad gap-section-gap flex flex-col border bg-white"
    >
      <h2 className="font-headline2-heading text-text-main">
        내 자기선언 올리기
      </h2>
      <div
        data-testid="declare-source-slot"
        className="border-line-line2 rounded-card p-content-gap font-caption-normal text-gray-9 border border-dashed"
      >
        실전편에서 쓴 글을 가져올 수 있어요 · 준비 중
      </div>
      <div
        role="group"
        aria-label="자기선언 종류"
        className="gap-inline-gap flex flex-wrap"
      >
        {DECLARATION_KINDS.map((item) => (
          <Button
            key={item.id}
            variant={kind === item.id ? 'primary' : 'outlined'}
            size="chip"
            aria-pressed={kind === item.id}
            onClick={() => onKindChange(item.id)}
          >
            {item.label}
          </Button>
        ))}
      </div>
      <section
        aria-label="사진 올리기"
        data-testid="declare-photo"
        className="gap-content-gap flex flex-col"
      >
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          data-testid="declare-photo-input"
          onChange={(event) => pickPhoto(event.target.files?.[0])}
        />
        {/* 시안 .photo-main: 옅은 주황 바탕의 점선 칸 */}
        <Button
          variant="unstyled"
          size="none"
          className="border-odok-acc-line bg-orange-1 text-orange-11 rounded-card font-body2-heading min-h-21 w-full border-2 border-dashed"
          onClick={() => fileInput.current?.click()}
        >
          {photo ? '다른 사진으로 바꾸기' : '사진을 찍거나 올리기'}
        </Button>
        {photoPreview && (
          <div className="gap-content-gap flex flex-col">
            {/* eslint-disable-next-line @next/next/no-img-element -- 브라우저 임시 주소(blob) 미리보기라 next/image 를 못 쓴다 */}
            <img
              src={photoPreview}
              alt="올릴 사진 미리보기"
              className="rounded-card max-h-64 w-full object-contain"
            />
            <p className="font-caption-normal text-gray-9">
              사진은 나만 볼 수 있어요. 공개하면 가려진 글만 커뮤니티에
              올라가요.
            </p>
            <Button
              variant="outlined"
              size="chip"
              onClick={clearPhoto}
            >
              사진 지우기
            </Button>
          </div>
        )}
      </section>
      <Textarea
        id="declaration-body"
        aria-label="자기선언 한 줄과 본문"
        rows={5}
        maxLength={2000}
        value={body}
        placeholder="실전편에서 쓴 다짐을 한 줄 이상 적어요"
        aria-invalid={emptyTried && !body.trim() ? true : undefined}
        onChange={(event) => {
          setBody(event.target.value);
          if (event.target.value.trim()) setEmptyTried(false);
        }}
      />
      {emptyTried && !body.trim() && (
        <p
          role="alert"
          data-testid="declare-empty-alert"
          className="font-caption-heading text-system-warning"
        >
          한 줄 이상 써요
        </p>
      )}
      {under14 && (
        <p
          role="status"
          className="bg-orange-1 text-orange-11 rounded-card p-content-gap font-caption-heading"
        >
          만 14세 미만은 지금 공개할 수 없어요. 나만 보기로 저장돼요.
        </p>
      )}
      <section
        aria-label="공개 전 안내"
        data-testid="declare-disclosure"
        className="bg-gray-1 rounded-card p-content-gap gap-content-gap flex flex-col"
      >
        <h3 className="font-body2-heading text-text-main">
          공개하면 왜 좋은가요
        </h3>
        <ul className="font-body2-normal text-text-main gap-content-gap flex flex-col">
          <li>
            <b>남에게 보인 약속은 다시 시작할 핑계를 줄여요.</b> 한 줄이 다음
            공부의 시작점이 돼요.
          </li>
          <li>
            <b>이름·학교·성적은 보이지 않아요.</b> 언제든 나만 보기로 돌릴 수
            있어요.
          </li>
        </ul>
      </section>
      <div
        aria-label="공개될 모습 미리보기"
        data-testid="declare-preview"
        className="border-line-line1 rounded-card p-content-gap gap-content-gap flex flex-col border"
      >
        <small className="font-caption-heading text-gray-9">공개될 모습</small>
        <span className="font-caption-heading text-gray-9">
          {declarationKindLabel(kind) ?? '다짐'} · 익명
          {nameChip ? ` · ${nameChip}` : ''}
        </span>
        <q className="font-body1-heading text-text-main [quotes:none]">
          {body.trim().split(/\r?\n/)[0] || '여기에 쓴 첫 줄이 보여요'}
        </q>
      </div>
      <div
        role="group"
        aria-label="공개 이름"
        data-testid="declare-name-chips"
        className="gap-inline-gap flex flex-wrap"
      >
        {NAME_CHIPS.map((chip) => (
          <Button
            key={chip}
            variant={nameChip === chip ? 'primary' : 'outlined'}
            size="chip"
            aria-pressed={nameChip === chip}
            onClick={() => setNameChip(chip)}
          >
            {chip}
          </Button>
        ))}
        <Button
          variant={nameChip === null ? 'primary' : 'outlined'}
          size="chip"
          aria-pressed={nameChip === null}
          onClick={() => setNameChip(null)}
        >
          표시 안 함
        </Button>
      </div>
      {nameChip && (
        <p
          data-testid="declare-name-note"
          className="font-caption-normal text-gray-9"
        >
          미리보기와 달리 공개 카드에는 아직 고른 이름이 안 나가요. 지금은
          익명으로만 보여요.
        </p>
      )}
      <Button
        variant="outlined"
        data-testid="declare-weekly-toggle"
        aria-pressed={weeklyLog}
        onClick={() => setWeeklyLog((value) => !value)}
        className="h-auto flex-col items-start"
      >
        <span className="font-body2-heading">이번 주 기록 함께 보이기</span>
        <small className="font-caption-normal text-gray-9">
          {weeklyLog
            ? '켜졌어요 · 기록이 있는 주만 공개 글에 함께 보여요'
            : '꺼져 있어요 · 기록이 없는 주는 표시하지 않아요'}
        </small>
      </Button>
      {photo && (
        <label className="font-body2-normal text-text-main min-h-touch-min flex items-center gap-3">
          <TouchCheckbox
            data-testid="declare-photo-confirm"
            checked={photoConfirmed}
            onChange={(event) => setPhotoConfirmed(event.target.checked)}
          />
          가려진 모습을 확인했어요
        </label>
      )}
      <p className="font-caption-normal text-gray-9">
        공개하면 이름 대신 학년만 보여요. 학교·얼굴·연락처는 가려 주세요. 순위나
        점수는 만들지 않아요.
      </p>
      <div className="gap-inline-gap flex flex-wrap">
        <Button
          onClick={() => save(true)}
          isLoading={action === 'public'}
          disabled={busy || under14 || publishBlocked}
          size="cta"
        >
          공개하고 다짐하기
        </Button>
        <Button
          variant="outlined"
          onClick={() => save(false)}
          isLoading={action === 'private'}
          disabled={busy}
          size="cta"
        >
          나만 보기로 저장
        </Button>
      </div>
      {saved && evaluation && (
        <div
          className="border-line-line1 rounded-card p-content-gap gap-content-gap flex flex-col border"
          data-testid="declare-saved"
        >
          <div className="gap-inline-gap flex flex-wrap">
            <StatusBadge
              variant="default"
              label="가림 미리보기"
            />
            {savedAiConsent && (
              <StatusBadge
                variant={evaluation.warning ? 'warning' : 'success'}
                label={evaluation.badge}
              />
            )}
          </div>
          {savedAiConsent && (
            <>
              <b className="font-body2-heading text-text-main">
                {evaluation.title}
              </b>
              <p className="font-caption-normal text-gray-9">
                {evaluation.description}
              </p>
            </>
          )}
          {saved.photoUrl && (
            <figure
              className="gap-content-gap flex flex-col"
              data-testid="declare-saved-photo"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- 서버가 주는 본인 전용 임시 주소라 next/image 도메인 등록 대상이 아니다 */}
              <img
                src={saved.photoUrl}
                alt="내가 올린 사진"
                className="rounded-card max-h-64 w-full object-contain"
              />
              <figcaption className="font-caption-normal text-gray-9">
                사진은 나만 볼 수 있어요. 공개 목록에는 올라가지 않아요.
              </figcaption>
            </figure>
          )}
          <p className="font-body2-normal text-text-main whitespace-pre-wrap">
            {saved.redactedPreview}
          </p>
          <div className="gap-content-gap flex flex-col">
            <StatusBadge
              variant={isLive ? 'success' : 'default'}
              label={
                isLive
                  ? '익명 공개 중'
                  : isPending
                    ? '운영 확인 뒤 보여요'
                    : '비공개 저장'
              }
            />
            {isPending && (
              <div
                data-testid="declare-pending"
                className="border-line-line1 rounded-card gap-inline-gap p-card-pad bg-gray-1 flex flex-col border"
              >
                <b className="font-body2-heading text-text-main">
                  확인되면 커뮤니티에 공개돼요
                </b>
                <small className="font-caption-normal text-gray-9">
                  보통 하루 안에 확인해요. 그 전까지는 나만 봐요. 언제든 내릴 수
                  있어요.
                </small>
                <Button
                  type="button"
                  variant="outlined"
                  size="compact"
                  className="self-start"
                  data-testid="declare-unpublish"
                  disabled={busy}
                  isLoading={action === 'unpublish'}
                  onClick={() => void unpublish()}
                >
                  내리기 · 나만 보기로
                </Button>
              </div>
            )}
            <b className="font-body2-heading text-text-main">
              커뮤니티 공개 설정
            </b>
            <p className="font-caption-normal text-gray-9">
              연락처와 이메일을 가린 미리보기만 익명으로 공개해요.
            </p>
            {saved.photoMediaId && !isLive && !isPending && (
              <label className="font-body2-normal text-text-main min-h-touch-min flex items-center gap-3">
                <TouchCheckbox
                  data-testid="declare-saved-confirm"
                  checked={savedConfirmed}
                  onChange={(event) => setSavedConfirmed(event.target.checked)}
                />
                가려진 모습을 확인했어요
              </label>
            )}
            <label className="gap-inline-gap font-body2-normal text-text-main flex items-center">
              <TouchCheckbox
                data-testid="declare-weekly-log"
                checked={saved.showWeeklyLog === true}
                disabled={busy}
                onChange={(event) => void changeWeeklyLog(event.target.checked)}
              />
              <span>
                이번 주 기록 함께 보이기
                <small className="font-caption-normal text-gray-9 block">
                  {saved.showWeeklyLog
                    ? '켜져 있어요 · 공개 글에 이번 주 기록이 함께 보여요'
                    : '꺼져 있어요 · 기록이 없는 주는 표시하지 않아요'}
                </small>
              </span>
            </label>
            <Button
              onClick={publish}
              isLoading={action === 'publish'}
              disabled={
                busy ||
                isLive ||
                isPending ||
                (Boolean(saved.photoMediaId) && !savedConfirmed)
              }
            >
              {isLive
                ? '익명 공개 중'
                : isPending
                  ? '운영 확인 대기 중'
                  : '익명으로 공개하기'}
            </Button>
          </div>
        </div>
      )}
      {notice && (
        <p
          role="status"
          className="font-body2-heading text-text-main"
        >
          {notice}
        </p>
      )}
      {returnToLevel && saved && (
        <Link
          href="/level"
          data-testid="declare-back-to-level"
          className="bg-odok-acc-deep rounded-button font-label-heading min-h-touch-min inline-flex items-center self-start px-4 text-white"
        >
          레벨 테스트로 돌아가기 · AI 분석 받기
        </Link>
      )}
      {message && (
        <p className="font-body2-heading text-system-warning">{message}</p>
      )}
    </aside>
  );
};

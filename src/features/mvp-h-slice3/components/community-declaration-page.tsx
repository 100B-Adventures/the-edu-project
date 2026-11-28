'use client';

import { useState } from 'react';

import { Button } from '@/shared/components/ui/button';
import { Card } from '@/shared/components/ui/card';
import { StatusBadge } from '@/shared/components/ui/status-badge';
import { Textarea } from '@/shared/components/ui/textarea';

import { slice3Repository } from '../api/slice3.repository';
import type { Declaration } from '../model/types';
import { Slice3Page } from './slice3-layout';

const declarationEvaluation = (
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

export const DeclarationPage = () => {
  const [kind, setKind] = useState<Declaration['kind']>('RESOLVE');
  const [body, setBody] = useState('');
  const [aiConsent, setAiConsent] = useState(false);
  const [saved, setSaved] = useState<Declaration | null>(null);
  const [savedAiConsent, setSavedAiConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const save = async () => {
    if (!body.trim()) return setMessage('다짐을 적어 주세요.');
    setBusy(true);
    setMessage('');
    try {
      const declaration = await slice3Repository.createDeclaration(
        kind,
        body,
        aiConsent
      );
      setSaved(declaration);
      setSavedAiConsent(aiConsent);
    } catch {
      setMessage('선언을 저장하지 못했어요. 작성한 내용은 화면에 남아 있어요.');
    } finally {
      setBusy(false);
    }
  };
  const publish = async () => {
    if (!saved) return;
    setBusy(true);
    try {
      setSaved(await slice3Repository.publishDeclaration(saved.id));
    } catch {
      setMessage('공개할 수 없어요. 만 14세 미만 계정은 비공개로만 저장돼요.');
    } finally {
      setBusy(false);
    }
  };
  const evaluation = saved
    ? declarationEvaluation(saved, savedAiConsent)
    : null;

  return (
    <Slice3Page
      eyebrow="자기선언"
      title="지킬 약속을 내 말로 적어요"
      description="기본은 비공개예요. 공개 전 연락처와 이메일을 가린 미리보기를 확인합니다."
    >
      <Card>
        <Card.Content className="gap-content-gap flex flex-col">
          <div className="gap-content-gap flex flex-wrap">
            {(['RESOLVE', 'RETRO', 'PLEDGE'] as const).map((value) => (
              <Button
                key={value}
                variant={kind === value ? 'primary' : 'outlined'}
                onClick={() => setKind(value)}
              >
                {value === 'RESOLVE'
                  ? '결심'
                  : value === 'RETRO'
                    ? '회고'
                    : '약속'}
              </Button>
            ))}
          </div>
          <Textarea
            aria-label="자기선언 내용"
            rows={8}
            maxLength={2000}
            value={body}
            onChange={(event) => setBody(event.target.value)}
          />
          <label className="font-body2-normal text-text-main min-h-touch-min flex items-center gap-3">
            <input
              type="checkbox"
              checked={aiConsent}
              onChange={(event) => setAiConsent(event.target.checked)}
            />
            다짐의 AI 보조 피드백에 동의해요. 동의하지 않아도 저장할 수 있어요.
          </label>
          <Button
            onClick={save}
            isLoading={busy}
            size="cta"
          >
            비공개로 저장하기
          </Button>
        </Card.Content>
      </Card>
      {saved && evaluation && (
        <div className="gap-block-gap grid lg:grid-cols-2">
          <Card>
            <Card.Header>
              <div className="gap-content-gap flex flex-col">
                <div className="gap-inline-gap flex flex-wrap">
                  <StatusBadge
                    variant="default"
                    label="가림 미리보기"
                  />
                  <StatusBadge
                    variant={evaluation.warning ? 'warning' : 'success'}
                    label={evaluation.badge}
                  />
                </div>
                <Card.Title>{evaluation.title}</Card.Title>
                <Card.Description>{evaluation.description}</Card.Description>
              </div>
            </Card.Header>
            <Card.Content>
              <p className="font-body1-normal text-text-main whitespace-pre-wrap">
                {saved.redactedPreview}
              </p>
            </Card.Content>
          </Card>
          <Card>
            <Card.Header>
              <div className="gap-content-gap flex flex-col">
                <StatusBadge
                  variant={
                    saved.visibility === 'PUBLIC_ANON' ? 'success' : 'default'
                  }
                  label={
                    saved.visibility === 'PUBLIC_ANON'
                      ? '익명 공개 중'
                      : '비공개 저장'
                  }
                />
                <Card.Title>커뮤니티 공개 설정</Card.Title>
                <Card.Description>
                  연락처와 이메일을 가린 미리보기만 익명으로 공개해요.
                </Card.Description>
              </div>
            </Card.Header>
            <Card.Footer>
              <Button
                onClick={publish}
                disabled={saved.visibility === 'PUBLIC_ANON'}
              >
                {saved.visibility === 'PUBLIC_ANON'
                  ? '익명 공개 중'
                  : '익명으로 공개하기'}
              </Button>
            </Card.Footer>
          </Card>
        </div>
      )}
      {message && (
        <p className="font-body2-heading text-system-warning">{message}</p>
      )}
    </Slice3Page>
  );
};

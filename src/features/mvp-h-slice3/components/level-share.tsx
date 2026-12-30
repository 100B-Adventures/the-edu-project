'use client';

import { useEffect, useState } from 'react';

import { Button } from '@/shared/components/ui/button';
import { Card } from '@/shared/components/ui/card';
import { Copy, Link2 } from 'lucide-react';

import { slice3Repository } from '../api/slice3.repository';

/** 친구에게 가는 글은 선언형이다(PRD AC-63x). 할인 이야기는 넣지 않는다. */
const FRIEND_TEXT =
  '나 58일 동안 개념노트 한 권 쓴다. 오독공 레벨 테스트 · 내 풀이로 받은 결과';
const PARENT_TEXT =
  '오독공 58일 레벨 테스트 결과예요. 선생님 의견이 있으면 함께 보내요.';

type Channel = 'kakao' | 'insta' | 'link' | 'parent';

const SENT: Record<Exclude<Channel, 'link'>, string> = {
  kakao: '카카오톡으로 보낼 준비를 했어요',
  insta: '인스타 스토리로 보낼 준비를 했어요',
  parent: '카카오톡으로 부모님께 보낼 준비를 했어요',
};

/** 공유 링크: 내 공유 코드를 ref 로 싣는다(AC-63t). 코드가 없으면 코드 없이 첫 화면 주소만. */
export const levelShareUrl = (origin: string, code: string | null) =>
  code
    ? `${origin}/level?utm_source=share&utm_medium=level_result&ref=${encodeURIComponent(code)}`
    : `${origin}/level`;

type LevelShareProps = {
  testId: number;
  expectedGrade?: number | null;
  handwritingImageUrl?: string | null;
  onBack: () => void;
  onNext: () => void;
};

/**
 * 결과 공유 단계(시안 3.1.9 level.html `share`, AC-83m·63t~x): 공유 카드, 카카오톡·인스타 스토리·링크 복사,
 * 친구에게·부모님께, 공유 문구 미리보기, 할인 상태 안내, 내 공유 코드와 링크.
 */
export const LevelShare = ({
  testId,
  expectedGrade,
  handwritingImageUrl,
  onBack,
  onNext,
}: LevelShareProps) => {
  const [code, setCode] = useState<string | null>(null);
  const [codeFailed, setCodeFailed] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    void slice3Repository
      .issueLevelShareLink(testId)
      .then((link) => active && setCode(link.code))
      .catch(() => active && setCodeFailed(true));
    return () => {
      active = false;
    };
  }, [testId]);

  const url = levelShareUrl(window.location.origin, code);
  const shownLink = url.replace(/^https?:\/\//, '');

  const copy = async (text: string) => {
    await navigator.clipboard.writeText(text);
  };

  const send = async (channel: Channel) => {
    const text = channel === 'parent' ? PARENT_TEXT : FRIEND_TEXT;
    try {
      if (channel === 'link') {
        await copy(url);
        setNotice('링크를 복사했어요');
        return;
      }
      if (navigator.share) {
        await navigator.share({ title: '오독공 레벨 테스트', text, url });
      } else {
        await copy(`${text} ${url}`);
      }
      setNotice(`${SENT[channel]}${code ? ` · 링크에 코드 ${code}` : ''}`);
    } catch {
      setNotice('공유하지 못했어요. 링크 복사로 보내 주세요');
    }
  };

  const copyCode = async () => {
    if (!code) return;
    try {
      await copy(code);
      setNotice(`코드를 복사했어요 · ${code}`);
    } catch {
      setNotice('복사하지 못했어요. 코드를 길게 눌러 복사해 주세요');
    }
  };

  return (
    <div
      data-testid="level-share"
      className="gap-block-gap desktop:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] grid grid-cols-1 items-start"
    >
      <figure
        aria-label="공유될 카드"
        className="rounded-card border-line-line1 p-card-pad gap-content-gap flex flex-col border bg-white"
      >
        <p className="font-body1-heading text-text-main">
          오독공{' '}
          <small className="font-caption-normal text-gray-9">
            오늘 독한 혼공
          </small>
        </p>
        {expectedGrade ? (
          <b className="font-headline1-heading text-orange-9">
            예상 {expectedGrade}등급
          </b>
        ) : null}
        {handwritingImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- 서버가 준 내 풀이 사진 주소(호스트가 동적)
          <img
            src={handwritingImageUrl}
            alt="내 풀이"
            className="rounded-card border-line-line1 w-full border object-cover"
          />
        ) : null}
        <figcaption className="font-caption-normal text-gray-9">
          내 풀이로 받은 레벨 테스트
        </figcaption>
      </figure>
      <div className="gap-content-gap flex flex-col">
        <p className="font-caption-heading text-gray-11">결과 공유</p>
        <h2 className="font-headline1-heading text-text-main">
          친구도 내 풀이로
          <br />
          받아 보게
        </h2>
        <div className="gap-content-gap flex flex-wrap">
          <Button
            type="button"
            variant="outlined"
            onClick={() => void send('kakao')}
          >
            카카오톡
          </Button>
          <Button
            type="button"
            variant="outlined"
            onClick={() => void send('insta')}
          >
            인스타 스토리
          </Button>
          <Button
            type="button"
            variant="outlined"
            onClick={() => void send('link')}
          >
            링크 복사
          </Button>
        </div>
        <div className="gap-content-gap shell:grid-cols-2 grid grid-cols-1">
          <Card>
            <Card.Title>친구에게</Card.Title>
            <Card.Description>
              같이 공부할 친구도 내 풀이로 레벨 테스트
            </Card.Description>
          </Card>
          <Card>
            <Card.Title>부모님께</Card.Title>
            <Card.Description>결과·선생님 의견을 카카오톡으로</Card.Description>
            <Button
              type="button"
              variant="outlined"
              onClick={() => void send('parent')}
            >
              부모님께 보내기
            </Button>
          </Card>
        </div>
        <section
          aria-label="공유될 문구 미리보기"
          className="rounded-card border-line-line1 p-card-pad border bg-white"
        >
          <small className="font-caption-normal text-gray-9">
            친구에게 이렇게 보여요
          </small>
          <p className="font-body2-normal text-text-main">{FRIEND_TEXT}</p>
        </section>
        <section
          data-testid="level-share-benefit"
          className="rounded-card bg-orange-1 p-card-pad gap-inline-gap flex flex-col"
        >
          <b className="font-body2-heading text-text-main">
            친구가 이 링크로 레벨 테스트를 마치면 할인이 확정돼요
          </b>
          <span className="font-caption-heading text-orange-9">
            혜택은 곧 알려드려요
          </span>
          <small className="font-caption-normal text-gray-9">
            할인 이야기는 친구에게 보내는 글에 들어가지 않아요. 내 화면에만
            보여요.
          </small>
        </section>
        <section
          data-testid="level-share-ref"
          className="rounded-card border-line-line1 p-card-pad gap-content-gap flex flex-col border bg-white"
        >
          <p className="font-body2-normal text-text-main">
            이 링크에 내 공유 코드가 붙어 있어요.
            <br />
            친구가 레벨 테스트를 마치면 저절로 세어져요.
          </p>
          <p
            data-testid="level-share-link"
            className="font-caption-heading text-gray-10 gap-inline-gap flex items-center"
          >
            <Link2
              size={16}
              aria-hidden="true"
            />
            <span className="min-w-0 break-all">{shownLink}</span>
            <Button
              type="button"
              variant="ghost"
              aria-label="링크 복사"
              onClick={() => void send('link')}
            >
              <Copy
                size={16}
                aria-hidden="true"
              />
            </Button>
          </p>
          {code ? (
            <code
              data-testid="level-share-code"
              className="font-body1-heading text-text-main gap-inline-gap flex items-center"
            >
              {code}
              <Button
                type="button"
                variant="ghost"
                aria-label="코드 복사"
                onClick={() => void copyCode()}
              >
                <Copy
                  size={16}
                  aria-hidden="true"
                />
              </Button>
            </code>
          ) : codeFailed ? (
            <p
              role="alert"
              className="font-caption-heading text-system-warning"
            >
              공유 코드를 만들지 못했어요. 링크는 코드 없이 보내져요.
            </p>
          ) : null}
          {code && (
            <p className="font-caption-normal text-gray-9">
              링크 없이 왔으면 결제 화면 코드 칸에 {code} 를 넣어도 돼요.
            </p>
          )}
        </section>
        {notice && (
          <p
            role="status"
            data-testid="level-share-status"
            className="font-body2-heading text-gray-11"
          >
            {notice}
          </p>
        )}
        <div className="gap-content-gap flex">
          <Button
            type="button"
            variant="outlined"
            size="cta"
            className="flex-1"
            onClick={onBack}
          >
            결과로
          </Button>
          <Button
            type="button"
            size="cta"
            className="flex-1"
            onClick={onNext}
          >
            선생님 확인 보기
          </Button>
        </div>
      </div>
    </div>
  );
};

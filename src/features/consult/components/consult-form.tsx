'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

import { useCreateConsultationLead } from '@/features/consult/hooks/use-consult-form';
import {
  CONSENT_VERSION,
  CONSULT_TOPICS,
  ConsultFormSchema,
  ConsultForm as ConsultFormValues,
  isMinorByBirthYear,
  withGradeSubject,
} from '@/features/consult/schema/schema';
import {
  Button,
  Checkbox,
  Form,
  Input,
  RadioGroup,
  RequiredMark,
  Textarea,
} from '@/shared/components/ui';
import { StatusBadge } from '@/shared/components/ui/status-badge';
import { TEACHER } from '@/shared/constants';
import { cn } from '@/shared/lib';
import { trackLeadConversion } from '@/shared/lib/analytics';
import { mayBeUnder14ByBirthYear } from '@/shared/lib/analytics/ad-pixels';
import {
  classifyConsultationLeadError,
  handleApiError,
} from '@/shared/lib/errors';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, MessageCircle, Send, ShieldCheck } from 'lucide-react';

import { hasMaskedParts, maskForPublic } from '../model/mask-preview';
import { ConsultCases } from './consult-cases';

type Step = 'form' | 'preview' | 'sent';

/**
 * 고민 올리기(시안 SCR.worry · pub.worry). 단계 = 쓰기 → (공개 동의 시) 바꾼 글 미리보기 → 올라갔어요.
 * D-149: 시안과 달리 연락처·출생연도를 받는 비공개 상담 신청을 유지하고, 공개 동의는 선택이다.
 */
const OVER_LIMIT_NOTICE =
  '학년·과목 한 줄까지 합쳐 1000자 이내로 적어주세요. 글을 조금 줄여 주세요.';

export function ConsultForm() {
  const searchParams = useSearchParams();
  const [step, setStep] = useState<Step>('form');
  const [receiptNo, setReceiptNo] = useState<string | null>(null);
  const [sentPublic, setSentPublic] = useState(false);

  const mutation = useCreateConsultationLead();

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    getValues,
    trigger,
    formState: { errors, isValid },
  } = useForm<ConsultFormValues>({
    resolver: zodResolver(ConsultFormSchema),
    defaultValues: {
      role: 'STUDENT',
      name: '',
      contact: '',
      message: '',
      consentPrivacy: false as unknown as true,
      consentPublish: false,
    },
    mode: 'onChange',
  });

  const role = watch('role');
  const birthYear = watch('birthYear');
  const topic = watch('topic');
  const consentPublish = watch('consentPublish') === true;
  const showGuardianNotice =
    isMinorByBirthYear(birthYear) && role === 'STUDENT';

  // 서버는 학년·과목 한 줄까지 합친 글을 1000자로 자른다. 합친 길이를 센다.
  const sentLength = withGradeSubject(
    watch('message') ?? '',
    watch('gradeSubject')
  ).length;

  const submit = (data: ConsultFormValues) => {
    mutation.mutate(
      {
        role: data.role,
        name: data.name || undefined,
        contact: data.contact,
        birthYear: data.birthYear,
        message: withGradeSubject(data.message, data.gradeSubject),
        topic: data.topic,
        consentPrivacy: data.consentPrivacy,
        consentPublish: data.consentPublish,
        consentVersion: CONSENT_VERSION,
        source: 'consult_page',
        utmSource: searchParams.get('utm_source') ?? undefined,
        utmMedium: searchParams.get('utm_medium') ?? undefined,
        utmCampaign: searchParams.get('utm_campaign') ?? undefined,
      },
      {
        onSuccess: (result) => {
          setReceiptNo(result.receiptNo);
          setSentPublic(data.consentPublish === true);
          setStep('sent');
          trackLeadConversion('consult', result.receiptNo, {
            adsAllowed: !(
              data.role === 'STUDENT' && mayBeUnder14ByBirthYear(data.birthYear)
            ),
          });
          toast.success('접수됐어요. 곧 연락드릴게요.');
        },
        onError: (error) => {
          handleApiError(error, classifyConsultationLeadError, {});
        },
      }
    );
  };

  /** 공개에 동의했으면 올리기 전에 바꾼 글을 먼저 보여 준다. 동의하지 않았으면 바로 접수한다. */
  const onPrimary = async () => {
    if (!(await trigger())) return;
    if (consentPublish) {
      setStep('preview');
      return;
    }
    await handleSubmit(submit)();
  };

  if (step === 'sent') {
    return (
      <div className="gap-block-gap flex flex-col">
        <div
          className="border-line-line1 rounded-card gap-content-gap flex flex-col border bg-white p-6"
          data-testid="consult-sent"
        >
          <StatusBadge
            variant="success"
            label="접수됐어요"
            className="w-max"
          />
          <b className="font-headline2-heading">
            {sentPublic
              ? '답은 공개 글로 와요. 길면 이틀 걸려요.'
              : '답은 남기신 연락처로 보내 드려요. 길면 이틀 걸려요.'}
          </b>
          <span className="font-body2-normal text-text-sub2">
            접수번호 {receiptNo} ·{' '}
            {sentPublic
              ? '답이 올라가면 이름·학교를 지운 글로 올라가요.'
              : '공개 동의를 하지 않아 비공개로만 답해요.'}
          </span>
        </div>
        <div className="border-line-line1 rounded-card gap-content-gap flex flex-col border bg-white p-6">
          <b className="font-body1-heading">답을 기다리는 동안</b>
          <span className="font-body2-normal text-text-sub2">
            무료 진단 세 문제로 어느 단원에서 막히는지 자리만 봐요. 로그인 없이
            5분, 점수·등급 예측은 하지 않아요.
          </span>
          <Button
            asChild
            className="w-max"
          >
            <Link href="/level">무료 진단 세 문제 풀기</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (step === 'preview') {
    const original = withGradeSubject(
      getValues('message'),
      getValues('gradeSubject')
    );
    const name = getValues('name');
    const masked = maskForPublic(original, name);
    return (
      <div
        className="border-line-line1 rounded-card gap-content-gap flex flex-col border bg-white p-6"
        data-testid="consult-preview"
      >
        <b className="font-body1-heading flex items-center gap-2">
          <Eye
            className="size-5"
            aria-hidden
          />
          이렇게 바꿔서 올려요
        </b>
        <div className="bg-orange-1 rounded-card flex flex-col gap-2 p-4">
          {hasMaskedParts(original, name) && (
            <span className="font-caption-normal text-text-sub2 line-through">
              {original}
            </span>
          )}
          <span
            className="font-body1-normal whitespace-pre-line"
            data-testid="consult-preview-masked"
          >
            {masked}
          </span>
        </div>
        <span className="font-caption-normal text-text-sub2">
          이름·학교·반·학원 이름과 연락처를 지웠어요. 선생님이 답하면 이 글로
          올라가요. 올리기 싫으면 &quot;고치기&quot;에서 공개 동의를 풀어
          주세요. 연락처와 출생연도는 공개되지 않아요.
        </span>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            disabled={mutation.isPending}
            onClick={handleSubmit(submit)}
          >
            <Send
              className="size-4"
              aria-hidden
            />
            {mutation.isPending ? '접수 중' : '이대로 올리기'}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => setStep('form')}
          >
            고치기
          </Button>
        </div>
      </div>
    );
  }

  return (
    <Form
      onSubmit={(event) => {
        event.preventDefault();
        void onPrimary();
      }}
      className="gap-content-gap flex flex-col"
    >
      <div className="flex flex-col gap-1.5">
        <span className="font-caption-heading text-key-color-primary flex items-center gap-1.5">
          <MessageCircle
            className="size-4"
            aria-hidden
          />
          로그인 없이 · 단체 대화방에서 쓰던 그 고민
        </span>
        <h1 className="font-title-heading max-tablet:text-2xl leading-tight tracking-tight">
          수학 공부 고민을 적어 두면, 답을 공개 글로 올려 드려요
        </h1>
        <p className="font-caption-normal text-text-sub2">
          {TEACHER.honorific}이 글로 답해요. 신청은 비공개로 받고, 공개에 동의한
          답만 이름·학교를 지워서 올려요.
        </p>
      </div>

      <Form.Item>
        <Form.Label className="text-sm! font-extrabold!">
          무엇에 대한 고민이에요?
        </Form.Label>
        <div
          className="mt-2 flex flex-wrap gap-1.5"
          role="group"
          aria-label="고민 종류"
        >
          {CONSULT_TOPICS.map((t) => (
            <Button
              key={t}
              type="button"
              size="chip"
              variant="outlined"
              aria-pressed={topic === t}
              className={cn(
                // 시안 pub.worry .chip: 높이 36 · 좌우 12 · 글자 14/700. 전역 모바일 규칙(버튼 최소 44)은 칩의 ::after 누름 영역(44)이 맡는다.
                'h-9! min-h-0! min-w-0! px-3! text-sm! font-bold!',
                topic === t &&
                  'border-gray-12 bg-gray-12 hover:bg-gray-12 text-white'
              )}
              onClick={() =>
                setValue('topic', topic === t ? undefined : t, {
                  shouldValidate: true,
                })
              }
            >
              {t}
            </Button>
          ))}
        </div>
      </Form.Item>

      <Form.Item error={!!errors.message}>
        <Form.Label className="text-sm! font-extrabold!">
          고민을 적어 주세요 <RequiredMark />
        </Form.Label>
        <Form.Control>
          <Textarea
            className="min-h-35"
            rows={4}
            placeholder="예: 개념 강의는 다 들었는데 시험지 앞에서 첫 줄이 안 써져요. 어디서부터 다시 해야 할지 모르겠어요."
            {...register('message')}
          />
        </Form.Control>
        <div className="mt-2 flex items-center justify-between">
          {sentLength > 1000 && !errors.message ? (
            <p
              role="alert"
              className="text-system-warning text-sm"
            >
              {OVER_LIMIT_NOTICE}
            </p>
          ) : (
            <Form.ErrorMessage className="text-sm">
              {errors.message?.message}
            </Form.ErrorMessage>
          )}
          <span className="text-text-sub2 font-label-normal">
            {sentLength} / 1000
          </span>
        </div>
      </Form.Item>

      <Form.Item error={!!errors.gradeSubject}>
        <Form.Label className="text-sm! font-extrabold!">
          학년 · 과목 (선택)
        </Form.Label>
        <Form.Control>
          <Input
            className="h-12!"
            placeholder="예: 고2 · 수학"
            {...register('gradeSubject')}
          />
        </Form.Control>
        <Form.ErrorMessage className="text-sm">
          {errors.gradeSubject?.message}
        </Form.ErrorMessage>
      </Form.Item>

      <div className="flex flex-col">
        <Checkbox.Label className="bg-gray-1 rounded-card items-start gap-2.5 p-3">
          <Checkbox
            className="size-6! min-h-0! min-w-0! shrink-0"
            checked={consentPublish}
            onCheckedChange={(checked) =>
              setValue('consentPublish', checked === true)
            }
          />
          <span className="flex flex-col">
            <b className="text-sm! font-bold!">
              이 고민과 답을 공개 글로 올리는 데 동의해요. (선택)
            </b>
            <span className="font-caption-normal text-text-sub2">
              올리기 전에 이름·학교를 지운 글을 먼저 보여 드려요. 동의하지
              않아도 비공개로 답을 받아요.
            </span>
          </span>
        </Checkbox.Label>
      </div>

      {/* 시안에 없는 칸: D-149 로 연락처·출생연도를 받는 비공개 상담 신청을 유지한다 */}
      <fieldset className="border-line-line1 rounded-card gap-content-gap flex flex-col border bg-white p-4">
        <legend className="font-body1-heading px-1">
          답을 받을 곳 (공개되지 않아요)
        </legend>
        <Form.Item error={!!errors.role}>
          <Form.Label className="font-body1-heading">
            누가 상담을 받으시나요? <RequiredMark />
          </Form.Label>
          <RadioGroup
            className="mt-2 flex-row gap-6"
            value={role}
            onValueChange={(v) =>
              setValue('role', v as ConsultFormValues['role'], {
                shouldValidate: true,
              })
            }
          >
            <RadioGroup.Option value="STUDENT">학생 본인</RadioGroup.Option>
            <RadioGroup.Option value="PARENT">학부모</RadioGroup.Option>
          </RadioGroup>
          <Form.ErrorMessage className="text-sm">
            {errors.role?.message}
          </Form.ErrorMessage>
        </Form.Item>

        <Form.Item error={!!errors.birthYear}>
          <Form.Label className="font-body1-heading">
            태어난 해 <RequiredMark />
          </Form.Label>
          <Form.Control>
            <Input
              className="h-12!"
              type="number"
              placeholder="예: 2010"
              {...register('birthYear', { valueAsNumber: true })}
            />
          </Form.Control>
          <Form.ErrorMessage className="text-sm">
            {errors.birthYear?.message}
          </Form.ErrorMessage>
          {showGuardianNotice && (
            <p className="text-system-warning mt-2 text-sm">
              만 14세 미만은 개인정보보호법상 보호자 동의가 필요해요. 위에서
              &quot;학부모&quot;를 선택해 대신 접수해주세요.
            </p>
          )}
        </Form.Item>

        <Form.Item error={!!errors.name}>
          <Form.Label className="font-body1-heading">호칭 (선택)</Form.Label>
          <Form.Control>
            <Input
              className="h-12!"
              placeholder="어떻게 불러드릴까요?"
              {...register('name')}
            />
          </Form.Control>
          <Form.ErrorMessage className="text-sm">
            {errors.name?.message}
          </Form.ErrorMessage>
        </Form.Item>

        <Form.Item error={!!errors.contact}>
          <Form.Label className="font-body1-heading">
            연락처 <RequiredMark />
          </Form.Label>
          <Form.Control>
            <Input
              className="h-12!"
              placeholder="휴대폰 번호 또는 이메일"
              {...register('contact')}
            />
          </Form.Control>
          <Form.ErrorMessage className="text-sm">
            {errors.contact?.message}
          </Form.ErrorMessage>
        </Form.Item>
      </fieldset>

      <div className="flex flex-col gap-3">
        <Form.Item error={!!errors.consentPrivacy}>
          <Checkbox.Label className="items-start gap-3">
            <Checkbox
              checked={watch('consentPrivacy')}
              onCheckedChange={(checked) =>
                setValue('consentPrivacy', (checked === true) as true, {
                  shouldValidate: true,
                })
              }
            />
            <span
              className={cn(
                'font-body2-normal',
                errors.consentPrivacy && 'text-system-warning'
              )}
            >
              {/* ⛔ 회장 확인 필요: 개인정보 수집·이용 동의 문구 최종본 (frd-public-portal-v1 §9) */}
              (필수) 개인정보 수집·이용에 동의합니다. 접수 목적(상담 연락)
              외에는 사용하지 않으며, 상담 종료 후 일정 기간 뒤 파기됩니다.
            </span>
          </Checkbox.Label>
          <Form.ErrorMessage className="ml-9 text-sm">
            {errors.consentPrivacy?.message}
          </Form.ErrorMessage>
        </Form.Item>
      </div>

      <Button
        type="submit"
        size="large"
        disabled={mutation.isPending || !isValid}
      >
        {mutation.isPending
          ? '접수 중'
          : consentPublish
            ? '바꾼 글 보고 올리기'
            : '비공개로 고민 남기기'}
      </Button>
      <span className="font-caption-normal text-text-sub2 flex items-center gap-1.5">
        <ShieldCheck
          className="size-4 shrink-0"
          aria-hidden
        />
        상담 신청이나 결제로 바로 이어지지 않아요. 연락처는 선생님만 봐요.
      </span>
    </Form>
  );
}

/** /consult 본문: 왼쪽 폼, 오른쪽(휴대폰은 아래) 먼저 올라온 고민과 답. */
export function ConsultPageBody() {
  return (
    <div className="mx-auto grid w-full max-w-300 grid-cols-1 gap-10 px-4 py-8 md:px-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-6">
      <section>
        <ConsultForm />
      </section>
      <aside className="flex flex-col gap-4 lg:self-start">
        <ConsultCases />
      </aside>
    </div>
  );
}

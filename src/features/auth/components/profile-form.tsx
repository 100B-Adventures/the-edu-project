'use client';

import { Controller, Path, UseFormReturn } from 'react-hook-form';

import { Role } from '@/entities/member';
import { Form } from '@/shared/components/ui/form';
import { Input } from '@/shared/components/ui/input';

import { RoleRadioGroup } from './role-radio-group';

type ProfileFormFields = {
  role: Role;
  name: string;
};

interface ProfileFormProps<T extends ProfileFormFields> {
  form: UseFormReturn<T>;
  /** 유형 칸 바로 아래 안내(초대와 다른 유형을 고른 때). */
  roleNote?: React.ReactNode;
  /** 이름 아래에 이어지는 칸과 버튼. */
  children: React.ReactNode;
}

export const ProfileForm = <T extends ProfileFormFields>({
  form,
  roleNote,
  children,
}: ProfileFormProps<T>) => {
  return (
    <div className="flex flex-col gap-6">
      <Form.Item>
        <Form.Label className="max-shell:-mb-1 text-sm font-extrabold">
          누구인가요?
        </Form.Label>
        <Form.Control>
          <Controller
            name={'role' as Path<T>}
            control={form.control}
            render={({ field }) => (
              <RoleRadioGroup
                {...field}
                layout="compact"
              />
            )}
          />
        </Form.Control>
        {roleNote}
      </Form.Item>
      <Form.Item error={!!form.formState.errors.name}>
        <Form.Label className="max-shell:-mb-1 text-sm font-extrabold">
          이름
        </Form.Label>
        <Form.Control>
          <Input
            placeholder="수업에서 쓸 실제 이름"
            autoComplete="name"
            className="rounded-button px-4 text-base font-semibold"
            {...form.register('name' as Path<T>)}
          />
        </Form.Control>
        <Form.ErrorMessage>
          {form.formState.errors.name?.message as string}
        </Form.ErrorMessage>
      </Form.Item>
      {children}
    </div>
  );
};

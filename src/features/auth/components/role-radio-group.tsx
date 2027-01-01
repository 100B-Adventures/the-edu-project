import Image from 'next/image';

import { Role } from '@/entities/member';
import { cn } from '@/shared/lib/utils';
import { RadioGroup as RadioGroupPrimitives } from 'radix-ui';

type RoleRadioGroupItemProps = Omit<
  React.ComponentProps<typeof RadioGroupPrimitives.Item>,
  'value' | 'onValueChange'
> & {
  value: Role;
};

const RoleRadioGroupItem = ({
  className,
  children,
  ...props
}: RoleRadioGroupItemProps) => {
  return (
    <RadioGroupPrimitives.Item
      className={cn(
        // 기본 스타일
        'text-gray-scale-gray-50 border-gray-scale-gray-10 flex h-45 w-43.5 cursor-pointer flex-col items-center justify-center gap-2 border pt-6 pb-3 font-medium transition-all duration-200',
        // 호버 효과
        'hover:border-key-color-primary hover:bg-orange-scale-orange-1 hover:text-text-main',
        // 선택된 상태 (Radix UI는 data-[state=checked] 사용)
        'data-[state=checked]:border-key-color-primary data-[state=checked]:bg-orange-scale-orange-1 data-[state=checked]:text-text-main data-[state=checked]:outline-key-color-primary data-[state=checked]:shadow-[0_4px_12px_rgba(255,72,5,0.15)] data-[state=checked]:outline data-[state=checked]:outline-2',
        className
      )}
      {...props}
    >
      {children}
    </RadioGroupPrimitives.Item>
  );
};

type RoleRadioGroupProps = Omit<
  React.ComponentProps<typeof RadioGroupPrimitives.Root>,
  'onValueChange' | 'onChange'
> & {
  onChange: (value: Role) => void;
  /** compact = 가입 끝내기 화면(시안 pub.signup): 학생·선생님·학부모 세 칸. */
  layout?: 'default' | 'compact';
};

const ROLE_ITEMS = {
  ROLE_TEACHER: {
    label: '선생님',
    src: '/character/img_signup_type01.png',
    width: 100,
    height: 124,
  },
  ROLE_STUDENT: {
    label: '학생',
    src: '/character/img_signup_type02.png',
    width: 108,
    height: 124,
  },
  ROLE_PARENT: {
    label: '학부모',
    src: '/character/img_signup_type03.png',
    width: 132,
    height: 120,
  },
} as const;

const ORDER = {
  default: ['ROLE_TEACHER', 'ROLE_STUDENT', 'ROLE_PARENT'],
  compact: ['ROLE_STUDENT', 'ROLE_TEACHER', 'ROLE_PARENT'],
} as const;

export const RoleRadioGroup = ({
  className,
  onChange,
  layout = 'default',
  ...props
}: RoleRadioGroupProps) => {
  const compact = layout === 'compact';
  return (
    <RadioGroupPrimitives.Root
      className={cn(
        compact ? 'gap-content-gap grid grid-cols-3' : 'flex gap-6',
        className
      )}
      onValueChange={onChange}
      {...props}
    >
      {ORDER[layout].map((role) => {
        const item = ROLE_ITEMS[role];
        return (
          <RoleRadioGroupItem
            key={role}
            value={role}
            className={cn(
              compact &&
                'rounded-section tablet:h-32 h-28 w-full justify-end gap-1 py-2 font-bold',
              // 시안 pub.signup: 고른 칸은 검정 테두리, 안 고른 글자도 진하게.
              compact &&
                'text-text-main hover:border-odok-ink data-[state=checked]:border-odok-ink data-[state=checked]:outline-odok-ink hover:bg-white data-[state=checked]:bg-white data-[state=checked]:shadow-none'
            )}
          >
            <Image
              width={item.width}
              height={item.height}
              src={item.src}
              alt=""
              className={cn(compact && 'tablet:h-20 h-16 w-auto')}
            />
            {item.label}
          </RoleRadioGroupItem>
        );
      })}
    </RadioGroupPrimitives.Root>
  );
};

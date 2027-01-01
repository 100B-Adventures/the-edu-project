import type { Metadata } from 'next';

import { FindPassword } from '@/features/password-reset/components/find-password';

export const metadata: Metadata = {
  title: '비밀번호 찾기 · 오독공',
  robots: { index: false, follow: false },
};

export default function FindPasswordPage() {
  return (
    <main className="max-w-dialog-wide mx-auto w-full px-4">
      <FindPassword />
    </main>
  );
}

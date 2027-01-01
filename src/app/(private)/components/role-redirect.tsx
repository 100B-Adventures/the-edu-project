'use client';

import { useEffect } from 'react';

import { useRouter, useSearchParams } from 'next/navigation';

import { buildSelectRolePath } from '@/features/auth/lib/redirect';

export function RoleRedirect() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const path = buildSelectRolePath({
    token: searchParams.get('token'),
    redirect: searchParams.get('redirect'),
    from: searchParams.get('from'),
  });

  useEffect(() => {
    router.replace(path);
  }, [router, path]);

  return null;
}

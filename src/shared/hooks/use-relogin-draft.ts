'use client';

import { useEffect } from 'react';
import type { FieldValues, Path, UseFormReturn } from 'react-hook-form';

import { useMemberStore } from '@/store';

const PREFIX = 'odk:relogin-draft';
const TTL_MS = 24 * 60 * 60 * 1000;
const LOGIN_DELAY_MS = 1500; // 만료 안내를 읽을 시간

type Stash = { at: number; values: Record<string, unknown> };

const takeStash = (key: string): Stash['values'] | null => {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    window.localStorage.removeItem(key);
    const stash = JSON.parse(raw) as Stash;
    return Date.now() - stash.at < TTL_MS ? stash.values : null;
  } catch {
    return null;
  }
};

/**
 * 로그인이 만료돼 저장하지 못한 글을 기기에 두고 로그인 화면으로 보낸다.
 * 다시 로그인해 같은 화면에 오면 한 번 되살린다. 저장에 실패했을 때만 남기므로 옛 초안이 새 글을 덮지 않는다.
 */
export const useReloginDraft = <T extends FieldValues>(
  scope: string,
  { getValues, setValue }: Pick<UseFormReturn<T>, 'getValues' | 'setValue'>
) => {
  const memberId = useMemberStore((s) => s.member?.id);
  const key = memberId ? `${PREFIX}:${memberId}:${scope}` : null;
  // 주소를 함께 붙인다. 다시 로그인하면 같은 주소로 돌아오고, 폼 값(스터디룸 번호 등)은 그때 아직 비어 있을 수 있다.
  const atPath = (base: string) => `${base}:${window.location.pathname}`;

  useEffect(() => {
    if (!key) return;
    const values = takeStash(atPath(key));
    if (!values) return;
    Object.entries(values).forEach(([name, value]) => {
      setValue(name as Path<T>, value as never, {
        shouldDirty: true,
        shouldValidate: true,
      });
    });
  }, [key, setValue]);

  return () => {
    if (!key) return;
    try {
      const stash: Stash = { at: Date.now(), values: getValues() };
      window.localStorage.setItem(atPath(key), JSON.stringify(stash));
    } catch {
      return; // 기기에 못 남기면 화면을 떠나지 않는다. 글은 입력칸에 있다.
    }
    const from = `${window.location.pathname}${window.location.search}`;
    window.setTimeout(() => {
      window.location.assign(`/login?from=${encodeURIComponent(from)}`);
    }, LOGIN_DELAY_MS);
  };
};

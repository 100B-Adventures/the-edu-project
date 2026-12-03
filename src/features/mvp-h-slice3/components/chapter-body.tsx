'use client';

import { useEffect, useState } from 'react';

export const SanitizedChapterBody = ({ bodyHtml }: { bodyHtml: string }) => {
  const [safeHtml, setSafeHtml] = useState('');
  useEffect(() => {
    let active = true;
    void import('dompurify').then(({ default: DOMPurify }) => {
      if (active) setSafeHtml(DOMPurify.sanitize(bodyHtml));
    });
    return () => {
      active = false;
    };
  }, [bodyHtml]);
  return (
    <div
      className="text-odok-reader-body max-shell:text-odok-reader-body-mobile leading-odok-reader-body text-gray-10 whitespace-pre-wrap"
      dangerouslySetInnerHTML={{ __html: safeHtml }}
    />
  );
};

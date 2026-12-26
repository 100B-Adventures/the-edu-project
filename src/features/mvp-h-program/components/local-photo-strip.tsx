'use client';

import { useEffect, useState } from 'react';

/** 낸 날에 이 기기에 남은 종이 노트 사진. 읽기 전용 필기 위에 겹쳐 보여 준다(펜 입력도 여기서 막힌다). */
export const LocalPhotoStrip = ({ photos }: { photos: File[] }) => {
  const [urls, setUrls] = useState<string[]>([]);
  useEffect(() => {
    const next = photos.map((photo) => URL.createObjectURL(photo));
    setUrls(next);
    return () => next.forEach((url) => URL.revokeObjectURL(url));
  }, [photos]);

  return (
    <div
      data-testid="p58-local-draft"
      className="absolute inset-0 z-20 flex items-end gap-2 overflow-x-auto p-3"
    >
      {urls.map((url, index) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={url}
          src={url}
          alt={`이 기기에 남은 사진 ${index + 1}`}
          className="border-gray-3 max-h-48 shrink-0 rounded-lg border bg-white"
        />
      ))}
    </div>
  );
};

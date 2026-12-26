'use client';

import { useEffect, useState } from 'react';

/** 낸 날에 이 기기에 남은 종이 노트 사진. 필기를 가리지 않게 노트 칸 아래에 놓는다. */
export const LocalPhotoStrip = ({ photos }: { photos: File[] }) => {
  const [urls, setUrls] = useState<string[]>([]);
  useEffect(() => {
    const next = photos.map((photo) => URL.createObjectURL(photo));
    setUrls(next);
    return () => next.forEach((url) => URL.revokeObjectURL(url));
  }, [photos]);

  if (urls.length === 0) return null;
  return (
    <div className="border-gray-2 flex shrink-0 gap-2 overflow-x-auto border-t px-3 pt-3">
      {urls.map((url, index) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={url}
          src={url}
          alt={`이 기기에 남은 사진 ${index + 1}`}
          className="border-gray-3 h-24 shrink-0 rounded-lg border bg-white"
        />
      ))}
    </div>
  );
};

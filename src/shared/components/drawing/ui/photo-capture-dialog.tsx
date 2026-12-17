'use client';

import { useEffect, useRef, useState } from 'react';

import { Button } from '@/shared/components/ui/button';
import { Dialog } from '@/shared/components/ui/dialog';
import { Camera, ImagePlus, X } from 'lucide-react';

type CameraState = 'starting' | 'live' | 'none';

const captureFrame = (video: HTMLVideoElement): Promise<File | null> =>
  new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 960;
    canvas
      .getContext('2d')
      ?.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) =>
        resolve(
          blob
            ? new File([blob], `paper-${Date.now()}.jpg`, {
                type: 'image/jpeg',
              })
            : null
        ),
      'image/jpeg',
      0.9
    );
  });

/**
 * 사진 찍기 창(시안 solve.html #w-cam, 420×480): 뷰파인더 · "종이 풀이를 칸 안에" · 찍기(둥근 셔터) · 앨범.
 * 도구 막대의 사진 버튼이 연다(edit-toolbar T-h). 찍으면 창이 닫히고 사진 파일을 넘긴다(T-i).
 * 카메라가 없거나 막힌 기기(데스크톱 등)에서는 셔터가 사진 고르기를 열고, 고른 사진을 뷰파인더에 보이면 찍기가 그 사진을 붙인다.
 */
export const PhotoCaptureDialog = ({
  open,
  hint,
  onClose,
  onPhoto,
}: {
  open: boolean;
  /** 뷰파인더 아래 왼쪽 안내(예: "종이 풀이를 칸 안에") */
  hint: string;
  onClose: () => void;
  onPhoto: (file: File) => void;
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pickRef = useRef<HTMLInputElement>(null);
  const albumRef = useRef<HTMLInputElement>(null);
  const [camera, setCamera] = useState<CameraState>('starting');
  const [staged, setStaged] = useState<File | null>(null);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    setCamera('starting');
    setStaged(null);
    const devices =
      typeof navigator === 'undefined' ? undefined : navigator.mediaDevices;
    if (!devices?.getUserMedia) {
      setCamera('none');
      return;
    }
    devices
      .getUserMedia({ video: { facingMode: 'environment' } })
      .then((stream) => {
        if (!alive) return stream.getTracks().forEach((track) => track.stop());
        streamRef.current = stream;
        setCamera('live');
      })
      .catch(() => alive && setCamera('none'));
    return () => {
      alive = false;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, [open]);

  useEffect(() => {
    if (camera === 'live' && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      void videoRef.current.play?.().catch(() => undefined);
    }
  }, [camera]);

  const finish = (file: File) => {
    onPhoto(file);
    onClose();
  };
  const shutter = async () => {
    if (camera === 'live' && videoRef.current) {
      const file = await captureFrame(videoRef.current);
      if (file) finish(file);
      return;
    }
    if (staged) return finish(staged);
    pickRef.current?.click();
  };

  return (
    <Dialog
      isOpen={open}
      onOpenChange={(next) => !next && onClose()}
    >
      <Dialog.Content
        aria-describedby={undefined}
        data-testid="photo-capture-window"
        className="rounded-card h-120 max-w-[min(26.25rem,94vw)]! gap-0 overflow-hidden p-0"
      >
        <div className="border-line-line1 flex h-12 flex-none items-center gap-2 border-b pr-2 pl-3">
          <Dialog.Title className="font-body2-heading flex-1">
            사진 찍기
          </Dialog.Title>
          <Button
            variant="ghost"
            aria-label="닫기"
            data-testid="photo-capture-close"
            className="size-9 p-0"
            onClick={onClose}
          >
            <X
              aria-hidden="true"
              className="size-5"
            />
          </Button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col bg-black">
          <div
            aria-label="카메라 화면"
            data-testid="photo-capture-viewfinder"
            data-camera={camera}
            className="font-body2-normal text-gray-5 relative flex min-h-0 flex-1 items-center justify-center p-4 text-center"
          >
            {camera === 'live' && (
              <video
                ref={videoRef}
                muted
                playsInline
                className="absolute inset-0 size-full object-cover"
              />
            )}
            {camera === 'none' && !staged && (
              <span>
                카메라를 쓸 수 없어요. 찍기나 앨범으로 사진을 골라 주세요.
              </span>
            )}
            {staged && (
              <span data-testid="photo-capture-staged">
                {staged.name} · 찍기를 누르면 붙여요
              </span>
            )}
          </div>
          <div className="gap-inline-gap flex flex-none items-center justify-between bg-black px-4 py-3 text-white">
            <span className="font-caption-normal flex-1">{hint}</span>
            <Button
              variant="unstyled"
              aria-label="찍기"
              data-testid="photo-capture-shutter"
              onClick={() => void shutter()}
              className="size-15 shrink-0 rounded-full border-4 border-white bg-white/90 p-0 active:scale-95"
            >
              <Camera
                aria-hidden="true"
                className="text-text-main mx-auto size-6"
              />
            </Button>
            <Button
              variant="unstyled"
              data-testid="photo-capture-album"
              onClick={() => albumRef.current?.click()}
              className="font-caption-normal min-h-touch-min flex flex-1 items-center justify-end gap-1 text-white"
            >
              <ImagePlus
                aria-hidden="true"
                className="size-5"
              />
              앨범
            </Button>
          </div>
        </div>
        {/* 찍기가 카메라 앱을 열 때(capture)와 앨범 고르기 */}
        <input
          ref={pickRef}
          type="file"
          accept="image/*"
          capture="environment"
          data-testid="photo-capture-input"
          aria-label="사진 고르기"
          className="hidden"
          tabIndex={-1}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) setStaged(file);
          }}
        />
        <input
          ref={albumRef}
          type="file"
          accept="image/*"
          data-testid="photo-capture-album-input"
          aria-label="앨범에서 사진 고르기"
          className="hidden"
          tabIndex={-1}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) finish(file);
          }}
        />
      </Dialog.Content>
    </Dialog>
  );
};

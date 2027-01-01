'use client';

/* eslint-disable @next/next/no-img-element -- canvas는 private signed URL을 읽은 같은 HTMLImageElement를 그려야 한다. */
import { Button, Card, Checkbox } from '@/shared/components/ui';
import { Trash2 } from 'lucide-react';

import { usePublicNoteRedactionEditor } from '../hooks/use-public-note-redaction-editor';
import type {
  PixelRedactionRect,
  PublicNoteRedactionConfirmation,
  PublisherPrivateSourceImage,
} from '../redaction.types';

export type PublicNoteRedactionEditorProps = {
  sourceImage: PublisherPrivateSourceImage;
  initialRectangles?: PixelRedactionRect[];
  onConfirm: (confirmation: PublicNoteRedactionConfirmation) => void;
  onCancel: () => void;
};

export const PublicNoteRedactionEditor = ({
  sourceImage,
  initialRectangles = [],
  onConfirm,
  onCancel,
}: PublicNoteRedactionEditorProps) => {
  const {
    canvasRef,
    imageRef,
    imageSize,
    imageStatus,
    rectangles,
    selectedRectangleId,
    hasConsent,
    setHasConsent,
    setImageStatus,
    handleImageLoad,
    handlePointerDown,
    handlePointerMove,
    completeInteraction,
    cancelInteraction,
    deleteSelectedRectangle,
    handleCanvasKeyDown,
    handleCancel,
    handleConfirm,
  } = usePublicNoteRedactionEditor({
    sourceImage,
    initialRectangles,
    onConfirm,
    onCancel,
  });

  return (
    <Card aria-labelledby="public-note-redaction-title">
      <Card.Header>
        <div className="min-w-0">
          <Card.Title id="public-note-redaction-title">
            공개 전에 가릴 곳을 확인해 주세요
          </Card.Title>
          <Card.Description id="public-note-redaction-help">
            드래그해 가림 영역을 만들고, 영역을 다시 드래그해 옮길 수 있어요.
          </Card.Description>
        </div>
      </Card.Header>

      <Card.Content className="space-y-block-gap">
        <img
          ref={imageRef}
          src={sourceImage.privateSourceImageUrl}
          alt=""
          aria-hidden="true"
          className="hidden"
          data-testid="public-note-redaction-source-loader"
          onLoad={handleImageLoad}
          onError={() => setImageStatus('error')}
        />

        {imageStatus === 'loading' && (
          <div
            role="status"
            className="border-line-line1 bg-background-gray font-body2-normal text-text-sub1 rounded-card p-card-pad border"
          >
            원본 이미지를 불러오는 중이에요.
          </div>
        )}

        {imageStatus === 'error' && (
          <div
            role="alert"
            className="border-system-warning bg-system-warning-alt text-system-warning-text font-body2-normal rounded-card p-card-pad border"
          >
            원본 이미지를 불러오지 못했어요. 게시하지 않고 이전 화면으로 돌아가
            다시 시도해 주세요.
          </div>
        )}

        {imageSize && imageStatus === 'ready' && (
          <>
            <div className="border-line-line1 bg-background-gray rounded-card overflow-hidden border">
              <canvas
                ref={canvasRef}
                width={imageSize.width}
                height={imageSize.height}
                role="img"
                aria-label={`${sourceImage.alt} 가림 미리보기`}
                aria-describedby="public-note-redaction-help"
                tabIndex={0}
                data-testid="public-note-redaction-canvas"
                className="focus-ring block h-auto w-full cursor-crosshair touch-none"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={completeInteraction}
                onPointerCancel={cancelInteraction}
                onKeyDown={handleCanvasKeyDown}
                onContextMenu={(event) => event.preventDefault()}
              />
            </div>

            <div
              className="font-caption-normal text-text-sub1 gap-content-gap flex flex-wrap items-center justify-between"
              aria-live="polite"
            >
              <span>
                원본 {imageSize.width}×{imageSize.height}px
              </span>
              <span>가림 영역 {rectangles.length}개</span>
            </div>

            <div className="gap-content-gap flex flex-col sm:flex-row sm:items-center sm:justify-between">
              <p className="font-caption-normal text-text-sub1">
                선택한 영역은 Delete 또는 Backspace 키로도 지울 수 있어요.
              </p>
              <Button
                variant="outlined"
                size="small"
                disabled={!selectedRectangleId}
                onClick={deleteSelectedRectangle}
                data-testid="public-note-redaction-delete"
              >
                <Trash2
                  aria-hidden="true"
                  className="size-4"
                />
                선택 영역 삭제
              </Button>
            </div>

            <Checkbox.Label className="font-body2-normal min-h-touch-min text-text-main cursor-pointer">
              <Checkbox
                checked={hasConsent}
                onCheckedChange={(checked) => setHasConsent(checked === true)}
                data-testid="public-note-redaction-consent"
              />
              {rectangles.length === 0
                ? '가림 영역이 없어 원본과 같은 그림이 공개될 수 있어요. 개인정보가 없는지 확인해 주세요.'
                : '원본 그림은 빼고, 가린 그림이 공개돼요.'}
            </Checkbox.Label>
          </>
        )}
      </Card.Content>

      <Card.Footer className="flex-col sm:flex-row sm:justify-end">
        <Button
          variant="outlined"
          size="cta"
          className="w-full sm:w-auto"
          onClick={handleCancel}
          data-testid="public-note-redaction-cancel"
        >
          취소
        </Button>
        <Button
          size="cta"
          className="w-full sm:w-auto"
          disabled={imageStatus !== 'ready' || !hasConsent}
          onClick={handleConfirm}
          data-testid="public-note-redaction-confirm"
        >
          가림 결과 확인
        </Button>
      </Card.Footer>
    </Card>
  );
};

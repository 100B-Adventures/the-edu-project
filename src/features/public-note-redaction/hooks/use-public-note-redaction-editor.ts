import {
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  clampPixelRect,
  clientPointToImagePixel,
  createPixelRect,
  findTopmostRectangle,
  movePixelRect,
} from '../redaction-geometry';
import type {
  ImagePixelPoint,
  ImagePixelSize,
  PixelRedactionRect,
  PublisherPrivateSourceImage,
  PublicNoteRedactionConfirmation,
} from '../redaction.types';

type UsePublicNoteRedactionEditorOptions = {
  sourceImage: PublisherPrivateSourceImage;
  initialRectangles: PixelRedactionRect[];
  onConfirm: (confirmation: PublicNoteRedactionConfirmation) => void;
  onCancel: () => void;
};

type ActiveInteraction =
  | {
      kind: 'create';
      pointerId: number;
      start: ImagePixelPoint;
      rectangleId: string;
      before: PixelRedactionRect[];
    }
  | {
      kind: 'move';
      pointerId: number;
      rectangleId: string;
      offset: ImagePixelPoint;
      before: PixelRedactionRect[];
    };

const REDACTION_FILL_TOKEN = '--gray-12';
const REDACTION_SELECTION_TOKEN = '--orange-7';

const cloneRectangles = (rectangles: PixelRedactionRect[]) =>
  rectangles.map((rectangle) => ({ ...rectangle }));

const createRectangleId = () =>
  globalThis.crypto?.randomUUID?.() ??
  `redaction-${Date.now()}-${Math.random().toString(16).slice(2)}`;

const resolveCanvasToken = (token: string) => {
  const value = globalThis
    .getComputedStyle(document.documentElement)
    .getPropertyValue(token)
    .trim();
  return value || 'black';
};

export const usePublicNoteRedactionEditor = ({
  sourceImage,
  initialRectangles,
  onConfirm,
  onCancel,
}: UsePublicNoteRedactionEditorOptions) => {
  const imageRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const interactionRef = useRef<ActiveInteraction | null>(null);
  const [imageSize, setImageSize] = useState<ImagePixelSize | null>(null);
  const [imageStatus, setImageStatus] = useState<
    'loading' | 'ready' | 'error'
  >('loading');
  const [rectangles, setRectangles] = useState<PixelRedactionRect[]>([]);
  const [selectedRectangleId, setSelectedRectangleId] = useState<
    string | null
  >(null);
  const [hasConsent, setHasConsent] = useState(false);

  const drawPreview = useCallback(() => {
    const canvas = canvasRef.current;
    const image = imageRef.current;
    if (!canvas || !image || !imageSize || imageStatus !== 'ready') return;

    const context = canvas.getContext('2d');
    if (!context) return;

    context.clearRect(0, 0, imageSize.width, imageSize.height);
    context.drawImage(image, 0, 0, imageSize.width, imageSize.height);
    context.fillStyle = resolveCanvasToken(REDACTION_FILL_TOKEN);
    rectangles.forEach((rectangle) =>
      context.fillRect(
        rectangle.x,
        rectangle.y,
        rectangle.width,
        rectangle.height
      )
    );

    const selectedRectangle = rectangles.find(
      (rectangle) => rectangle.id === selectedRectangleId
    );
    if (!selectedRectangle) return;

    context.strokeStyle = resolveCanvasToken(REDACTION_SELECTION_TOKEN);
    context.lineWidth = Math.max(2, Math.round(imageSize.width / 300));
    context.strokeRect(
      selectedRectangle.x,
      selectedRectangle.y,
      selectedRectangle.width,
      selectedRectangle.height
    );
  }, [imageSize, imageStatus, rectangles, selectedRectangleId]);

  useEffect(() => {
    setImageStatus('loading');
    setImageSize(null);
    setRectangles([]);
    setSelectedRectangleId(null);
    setHasConsent(false);
    interactionRef.current = null;
  }, [sourceImage.sourceImageId, sourceImage.privateSourceImageUrl]);

  useEffect(() => drawPreview(), [drawPreview]);

  const pointFromPointer = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !imageSize) return null;
    return clientPointToImagePixel(
      { x: event.clientX, y: event.clientY },
      canvas.getBoundingClientRect(),
      imageSize
    );
  };

  const handleImageLoad = () => {
    const image = imageRef.current;
    if (!image || image.naturalWidth <= 0 || image.naturalHeight <= 0) {
      setImageStatus('error');
      return;
    }

    const nextImageSize = {
      width: image.naturalWidth,
      height: image.naturalHeight,
    };
    setImageSize(nextImageSize);
    setRectangles(
      initialRectangles
        .map((rectangle) => clampPixelRect(rectangle, nextImageSize))
        .filter(
          (rectangle): rectangle is PixelRedactionRect => rectangle !== null
        )
    );
    setImageStatus('ready');
  };

  const handlePointerDown = (
    event: ReactPointerEvent<HTMLCanvasElement>
  ) => {
    const point = pointFromPointer(event);
    if (!point || !imageSize || event.button !== 0) return;

    event.preventDefault();
    event.currentTarget.focus();
    event.currentTarget.setPointerCapture(event.pointerId);
    const before = cloneRectangles(rectangles);
    const hit = findTopmostRectangle(rectangles, point);
    if (hit) {
      setSelectedRectangleId(hit.id);
      interactionRef.current = {
        kind: 'move',
        pointerId: event.pointerId,
        rectangleId: hit.id,
        offset: { x: point.x - hit.x, y: point.y - hit.y },
        before,
      };
      return;
    }

    const rectangleId = createRectangleId();
    setSelectedRectangleId(rectangleId);
    interactionRef.current = {
      kind: 'create',
      pointerId: event.pointerId,
      rectangleId,
      start: point,
      before,
    };
  };

  const handlePointerMove = (
    event: ReactPointerEvent<HTMLCanvasElement>
  ) => {
    const interaction = interactionRef.current;
    const point = pointFromPointer(event);
    if (
      !interaction ||
      !point ||
      !imageSize ||
      interaction.pointerId !== event.pointerId
    ) {
      return;
    }

    event.preventDefault();
    if (interaction.kind === 'create') {
      const rectangle = createPixelRect(
        interaction.rectangleId,
        interaction.start,
        point,
        imageSize
      );
      setRectangles(
        rectangle ? [...interaction.before, rectangle] : interaction.before
      );
      return;
    }

    setRectangles((currentRectangles) =>
      currentRectangles.map((rectangle) =>
        rectangle.id === interaction.rectangleId
          ? movePixelRect(
              rectangle,
              {
                x: point.x - interaction.offset.x,
                y: point.y - interaction.offset.y,
              },
              imageSize
            )
          : rectangle
      )
    );
  };

  const finishInteraction = (
    event: ReactPointerEvent<HTMLCanvasElement>
  ) => {
    const interaction = interactionRef.current;
    if (!interaction || interaction.pointerId !== event.pointerId) return;

    interactionRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const completeInteraction = (
    event: ReactPointerEvent<HTMLCanvasElement>
  ) => {
    const interaction = interactionRef.current;
    const point = pointFromPointer(event);
    if (
      interaction?.kind === 'create' &&
      point &&
      imageSize &&
      !createPixelRect(
        interaction.rectangleId,
        interaction.start,
        point,
        imageSize
      )
    ) {
      setSelectedRectangleId(null);
    }
    handlePointerMove(event);
    finishInteraction(event);
  };

  const cancelInteraction = (
    event: ReactPointerEvent<HTMLCanvasElement>
  ) => {
    const interaction = interactionRef.current;
    if (!interaction || interaction.pointerId !== event.pointerId) return;
    setRectangles(interaction.before);
    setSelectedRectangleId(null);
    finishInteraction(event);
  };

  const deleteSelectedRectangle = () => {
    if (!selectedRectangleId) return;
    setRectangles((currentRectangles) =>
      currentRectangles.filter(
        (rectangle) => rectangle.id !== selectedRectangleId
      )
    );
    setSelectedRectangleId(null);
  };

  const handleCanvasKeyDown = (
    event: ReactKeyboardEvent<HTMLCanvasElement>
  ) => {
    if (event.key !== 'Delete' && event.key !== 'Backspace') return;
    event.preventDefault();
    deleteSelectedRectangle();
  };

  const handleCancel = () => {
    setRectangles(
      imageSize
        ? initialRectangles
            .map((rectangle) => clampPixelRect(rectangle, imageSize))
            .filter(
              (rectangle): rectangle is PixelRedactionRect => rectangle !== null
            )
        : []
    );
    setSelectedRectangleId(null);
    setHasConsent(false);
    interactionRef.current = null;
    onCancel();
  };

  const handleConfirm = () => {
    if (!imageSize || imageStatus !== 'ready' || !hasConsent) return;
    onConfirm({
      sourceImageId: sourceImage.sourceImageId,
      sourceWidth: imageSize.width,
      sourceHeight: imageSize.height,
      rectangles: cloneRectangles(rectangles),
      consent: true,
    });
  };

  return {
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
  };
};


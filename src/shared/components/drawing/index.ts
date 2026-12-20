export { DrawingCanvas } from './ui/drawing-canvas';
export { DrawingPanel } from './ui/drawing-panel';
export {
  PAD_COLORS,
  PAD_COLOR_NAMES,
  PEN_SIZES,
  PEN_SIZE_NAMES,
} from './ui/pen-tokens';
export {
  SolutionDrawingPad,
  usePadControls,
  type PadControls,
} from './ui/solution-drawing-pad';
export { PenOptionsPopover } from './ui/pen-options-popover';
export { EditToolbar, type EditToolControls } from './ui/edit-toolbar';
export { PhotoCaptureDialog } from './ui/photo-capture-dialog';
export { DrawingToolbar } from './ui/drawing-toolbar';
export { exportPdf } from './utils/export-pdf';
export {
  exportInkToBlob,
  exportStrokesToBlob,
  exportStrokesToDataURL,
  exportStrokesToFile,
} from './utils/export-image';
export { useStrokes } from './model/use-strokes';
export { useInkDocument } from './model/use-ink-document';
export { paperSizeOf, useInkPhotoAttach } from './model/use-ink-photo-attach';
export { MAX_PHOTOS } from './lib/photo-geometry';
export { settleLegacyPhotos } from './model/settle-legacy-photos';
export { InkPhotos } from './ui/ink-photos';
export {
  INK_DOCUMENT_VERSION,
  legacyPhotoObject,
  parseInkDocument,
  serializeInkDocument,
} from './lib/ink-document';
export { InkTooLargeError } from './utils/export-image';
export { PhotoLoadError } from './lib/load-photo-image';
export { PhotoUploadError } from './model/upload-ink-photo';
export { useDrawingUpload } from './model/use-drawing-upload';
export type {
  DrawingTool,
  PageSize,
  PhotoBox,
  PhotoObject,
  Point,
  Stroke,
} from './types';

// PDF UI는 react-pdf(DOM) 의존 — SSR 번들 제외를 위해 서브패스로 import
// e.g. '@/shared/components/drawing/ui/pdf-drawing-fullscreen'

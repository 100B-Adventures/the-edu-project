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
  exportStrokesToBlob,
  exportStrokesToDataURL,
  exportStrokesToFile,
} from './utils/export-image';
export { useStrokes } from './model/use-strokes';
export { useDrawingUpload } from './model/use-drawing-upload';
export type { DrawingTool, PageSize, Point, Stroke } from './types';

// PDF UI는 react-pdf(DOM) 의존 — SSR 번들 제외를 위해 서브패스로 import
// e.g. '@/shared/components/drawing/ui/pdf-drawing-fullscreen'

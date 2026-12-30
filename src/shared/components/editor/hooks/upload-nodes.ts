import { UPLOAD_ERROR_MESSAGES } from '@/shared/components/editor/constants';
import {
  type UploadResult,
  isLocalAddress,
  uploadState,
} from '@/shared/components/editor/model/upload-registry';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import { Editor } from '@tiptap/react';

const UPLOAD_NODES = ['image', 'fileAttachment'];

/**
 * 올리는 중 노드에 결과를 넣는다. 복사본까지 같은 번호를 모두 바꾼다.
 * 올리기가 반영한 것은 실행 취소 기록에 남기지 않는다(되돌리면 '올리는 중'이 되살아난다).
 */
export function applyUploads(
  editor: Editor,
  resultOf: (
    uploadId: string,
    attrs: Record<string, unknown>
  ) => UploadResult | undefined
): void {
  // 화면을 벗어난 편집기에는 못 넣는다. 결과는 남아 있어 저장할 때 반영된다.
  if (editor.isDestroyed) return;

  const found: { pos: number; size: number; next: UploadResult }[] = [];
  editor.state.doc.descendants((node, pos) => {
    if (!UPLOAD_NODES.includes(node.type.name) || !node.attrs.isUploading)
      return;
    const result = resultOf(String(node.attrs.mediaId), node.attrs);
    if (result === undefined) return;
    found.push({
      pos,
      size: node.nodeSize,
      next: result && { ...node.attrs, ...result },
    });
  });
  if (found.length === 0) return;

  const transaction = editor.state.tr.setMeta('addToHistory', false);
  // 뒤에서부터 바꿔 앞 자리가 밀리지 않게 한다.
  for (const { pos, size, next } of found.reverse()) {
    if (next) transaction.setNodeMarkup(pos, undefined, next);
    else transaction.delete(pos, pos + size);
  }
  editor.view.dispatch(transaction);
}

/**
 * 진행 중이 아닌 '올리는 중' 자리표시를 정리한다. 끝난 결과는 넣고,
 * 이 화면에서 올린 적이 없는 로컬 자리표시(다른 탭에서 붙임, 임시 저장에서 되살림)는 지우고 알린다.
 */
export function reconcileUploads(editor: Editor): void {
  let abandoned = false;
  applyUploads(editor, (id, attrs) => {
    const state = uploadState(id);
    if (state === 'sending') return undefined;
    if (state !== undefined) return state;
    if (!isLocalAddress(attrs)) return undefined;
    abandoned = true;
    return null;
  });
  if (abandoned) showBottomToast(UPLOAD_ERROR_MESSAGES.UPLOAD_ABANDONED);
}

const watched = new WeakSet<Editor>();

/**
 * 문서가 바뀔 때마다 정리한다(실행 취소·붙여넣기·바깥 값 반영으로 자리표시가 돌아온다).
 */
export function watchUploads(editor: Editor): void {
  if (watched.has(editor)) return;
  watched.add(editor);
  editor.on?.('transaction', ({ transaction }) => {
    if (transaction.docChanged) reconcileUploads(editor);
  });
}

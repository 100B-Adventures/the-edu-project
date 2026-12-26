import {
  type UploadResult,
  uploadState,
} from '@/shared/components/editor/model/upload-registry';
import { Editor } from '@tiptap/react';

const UPLOAD_NODES = ['image', 'fileAttachment'];

/**
 * 올리는 중 노드에 결과를 넣는다. 복사본까지 같은 번호를 모두 바꾼다.
 * 올리기가 반영한 것은 실행 취소 기록에 남기지 않는다(되돌리면 '올리는 중'이 되살아난다).
 */
export function applyUploads(
  editor: Editor,
  resultOf: (uploadId: string) => UploadResult | undefined
): void {
  // 화면을 벗어난 편집기에는 못 넣는다. 결과는 남아 있어 저장할 때 반영된다.
  if (editor.isDestroyed) return;

  const found: { pos: number; size: number; next: UploadResult }[] = [];
  editor.state.doc.descendants((node, pos) => {
    if (!UPLOAD_NODES.includes(node.type.name) || !node.attrs.isUploading)
      return;
    const result = resultOf(String(node.attrs.mediaId));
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

const watched = new WeakSet<Editor>();

/** 지웠던 노드가 실행 취소·붙여넣기로 돌아오면 그동안 끝난 결과를 넣는다. */
export function watchUploads(editor: Editor): void {
  if (watched.has(editor)) return;
  watched.add(editor);
  editor.on?.('update', () =>
    applyUploads(editor, (id) => {
      const state = uploadState(id);
      return state === 'sending' ? undefined : state;
    })
  );
}

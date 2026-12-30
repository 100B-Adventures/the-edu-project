'use client';

import { useEffect, useRef } from 'react';

import { EditorViewerContext } from '@/shared/components/editor/model/editor-viewer-context';
import { createNotionExtensions } from '@/shared/components/editor/model/extensions';
import { useSwapReady } from '@/shared/components/editor/model/use-swap-ready';
import { TextViewerProps } from '@/shared/components/editor/types';
import { StaticContent } from '@/shared/components/editor/ui/static-content';
import { cn } from '@/shared/lib';
import { EditorContent, useEditor } from '@tiptap/react';

import '../styles/text-editor.css';

// 뷰어용 확장 (슬래시 커맨드, placeholder 비활성화)
const viewerExtensions = createNotionExtensions({
  placeholder: '',
  enableSlashCommand: false,
});

export const TextViewer = ({
  className,
  value,
  onFileDownloadBlocked,
  blockFileDownload,
  serverText,
}: TextViewerProps) => {
  const editor = useEditor({
    extensions: viewerExtensions,
    content: value,
    editable: false, // 읽기 전용으로 설정
    editorProps: {
      attributes: {
        class: cn('notion-editor-content outline-none w-full', className),
      },
    },
    immediatelyRender: false,
  });

  useEffect(() => {
    if (!editor) return;

    editor.commands.setContent(value);
  }, [editor, value]);

  const rootRef = useRef<HTMLDivElement>(null);
  const swapReady = useSwapReady(Boolean(serverText && editor), rootRef);

  return (
    <EditorViewerContext.Provider
      value={{
        onLoginRequired: onFileDownloadBlocked,
        shouldBlockDownload: blockFileDownload,
      }}
    >
      {serverText ? (
        <div
          ref={rootRef}
          className="relative"
        >
          {/* 편집기가 만드는 DOM 과 같은 겹(div > .ProseMirror.notion-editor-content) */}
          {!swapReady && (
            <div data-static-body>
              <div
                className={cn(
                  'tiptap ProseMirror notion-editor-content notion-static w-full',
                  className
                )}
              >
                <StaticContent doc={value} />
              </div>
            </div>
          )}
          {editor && (
            <div
              data-editor-body
              aria-hidden={!swapReady}
              className={cn(!swapReady && 'invisible absolute inset-x-0 top-0')}
            >
              <EditorContent editor={editor} />
            </div>
          )}
        </div>
      ) : (
        <EditorContent editor={editor} />
      )}
    </EditorViewerContext.Provider>
  );
};

import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { prepareContentForSave } from '../utils';
import { useEditorUploads } from './use-editor-uploads';
import { useTextEditor } from './use-text-editor';

const mocks = vi.hoisted(() => ({
  toast: vi.fn(),
  upload: vi.fn(),
  shrink: vi.fn(),
}));

vi.mock('@/shared/components/ui/bottom-toast', () => ({
  showBottomToast: mocks.toast,
}));
vi.mock('@/shared/components/editor/model/use-image-upload', () => ({
  useImageUpload: () => ({
    uploadAsync: mocks.upload,
    uploadBatchAsync: mocks.upload,
  }),
}));
vi.mock('@/shared/components/editor/model/use-file-upload', () => ({
  useFileUpload: () => ({ uploadAsync: vi.fn(), uploadBatchAsync: vi.fn() }),
}));
vi.mock('@/shared/components/drawing/model/upload-ink-photo', () => ({
  shrinkInkPhoto: mocks.shrink,
}));

const file = (name: string, type: string, size: number) => {
  const made = new File(['x'], name, { type });
  Object.defineProperty(made, 'size', { value: size });
  return made;
};
const MB = 1024 * 1024;

const fakeEditor = () => {
  const chain = {
    focus: () => chain,
    setImage: () => chain,
    insertContent: () => chain,
    run: () => true,
  };
  return {
    chain: () => chain,
    state: { doc: { descendants: vi.fn() } },
  } as never;
};

describe('편집기 업로드 지킴', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    URL.createObjectURL = vi.fn(() => 'blob:local');
    URL.revokeObjectURL = vi.fn();
    mocks.upload.mockResolvedValue({ mediaId: 'm1' });
  });

  it('부르는 화면이 onError 를 안 줘도 업로드 실패를 알린다', async () => {
    mocks.upload.mockRejectedValue(new Error('boom'));
    const { result } = renderHook(() => useEditorUploads({}));

    await act(() =>
      result.current.handleImageUpload(
        file('a.png', 'image/png', 10),
        fakeEditor()
      )
    );

    expect(mocks.toast).toHaveBeenCalledTimes(1);
    expect(mocks.toast.mock.calls[0]![0]).toContain('업로드에 실패');
  });

  it('5MB 를 넘는 사진은 줄여서 올린다', async () => {
    mocks.shrink.mockResolvedValue({
      blob: new Blob(['small'], { type: 'image/jpeg' }),
    });
    const { result } = renderHook(() => useEditorUploads({}));

    await act(() =>
      result.current.handleImageUpload(
        file('big.png', 'image/png', 6 * MB),
        fakeEditor()
      )
    );

    expect(mocks.toast).not.toHaveBeenCalled();
    const sent = mocks.upload.mock.calls[0]![0] as File;
    expect([sent.name, sent.type]).toEqual(['big.jpg', 'image/jpeg']);
  });

  it('[거절] 줄일 수 없는 5MB 초과 GIF 는 알리고 올리지 않는다', async () => {
    const { result } = renderHook(() => useEditorUploads({}));

    await act(() =>
      result.current.handleImageUpload(
        file('a.gif', 'image/gif', 6 * MB),
        fakeEditor()
      )
    );

    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledTimes(1);
  });

  it.each(['paste', 'drop'])(
    '%s 로 넣은 지원 안 되는 파일도 조용히 버리지 않고 검사 자리로 넘긴다',
    async (way) => {
      const onImageUpload = vi.fn(async () => {});
      const { result } = renderHook(() =>
        useTextEditor({
          value: { type: 'doc', content: [] },
          onChange: vi.fn(),
          onImageUpload,
          onImageBatchUpload: vi.fn(),
          onFileUpload: vi.fn(),
          onFileBatchUpload: vi.fn(),
        } as never)
      );
      await waitFor(() => expect(result.current.editor).toBeTruthy());
      const bmp = file('a.bmp', 'image/bmp', 10);
      const props = result.current.editor!.options.editorProps as Record<
        string,
        (...args: unknown[]) => boolean
      >;
      const preventDefault = vi.fn();

      const handled =
        way === 'paste'
          ? props.handlePaste!(null, {
              preventDefault,
              clipboardData: {
                types: ['Files'],
                items: [{ kind: 'file', type: bmp.type, getAsFile: () => bmp }],
              },
            })
          : props.handleDrop!(
              null,
              { preventDefault, dataTransfer: { files: [bmp] } },
              null,
              false
            );

      expect(handled).toBe(true);
      expect(onImageUpload).toHaveBeenCalledWith(bmp);
    }
  );

  it('글과 함께 붙인 것에 받을 파일이 없으면 글 붙여넣기를 막지 않는다', async () => {
    const { result } = renderHook(() =>
      useTextEditor({
        value: { type: 'doc', content: [] },
        onChange: vi.fn(),
      } as never)
    );
    await waitFor(() => expect(result.current.editor).toBeTruthy());
    const bmp = file('a.bmp', 'image/bmp', 10);
    const preventDefault = vi.fn();

    const handled = (
      result.current.editor!.options.editorProps as Record<
        string,
        (...args: unknown[]) => boolean
      >
    ).handlePaste!(null, {
      preventDefault,
      clipboardData: {
        types: ['text/plain', 'Files'],
        items: [{ kind: 'file', type: bmp.type, getAsFile: () => bmp }],
      },
    });

    expect(handled).toBe(false);
    expect(preventDefault).not.toHaveBeenCalled();
  });

  it('[거절] 올리는 중인 사진이 있으면 저장 변환을 막고 안내한다', () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'image',
          attrs: { src: 'blob:x', mediaId: 'upload-1', isUploading: true },
        },
      ],
    };

    expect(() => prepareContentForSave(content)).toThrow();
    expect(mocks.toast).toHaveBeenCalledTimes(1);
  });

  it('전에 올리는 중 값으로 저장된 글은 고쳐 저장할 수 있다', () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'image',
          attrs: { src: 'media://upload-1', isUploading: true },
        },
      ],
    };

    expect(() => prepareContentForSave(content)).not.toThrow();
  });
});

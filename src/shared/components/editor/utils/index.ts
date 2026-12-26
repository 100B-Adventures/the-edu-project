import { showBottomToast } from '@/shared/components/ui/bottom-toast';

import {
  FILE_UPLOAD_CONFIG,
  IMAGE_UPLOAD_CONFIG,
  SLASH_COMMAND_GROUPS,
  UPLOAD_ERROR_MESSAGES,
} from '../constants';
import { isLocalAddress, uploadState } from '../model/upload-registry';
import type { SlashCommandGroup, SlashCommandItem } from '../types';

// ============================================================================
// File Validation
// ============================================================================

/**
 * 이미지 파일 유효성 검사
 */
export const validateImageFile = (
  file: File
): { valid: boolean; error?: string } => {
  const extension = file.name.split('.').pop()?.toLowerCase();
  if (
    !extension ||
    !(IMAGE_UPLOAD_CONFIG.allowedExtensions as readonly string[]).includes(
      extension
    )
  ) {
    return {
      valid: false,
      error: UPLOAD_ERROR_MESSAGES.IMAGE_TYPE_NOT_ALLOWED,
    };
  }

  if (
    !IMAGE_UPLOAD_CONFIG.allowedMimeTypes.includes(
      file.type as (typeof IMAGE_UPLOAD_CONFIG.allowedMimeTypes)[number]
    )
  ) {
    return {
      valid: false,
      error: UPLOAD_ERROR_MESSAGES.IMAGE_TYPE_NOT_ALLOWED,
    };
  }

  if (file.size > IMAGE_UPLOAD_CONFIG.maxFileSize) {
    return { valid: false, error: UPLOAD_ERROR_MESSAGES.IMAGE_SIZE_EXCEEDED };
  }

  return { valid: true };
};

/**
 * 첨부 파일 유효성 검사
 */
export const validateAttachmentFile = (
  file: File
): { valid: boolean; error?: string } => {
  const extension = file.name.split('.').pop()?.toLowerCase();
  if (
    !extension ||
    !(FILE_UPLOAD_CONFIG.allowedExtensions as readonly string[]).includes(
      extension
    )
  ) {
    return { valid: false, error: UPLOAD_ERROR_MESSAGES.FILE_TYPE_NOT_ALLOWED };
  }

  if (file.size > FILE_UPLOAD_CONFIG.maxFileSize) {
    return { valid: false, error: UPLOAD_ERROR_MESSAGES.FILE_SIZE_EXCEEDED };
  }

  return { valid: true };
};

/** 5MB 를 넘어도 줄여서 올릴 수 있는 형식(노트 사진 줄이기와 같은 것). */
const SHRINKABLE_IMAGE = /^image\/(jpeg|png|webp)$/;

/** 편집기에 넣을 사진 검사. 크기만 넘친 사진은 줄여 올리므로 받는다. */
export const checkEditorImage = (
  file: File
): { valid: boolean; error?: string } => {
  const result = validateImageFile(file);
  return result.error === UPLOAD_ERROR_MESSAGES.IMAGE_SIZE_EXCEEDED &&
    SHRINKABLE_IMAGE.test(file.type)
    ? { valid: true }
    : result;
};

/**
 * URL 유효성 검사
 */
export const validateUrl = (url: string): boolean => {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
};

// ============================================================================
// Error Message Helpers
// ============================================================================

/**
 * 업로드 에러를 사용자 친화적인 메시지로 변환
 */
export const getUploadErrorMessage = (error: Error): string => {
  const message = error.message.toLowerCase();

  if (message.includes('size') || message.includes('large')) {
    return UPLOAD_ERROR_MESSAGES.IMAGE_SIZE_EXCEEDED;
  }

  if (message.includes('type') || message.includes('format')) {
    return UPLOAD_ERROR_MESSAGES.IMAGE_TYPE_NOT_ALLOWED;
  }

  if (message.includes('network') || message.includes('fetch')) {
    return UPLOAD_ERROR_MESSAGES.NETWORK_ERROR;
  }

  return UPLOAD_ERROR_MESSAGES.UPLOAD_FAILED;
};

// ============================================================================
// File Formatting
// ============================================================================

/**
 * 파일 크기를 읽기 쉬운 형태로 포맷팅
 */
export const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 B';

  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
};

/**
 * 파일명에서 확장자 추출
 */
export const getFileExtension = (filename: string): string => {
  return filename.split('.').pop()?.toLowerCase() || '';
};

// ============================================================================
// Slash Command Helpers
// ============================================================================

/**
 * 모든 슬래시 커맨드를 flat 배열로 반환
 */
export const getAllSlashCommands = (): SlashCommandItem[] => {
  return SLASH_COMMAND_GROUPS.flatMap((group) => group.items);
};

/**
 * 검색어로 슬래시 커맨드 필터링
 */
export const filterSlashCommands = (query: string): SlashCommandGroup[] => {
  if (!query) return SLASH_COMMAND_GROUPS;

  const lowerQuery = query.toLowerCase();

  return SLASH_COMMAND_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter(
      (item) =>
        item.title.toLowerCase().includes(lowerQuery) ||
        item.keywords.some((keyword) =>
          keyword.toLowerCase().includes(lowerQuery)
        )
    ),
  })).filter((group) => group.items.length > 0);
};

// ============================================================================
// Content Transform Helpers
// ============================================================================

type EditorContent = {
  type?: string;
  content?: EditorContent[];
  attrs?: Record<string, unknown>;
  [key: string]: unknown;
};

type TransformResult = {
  content: EditorContent;
  mediaIds: string[];
};

const EMPTY_EDITOR_DOC: EditorContent = {
  type: 'doc',
  content: [{ type: 'paragraph' }],
};

const MEDIA_PROTOCOL = 'media://';

const extractMediaId = (
  attrs: Record<string, unknown> | undefined,
  key: 'src' | 'url'
): string | undefined => {
  if (!attrs) return undefined;

  const mediaId = attrs.mediaId;
  if (typeof mediaId === 'string' && mediaId) {
    return mediaId;
  }

  const value = attrs[key];
  if (typeof value === 'string' && value.startsWith(MEDIA_PROTOCOL)) {
    return value.slice(MEDIA_PROTOCOL.length);
  }

  return undefined;
};

/**
 * resolvedContent에 원본 content의 mediaId를 주입합니다.
 * - resolvedContent는 이미지/파일 URL이 S3로 치환되어 있기 때문에
 *   저장 시 필요한 mediaId를 다시 붙여줍니다.
 */
export const mergeResolvedContentWithMediaIds = (
  sourceContent: EditorContent,
  resolvedContent: EditorContent
): EditorContent => {
  const collectMediaIds = (
    node: EditorContent | undefined,
    key: 'src' | 'url',
    mediaIds: string[]
  ) => {
    if (!node) return;

    const isTargetNode =
      (key === 'src' && node.type === 'image') ||
      (key === 'url' && node.type === 'fileAttachment');

    if (isTargetNode) {
      const mediaId = extractMediaId(node.attrs, key);
      if (mediaId) {
        mediaIds.push(mediaId);
      }
    }

    if (Array.isArray(node.content)) {
      node.content.forEach((child) => collectMediaIds(child, key, mediaIds));
    }
  };

  const imageMediaIds: string[] = [];
  const fileMediaIds: string[] = [];

  collectMediaIds(sourceContent, 'src', imageMediaIds);
  collectMediaIds(sourceContent, 'url', fileMediaIds);

  const mergeNode = (resolvedNode: EditorContent): EditorContent => {
    const mergedNode: EditorContent = { ...resolvedNode };

    if (resolvedNode.type === 'image') {
      const currentMediaId = extractMediaId(resolvedNode.attrs, 'src');
      const mediaId = currentMediaId ?? imageMediaIds.shift();
      if (mediaId) {
        mergedNode.attrs = {
          ...(resolvedNode.attrs ?? {}),
          mediaId,
        };
      }
    }

    if (resolvedNode.type === 'fileAttachment') {
      const currentMediaId = extractMediaId(resolvedNode.attrs, 'url');
      const mediaId = currentMediaId ?? fileMediaIds.shift();
      if (mediaId) {
        mergedNode.attrs = {
          ...(resolvedNode.attrs ?? {}),
          mediaId,
        };
      }
    }

    if (Array.isArray(resolvedNode.content)) {
      mergedNode.content = resolvedNode.content.map(mergeNode);
    }

    return mergedNode;
  };

  return mergeNode(resolvedContent);
};

/**
 * 문자열 content를 JSONContent 형태로 파싱합니다.
 * JSON 파싱 실패 또는 유효하지 않은 구조면 텍스트 노드로 래핑합니다.
 */
export const parseEditorContent = (content: string): EditorContent => {
  if (!content) return EMPTY_EDITOR_DOC;

  try {
    const parsed = JSON.parse(content);
    if (parsed && typeof parsed === 'object' && 'type' in parsed) {
      return parsed as EditorContent;
    }

    return {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: String(content) }],
        },
      ],
    };
  } catch {
    return {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: content }],
        },
      ],
    };
  }
};

/**
 *빈 에디터 문서가 들어올 시 처리합니다.
 */
const CONTENTFUL_NODE_TYPES = new Set([
  'image',
  'fileAttachment',
  'linkPreview',
  'embed',
  'horizontalRule',
]);

export const hasMeaningfulEditorContent = (
  content: EditorContent | undefined | null
): boolean => {
  if (!content) return false;

  if (typeof content.text === 'string' && content.text.trim()) {
    return true;
  }

  if (content.type && CONTENTFUL_NODE_TYPES.has(content.type)) {
    return true;
  }

  if (!Array.isArray(content.content)) {
    return false;
  }

  return content.content.some((child) => hasMeaningfulEditorContent(child));
};

/** 서식·첨부를 뺀 본문 글자 수(앞뒤 공백 제외). */
export const getEditorTextLength = (content: EditorContent): number => {
  const collect = (node: EditorContent): string =>
    (typeof node.text === 'string' ? node.text : '') +
    (Array.isArray(node.content) ? node.content.map(collect).join('') : '');

  return collect(content).trim().length;
};

/**
 * 에디터 content를 저장용으로 변환합니다.
 * - 이미지 노드의 src를 media://{mediaId} 형식으로 변환
 * - 파일 첨부 노드의 url을 media://{mediaId} 형식으로 변환
 * - mediaIds 배열 추출
 *
 * @param content 에디터에서 가져온 JSONContent
 * @returns 변환된 content와 mediaIds 배열
 */
export const transformContentForSave = (
  content: EditorContent
): TransformResult => {
  const mediaIds: string[] = [];

  const transformNode = (node: EditorContent): EditorContent => {
    // 이미지 노드 처리
    if (node.type === 'image' && node.attrs) {
      const attrs = node.attrs as Record<string, unknown>;
      const mediaId = attrs.mediaId as string | undefined;

      if (mediaId) {
        mediaIds.push(mediaId);
        // src를 media://{mediaId} 형식으로 변환하고, 원본 mediaId 속성은 제거
        return {
          ...node,
          attrs: {
            ...attrs,
            src: `media://${mediaId}`,
            mediaId: undefined, // 저장 시 mediaId 속성 제거
          },
        };
      }
    }

    // 파일 첨부 노드 처리
    if (node.type === 'fileAttachment' && node.attrs) {
      const attrs = node.attrs as Record<string, unknown>;
      const mediaId = attrs.mediaId as string | undefined;

      if (mediaId) {
        mediaIds.push(mediaId);
        // url을 media://{mediaId} 형식으로 변환하고, 원본 mediaId 속성은 제거
        return {
          ...node,
          attrs: {
            ...attrs,
            url: `media://${mediaId}`,
            mediaId: undefined, // 저장 시 mediaId 속성 제거
          },
        };
      }
    }

    // 자식 노드가 있으면 재귀적으로 처리
    if (node.content && Array.isArray(node.content)) {
      return {
        ...node,
        content: node.content.map(transformNode),
      };
    }

    return node;
  };

  return {
    content: transformNode(content),
    mediaIds,
  };
};

/**
 * 지금 올리고 있는 사진·파일이 있는가. 노드의 '올리는 중' 표시가 아니라 실제로 진행 중인 업로드를 본다.
 */
export const hasPendingUpload = (node: EditorContent): boolean => {
  const attrs = node.attrs as Record<string, unknown> | undefined;
  if (attrs?.isUploading && uploadState(String(attrs.mediaId)) === 'sending')
    return true;
  return Array.isArray(node.content) && node.content.some(hasPendingUpload);
};

/**
 * 진행 중이 아닌데 '올리는 중' 표시가 남은 것을 정리한다. 끝난 결과가 있으면 넣고,
 * 결과 없이 로컬 주소만 남은 자리표시는 뺀다. 전에 그대로 저장된 글(media://upload-…)은 둔다.
 */
export const settleUploads = (node: EditorContent): EditorContent => {
  const content = node.content?.flatMap((child) => {
    const attrs = child.attrs as Record<string, unknown> | undefined;
    if (!attrs?.isUploading) return [settleUploads(child)];
    const state = uploadState(String(attrs.mediaId));
    if (state && state !== 'sending')
      return [{ ...child, attrs: { ...attrs, ...state } }];
    return isLocalAddress(attrs) ? [] : [child];
  });
  return content ? { ...node, content } : node;
};

/** 올리는 중이라 저장을 멈췄다는 오류. 사람에게는 이미 알렸으므로 결함 기록에 남기지 않는다. */
export class UploadPendingError extends Error {
  constructor() {
    super(UPLOAD_ERROR_MESSAGES.UPLOAD_IN_PROGRESS);
    this.name = 'UploadPendingError';
  }
}

// 저장을 부르는 화면이 많아 여기 한 곳에서 거둔다(비동기 제출은 unhandledrejection, 클릭 처리는 error).
if (typeof window !== 'undefined') {
  window.addEventListener('unhandledrejection', (event) => {
    if (event.reason instanceof UploadPendingError) event.preventDefault();
  });
  window.addEventListener('error', (event) => {
    if (event.error instanceof UploadPendingError) event.preventDefault();
  });
}

/**
 * 저장용 content JSON 문자열과 mediaIds를 반환합니다.
 *
 * @param content 에디터에서 가져온 JSONContent
 * @returns { contentString, mediaIds }
 */
export const prepareContentForSave = (
  content: EditorContent
): { contentString: string; mediaIds: string[] } => {
  // 올리는 중인 것은 임시 번호뿐이라 저장하면 사진이 영영 깨진다. 여기서 제출을 멈춘다.
  if (hasPendingUpload(content)) {
    showBottomToast(UPLOAD_ERROR_MESSAGES.UPLOAD_IN_PROGRESS);
    throw new UploadPendingError();
  }

  const { content: transformedContent, mediaIds } = transformContentForSave(
    settleUploads(content)
  );

  return {
    contentString: JSON.stringify(transformedContent),
    mediaIds,
  };
};

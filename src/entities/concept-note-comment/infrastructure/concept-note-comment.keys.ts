export const conceptNoteCommentKeys = {
  all: ['concept-note-comment'] as const,
  detail: (pageId: number, versionId: number) =>
    [...conceptNoteCommentKeys.all, pageId, versionId] as const,
};

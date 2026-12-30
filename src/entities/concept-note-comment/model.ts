export type ConceptNoteCommentItem = {
  id: string;
  body: string;
  pageNumber?: number;
};

export type ConceptNoteCommentContent = {
  summary: string;
  strengths: ConceptNoteCommentItem[];
  improvements: ConceptNoteCommentItem[];
  references: ConceptNoteCommentItem[];
};

export type ConceptNoteCommentAccess = {
  remaining: number;
  limit: number;
  periodLabel: string;
};

export type ConceptNoteCommentViewState =
  | { status: 'loading'; access?: ConceptNoteCommentAccess }
  | { status: 'consent-off'; access?: ConceptNoteCommentAccess }
  | {
      status: 'not-generated';
      message: string;
      access: ConceptNoteCommentAccess;
    }
  | {
      status: 'in-progress';
      message: string;
      access: ConceptNoteCommentAccess;
    }
  | {
      status: 'ready';
      content: ConceptNoteCommentContent;
      access: ConceptNoteCommentAccess;
    }
  | {
      status: 'error';
      message: string;
      retryAllowed: boolean;
      access?: ConceptNoteCommentAccess;
    }
  | {
      status: 'unavailable';
      message: string;
      access?: ConceptNoteCommentAccess;
    };

import type { z } from 'zod';

import { dto } from './infrastructure/concept-note-comment.dto';

export type ConceptNoteComment = z.infer<typeof dto.comment>;

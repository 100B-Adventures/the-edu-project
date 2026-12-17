import { api } from '@/shared/api';

import { track } from './track';

/**
 * 노트 입력 측정 이벤트 다섯(PRD AC-85q). 서버 기록이 정본, GA4 는 사본이다.
 * 서버 수집 주소(NB-25, POST /api/student/note-events, 본문 {events:[{name, clientTs, payload}]})는 PR-2(#881)가 만들었다. 그 전·전송 실패 때도 필기·사진 조작은 막히지 않고 화면에 오류를 띄우지 않는다.
 */
export type NoteEventScreen =
  | 'note.view'
  | 'note.write'
  | 'day.solve'
  | 'day.solnote'
  | 'day.blank';

export type NoteEvent =
  | {
      name: 'note_first_stroke';
      screen: NoteEventScreen;
      input: 'pen' | 'mouse' | 'touch';
      ms_from_open: number;
    }
  | {
      name: 'note_photo_add';
      count_after: number;
      source: 'camera' | 'album' | 'paste';
    }
  | {
      name: 'note_photo_edit';
      op: 'move' | 'resize' | 'remove' | 'restore';
    }
  | {
      name: 'note_undo';
      op: 'undo' | 'redo';
      target: 'stroke' | 'photo';
    }
  | {
      name: 'note_finger_mode';
      on: boolean;
      reason: 'auto_pen' | 'user';
    };

const ENDPOINT = '/student/note-events';

/**
 * 서버 수집 주소는 PR-2(NB-25)가 들어간 뒤에만 켠다. 서버에 없는 주소를 부르면 브라우저 콘솔에 403 이 남는다(스테이징 실측 12-17).
 * NEXT_PUBLIC_NOTE_EVENTS_API = 'on' 일 때만 서버로 보낸다(기본 꺼짐). GA4 전송은 늘 한다.
 */
export const noteEventsApiEnabled = (): boolean =>
  process.env.NEXT_PUBLIC_NOTE_EVENTS_API === 'on';

/** 이벤트 하나를 보낸다. 어떤 실패도 호출한 쪽으로 새지 않는다. */
export const trackNoteEvent = (event: NoteEvent): void => {
  const { name, ...params } = event;
  try {
    track(name, params);
  } catch {
    /* 측정 실패는 필기를 막지 않는다 */
  }
  if (!noteEventsApiEnabled()) return;
  try {
    void Promise.resolve(
      api.private.post(ENDPOINT, {
        events: [{ name, clientTs: new Date().toISOString(), payload: params }],
      })
    ).catch(() => undefined);
  } catch {
    /* 동기 예외도 삼킨다 */
  }
};

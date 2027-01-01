export { studyRoomsQueryKey } from './room.keys';
export { studyRoomRepository } from './room.api.repository';
export { joinRequestRepository } from './join-request.repository';
export type {
  JoinAccept,
  JoinRequest,
  ReceivedJoinRequest,
} from './join-request.repository';

/* ─────────────────────────────────────────────────────
 * 공용 스키마(DTO)
 * ────────────────────────────────────────────────────*/
export { base } from './room.base.schema';
export { dto } from './room.dto.schema';

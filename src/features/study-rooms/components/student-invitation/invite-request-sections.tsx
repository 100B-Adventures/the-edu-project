'use client';

import { useState } from 'react';

import { InviteEmailSection } from './invite-email-section';
import { SentRequestsSection } from './sent-requests-section';

/** 이메일 요청과 보낸 요청 목록. 보냄 안내는 취소하면 지운다(시안 _v3112.js:61). */
export const InviteRequestSections = ({
  studyRoomId,
}: {
  studyRoomId: number;
}) => {
  const [sent, setSent] = useState(false);
  return (
    <>
      <InviteEmailSection
        studyRoomId={studyRoomId}
        sent={sent}
        onSentChange={setSent}
      />
      <hr className="border-gray-3" />
      <SentRequestsSection
        studyRoomId={studyRoomId}
        onCancelled={() => setSent(false)}
      />
    </>
  );
};

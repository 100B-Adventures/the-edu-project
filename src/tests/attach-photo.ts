import { screen } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';

/**
 * 공용 도구 막대의 사진 버튼 → 사진 찍기 창 → 앨범에서 고르기(edit-toolbar T-h·T-i).
 * 사진 버튼이 파일 고르기를 바로 열지 않고 창을 거치므로 시험도 같은 길을 간다.
 */
export const attachPhoto = async (user: UserEvent, file: File) => {
  await user.click(await screen.findByTestId('edit-photo-button'));
  await user.upload(
    await screen.findByTestId('photo-capture-album-input'),
    file
  );
};

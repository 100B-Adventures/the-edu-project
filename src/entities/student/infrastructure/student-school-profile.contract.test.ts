import { describe, expect, it } from 'vitest';

import { dto, payload } from './student.dto';

const baseProfile = {
  name: '김서준',
  email: 'student@example.com',
  profileImageUrl: null,
  isProfilePublic: true,
  learningGoal: '오답 5개 다시 풀기',
};

describe('S13 학생 학교·학년 API 계약', () => {
  it('새 필드를 읽고 이전 공개 프로필 응답에서는 null로 정규화한다', () => {
    expect(
      dto.profile.basicInfo.parse({
        ...baseProfile,
        schoolName: '경기고',
        schoolLevel: 'HIGH',
        currentGrade: 1,
      })
    ).toMatchObject({
      schoolName: '경기고',
      schoolLevel: 'HIGH',
      currentGrade: 1,
    });

    expect(dto.profile.basicInfo.parse(baseProfile)).toMatchObject({
      schoolName: null,
      schoolLevel: null,
      currentGrade: null,
    });
  });

  it('기존 프로필 PATCH는 학교 필드를 생략하고 학교 수정은 세 필드를 전달한다', () => {
    const existingUpdate = payload.updateBasicInfo.parse({
      name: '김서준',
      isProfilePublic: false,
      learningGoal: '오답 5개 다시 풀기',
    });
    expect(existingUpdate).not.toHaveProperty('schoolName');

    expect(
      payload.updateBasicInfo.parse({
        name: '김서준',
        isProfilePublic: true,
        learningGoal: '오답 5개 다시 풀기',
        schoolName: ' 경기고 ',
        schoolLevel: 'HIGH',
        currentGrade: 1,
      })
    ).toMatchObject({
      schoolName: '경기고',
      schoolLevel: 'HIGH',
      currentGrade: 1,
    });
  });
});

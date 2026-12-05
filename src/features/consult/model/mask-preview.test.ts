import { describe, expect, it } from 'vitest';

import { hasMaskedParts, maskForPublic } from './mask-preview';

describe('공개 글 익명 미리보기 (D-149)', () => {
  it('MP-01 이름·학교·학원·연락처를 지운다', () => {
    const masked = maskForPublic(
      '김민서입니다. 경기고등학교 2학년인데 한빛학원 숙제만 하다 보면 하루가 끝나요. 010-1234-5678',
      '김민서'
    );
    expect(masked).not.toMatch(/김민서|경기고등학교|한빛학원|010-1234-5678/);
    expect(masked).toContain('○○');
  });

  it('MP-02 메일과 주소를 지운다', () => {
    const masked = maskForPublic('a@b.co 로 보내고 https://x.kr/a 를 봐요');
    expect(masked).not.toMatch(/a@b\.co|https:\/\/x\.kr/);
  });

  it('MP-03 학년·과목처럼 개인을 못 가리키는 말은 그대로 둔다', () => {
    expect(maskForPublic('고2 수학I 3등급이에요')).toBe('고2 수학I 3등급이에요');
    expect(hasMaskedParts('고2 수학I 3등급이에요')).toBe(false);
  });

  it('MP-04 짧은 학교 이름은 학년이 붙을 때만 지운다', () => {
    expect(maskForPublic('대치중 2학년이에요')).not.toContain('대치중');
    expect(maskForPublic('열심히 했고 싶어요')).toBe('열심히 했고 싶어요');
  });
});

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Button } from './button';

describe('공용 Button 단추 색·그림자 (QA C1·C4)', () => {
  it('BTN-1 주요 단추 배경은 odok-cta, 진한 테두리·그림자선이 없다', () => {
    render(<Button size="cta">시작</Button>);
    const cls = screen.getByRole('button', { name: '시작' }).className;
    expect(cls).toContain('bg-odok-cta');
    expect(cls).not.toContain('bg-orange-9');
    expect(cls).not.toContain('border-orange-10');
    expect(cls).not.toContain('shadow-cta');
  });

  it('BTN-2 흰 단추는 검정 글자와 회색 선(D-193 보조 버튼)', () => {
    render(<Button variant="secondary">보조</Button>);
    const cls = screen.getByRole('button', { name: '보조' }).className;
    expect(cls).toContain('text-text-main');
    expect(cls).toContain('border-gray-4');
    expect(cls).not.toContain('odok-key');
  });

  it('BTN-5 주 행동 단추만 주황(D-193)', () => {
    render(<Button variant="key">시작</Button>);
    const cls = screen.getByRole('button', { name: '시작' }).className;
    expect(cls).toContain('bg-odok-key');
    expect(cls).toContain('text-base!');
  });

  it('BTN-3 잠긴 단추는 시안 .btn.lock: 바탕 #e5e5e5(gray-3), 글자 #6b7280(gray-9)', () => {
    render(<Button disabled>잠김</Button>);
    const cls = screen.getByRole('button', { name: '잠김' }).className;
    expect(cls).toContain('disabled:bg-gray-3');
    expect(cls).toContain('disabled:text-gray-9');
    expect(cls).toContain('disabled:border-gray-3');
  });

  it('BTN-4 아이콘과 글자 사이 간격 8px(시안 .btn gap:8px)이 asChild 포함 모든 단추에 있다', () => {
    render(
      <>
        <Button size="small">연필 글</Button>
        <Button asChild>
          <a href="/x">링크</a>
        </Button>
      </>
    );
    expect(screen.getByRole('button', { name: '연필 글' }).className).toContain(
      'gap-2'
    );
    expect(screen.getByRole('link', { name: '링크' }).className).toContain(
      'gap-2'
    );
  });
});

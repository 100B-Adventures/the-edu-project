import { renderToString } from 'react-dom/server';

import { shellKeys } from '@/entities/shell';
import { useShellTrackQuery } from '@/features/app-shell/hooks/use-shell-track';
import { useTutorialView } from '@/features/tutorial/hooks/use-tutorial';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';

const Probe = () => {
  const track = useShellTrackQuery(true).data?.track;
  const tutorial = useTutorialView().data;
  return (
    <p>
      {track ?? '트랙없음'}/{tutorial ? '튜토리얼있음' : '튜토리얼없음'}
    </p>
  );
};

describe('S23-16 하이드레이션 첫 렌더는 서버와 같다(React #418)', () => {
  it('조회 캐시가 이미 차 있어도 서버 렌더는 비어 있는 값으로 그린다', () => {
    const client = new QueryClient();
    client.setQueryData(shellKeys.track(), {
      track: 'PAID',
      primaryStudyRoomId: 1,
    });
    client.setQueryData(['student', 'tutorial'], { status: 'OPEN', steps: [] });

    const html = renderToString(
      <QueryClientProvider client={client}>
        <Probe />
      </QueryClientProvider>
    );

    expect(html).toContain('트랙없음');
    expect(html).toContain('튜토리얼없음');
  });
});

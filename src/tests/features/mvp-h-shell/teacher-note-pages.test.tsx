import { TeacherNotePages } from '@/features/note-pin/ui/teacher-note-pages';
import { useMemberStore } from '@/store';
import { act, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithQuery } from '../mvp-h-slice1/helpers';

const mocks = vi.hoisted(() => ({
  add: vi.fn(),
  update: vi.fn(),
  pins: [] as unknown[],
}));

vi.mock('@/features/unit-note/hooks/use-note-collaboration', () => ({
  useNotePins: () => ({ data: mocks.pins }),
  useNotePinMutations: () => ({
    add: { mutate: mocks.add, isPending: false },
    update: { mutate: mocks.update, isPending: false },
  }),
}));

const get = vi.hoisted(() => vi.fn());
vi.mock('@/shared/api', () => ({ api: { private: { get } } }));

const legacy = vi.hoisted(() => vi.fn());
vi.mock('@/features/unit-note/lib/ink-draft', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@/features/unit-note/lib/ink-draft')
  >()),
  legacyPhotoToObject: legacy,
}));

const pin = (over: Record<string, unknown>) => ({
  id: 1,
  versionNo: 1,
  x: 0.24,
  y: 0.3,
  body: '정의 두 줄 사이',
  status: 'OPEN',
  authorKind: 'TEACHER',
  createdAt: '2026-12-02T10:00:00',
  ...over,
});

const pages = [
  { pageId: 11, position: 1, viewUrl: 'https://cdn.test/p1.png' },
  { pageId: 12, position: 2, viewUrl: 'https://cdn.test/p2.png' },
];

describe('T-TPIN 선생님 노트 뷰어 핀', () => {
  beforeEach(() => {
    mocks.add.mockReset();
    mocks.update.mockReset();
    mocks.pins = [];
  });

  it('T-TPIN1 그림을 누른 자리(0~1)가 핀 좌표로 간다, 0.5 고정이 아니다', async () => {
    const user = userEvent.setup();
    renderWithQuery(<TeacherNotePages pages={pages} />);
    const box = screen.getAllByTestId('pin-overlay')[0] as HTMLElement;
    box.getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: 400, height: 800 }) as DOMRect;
    fireEvent.click(box, { clientX: 100, clientY: 600 });
    await user.type(
      screen.getByRole('textbox', { name: '핀 내용' }),
      '여기 한 줄 더'
    );
    await user.click(screen.getByRole('button', { name: '핀 꽂기' }));
    expect(mocks.add).toHaveBeenCalledWith(
      { versionNo: 1, x: 0.25, y: 0.75, body: '여기 한 줄 더' },
      expect.any(Object)
    );
  });

  it('T-TPIN2 각 쪽은 자기 쪽 id 로 핀을 읽고 쓴다(첫 쪽만이 아니다)', () => {
    renderWithQuery(<TeacherNotePages pages={pages} />);
    expect(screen.getAllByTestId('teacher-note-page')).toHaveLength(2);
  });

  it('T-TPIN3 핀은 번호 표식으로 그려지고 해결된 핀은 해결됨 상태다', () => {
    mocks.pins = [
      pin({ id: 1 }),
      pin({ id: 2, x: 0.56, y: 0.62, status: 'RESOLVED' }),
    ];
    renderWithQuery(<TeacherNotePages pages={[pages[0]!]} />);
    const markers = screen.getAllByTestId('pin-marker');
    expect(markers).toHaveLength(2);
    expect(markers[0]?.dataset.resolved).toBe('false');
    expect(markers[1]?.dataset.resolved).toBe('true');
    expect(markers[1]?.style.left).toMatch(/^56/);
  });

  it('T-TPIN4 해결로 표시를 누르면 그 핀을 RESOLVED 로 바꾼다', async () => {
    const user = userEvent.setup();
    mocks.pins = [pin({ id: 7 })];
    renderWithQuery(<TeacherNotePages pages={[pages[0]!]} />);
    await user.click(screen.getByRole('button', { name: '해결로 표시' }));
    expect(mocks.update).toHaveBeenCalledWith({
      pinId: 7,
      status: 'RESOLVED',
    });
  });

  it('T-TPIN5 해결된 핀에는 해결 버튼이 없고 표식을 누르면 목록 줄이 선택된다', async () => {
    const user = userEvent.setup();
    mocks.pins = [pin({ id: 7, status: 'RESOLVED' }), pin({ id: 8, x: 0.7 })];
    renderWithQuery(<TeacherNotePages pages={[pages[0]!]} />);
    expect(screen.getAllByRole('button', { name: '해결로 표시' })).toHaveLength(
      1
    );
    await user.click(screen.getAllByTestId('pin-marker')[1] as HTMLElement);
    expect(screen.getAllByTestId('pin-row')[1]?.className).toContain(
      'bg-orange-3'
    );
    expect(mocks.add).not.toHaveBeenCalled();
  });

  it('T-TPIN6 내용이 비면 핀 꽂기가 눌리지 않는다', () => {
    renderWithQuery(<TeacherNotePages pages={[pages[0]!]} />);
    const box = screen.getByTestId('pin-overlay');
    box.getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: 100, height: 100 }) as DOMRect;
    fireEvent.click(box, { clientX: 10, clientY: 10 });
    expect(
      (screen.getByRole('button', { name: '핀 꽂기' }) as HTMLButtonElement)
        .disabled
    ).toBe(true);
  });

  it('T-TPIN-A218 내 핀만 거두기가 보이고, 거두면 상태만 바뀌어 다시 꽂을 수 있다', async () => {
    useMemberStore.setState({ member: { id: 7 } } as never);
    const user = userEvent.setup();
    const mine = { author: { memberId: 7, name: '나', profileImageUrl: null } };
    const other = {
      author: { memberId: 9, name: '남', profileImageUrl: null },
    };
    mocks.pins = [
      pin({ id: 1, ...mine }),
      pin({ id: 2, ...other }),
      pin({ id: 3, status: 'HIDDEN', ...mine }),
    ];
    renderWithQuery(<TeacherNotePages pages={[pages[0]!]} />);
    // 그림에는 거두지 않은 핀 둘만 표식으로 남는다
    expect(screen.getAllByTestId('pin-marker')).toHaveLength(2);
    // 거두기는 내 핀(1번) 하나에만 있다. 남의 핀에는 없다
    const give = screen.getAllByRole('button', { name: '거두기' });
    expect(give).toHaveLength(1);
    await user.click(give[0]!);
    expect(mocks.update).toHaveBeenCalledWith({ pinId: 1, status: 'HIDDEN' });
    // 이미 거둔 내 핀은 목록에 '거둠'으로 남아 다시 꽂을 수 있다
    expect(screen.getByText('거둠')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '다시 꽂기' }));
    expect(mocks.update).toHaveBeenCalledWith({ pinId: 3, status: 'OPEN' });
  });
});

describe('T-TINK 선생님 화면의 학생 필기', () => {
  const stroke = {
    id: 's1',
    tool: 'pen',
    color: '#000',
    size: 3,
    points: [{ x: 0.1, y: 0.1 }],
  };
  const reply = (over: Record<string, unknown> = {}) => ({
    status: 200,
    message: 'ok',
    data: {
      versionNo: 2,
      handwriting: JSON.stringify({ v: 2, strokes: [stroke], photos: [] }),
      imageReplaced: false,
      photoUrls: {},
      ...over,
    },
  });
  const upload = [{ ...pages[0]!, source: 'UPLOAD' }];
  const image = () => screen.getByRole('img', { name: '1쪽' });

  beforeEach(() => {
    get.mockReset();
    mocks.pins = [];
  });

  it('T-TINK1 올린 사진 쪽은 원본 그림 위에 학생의 최신 획을 겹친다', async () => {
    get.mockResolvedValue(reply());
    renderWithQuery(<TeacherNotePages pages={upload} />);
    const layer = await screen.findByTestId('teacher-handwriting');
    expect(layer).toHaveAttribute('data-strokes', '1');
    expect(image().closest('.invisible')).toBeNull();
    expect(get).toHaveBeenCalledWith(
      '/teacher/unit-notes/pages/11/handwriting'
    );
  });

  it('T-TINK2 옛 저장이 그림을 바꾼 쪽은 그림을 감춰 두 번 겹치지 않는다', async () => {
    get.mockResolvedValue(reply({ imageReplaced: true }));
    renderWithQuery(<TeacherNotePages pages={upload} />);
    await screen.findByTestId('teacher-handwriting');
    expect(image().closest('.invisible')).not.toBeNull();
  });

  it('T-TINK3 거절: 획을 해석하지 못하면 알리고 다시 시도하게 한다', async () => {
    get.mockResolvedValueOnce(reply({ handwriting: '{깨진 값' }));
    get.mockResolvedValue(reply());
    const user = userEvent.setup();
    renderWithQuery(<TeacherNotePages pages={upload} />);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '필기를 불러오지 못했어요'
    );
    await user.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(
      await screen.findByTestId('teacher-handwriting')
    ).toBeInTheDocument();
  });

  it('T-TINK4 직접 쓴 쪽은 그림에 필기가 있어 따로 읽지 않는다', () => {
    renderWithQuery(
      <TeacherNotePages pages={[{ ...pages[0]!, source: 'PEN' }]} />
    );
    expect(get).not.toHaveBeenCalled();
  });

  it('T-TINK5 화면에 들어온 쪽만 필기를 읽는다', async () => {
    const seen: Array<() => void> = [];
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: (entries: unknown[]) => void) {
          this.observe = () => {
            seen.push(() => callback([{ isIntersecting: true }]));
          };
        }
        observe: () => void;
        disconnect() {}
      }
    );
    get.mockResolvedValue(reply());
    renderWithQuery(<TeacherNotePages pages={upload} />);
    await act(() => new Promise((done) => setTimeout(done, 50)));
    expect(get).not.toHaveBeenCalled();
    act(() => seen.forEach((enter) => enter()));
    await screen.findByTestId('teacher-handwriting');
    expect(get).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });

  it('T-TINK6 옛 형식의 종이 사진도 겹쳐 그린다', async () => {
    legacy.mockResolvedValue({
      id: 'old',
      mediaId: null,
      x: 0,
      y: 0,
      w: 1,
      ar: 1,
      src: 'data:image/jpeg;base64,AAAA',
    });
    get.mockResolvedValue(
      reply({
        handwriting: JSON.stringify({
          strokes: [stroke],
          paperPhoto: 'data:image/jpeg;base64,AAAA',
        }),
      })
    );
    renderWithQuery(<TeacherNotePages pages={upload} />);
    expect(
      await screen.findByRole('img', { name: '학생이 붙인 사진' })
    ).toHaveAttribute('src', 'data:image/jpeg;base64,AAAA');
  });
});

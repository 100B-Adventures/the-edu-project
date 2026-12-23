/**
 * 오독공 시안(v3.0.3 screens/*.html)이 쓰는 이미지 파일 경로를 한곳에 모은 상수.
 * 파일은 `public/odok/` 아래(시안 `assets/` 와 같은 파일명)에 있고, 컴포넌트는 이 상수만 참조한다.
 * 폴더: icon/ 아바타, illust/ 큰 그림·표지, thumb/ 노트·문제 썸네일.
 */
const at = (dir: 'icon' | 'illust' | 'thumb', file: string) =>
  `/odok/${dir}/${file}`;

export const ODOK_ASSETS = {
  icon: {
    profileTeacher: at('icon', 'profile-teacher.png'),
  },
  illust: {
    studyRoom: at('illust', 'study-room.jpg'),
    /** 무료 학생 스터디룸의 검은 둥근 틀 그림(시안 원본) */
    studyRoomFramed: at('illust', 'study-room-framed.jpg'),
    ebookHero: at('illust', 'ebook-hero.webp'),
    workbookRedCircles: at('illust', 'workbook-red-circles.jpg'),
    cafeConcept311: at('illust', 'cafe-concept-311.jpg'),
    cafeConcept641: at('illust', 'cafe-concept-641.jpg'),
    cafeReview477: at('illust', 'cafe-review-477.jpg'),
    how1: at('illust', 'how-1.jpg'),
    how2: at('illust', 'how-2.jpg'),
    how3: at('illust', 'how-3.jpg'),
    how4: at('illust', 'how-4.jpg'),
  },
  thumb: {
    noteDerivative: at('thumb', 'note-derivative.jpg'),
    noteInstantRate: at('thumb', 'note-instant-rate.jpg'),
    noteAbsDiff: at('thumb', 'note-abs-diff.jpg'),
    noteRatio: at('thumb', 'note-ratio.jpg'),
    noteSummary: at('thumb', 'note-summary.jpg'),
    keepConcept: at('thumb', 'keep-concept.jpg'),
    keepSolution: at('thumb', 'keep-solution.jpg'),
    sol6481: at('thumb', 'sol-648-1.jpg'),
    solExam5: at('thumb', 'sol-exam5.png'),
    solExam7: at('thumb', 'sol-exam7.png'),
    solSpiral: at('thumb', 'sol-spiral.jpg'),
    solSpiral2: at('thumb', 'sol-spiral-2.jpg'),
    ebookP107Concept: at('thumb', 'ebook-p107-concept.jpg'),
    ebookP119Solnote: at('thumb', 'ebook-p119-solnote.jpg'),
    q4003: at('thumb', 'q4003.png'),
    q4004: at('thumb', 'q4004.png'),
    q4006: at('thumb', 'q4006.png'),
    q4049: at('thumb', 'q4049.png'),
    q4052: at('thumb', 'q4052.png'),
  },
} as const;

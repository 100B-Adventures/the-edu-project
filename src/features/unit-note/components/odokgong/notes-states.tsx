/** 내 노트 불러오는 중(시안 _shell.js SKEL · _shell.css .st-skel): 제목 줄 없이 가운데 뼈대와 "불러오는 중". */
export const NotesSkeleton = () => (
  <div
    className="max-shell:p-4 mx-auto grid w-full max-w-270 gap-4 px-10 py-8"
    aria-busy="true"
    aria-label="불러오는 중"
    data-testid="notes-skeleton"
  >
    <small className="text-gray-9 font-extrabold">불러오는 중</small>
    <span className="bg-gray-2 h-11 w-2/5 animate-pulse rounded-xl" />
    <span className="bg-gray-2 h-30 animate-pulse rounded-xl" />
    <div className="max-shell:grid-cols-1 grid grid-cols-3 gap-4">
      <span className="bg-gray-2 h-40 animate-pulse rounded-xl" />
      <span className="bg-gray-2 h-40 animate-pulse rounded-xl" />
      <span className="bg-gray-2 h-40 animate-pulse rounded-xl" />
    </div>
    <span className="bg-gray-2 h-18 animate-pulse rounded-xl" />
    <span className="bg-gray-2 h-18 animate-pulse rounded-xl" />
  </div>
);

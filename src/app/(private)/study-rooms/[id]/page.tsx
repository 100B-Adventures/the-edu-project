import { redirect } from 'next/navigation';

/**
 * 방 주소만 열면 교무실 강의 탭으로 간다. 이 주소에는 화면이 없어 404 가 났다(UF-56 걷기).
 * 강의 탭(`/note`)이 방의 첫 탭이라 같은 곳으로 보낸다.
 */
export default async function StudyRoomIndexPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/study-rooms/${encodeURIComponent(id)}/note`);
}

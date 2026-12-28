/**
 * 화면 서버를 거쳐 온 요청의 접속 주소를 뒤쪽 서버에 전달한다. 화면 서버에서만 쓴다.
 *
 * 주소는 앞단(Cloudflare)이 덮어쓰는 CF-Connecting-IP 만 쓴다. 뒤쪽 서버는 공유 비밀이 맞을 때만 이 주소를 믿는다
 * (mvp-back WebClientAddressFilter). 비밀 이름에 NEXT_PUBLIC_ 을 붙이지 않는다(브라우저 번들에 실린다).
 * 뒤쪽 서버를 부르는 헤더는 여기 결과를 더해 새로 만든다. 브라우저가 보낸 헤더를 통째로 넘기지 않는다.
 */
const ADDRESS_HEADER = 'X-Dedu-Client-Address';
const SECRET_HEADER = 'X-Dedu-Client-Address-Secret';

export function clientAddressHeaders(
  incoming: { get(name: string): string | null } | null | undefined
): Record<string, string> {
  const secret = process.env.WEB_CLIENT_ADDRESS_SECRET?.trim();
  const address = incoming?.get('CF-Connecting-IP')?.trim();
  if (!secret || !address || !/^[0-9a-fA-F:.]{2,45}$/.test(address)) return {};
  return { [ADDRESS_HEADER]: address, [SECRET_HEADER]: secret };
}

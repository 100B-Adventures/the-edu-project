/*
 * 내부 표식 링크 (2026-12-04, 규격 = 하네스 growth-measurement §4).
 * 회장·팀 휴대폰은 IP 가 계속 바뀌어 GA4 IP 규칙으로 못 거른다. 주소에 ?internal=1 로 한 번 열면
 * 그 브라우저에 localStorage·1st-party 쿠키 sj_internal=1(1년)을 저장하고, 이후 GA4 이벤트에
 * traffic_type:'internal' 을, Clarity 에 internal=1 태그를 싣는다. ?internal=0 은 표식을 지운다.
 * 운영 호스트 판정·토큰 주소 차단은 이 모듈이 건드리지 않는다(호출하는 쪽 스크립트가 먼저 거른다).
 *
 * 인라인 스크립트용 문자열이다. 실행하면 전역 var __sjInternal(boolean)이 생긴다. 멱등이라 여러 번 실행해도 된다.
 */
export const INTERNAL_MARKER_KEY = 'sj_internal';

export const internalMarkerScript = () =>
  `var __sjInternal=(function(){try{var K=${JSON.stringify(INTERNAL_MARKER_KEY)},q=new URLSearchParams(location.search).get('internal'),on=false;` +
  "if(q==='1'){try{localStorage.setItem(K,'1')}catch(e){}try{document.cookie=K+'=1; Max-Age=31536000; Path=/; SameSite=Lax'}catch(e){}return true}" +
  "if(q==='0'){try{localStorage.removeItem(K)}catch(e){}try{document.cookie=K+'=; Max-Age=0; Path=/; SameSite=Lax'}catch(e){}return false}" +
  "try{on=localStorage.getItem(K)==='1'}catch(e){}" +
  "if(!on){try{on=document.cookie.split('; ').indexOf(K+'=1')>=0}catch(e){}}" +
  'return on}catch(e){return false}})();';

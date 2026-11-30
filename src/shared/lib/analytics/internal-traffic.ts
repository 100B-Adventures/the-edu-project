/**
 * 내부 방문 제외 표식(회장 지시 11-30, 요청 주체 그로스 리드).
 *
 * 우리 팀이 사이트를 열 때 GA4 지표가 오염되지 않게, 내부 방문자는 모든 GA4 이벤트에
 * traffic_type=internal 을 붙인다(GA4 관리 화면의 내부 트래픽 필터가 이 값으로 거른다).
 *
 * - ?internal=1 로 들어오면 localStorage 와 쿠키에 sj_internal=1 을 1년 저장한다.
 * - ?internal=0 이면 둘 다 지운다.
 * - 저장값만 있어도 표식을 유지한다(쿼리 없는 다음 방문·다른 페이지).
 * - 표식이 서면 gtag('set', {traffic_type:'internal'}) 를 dataLayer 에 넣는다. 이 설정은 페이지
 *   생명 동안 유지되므로 클라이언트 라우팅 뒤 page_view 에도 붙는다. Clarity 가 로드돼 있으면
 *   clarity('set','internal','1') 도 부른다.
 *
 * D-096: 새 스크립트·새 픽셀을 추가하지 않는다. 이 스크립트는 GA4 를 켜지 않는다. GTM 이 꺼진
 * 환경(학생 경로 제외 설정 포함)에서는 dataLayer 에 값이 쌓일 뿐 아무 요청도 나가지 않는다.
 * 화면 스크립트보다 먼저 도는 인라인 스크립트로 두어 GTM 로드 전에 표식이 들어가게 한다.
 */
export const INTERNAL_TRAFFIC_KEY = 'sj_internal';
export const INTERNAL_TRAFFIC_MAX_AGE_SECONDS = 31_536_000;

export const INTERNAL_TRAFFIC_SCRIPT = `(function(){var K=${JSON.stringify(
  INTERNAL_TRAFFIC_KEY
)},M=${INTERNAL_TRAFFIC_MAX_AGE_SECONDS},w=window,q=null;try{q=new URLSearchParams(w.location.search).get('internal')}catch(_){}if(q==='0'){try{w.localStorage.removeItem(K)}catch(_){}try{document.cookie=K+'=; Max-Age=0; Path=/; SameSite=Lax'}catch(_){}return}if(q==='1'){try{w.localStorage.setItem(K,'1')}catch(_){}try{document.cookie=K+'=1; Max-Age='+M+'; Path=/; SameSite=Lax'+(w.location.protocol==='https:'?'; Secure':'')}catch(_){}}var on=q==='1';if(!on){try{on=w.localStorage.getItem(K)==='1'}catch(_){}}if(!on){try{on=new RegExp('(?:^|;\\\\s*)'+K+'=1(?:;|$)').test(document.cookie)}catch(_){}}if(!on)return;w.dataLayer=w.dataLayer||[];(function(){w.dataLayer.push(arguments)})('set',{traffic_type:'internal'});var c=function(){if(typeof w.clarity==='function'){try{w.clarity('set','internal','1')}catch(_){}return true}return false};if(!c())w.addEventListener('load',c)})();`;

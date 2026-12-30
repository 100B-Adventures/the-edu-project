import 'axios';

declare module 'axios' {
  export interface AxiosRequestConfig {
    suppressGlobalErrorToast?: boolean;
    /** 호출한 화면이 실패 안내를 직접 띄운다. 공통 네트워크·5xx 안내를 띄우지 않는다. */
    ownNotice?: boolean;
  }

  export interface InternalAxiosRequestConfig {
    suppressGlobalErrorToast?: boolean;
    /** 호출한 화면이 실패 안내를 직접 띄운다. 공통 네트워크·5xx 안내를 띄우지 않는다. */
    ownNotice?: boolean;
  }
}

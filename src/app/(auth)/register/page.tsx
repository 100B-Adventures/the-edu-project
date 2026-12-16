import { OdokgongRegisterHead } from '@/features/auth/components/odokgong-register-head';
import { RegisterFunnel } from '@/features/auth/components/register-funnel';
import { PageViewTracker } from '@/shared/components/analytics';
import AuthBanner from '@/shared/components/auth/banner';
import { isMvpHShellEnabled } from '@/shared/lib/mvp-h-slice';

export default function RegisterPage() {
  const shell = isMvpHShellEnabled();
  return (
    <>
      {shell ? <OdokgongRegisterHead /> : <AuthBanner />}
      <main className="mx-auto w-full max-w-dialog-wide px-4 pb-[180px]">
        <PageViewTracker pageName="auth_signup" />
        <RegisterFunnel />
      </main>
    </>
  );
}

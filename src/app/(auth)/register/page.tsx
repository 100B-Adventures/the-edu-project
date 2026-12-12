import { RegisterFunnel } from '@/features/auth/components/register-funnel';
import { PageViewTracker } from '@/shared/components/analytics';
import AuthBanner from '@/shared/components/auth/banner';

export default function RegisterPage() {
  return (
    <>
      <AuthBanner />
      <main className="mx-auto w-full max-w-dialog-wide px-4 pb-[180px]">
        <PageViewTracker pageName="auth_signup" />
        <RegisterFunnel />
      </main>
    </>
  );
}

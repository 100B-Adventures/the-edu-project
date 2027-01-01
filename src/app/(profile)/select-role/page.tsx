import { SocialSelectRole } from '@/features/auth/components/social-select-role';

export default function SelectRolePage() {
  return (
    <div className="min-h-screen bg-white">
      <main className="mx-auto w-full max-w-md px-5 pb-[180px]">
        <SocialSelectRole />
      </main>
    </div>
  );
}

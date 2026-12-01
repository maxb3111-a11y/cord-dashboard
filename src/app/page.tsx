import { isAuthenticated, isAuthEnabled } from "@/lib/auth";
import { DashboardShell } from "@/components/DashboardShell";
import { PasscodeClientWrapper } from "@/components/PasscodeClientWrapper";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [authenticated, authRequired] = await Promise.all([
    isAuthenticated(),
    Promise.resolve(isAuthEnabled()),
  ]);

  if (!authenticated) {
    return <PasscodeClientWrapper />;
  }

  return <DashboardShell authRequired={authRequired} />;
}

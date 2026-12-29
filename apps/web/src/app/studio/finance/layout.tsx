import { StudioGate } from "@/components/studio/studio-gate";
import { StudioShell } from "@/components/studio/studio-shell";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getStudioUser } from "@/lib/auth";
import { getFinanceViewer } from "@/lib/finance-access";

export default async function FinanceStudioLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const viewer = await getStudioUser();
  if (!viewer) return <StudioGate><></></StudioGate>;
  if (!(await getFinanceViewer())) {
    return (
      <StudioShell viewer={viewer}>
        <Card>
          <CardHeader>
            <CardTitle>Finance is restricted</CardTitle>
            <CardDescription>
              Your account can’t see financial records. Ask an administrator if you
              need access.
            </CardDescription>
          </CardHeader>
        </Card>
      </StudioShell>
    );
  }
  return <StudioShell viewer={viewer}>{children}</StudioShell>;
}

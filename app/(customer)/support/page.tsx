import { PageHeading } from "@/components/page-heading";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SupportForm } from "@/components/support-form";

export default function SupportPage() {
  return (
    <div className="page-shell">
      <PageHeading
        title="Support"
        description="Submit a request and our team will respond as soon as possible."
      />
      <Card>
        <CardHeader>
          <CardTitle>New support request</CardTitle>
          <CardDescription>You&apos;ll receive an email confirmation once your request is submitted.</CardDescription>
        </CardHeader>
        <CardContent>
          <SupportForm />
        </CardContent>
      </Card>
    </div>
  );
}

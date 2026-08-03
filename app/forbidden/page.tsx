import Link from "next/link";
import { ShieldX } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function ForbiddenPage() {
  return <main className="brand-state-surface flex items-center justify-center p-4"><Card className="w-full max-w-lg"><CardHeader><ShieldX className="h-7 w-7 text-red-400" /><CardTitle>Access denied</CardTitle><CardDescription>Your account does not have permission to open this area.</CardDescription></CardHeader><CardContent><Button asChild><Link href="/business-ai-profile">Return to your workspace</Link></Button></CardContent></Card></main>;
}

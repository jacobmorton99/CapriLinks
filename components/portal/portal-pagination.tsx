import Link from "next/link";

import { Button } from "@/components/ui/button";

export function PortalPagination({ nextHref }: { nextHref: string | null }) {
  if (!nextHref) return null;
  return (
    <div className="flex justify-end border-t pt-4">
      <Button asChild variant="outline"><Link href={nextHref}>Load next page</Link></Button>
    </div>
  );
}

import { BellRing } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { pushPublicKey } from "@/lib/push";
import { PushToggle } from "./push-toggle";

/** "Phone notifications" card. Hidden until push keys are configured. */
export function PushCard({ description }: { description: string }) {
  const key = pushPublicKey();
  if (!key) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BellRing className="text-primary size-5" /> Phone notifications
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <PushToggle publicKey={key} />
      </CardContent>
    </Card>
  );
}

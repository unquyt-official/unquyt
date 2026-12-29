import { Avatar } from "@/components/avatar";
import { PhotoUpload } from "@/app/account/photo-upload";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { MemberForm } from "@/app/owner/members/member-form";
import { TrainerForm } from "@/app/owner/trainers/trainer-form";
import { requireProfile } from "@/lib/auth";
import { PaymentsCard } from "@/app/member/payments/payments-card";
import { saveMyProfile } from "./actions";
import { FreezeCard } from "./freeze-card";
import { PushCard } from "@/components/push/push-card";
import { PasswordForm } from "./password-form";

/** "My profile" for members and trainers. */
export async function AccountPage() {
  const me = await requireProfile(["MEMBER", "TRAINER"]);
  return (
    <div className="stagger grid gap-6">
      <PageHeader
        title="My profile"
        description={
          me.role === "TRAINER"
            ? "Keep your details up to date. Your gym and clients use them to reach you."
            : "Keep your details up to date. Your trainer uses them to plan your goals."
        }
      />
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_380px]">
        <Card>
          <CardHeader>
            <CardTitle>Your details</CardTitle>
            <CardDescription>Your email is also your login.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="mb-5">
              <PhotoUpload
                hasPhoto={Boolean(me.photoUpdatedAt)}
                preview={
                  <Avatar
                    name={me.fullName}
                    photo={me}
                    className="size-16 text-lg"
                  />
                }
              />
            </div>
            {me.role === "MEMBER" ? (
              <MemberForm member={me} action={saveMyProfile} />
            ) : (
              <TrainerForm trainer={me} action={saveMyProfile} />
            )}
          </CardContent>
        </Card>
        <div className="grid gap-6">
          {me.role === "MEMBER" && me.gym && (
            <PaymentsCard memberId={me.id} gym={me.gym} />
          )}
          {me.role === "MEMBER" && <FreezeCard memberId={me.id} />}
          <PushCard
            description={
              me.role === "TRAINER"
                ? "Get new clients, ratings and messages on this phone."
                : "Get fee reminders, plan updates and streak wins on this phone."
            }
          />
          <Card>
            <CardHeader>
              <CardTitle>Change password</CardTitle>
              <CardDescription>
                Got a temporary password from your gym? Set your own here.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <PasswordForm />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

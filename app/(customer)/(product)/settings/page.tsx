import { Building2, Lock, MapPin, UserPlus, UsersRound } from "lucide-react";

import { OrgSettingsForm, LocationSettingsForm } from "@/components/settings-forms";
import { InviteTeamMemberForm, RevokeInvitationButton } from "@/components/team-management-forms";
import { CreateLocationForm } from "@/components/location-management-forms";
import { PortalPageHeader } from "@/components/portal-page-header";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { canChangeSettings, canManageOrganization } from "@/lib/auth/permissions";
import { titleCase, formatPortalDate } from "@/lib/portal/format";
import { getSettingsData } from "@/lib/portal/settings";

export default async function SettingsPage() {
  const data = await getSettingsData();
  const canEdit = canChangeSettings(data.workspace.role);
  const canManageLocations = canManageOrganization(data.workspace.role);

  return (
    <>
      <PortalPageHeader
        title="Settings"
        description={`Organization and location configuration for ${data.workspace.locationName}.`}
      />

      <div className="page-shell-body">
        <section className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-primary" aria-hidden />
                Organization
              </CardTitle>
              <CardDescription>
                {data.subscription
                  ? `${titleCase(data.subscription.plan_code)} — ${titleCase(data.subscription.status)}`
                  : "Subscription details restricted or unavailable"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {canEdit ? (
                <OrgSettingsForm org={data.organization} />
              ) : (
                <div className="space-y-2">
                  <p className="text-sm font-medium">{data.organization.name}</p>
                  {data.organization.legal_name && (
                    <p className="text-sm text-muted-foreground">{data.organization.legal_name}</p>
                  )}
                  <p className="text-sm text-muted-foreground">
                    {data.organization.website_url ?? "No website recorded"}
                  </p>
                  <p className="mt-3 text-xs text-muted-foreground">Owner or admin role required to edit.</p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-primary" aria-hidden />
                Location
              </CardTitle>
              <CardDescription>
                {data.location.city
                  ? `${data.location.city}${data.location.region ? `, ${data.location.region}` : ""}`
                  : "Address not set"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {canEdit ? (
                <LocationSettingsForm location={data.location} />
              ) : (
                <div className="space-y-2">
                  <p className="text-sm font-medium">{data.location.name}</p>
                  {data.location.phone && <p className="text-sm text-muted-foreground">{data.location.phone}</p>}
                  {data.location.address_line_1 && (
                    <p className="text-sm text-muted-foreground">{data.location.address_line_1}</p>
                  )}
                  <p className="text-sm text-muted-foreground">Timezone: {data.location.timezone}</p>
                  <p className="mt-3 text-xs text-muted-foreground">Owner or admin role required to edit.</p>
                </div>
              )}
            </CardContent>
          </Card>
        </section>

        <section className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UsersRound className="h-4 w-4 text-primary" aria-hidden />
                Team Access
              </CardTitle>
              <CardDescription>Organization membership and location scope.</CardDescription>
            </CardHeader>
            <CardContent>
              <Badge variant="secondary">
                {data.members.filter((member) => member.status === "active").length} active users
              </Badge>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-primary" aria-hidden />
                Access
              </CardTitle>
              <CardDescription>Current workspace permissions are enforced by database RLS.</CardDescription>
            </CardHeader>
            <CardContent>
              <StatusBadge value={titleCase(data.workspace.role)} />
            </CardContent>
          </Card>
        </section>

        <Card>
          <CardHeader>
            <CardTitle>Accessible Locations</CardTitle>
            <CardDescription>Only locations available to the current user are shown.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.locations.map((location) => (
              <div
                key={location.locationId}
                className="grid gap-3 rounded-xl border border-slate-200 bg-white/60 p-3 md:grid-cols-[1fr_180px_auto] md:items-center"
              >
                <div>
                  <p className="text-sm font-medium">{location.locationName}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{location.organizationName}</p>
                </div>
                <p className="text-sm text-muted-foreground">{titleCase(location.role)}</p>
                <Badge variant={location.locationId === data.workspace.locationId ? "success" : "outline"}>
                  {location.locationId === data.workspace.locationId ? "Current" : "Available"}
                </Badge>
              </div>
            ))}

            {canManageLocations && (
              <div className="mt-4 border-t pt-4">
                <p className="mb-3 text-sm font-medium">Add another location</p>
                <CreateLocationForm />
                <p className="mt-3 text-xs text-muted-foreground">
                  Switch to the new location from the workspace selector to set up its Business AI Profile.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Users and Roles</CardTitle>
            <CardDescription>Invitation management requires the invite_users capability.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.members.map((member) => (
              <div
                key={member.user_id}
                className="grid gap-3 rounded-xl border border-slate-200 bg-white/60 p-3 md:grid-cols-[1fr_140px_140px] md:items-center"
              >
                <div>
                  <p className="text-sm font-medium">{member.full_name ?? member.email ?? "Team member"}</p>
                  {member.full_name && member.email && (
                    <p className="mt-1 text-xs text-muted-foreground">{member.email}</p>
                  )}
                  <p className="mt-1 text-xs text-muted-foreground">
                    {member.locationNames.join(", ") || "No location scope"}
                  </p>
                </div>
                <Badge variant="secondary">{titleCase(member.role)}</Badge>
                <Badge variant={member.status === "active" ? "success" : "outline"}>
                  {titleCase(member.status)}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        {data.canInvite && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-primary" aria-hidden />
                Invite Team Members
              </CardTitle>
              <CardDescription>Owners can invite admins, managers, and staff. Admins can invite managers and staff.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <InviteTeamMemberForm
                currentRole={data.workspace.role}
                locations={data.locations.map((location) => ({ id: location.locationId, name: location.locationName }))}
              />

              <div className="space-y-3">
                <p className="text-sm font-medium">Pending and recent invitations</p>
                {data.invitations.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No invitations have been sent yet.</p>
                ) : (
                  data.invitations.map((invitation) => (
                    <div
                      key={invitation.id}
                      className="grid gap-3 rounded-xl border border-slate-200 bg-white/60 p-3 md:grid-cols-[1fr_120px_140px_auto] md:items-center"
                    >
                      <div>
                        <p className="text-sm font-medium">{invitation.email}</p>
                        <p className="mt-1 text-xs text-muted-foreground">Expires {formatPortalDate(invitation.expires_at)}</p>
                      </div>
                      <Badge variant="secondary">{titleCase(invitation.role)}</Badge>
                      <Badge variant={invitation.status === "pending" ? "outline" : invitation.status === "accepted" ? "success" : "outline"}>
                        {titleCase(invitation.status)}
                      </Badge>
                      {invitation.status === "pending" ? (
                        <RevokeInvitationButton invitationId={invitation.id} />
                      ) : (
                        <span />
                      )}
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Activated Services</CardTitle>
            <CardDescription>Read-only service state for the selected location.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.services.length ? (
              data.services.map((service) => (
                <div
                  key={service.id}
                  className="grid gap-3 rounded-xl border border-slate-200 bg-white/60 p-3 md:grid-cols-[1fr_140px] md:items-center"
                >
                  <p className="text-sm font-medium">{titleCase(service.service_type)}</p>
                  <StatusBadge value={titleCase(service.status)} />
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">No services are provisioned for this location.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

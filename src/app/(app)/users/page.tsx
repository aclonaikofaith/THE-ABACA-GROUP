import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import {
  Badge,
  Callout,
  Card,
  EmptyState,
  PageHeader,
  Table,
  Td,
  Th,
} from "@/components/ui";
import { ConfirmButton, FormDialogButton, type Field } from "@/components/ui/form";
import { addUser, removeUser, resendInvite, updateUser } from "./actions";
import { formatTimestamp } from "@/lib/format";
import type { AppUserRow } from "@/lib/types";

export const metadata = { title: "Users" };

const ROLE_OPTIONS = [
  { value: "viewer", label: "Viewer — view, filter, export, edit events" },
  { value: "admin", label: "Administrator — plus uploads and master data" },
];

const addFields: Field[] = [
  {
    kind: "email",
    name: "email",
    label: "Email address",
    required: true,
    placeholder: "name@theabacagroup.com",
    help: "An invitation is emailed to this address. Only allowlisted emails can sign in.",
  },
  {
    kind: "text",
    name: "display_name",
    label: "Name",
    placeholder: "e.g. Maria Santos",
    width: "half",
  },
  {
    kind: "select",
    name: "role",
    label: "Role",
    required: true,
    options: ROLE_OPTIONS,
    placeholder: "— choose a role —",
    defaultValue: "viewer",
    width: "half",
  },
];

function editFields(user: AppUserRow): Field[] {
  return [
    {
      kind: "text",
      name: "display_name",
      label: "Name",
      defaultValue: user.display_name,
    },
    {
      kind: "select",
      name: "role",
      label: "Role",
      required: true,
      options: ROLE_OPTIONS,
      placeholder: "— choose a role —",
      defaultValue: user.role,
    },
    {
      kind: "checkbox",
      name: "active",
      label: "Active",
      help: "Untick to revoke access without deleting the record.",
      defaultChecked: user.active,
    },
  ];
}

export default async function UsersPage() {
  const me = await requireAdmin();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("app_users")
    .select("*")
    .order("role")
    .order("email");

  const users = (data ?? []) as AppUserRow[];

  return (
    <>
      <PageHeader
        title="Users"
        description="Who can sign in, and who can edit. Everyone signed in sees all data for all stores."
        actions={
          <FormDialogButton
            action={addUser}
            fields={addFields}
            title="Add user"
            description="They will be emailed an invitation to set a password."
            triggerLabel="Add user"
            submitLabel="Add and invite"
          />
        }
      />

      <div className="space-y-4">
        <Callout>
          <p>
            <strong className="text-ink">Viewers</strong> can view, filter and
            export everything, and can add or edit events and remarks.
          </p>
          <p>
            <strong className="text-ink">Administrators</strong> can also upload
            data, edit master data, costing and recipes, roll back uploads, and
            manage users.
          </p>
        </Callout>

        <Card>
          {error ? (
            <EmptyState title="Could not load users" description={error.message} />
          ) : users.length === 0 ? (
            <EmptyState
              title="No users on the access list"
              description="Add the first colleague above. They will receive an email invitation."
            />
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Email</Th>
                  <Th>Name</Th>
                  <Th>Role</Th>
                  <Th>Status</Th>
                  <Th>Added</Th>
                  <Th align="right">
                    <span className="sr-only">Actions</span>
                  </Th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => {
                  const isMe = user.email === me.email;
                  return (
                    <tr key={user.email} className="hover:bg-paper-sunken/60">
                      <Td className="font-medium">
                        {user.email}
                        {isMe ? (
                          <span className="ml-2 text-xs font-normal text-ink-faint">
                            you
                          </span>
                        ) : null}
                      </Td>
                      <Td className="text-ink-muted">{user.display_name ?? "—"}</Td>
                      <Td>
                        <Badge tone={user.role === "admin" ? "positive" : "neutral"}>
                          {user.role === "admin" ? "Administrator" : "Viewer"}
                        </Badge>
                      </Td>
                      <Td>
                        <Badge tone={user.active ? "positive" : "negative"}>
                          {user.active ? "Active" : "Revoked"}
                        </Badge>
                      </Td>
                      <Td className="text-ink-muted">
                        {formatTimestamp(user.created_at)}
                      </Td>
                      <Td align="right">
                        <div className="flex items-center justify-end gap-2">
                          <FormDialogButton
                            action={updateUser}
                            fields={editFields(user)}
                            hidden={{ email: user.email }}
                            title={`Edit ${user.email}`}
                            triggerLabel="Edit"
                            submitLabel="Save changes"
                            variant="secondary"
                            triggerClassName="px-2 py-1 text-xs"
                          />
                          <ConfirmButton
                            action={resendInvite}
                            hidden={{ email: user.email }}
                            label="Re-invite"
                            variant="secondary"
                            confirmMessage={`Email a fresh invitation to ${user.email}?`}
                          />
                          {isMe ? null : (
                            <ConfirmButton
                              action={removeUser}
                              hidden={{ email: user.email }}
                              label="Remove"
                              confirmMessage={`Remove ${user.email} from the access list? They will no longer be able to sign in.`}
                            />
                          )}
                        </div>
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          )}
        </Card>
      </div>
    </>
  );
}

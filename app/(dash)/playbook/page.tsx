import PlaybookClient from "@/components/playbook/PlaybookClient";
import type { Role } from "@/config/playbook";
import { ROLE_LABEL } from "@/config/playbook";
import { playbookCounts } from "@/lib/metrics";
import { COOKIE_NAME, COOKIE_PERSON, COOKIE_ROLE, type PlaybookTab } from "@/lib/playbook";
import { snapshot } from "@/lib/snapshot";
import { cookies } from "next/headers";

const ROLES = Object.keys(ROLE_LABEL) as Role[];
const TABS: PlaybookTab[] = ["today", "week", "month", "meetings", "new"];

export default async function PlaybookPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; role?: string }>;
}) {
  const sp = await searchParams;
  const jar = await cookies();
  const roleCookie = jar.get(COOKIE_ROLE)?.value as Role | undefined;
  const role = (ROLES.includes(sp.role as Role) ? sp.role : ROLES.includes(roleCookie as Role) ? roleCookie : "pm") as Role;
  const tab = (TABS.includes(sp.tab as PlaybookTab) ? sp.tab : "today") as PlaybookTab;
  const { m, ex } = await snapshot();
  const counts = playbookCounts(m, ex);
  const people = m.people.map((p) => ({ id: String(p.id), name: p.name, team: p.team }));
  const kvEnabled = Boolean(process.env.KV_REST_API_URL);

  return (
    <PlaybookClient
      people={people}
      counts={counts}
      initialRole={role}
      initialPerson={jar.get(COOKIE_PERSON)?.value || ""}
      initialName={jar.get(COOKIE_NAME)?.value || ""}
      initialTab={tab}
      kvEnabled={kvEnabled}
    />
  );
}

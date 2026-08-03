import { SuperadminOrgs } from "@/components/organizations/superadmin-orgs";
import { PlatformUserActions } from "@/components/organizations/platform-user-actions";
import {
  Page,
  PageHeader,
  PageSections,
  Section,
} from "@/components/design-system/layout";

export const metadata = { title: "Platform administration" };

/**
 * Platform staff console (§28).
 *
 * Organizations and user accounts are separate sections because they are separate decisions
 * with different blast radii — and the user actions are irreversible in a way the organization
 * lifecycle mostly is not.
 */
export default function SuperadminOrgsPage() {
  return (
    <Page density="admin" width="wide" className="py-8">
      <PageSections>
        <PageHeader
          title="Platform administration"
          description="Organization lifecycle and account actions. Everything here is audited."
        />

        <Section
          title="Organizations"
          description="Review applications, and activate, reject, suspend or close a workspace."
          headingLevel={2}
        >
          <SuperadminOrgs />
        </Section>

        <Section
          title="User accounts"
          description="Session revocation and §20.3 erasure for people who cannot action it themselves."
          headingLevel={2}
        >
          <PlatformUserActions />
        </Section>
      </PageSections>
    </Page>
  );
}

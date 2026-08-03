import type { Metadata } from "next";

export const metadata: Metadata = { title: "Terms of Service" };

export default function TermsPage() {
  return (
    <main className="prose prose-neutral dark:prose-invert mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1>Terms of Service</h1>
      <p>Last updated: {new Date().getFullYear()}</p>
      <p>
        By using the Innovation Management Platform (“Innovate”), you agree to
        use the service lawfully, respect other participants, and comply with
        organization-specific challenge rules.
      </p>
      <h2>Accounts</h2>
      <p>
        You are responsible for safeguarding your credentials and for activity
        under your account. Organizations may remove members who violate their
        policies.
      </p>
      <h2>Content</h2>
      <p>
        Submissions remain subject to the rights and licenses specified by each
        challenge. Do not upload content you do not have rights to share.
      </p>
      <h2>Availability</h2>
      <p>
        We strive for reliability but do not guarantee uninterrupted access.
        Consequential platform actions (deadline changes, results publish) are
        audited.
      </p>
    </main>
  );
}

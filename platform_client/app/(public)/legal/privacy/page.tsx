import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <main className="prose prose-neutral dark:prose-invert mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1>Privacy Policy</h1>
      <p>Last updated: {new Date().getFullYear()}</p>
      <p>
        We process account data (email, display name, profile fields),
        organization memberships, challenge participation, submissions, and
        support tickets to operate the platform.
      </p>
      <h2>Cookies</h2>
      <p>
        Authentication uses an HTTP-only session cookie. It is required for the
        portal and is not used for third-party advertising.
      </p>
      <h2>Sharing</h2>
      <p>
        Public challenges and organization profiles may be indexed. Private org
        data is visible only to members and authorized roles, enforced by the
        backend.
      </p>
      <h2>Contact</h2>
      <p>
        Use the in-app support form when signed in to request access or deletion
        assistance.
      </p>
    </main>
  );
}

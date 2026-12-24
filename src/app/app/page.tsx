import { requireUser } from "@/lib/auth";
import { Issue, listProjects } from "@/lib/projects";
import { Projects, Shell } from "../Workspace";
export const metadata = { title: "Projects • Relay", robots: { index: false } };
export default async function Page() {
  const user = await requireUser();
  const workspace = await listProjects(user.id).catch((error) => {
    if (error instanceof Issue && error.status === 404) return null;
    throw error;
  });
  if (!workspace)
    return (
      <Shell signedIn>
        <h1>This account has no team.</h1>
        <p className="muted">
          Sign out and choose one of the demo accounts listed in the README.
        </p>
      </Shell>
    );
  return <Projects {...workspace} />;
}

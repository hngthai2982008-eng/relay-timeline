"use client";
import Link, { useLinkStatus } from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { RelayLogoMark } from "./relay/components/RelayIcons";
import { Theme } from "./Theme";
import type { Member, Project } from "@/lib/calendar";

export function Shell({
  member,
  signedIn = !!member,
  children,
}: {
  member?: Member;
  signedIn?: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  return (
    <div className="workspace">
      <header className="workHeader">
        <div className="line wrap">
          <Link className="wordmark" href="/">
            <RelayLogoMark /> Relay
          </Link>
          {member && (
            <span className="identity">
              {member.name} <b>{member.role}</b>
            </span>
          )}
          <Theme />
          {signedIn && (
            <button
              className="flat"
              onClick={async () => {
                const res = await post("/api/auth/sign-out", {});
                if (!res.ok) return setError("Could not sign out. Try again.");
                router.replace("/sign-in");
                router.refresh();
              }}
            >
              Sign out
            </button>
          )}
        </div>
      </header>
      <main className="wrap">
        {error && <p role="alert">{error}</p>}
        {children}
      </main>
      <footer className="wrap">
        Relay · Fictional concept built with AI assistance.
      </footer>
    </div>
  );
}

export async function post(path: string, data: unknown, method = "POST") {
  try {
    return await fetch(path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
  } catch {
    return Response.json(
      { error: "Network unavailable. Check your connection and try again." },
      { status: 503 },
    );
  }
}

export function SignIn() {
  const router = useRouter();
  const [email, setEmail] = useState("editor@relay.example");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get("password");
    setBusy(true);
    const response = await post("/api/auth/sign-in/email", { email, password });
    if (response.ok) {
      router.replace("/app");
      router.refresh();
      return;
    }
    setBusy(false);
    setError(
      response.status === 401
        ? "Check the demo email and password."
        : response.status === 429
          ? "Please wait ten seconds before signing in again."
          : "Sign-in unavailable. Please try again.",
    );
  }
  return (
    <Shell>
      <div className="sign">
        <div>
          <p className="kicker">Local demo</p>
          <h1>Sign in to Relay</h1>
          <p className="muted">
            Pick a fictional account to try a team role. Projects stay on this
            computer.
          </p>
          <form onSubmit={signIn} className="stack">
            <label>
              Email
              <input
                required
                autoComplete="username"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label>
              Password
              <input
                required
                name="password"
                type="password"
                autoComplete="current-password"
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button disabled={busy} className="action">
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </form>
        </div>
        <section className="sheet">
          <h2>Demo accounts</h2>
          <p>
            Shared demo password <code>RelayDemo!26</code>
          </p>
          {["editor", "owner", "viewer", "north"].map((id) => (
            <button
              key={id}
              className="demoAccount"
              aria-pressed={email === id + "@relay.example"}
              onClick={() => setEmail(id + "@relay.example")}
            >
              <span>
                {id === "north"
                  ? "North Works · owner"
                  : "Atlas Studio · " + id}
              </span>
              <strong>{id}@relay.example</strong>
            </button>
          ))}
        </section>
      </div>
    </Shell>
  );
}

function Opening() {
  const { pending } = useLinkStatus();
  return pending ? (
    <span role="status">Opening…</span>
  ) : (
    <span aria-hidden>↗</span>
  );
}

// Keep the form identity through errors and count submissions before sending.
export function useCreationAttempts() {
  const form = useRef<{ requestKey: string; attempt: number } | null>(null);
  return {
    next() {
      const current = (form.current ??= {
        requestKey: crypto.randomUUID(),
        attempt: 0,
      });
      current.attempt++;
      return { ...current };
    },
    reset() {
      form.current = null;
    },
  };
}

export function Projects({
  member,
  projects,
}: {
  member: Member;
  projects: (Project & { count: number })[];
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const attempts = useCreationAttempts();
  const viewer = member.role === "viewer";
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    const response = await post("/api/projects", {
      ...attempts.next(),
      name: new FormData(event.currentTarget).get("name"),
    });
    const result = await response.json().catch(() => ({}));
    if (response.ok && result?.id) {
      attempts.reset();
      return router.push("/app/projects/" + result.id);
    }
    setError(result?.error || "Could not save this project.");
    setBusy(false);
  }
  return (
    <Shell member={member}>
      <p className="kicker">{member.name}</p>
      <h1>Projects</h1>
      {viewer ? (
        <p>View only. An editor or owner can change this workspace.</p>
      ) : (
        <form onSubmit={create} className="line addProject">
          <label>
            Project name
            <input
              name="name"
              placeholder="Spring release"
              required
              maxLength={80}
            />
          </label>
          <button className="action" disabled={busy}>
            Create project
          </button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="projectList">
        {projects.length ? (
          projects.map((p) => (
            <Link
              className="line project"
              key={p.id}
              prefetch={false}
              href={"/app/projects/" + p.id}
            >
              <span className="square" />
              <strong>{p.name}</strong>
              <span>
                {p.count} {p.count === 1 ? "task" : "tasks"}
              </span>
              <Opening />
            </Link>
          ))
        ) : (
          <p className="sheet">
            No projects yet.{" "}
            {viewer
              ? "Your team’s projects will appear here."
              : "Name your first project to start a timeline."}
          </p>
        )}
      </div>
    </Shell>
  );
}

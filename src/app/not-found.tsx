import Link from "next/link";
export default function Missing() {
  return (
    <main className="workspace wrap">
      <h1>Not found</h1>
      <Link className="entryLink" href="/app">
        Back to projects
      </Link>
    </main>
  );
}

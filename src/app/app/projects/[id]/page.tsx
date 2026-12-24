import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { Issue, readProject } from "@/lib/projects";
import { Board } from "./Board";

export const metadata = {
  title: "Project timeline • Relay",
  robots: { index: false },
};
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [user, { id }] = await Promise.all([requireUser(), params]);
  const project = await readProject(user.id, id).catch((error) => {
    if (error instanceof Issue && error.status === 404) notFound();
    throw error;
  });
  return <Board {...project} />;
}

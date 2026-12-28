import { readDb, readSettings, toPublicSettings } from "@/lib/storage";
import HomeClient from "@/components/HomeClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [db, settings] = await Promise.all([readDb(), readSettings()]);
  const sortedProjects = [...db.projects].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
  return (
    <HomeClient
      initialProjects={sortedProjects}
      initialSettings={toPublicSettings(settings)}
    />
  );
}

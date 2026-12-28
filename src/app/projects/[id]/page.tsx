import { notFound } from "next/navigation";
import { getProject, readSettings, toPublicSettings } from "@/lib/storage";
import StudioClient from "@/components/StudioClient";

export const dynamic = "force-dynamic";

export default async function ProjectStudioPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [project, settings] = await Promise.all([getProject(id), readSettings()]);

  if (!project) {
    notFound();
  }

  return (
    <StudioClient
      initialProject={project}
      initialSettings={toPublicSettings(settings)}
    />
  );
}

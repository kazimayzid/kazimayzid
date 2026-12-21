import { notFound } from "next/navigation";
import ProjectEditorDialog from "@/components/admin/projects/ProjectEditorDialog";
import ProjectForm from "@/components/admin/projects/ProjectForm";
import ProjectList from "@/components/admin/projects/ProjectList";
import { getAdminProject } from "@/server/project-data";

export const dynamic = "force-dynamic";

export default async function EditProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const project = await getAdminProject(id);
  if (!project) notFound();
  return <main className="mx-auto w-full max-w-6xl pt-7">
    <ProjectList />
    <ProjectEditorDialog title="EDIT PROJECT" description="Update details, images, visibility, and display order.">
      <ProjectForm project={project} />
    </ProjectEditorDialog>
  </main>;
}

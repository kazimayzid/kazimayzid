import ProjectEditorDialog from "@/components/admin/projects/ProjectEditorDialog";
import ProjectForm from "@/components/admin/projects/ProjectForm";
import ProjectList from "@/components/admin/projects/ProjectList";

export const dynamic = "force-dynamic";

export default async function NewProjectPage() {
  return <main className="mx-auto w-full max-w-6xl pt-7">
    <ProjectList />
    <ProjectEditorDialog title="NEW PROJECT" description="New projects start as drafts unless you choose to publish them.">
      <ProjectForm project={null} />
    </ProjectEditorDialog>
  </main>;
}

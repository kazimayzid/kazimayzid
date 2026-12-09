import { ProjectMutationError } from "@/server/project-management";

export function projectErrorResponse(error: unknown) {
  if (error instanceof ProjectMutationError) {
    return Response.json({ error: error.message }, { status: error.status, headers: { "Cache-Control": "no-store" } });
  }
  if (typeof error === "object" && error !== null && "code" in error) {
    if (error.code === "P2002") {
      return Response.json({ error: "That slug is already in use. Choose a different slug." }, { status: 409, headers: { "Cache-Control": "no-store" } });
    }
    if (error.code === "P2003") {
      return Response.json({ error: "One or more selected images are unavailable." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    }
  }
  console.error("Project request could not be completed.");
  return Response.json({ error: "Project request could not be completed. Please try again." }, { status: 500, headers: { "Cache-Control": "no-store" } });
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ProjectMutationError("Enter valid project data.", 400);
  }
}

import { ServiceMutationError } from "@/server/service-management";

export function serviceErrorResponse(error: unknown) {
  if (error instanceof ServiceMutationError) {
    return Response.json({ error: error.message }, { status: error.status, headers: { "Cache-Control": "no-store" } });
  }
  if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
    return Response.json({ error: "That service slug is already in use. Choose a different slug." }, { status: 409, headers: { "Cache-Control": "no-store" } });
  }
  console.error("Service request could not be completed.");
  return Response.json({ error: "Service request could not be completed. Please try again." }, { status: 500, headers: { "Cache-Control": "no-store" } });
}

export async function readServiceJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ServiceMutationError("Enter valid service data.", 400);
  }
}

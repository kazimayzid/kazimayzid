import { auth } from "@/lib/auth/server";
import { rejectPublicSignup } from "@/server/auth-routes";

const handlers = auth.handler();

async function handle(request: Request, context: { params: Promise<{ path: string[] }> }, method: keyof typeof handlers) {
  const rejected = await rejectPublicSignup(request);
  if (rejected) return rejected;
  return handlers[method](request, context);
}

export const GET = (request: Request, context: { params: Promise<{ path: string[] }> }) => handle(request, context, "GET");
export const POST = (request: Request, context: { params: Promise<{ path: string[] }> }) => handle(request, context, "POST");
export const PUT = (request: Request, context: { params: Promise<{ path: string[] }> }) => handle(request, context, "PUT");
export const PATCH = (request: Request, context: { params: Promise<{ path: string[] }> }) => handle(request, context, "PATCH");
export const DELETE = (request: Request, context: { params: Promise<{ path: string[] }> }) => handle(request, context, "DELETE");

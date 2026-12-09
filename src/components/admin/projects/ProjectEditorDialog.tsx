"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { AdminDialog } from "@/components/admin/ui/AdminDialog";

type Props = {
  title: string;
  description: string;
  children: ReactNode;
};

export default function ProjectEditorDialog({ title, description, children }: Props) {
  const router = useRouter();
  return <AdminDialog
    open
    title={title}
    description={description}
    closeLabel="Close project editor"
    className="w-full max-w-6xl"
    onOpenChange={(open) => {
      if (!open) router.push("/admin/projects");
    }}
  >
    {children}
  </AdminDialog>;
}

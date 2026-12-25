"use client";

import Image from "next/image";
import { useState } from "react";
import portrait from "@/assets/mayzidpic.jpg";

export default function ProfilePhoto({ name, custom }: { name: string; custom: boolean }) {
  const [failed, setFailed] = useState(false);
  const uploaded = custom && !failed;
  return <Image src={uploaded ? "/api/about/photo" : portrait}
    alt={`Portrait of ${name}`} fill sizes="(max-width: 700px) 160px, 280px"
    unoptimized={uploaded} onError={uploaded ? () => setFailed(true) : undefined}
    className="object-cover object-[center_25%]" />;
}

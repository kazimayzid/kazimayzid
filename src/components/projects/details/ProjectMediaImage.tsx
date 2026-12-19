import Image from "next/image";
import type { ProjectDetailImage } from "@/lib/projects/types";

type Props = {
  image: ProjectDetailImage;
  title: string;
  className: string;
  sizes?: string;
  preload?: boolean;
};

export default function ProjectMediaImage({ image, title, className, sizes = "(max-width: 767px) 100vw, 80vw", preload = false }: Props) {
  if (image.optimized) {
    return <Image src={image.src} alt={image.alt || title} fill sizes={sizes} preload={preload} className={className} />;
  }
  // CMS-managed external hosts cannot be enumerated in the Next Image config without changing media policy.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={image.src} alt={image.alt || title} loading={preload ? "eager" : "lazy"} fetchPriority={preload ? "high" : "auto"} decoding="async" className={className} />;
}

"use client";

import { useRef, useState } from "react";
import type { Service } from "@/types/service";
import ServiceGrid from "./ServiceGrid";
import ServiceDialog from "./ServiceDialog";
import SupportingStrip from "./SupportingStrip";
import styles from "./ServicesSection.module.css";

export default function ServicesInteractive({ services }: { services: readonly Service[] }) {
  const [selected, setSelected] = useState<Service | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const coreServices = services.filter((service) => service.visible && service.tier === "core");
  const supportingServices = services.filter((service) => service.visible && service.tier === "supporting");

  function close(options: { restoreFocus?: boolean } = {}) {
    setSelected(null);
    if (options.restoreFocus !== false) requestAnimationFrame(() => triggerRef.current?.focus());
  }

  return <>
    {coreServices.length > 0
      ? <ServiceGrid services={coreServices} onExplore={(next, trigger) => { triggerRef.current = trigger; setSelected(next); }} />
      : services.length === 0 && <p className={styles.emptyState} role="status">No services are published yet.</p>}
    <SupportingStrip services={supportingServices} />
    {selected && <ServiceDialog service={selected} onClose={close} />}
  </>;
}

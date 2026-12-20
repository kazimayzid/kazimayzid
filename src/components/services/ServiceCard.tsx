import type { Service } from "@/types/service";
import { getServiceIcon } from "./icons";

export default function ServiceCard({ service, onExplore }: { service: Service; onExplore: (service: Service, trigger: HTMLButtonElement) => void }) {
  const Icon = getServiceIcon(service.icon);
  return <article className="glass-card service-card">
    <div className="service-icon" aria-hidden="true"><Icon size={27} strokeWidth={1.6} /></div>
    <h3 className="service-title">{service.title}</h3>
    {service.summary && <p className="service-description">{service.summary}</p>}
    <button
      type="button"
      className="glass-button glass-button-secondary service-explore"
      aria-label={`Explore ${service.title}`}
      onClick={(event) => onExplore(service, event.currentTarget)}
    >Explore service</button>
  </article>;
}

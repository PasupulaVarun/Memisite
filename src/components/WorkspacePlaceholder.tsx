interface WorkspacePlaceholderProps {
  eyebrow: string;
  title: string;
  description: string;
}

export function WorkspacePlaceholder({ eyebrow, title, description }: WorkspacePlaceholderProps) {
  return (
    <section className="workspace-placeholder" aria-labelledby="workspace-placeholder-title">
      <span className="workspace-placeholder__eyebrow">{eyebrow}</span>
      <h2 id="workspace-placeholder-title">{title}</h2>
      <p>{description}</p>
      <span className="workspace-placeholder__status">Planned for a later milestone</span>
    </section>
  );
}

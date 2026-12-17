import { useEffect, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
/** Friendly dead-end: says what happened and where to go next. */
export function Empty({
  icon: Icon,
  title,
  children,
  action,
}: {
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="emptyState">
      <span>
        <Icon size={28} />
      </span>
      <h1>{title}</h1>
      {children && <p>{children}</p>}
      {action && <div className="row">{action}</div>}
    </div>
  );
}
export function useTitle(title?: string) {
  useEffect(() => {
    if (title) document.title = title + " | Saffron Courtyard";
  }, [title]);
}

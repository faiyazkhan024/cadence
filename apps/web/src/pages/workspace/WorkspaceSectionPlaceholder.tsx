export interface WorkspaceSectionPlaceholderProps {
  title: string;
  description: string;
}

export function WorkspaceSectionPlaceholder({
  title,
  description,
}: WorkspaceSectionPlaceholderProps) {
  return (
    <section className="mx-auto mt-6 max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <h1 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100">
        {title}
      </h1>
      <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">{description}</p>
    </section>
  );
}

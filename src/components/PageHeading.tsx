import type { ReactNode } from 'react';

interface Props {
  eyebrow?: string;
  title: string;
  action?: ReactNode;
}

export default function PageHeading({ eyebrow, title, action }: Props) {
  return (
    <div className="flex items-end justify-between gap-4 pb-3 border-b-2 border-gray-200">
      <div className="min-w-0">
        {eyebrow && (
          <div className="text-[11px] tracking-[0.1em] uppercase text-primary-700">{eyebrow}</div>
        )}
        <h1 className="text-3xl font-extrabold tracking-tight text-gray-900">{title}</h1>
      </div>
      {action}
    </div>
  );
}

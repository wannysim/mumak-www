import { studyNotes } from '@/lib/study-notes';

export function StudyNotes() {
  return studyNotes.map(note => (
    <details key={note.id} className="mb-5 rounded-2xl border bg-card p-5">
      <summary className="cursor-pointer text-sm font-semibold">요약노트 · {note.title}</summary>
      <p className="mt-4 border-l-2 border-primary pl-4 text-sm leading-6 font-semibold">{note.summary}</p>
      {note.sections.map(section => (
        <section key={section.title} aria-label={section.title} className="mt-6">
          <h2 className="text-sm font-bold text-primary">{section.title}</h2>
          {section.text && <p className="mt-2 text-sm leading-6">{section.text}</p>}
          {section.code && (
            <pre className="mt-3 rounded-xl bg-(--panel) p-4 font-mono text-xs leading-6 break-words whitespace-pre-wrap text-(color:--panel-foreground)">
              <code>{section.code}</code>
            </pre>
          )}
          {section.rows && (
            <dl className="mt-2 divide-y text-sm leading-6">
              {section.rows.map(([key, value]) => (
                <div key={key} className="grid gap-x-5 py-2 sm:grid-cols-[2fr_3fr]">
                  <dt className="font-semibold">{key}</dt>
                  <dd className="text-muted-foreground">{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </section>
      ))}
    </details>
  ));
}

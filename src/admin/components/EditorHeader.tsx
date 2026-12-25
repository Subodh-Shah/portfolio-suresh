interface EditorHeaderProps {
  id: string;
  title: string;
  description: string;
}

export function EditorHeader({ id, title, description }: EditorHeaderProps) {
  return (
    <div>
      <h2
        id={id}
        className="font-serif text-2xl font-bold lowercase tracking-tight"
      >
        {title}
      </h2>
      <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">
        {description}
      </p>
    </div>
  );
}

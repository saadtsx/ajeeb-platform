export function SearchHighlight({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  const index = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (index < 0) {
    return <span className="font-bold">{text}</span>;
  }
  return (
    <span>
      {text.slice(0, index)}
      <span className="font-medium text-ajeeb-muted">{text.slice(index, index + q.length)}</span>
      <span className="font-bold">{text.slice(index + q.length)}</span>
    </span>
  );
}

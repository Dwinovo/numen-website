export function OfficialBadge({ className }: { className?: string }) {
  return <span className={className ? `badge badge-official ${className}` : "badge badge-official"}>官方</span>;
}

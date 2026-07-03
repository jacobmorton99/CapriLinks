export function ActionNotice({ message, error = false }: { message?: string | null; error?: boolean }) {
  if (!message) return null;
  return <p className={`rounded-md border p-3 text-sm ${error ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>{message}</p>;
}

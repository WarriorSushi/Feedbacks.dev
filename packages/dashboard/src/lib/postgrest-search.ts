export function escapePostgrestIlike(input: string): string {
  return input.replace(/[\\%_]/g, '\\$&')
}

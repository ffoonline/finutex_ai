type Value = string | false | null | undefined | 0;
export function cn(...values: Value[]) {
  return values.filter(Boolean).join(" ");
}

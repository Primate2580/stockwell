/** Copies server-side field errors ({ "email": "...", "products.0.sku": "..." }) into a react-hook-form instance. */
export function applyFieldErrors(errors: Record<string, string> | undefined, set: (name: string, message: string) => void): void {
  if (!errors) return;
  for (const [name, message] of Object.entries(errors)) set(name, message);
}

/** Message for an unexpected failure. Details are shown only while developing; production stays generic. */
export function unexpectedMessage(error: unknown): string {
  const generic = "Something went wrong on our side. Please try again.";
  if (process.env.NODE_ENV === "production") return generic;
  const detail = error instanceof Error ? error.message.trim().split("\n").pop() : "";
  return detail ? `${generic} (${detail.slice(0, 200)})` : generic;
}

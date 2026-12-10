import { notFound } from "next/navigation";

// Component gallery and layout preview. Never available in production builds.
export default function DevLayout({ children }: { children: React.ReactNode }) {
  if (process.env.NODE_ENV === "production") notFound();
  return children;
}

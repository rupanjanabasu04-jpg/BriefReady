import Aurora from "./Aurora";
import "./globals.css";
export const metadata = {
  title: "BriefReady · Project review",
  description: "Review client requests and agree on project scope.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Aurora />
        {children}
      </body>
    </html>
  );
}

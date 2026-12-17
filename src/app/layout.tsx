import "./globals.css";
import { ThemeScript } from "./theme-toggle";

export const metadata = { title: "Service overview | ID8NXT" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeScript />
        {children}
      </body>
    </html>
  );
}

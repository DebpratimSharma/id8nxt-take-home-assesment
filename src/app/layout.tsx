import "./globals.css";

export const metadata = { title: "Service overview | ID8NXT" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

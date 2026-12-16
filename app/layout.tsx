import "@fontsource-variable/outfit";
import "@fontsource-variable/plus-jakarta-sans";
import "./style.css";
export const metadata = { title: "Anime Archive · Research workspace" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

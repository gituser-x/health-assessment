import "./style.css";
export const metadata = {
  title: "山序 · 身体测评",
  description: "五步记录，了解你的身体与目标。",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}

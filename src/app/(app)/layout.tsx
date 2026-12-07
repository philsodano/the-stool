import { BottomNav, Footer, TopBar } from "@/components/shell";

export default function ConsumerLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <TopBar />
      <main id="main" className="mx-auto max-w-6xl px-4 pt-4">
        {children}
      </main>
      <Footer />
      <BottomNav />
    </>
  );
}

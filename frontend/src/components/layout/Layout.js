import { Outlet, useLocation } from "react-router-dom";
import { useEffect } from "react";
import Navbar from "./Navbar";
import Footer from "./Footer";

function Layout() {
  const { pathname } = useLocation();

  // Start at the top of the page every time the user opens a new page
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    // overflow-x-clip: safety net so nothing can cause sideways scrolling
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

export default Layout;
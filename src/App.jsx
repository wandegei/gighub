import { Toaster } from "@/components/ui/toaster";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClientInstance } from "@/lib/query-client";
import NavigationTracker from "@/lib/NavigationTracker";
import { pagesConfig } from "./pages.config";
import { BrowserRouter as Router, Route, Routes } from "react-router-dom";
import PageNotFound from "./lib/PageNotFound";
import { AuthProvider, useAuth } from "@/lib/AuthContext";

const { Pages, Layout, mainPage } = pagesConfig;

const AuthenticatedApp = () => {
  const { isLoadingAuth, authError, checkUser } = useAuth();

  if (isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center" role="status" aria-live="polite">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
        <span className="sr-only">Checking your session…</span>
      </div>
    );
  }

  if (authError) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6">
        <section className="max-w-md text-center" role="alert">
          <h1 className="text-xl font-semibold mb-2">Connection problem</h1>
          <p className="mb-4">{authError.message}</p>
          <button
            type="button"
            onClick={checkUser}
            className="rounded-lg px-4 py-2 bg-slate-900 text-white"
          >
            Try again
          </button>
        </section>
      </main>
    );
  }

  const MainPage = mainPage ? Pages[mainPage] : null;

  return (
    <Routes>
      {MainPage && (
        <Route
          path="/"
          element={
            <Layout currentPageName={mainPage}>
              <MainPage />
            </Layout>
          }
        />
      )}

      {Object.entries(Pages).map(([path, Page]) => (
        <Route
          key={path}
          path={`/${path}`}
          element={
            <Layout currentPageName={path}>
              <Page />
            </Layout>
          }
        />
      ))}

      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};

function App() {
  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <NavigationTracker />
          <AuthenticatedApp />
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  );
}

export default App;

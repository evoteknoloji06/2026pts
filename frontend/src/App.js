import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "./components/ui/sonner";
import Layout from "./components/Layout";
import Dashboard from "./pages/Dashboard";
import Cameras from "./pages/Cameras";
import Plates from "./pages/Plates";
import Gates from "./pages/Gates";
import Sites from "./pages/Sites";
import Logs from "./pages/Logs";
import Reports from "./pages/Reports";
import Settings from "./pages/Settings";
import LCDDisplay from "./pages/LCDDisplay";
import { LanguageProvider } from "./context/LanguageContext";
import "./App.css";

function App() {
  return (
    <LanguageProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="cameras" element={<Cameras />} />
            <Route path="plates" element={<Plates />} />
            <Route path="gates" element={<Gates />} />
            <Route path="sites" element={<Sites />} />
            <Route path="logs" element={<Logs />} />
            <Route path="reports" element={<Reports />} />
            <Route path="settings" element={<Settings />} />
          </Route>
          <Route path="/lcd" element={<LCDDisplay />} />
        </Routes>
        <Toaster richColors position="top-right" />
      </BrowserRouter>
    </LanguageProvider>
  );
}

export default App;

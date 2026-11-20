import "./App.css";
import "./styles/pages.css";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { DemoAuthProvider } from "./context/DemoAuthProvider.jsx";
import { useDemoAuth } from "./context/useDemoAuth.js";
import { PlannerProvider } from "./context/PlannerProvider.jsx";
import AuthenticatedLayout from "./layouts/AuthenticatedLayout.jsx";
import AuthPage from "./pages/AuthPage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import SubjectsTopicsPage from "./pages/SubjectsTopicsPage.jsx";
import TasksExamsPage from "./pages/TasksExamsPage.jsx";
import SchedulePage from "./pages/SchedulePage.jsx";
import ProgressPage from "./pages/ProgressPage.jsx";

function LandingPage() {
  const { user } = useDemoAuth();
  return <Navigate to={user ? "/dashboard" : "/login"} replace />;
}

function PlannerRoutes() {
  return <Routes>
    <Route path="/" element={<LandingPage />} />
    <Route path="/login" element={<AuthPage />} />
    <Route element={<AuthenticatedLayout />}>
      <Route path="/dashboard" element={<DashboardPage />} />
      <Route path="/subjects" element={<SubjectsTopicsPage />} />
      <Route path="/tasks-exams" element={<TasksExamsPage />} />
      <Route path="/schedule" element={<SchedulePage />} />
      <Route path="/progress" element={<ProgressPage />} />
    </Route>
    <Route path="*" element={<LandingPage />} />
  </Routes>;
}

export default function App() {
  return <BrowserRouter>
    <DemoAuthProvider>
      <PlannerProvider>
        <PlannerRoutes />
      </PlannerProvider>
    </DemoAuthProvider>
  </BrowserRouter>;
}

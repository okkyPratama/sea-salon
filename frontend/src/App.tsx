import React from "react";
import "./App.css";
import { AuthProvider } from "./context/AuthContext";
import { Navigate, Route, Routes, BrowserRouter } from "react-router-dom";
import DashboardLayout from "./components/dashboard/DashboardLayout";
import LandingPage from "./LandingPage";
import AdminServices from "./components/dashboard/AdminServices";
import Branch from "./components/dashboard/Branch";
import Reservation from "./components/dashboard/Reservation";
import AddBranch from "./components/dashboard/AddBranch";
import AddService from "./components/dashboard/AddService";
import AddReservation from "./components/dashboard/AddReservation";
import BranchDetail from "./components/dashboard/BranchDetail";
import RequireRole, { DashboardIndex } from "./components/dashboard/RequireRole";

const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="App">
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/dashboard" element={<DashboardLayout />}>
              <Route index element={<DashboardIndex />} />
              <Route element={<RequireRole role="Customer" />}>
                <Route path="reservations" element={<Reservation />} />
                <Route path="reservations/add" element={<AddReservation />} />
              </Route>
              <Route element={<RequireRole role="Admin" />}>
                <Route path="services" element={<AdminServices />} />
                <Route path="services/add" element={<AddService />} />
                <Route path="branch" element={<Branch />} />
                <Route path="branch/add" element={<AddBranch />} />
                <Route path="branch/:id" element={<BranchDetail />} />
              </Route>
              <Route path="*" element={<DashboardIndex />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;

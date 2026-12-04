import React, { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Layout } from './components/Layout';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ExecutiveDashboard } from './pages/ExecutiveDashboard';
import { ClientDirectory } from './pages/ClientDirectory';
import { ClientDetails } from './pages/ClientDetails';
import { PortfolioAllocation } from './pages/PortfolioAllocation';
import { AssetUniversePage } from './pages/AssetUniversePage';
import { MultiAgentCentre } from './pages/MultiAgentCentre';
import { RiskAnalysisPage } from './pages/RiskAnalysisPage';
import { ComplianceCentre } from './pages/ComplianceCentre';
import { SimulationControl } from './pages/SimulationControl';
import { TransactionHistoryPage } from './pages/TransactionHistoryPage';
import { PerformanceAnalytics } from './pages/PerformanceAnalytics';
import { SettingsPage } from './pages/SettingsPage';
import { api } from './services/api';

const AppRoutes: React.FC = () => {
  const { user } = useAuth();
  const [simMeta, setSimMeta] = useState<any>(undefined);

  const refreshSimMeta = useCallback(() => {
    if (!user) return;
    api
      .getSimulationState()
      .then((res) => {
        if (res.state) {
          setSimMeta({
            currentMonth: res.state.currentMonth,
            totalMonths: res.state.totalMonths,
            currentScenario: res.state.currentScenario,
            executedComplianceBreaches: res.state.executedComplianceBreaches,
            strategy: res.state.strategy,
            status: res.state.status,
          });
        }
      })
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    refreshSimMeta();
  }, [refreshSimMeta]);

  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      {/* Protected Workspace Routes */}
      <Route
        path="/app"
        element={
          <ProtectedRoute>
            <Layout simMeta={simMeta} />
          </ProtectedRoute>
        }
      >
        <Route index element={<ExecutiveDashboard onSimUpdate={refreshSimMeta} />} />
        <Route path="clients" element={<ClientDirectory />} />
        <Route path="clients/:clientId" element={<ClientDetails />} />
        <Route path="portfolios" element={<PortfolioAllocation />} />
        <Route path="assets" element={<AssetUniversePage />} />
        <Route path="simulation" element={<SimulationControl onSimUpdate={refreshSimMeta} />} />
        <Route path="agents" element={<MultiAgentCentre />} />
        <Route path="risk" element={<RiskAnalysisPage />} />
        <Route path="compliance" element={<ComplianceCentre />} />
        <Route path="transactions" element={<TransactionHistoryPage />} />
        <Route path="analytics" element={<PerformanceAnalytics />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>

      {/* Legacy route redirects to /app/* */}
      <Route path="/clients" element={<Navigate to="/app/clients" replace />} />
      <Route path="/compliance" element={<Navigate to="/app/compliance" replace />} />
      <Route path="/simulation" element={<Navigate to="/app/simulation" replace />} />
      <Route path="/analytics" element={<Navigate to="/app/analytics" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

export const App: React.FC = () => (
  <ThemeProvider>
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  </ThemeProvider>
);

export default App;

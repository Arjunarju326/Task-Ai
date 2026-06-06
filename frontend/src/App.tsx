import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import Sidebar from './components/Sidebar';
import Login from './pages/Login';
import Register from './pages/Register';
import PasswordReset from './pages/PasswordReset';
import Dashboard from './pages/Dashboard';
import Roadmaps from './pages/Roadmaps';
import Settings from './pages/Settings';
import { Toaster } from 'react-hot-toast';

const App: React.FC = () => {
  return (
    <BrowserRouter>
      {/* Global Hot Toast Provider */}
      <Toaster 
        position="top-right"
        toastOptions={{
          style: {
            background: 'hsl(var(--card))',
            color: 'hsl(var(--foreground))',
            border: '1px solid hsl(var(--border))',
            borderRadius: 'var(--radius)',
          },
        }}
      />
      
      <Routes>
        {/* Public auth pages */}
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/password-reset" element={<PasswordReset />} />

        {/* Protected app pages inside layout */}
        <Route 
          path="/" 
          element={
            <ProtectedRoute>
              <div className="flex h-screen w-screen overflow-hidden bg-background text-foreground">
                <Sidebar />
                <Dashboard />
              </div>
            </ProtectedRoute>
          } 
        />
        
        <Route 
          path="/roadmaps" 
          element={
            <ProtectedRoute>
              <div className="flex h-screen w-screen overflow-hidden bg-background text-foreground">
                <Sidebar />
                <Roadmaps />
              </div>
            </ProtectedRoute>
          } 
        />

        <Route 
          path="/settings" 
          element={
            <ProtectedRoute>
              <div className="flex h-screen w-screen overflow-hidden bg-background text-foreground">
                <Sidebar />
                <Settings />
              </div>
            </ProtectedRoute>
          } 
        />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
};

export default App;

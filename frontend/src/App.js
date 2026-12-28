import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import Layout from './components/Layout';
import Login from './pages/Login';
import Register from './pages/Register';
import Inicio from './pages/Inicio';
import Movimientos from './pages/Movimientos';
import Analisis from './pages/Analisis';
import Ahorro from './pages/Ahorro';
import Presupuesto from './pages/Presupuesto';
import Prestamos from './pages/Prestamos';
import RevisarPrestamos from './pages/RevisarPrestamos';
import LoadingSpinner from './components/LoadingSpinner';

function App() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 to-secondary-50">
        <LoadingSpinner size="large" />
      </div>
    );
  }

  return (
    <Router>
      <div className="App">
        <Routes>
          {/* Rutas públicas */}
          <Route 
            path="/login" 
            element={!user ? <Login /> : <Navigate to="/" replace />} 
          />
          <Route 
            path="/register" 
            element={!user ? <Register /> : <Navigate to="/" replace />} 
          />

          {/* Rutas protegidas */}
          <Route 
            path="/" 
            element={user ? <Layout /> : <Navigate to="/login" replace />}>
            <Route index element={<Inicio />} />
            <Route path="movimientos" element={<Movimientos />} />
            <Route path="analisis" element={<Analisis />} />
            <Route path="ahorro" element={<Ahorro />} />
            <Route path="presupuesto" element={<Presupuesto />} />
            <Route path="gastos" element={<Movimientos key="gasto" soloTipo="gasto" />} />
            <Route path="ingresos" element={<Movimientos key="ingreso" soloTipo="ingreso" />} />
            {/* Dirección anterior */}
            <Route path="reportes" element={<Navigate to="/analisis" replace />} />
            <Route path="prestamos" element={<Prestamos />} />
            <Route path="prestamos/revisar" element={<RevisarPrestamos />} />
          </Route>

          {/* Ruta 404 */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;
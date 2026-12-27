import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from '../utils/axios';
import toast from 'react-hot-toast';

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe ser usado dentro de AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      fetchUser();
    } else {
      setLoading(false);
    }
  }, [token]);

  const fetchUser = async () => {
    try {
      const response = await axios.get('/auth/perfil');
      setUser(response.data);
    } catch (error) {
      console.error('Error al obtener usuario:', error);
      // Solo se cierra la sesión si el token fue rechazado. Ante un fallo de red
      // o del servidor se conserva, para no obligar a iniciar sesión otra vez.
      if ([401, 403].includes(error.response?.status)) {
        logout();
      } else {
        toast.error('No se pudo conectar con el servidor. Recarga la página.');
      }
    } finally {
      setLoading(false);
    }
  };

  const login = async (email, password) => {
    try {
      const response = await axios.post('/auth/login', { email, password });
      const { usuario, token } = response.data;
      
      setUser(usuario);
      setToken(token);
      localStorage.setItem('token', token);
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      
      toast.success('¡Bienvenido de vuelta!');
      return { success: true };
    } catch (error) {
      const message = error.response?.data?.error || 'Error al iniciar sesión';
      toast.error(message);
      return { success: false, error: message };
    }
  };

  const register = async (nombre, email, password) => {
    try {
      const response = await axios.post('/auth/register', { nombre, email, password });
      toast.success('Usuario creado exitosamente');
      return { success: true, data: response.data };
    } catch (error) {
      const message = error.response?.data?.error || 'Error al crear usuario';
      toast.error(message);
      return { success: false, error: message };
    }
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('token');
    delete axios.defaults.headers.common['Authorization'];
    toast.success('Sesión cerrada correctamente');
  };

  const value = {
    user,
    token,
    loading,
    login,
    register,
    logout,
    isAuthenticated: !!user
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
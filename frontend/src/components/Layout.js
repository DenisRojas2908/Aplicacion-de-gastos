import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { ArrowRightOnRectangleIcon, ChartBarIcon, HomeIcon, PlusIcon, QueueListIcon, UsersIcon } from '@heroicons/react/24/outline';
import { useAuth } from '../contexts/AuthContext';
import { RegistroProvider, useRegistro } from '../contexts/RegistroContext';

const PAGINAS = [
  { nombre: 'Inicio', ruta: '/', Icono: HomeIcon },
  { nombre: 'Movimientos', ruta: '/movimientos', Icono: QueueListIcon },
  { nombre: 'Préstamos', ruta: '/prestamos', Icono: UsersIcon },
  { nombre: 'Análisis', ruta: '/analisis', Icono: ChartBarIcon },
];

const Marca = () => (
  <span className="flex items-center gap-2.5">
    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-500 font-bold text-white">F</span>
    <span className="text-lg font-bold text-neutral-800">Finanzas</span>
  </span>
);

const EnlaceInferior = ({ nombre, ruta, Icono }) => (
  <NavLink to={ruta} end={ruta === '/'} className={({ isActive }) => `flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] ${isActive ? 'font-semibold text-primary-700' : 'text-neutral-600'}`}>
    <Icono className="h-6 w-6" />
    {nombre}
  </NavLink>
);

const Estructura = () => {
  const { user, logout } = useAuth();
  const { abrir } = useRegistro();
  const navigate = useNavigate();

  const salir = () => {
    logout();
    navigate('/login');
  };
  const botonSalir = (
    <button type="button" aria-label="Cerrar sesión" title="Cerrar sesión" onClick={salir} className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-100 hover:text-danger-600">
      <ArrowRightOnRectangleIcon className="h-5 w-5" />
    </button>
  );

  return (
    <div className="min-h-screen lg:flex">
      <aside className="sticky top-0 hidden h-screen w-56 flex-none flex-col border-r border-neutral-200 bg-white p-4 lg:flex">
        <div className="px-2 py-2"><Marca /></div>
        <button type="button" onClick={() => abrir('gasto')} className="btn-primary mt-4 gap-2">
          <PlusIcon className="h-5 w-5" /> Registrar
        </button>
        <nav aria-label="Principal" className="mt-4 flex-1 space-y-1">
          {PAGINAS.map(({ nombre, ruta, Icono }) => (
            <NavLink key={ruta} to={ruta} end={ruta === '/'} className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 ${isActive ? 'bg-primary-50 font-medium text-primary-700' : 'text-neutral-600 hover:bg-neutral-100'}`}>
              <Icono className="h-5 w-5" /> {nombre}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center justify-between gap-2 border-t border-neutral-200 pt-3">
          <span className="min-w-0 px-2 text-sm">
            <span className="block truncate font-medium text-neutral-800">{user?.nombre}</span>
            <span className="block truncate text-neutral-500">{user?.email}</span>
          </span>
          {botonSalir}
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="flex items-center justify-between border-b border-neutral-200 bg-white px-4 py-2 lg:hidden" style={{ paddingTop: 'calc(0.5rem + var(--margen-arriba))' }}>
          <Marca />
          {botonSalir}
        </header>
        <main className="mx-auto max-w-5xl px-4 pb-32 pt-4 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>

      <nav aria-label="Principal, celular" className="fixed inset-x-0 bottom-0 z-30 flex items-center border-t border-neutral-200 bg-white lg:hidden" style={{ paddingBottom: 'var(--margen-abajo)' }}>
        {PAGINAS.slice(0, 2).map((p) => <EnlaceInferior key={p.ruta} {...p} />)}
        <button type="button" aria-label="Registrar" onClick={() => abrir('gasto')} className="-mt-6 flex h-14 w-14 flex-none items-center justify-center rounded-full bg-primary-500 text-white shadow-lg active:bg-primary-600">
          <PlusIcon className="h-7 w-7" />
        </button>
        {PAGINAS.slice(2).map((p) => <EnlaceInferior key={p.ruta} {...p} />)}
      </nav>
    </div>
  );
};

const Layout = () => (
  <RegistroProvider>
    <Estructura />
  </RegistroProvider>
);

export default Layout;

import React, { useEffect, useState } from 'react';
import { Dialog } from '@headlessui/react';
import { XMarkIcon } from '@heroicons/react/24/outline';
import axios from '../utils/axios';
import { formatCurrency, getTodayInputDate } from '../utils/formatters';
import toast from 'react-hot-toast';

const TITULOS = { nueva: 'Nueva meta de ahorro', editar: 'Editar meta', aporte: 'Aportar', retiro: 'Retirar' };

const Campo = ({ id, label, opcional, ayuda, ...props }) => (
  <div>
    <label htmlFor={id} className="form-label">{label} {opcional && <span className="font-normal text-neutral-500">(opcional)</span>}</label>
    <input id={id} name={id} className="form-input" {...props} />
    {ayuda && <p className="mt-1 text-sm text-neutral-500">{ayuda}</p>}
  </div>
);
const DINERO = { type: 'number', step: '0.01', min: '0', inputMode: 'decimal', placeholder: '0.00' };

// abierto: { accion: 'nueva' | 'editar' | 'aporte' | 'retiro', meta? }
const AhorroModal = ({ abierto, onClose, onSave }) => {
  const [form, setForm] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!abierto) return;
    const { meta } = abierto;
    setForm({
      nombre: meta?.nombre || '', lugar: meta ? meta.lugar || '' : 'Efectibank', objetivo: meta?.objetivo || '',
      fechaObjetivo: meta?.fecha_objetivo || '', inicial: '', monto: '', descripcion: '', fecha: getTodayInputDate(),
    });
    setError('');
  }, [abierto]);

  if (!abierto) return null;
  const { accion, meta } = abierto;
  const esMeta = accion === 'nueva' || accion === 'editar';
  const campo = (name) => ({
    id: name,
    value: form[name] ?? '',
    onChange: (e) => { setForm((prev) => ({ ...prev, [name]: e.target.value })); setError(''); },
  });

  const guardar = async (e) => {
    e.preventDefault();
    const monto = Number(form.monto);
    if (esMeta && !form.nombre.trim()) return setError('Ponle un nombre a tu meta');
    if (esMeta && (Number(form.objetivo) < 0 || Number(form.inicial) < 0)) return setError('Los montos no pueden ser negativos');
    if (!esMeta && !(monto > 0)) return setError('Indica un monto mayor a 0');
    if (!esMeta && !form.fecha) return setError('Indica la fecha');
    if (accion === 'retiro' && monto > meta.ahorrado) return setError(`Solo tienes ${formatCurrency(meta.ahorrado)} en esta meta`);

    setLoading(true);
    try {
      if (esMeta) {
        const datos = {
          nombre: form.nombre.trim(), lugar: form.lugar.trim(), objetivo: Number(form.objetivo) || null, fechaObjetivo: form.fechaObjetivo || null,
        };
        if (meta) await axios.put(`/ahorro/metas/${meta.id}`, datos);
        else await axios.post('/ahorro/metas', { ...datos, inicial: Number(form.inicial) || null, fecha: form.fecha });
      } else {
        await axios.post(`/ahorro/metas/${meta.id}/movimientos`, { tipo: accion, monto, fecha: form.fecha, descripcion: form.descripcion.trim() });
      }
      const cumplida = accion === 'aporte' && meta.objetivo && meta.ahorrado < meta.objetivo && Math.round((meta.ahorrado + monto) * 100) >= Math.round(meta.objetivo * 100);
      toast.success(cumplida ? '¡Llegaste a tu meta! 🎉' : 'Guardado');
      onSave();
    } catch (err) {
      console.error('Error saving ahorro:', err);
      setError(err.response?.data?.error || 'No se pudo guardar');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog as="div" className="relative z-50" open onClose={onClose}>
      <div className="fixed inset-0 bg-black bg-opacity-30" />
      <div className="fixed inset-0 overflow-y-auto">
        <div className="flex min-h-full items-center justify-center p-4">
          <Dialog.Panel className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <Dialog.Title as="h3" className="flex items-center justify-between text-lg font-semibold text-neutral-900">
              {TITULOS[accion]}{!esMeta && ` · ${meta.nombre}`}
              <button type="button" onClick={onClose} aria-label="Cerrar" className="rounded-lg p-1 hover:bg-neutral-100"><XMarkIcon className="h-5 w-5 text-neutral-500" /></button>
            </Dialog.Title>
            <form onSubmit={guardar} noValidate className="mt-6 space-y-4">
              {esMeta ? (
                <>
                  <Campo label="¿Para qué ahorras?" maxLength={60} placeholder="Ej: Viaje a Cusco" {...campo('nombre')} />
                  <Campo label="¿Dónde lo guardas?" opcional maxLength={60} {...campo('lugar')} />
                  <Campo label="¿Cuánto quieres juntar?" opcional {...DINERO} {...campo('objetivo')} />
                  <Campo label="¿Para cuándo?" opcional type="date" {...campo('fechaObjetivo')} />
                  {accion === 'nueva' && <Campo label="¿Cuánto tienes ya?" opcional ayuda="No se cuenta como ahorro de este mes." {...DINERO} {...campo('inicial')} />}
                </>
              ) : (
                <>
                  <Campo label="Monto" ayuda={accion === 'retiro' ? `Tienes ${formatCurrency(meta.ahorrado)}. Si lo gastas, registra también el gasto.` : undefined} {...DINERO} {...campo('monto')} />
                  <Campo label="Detalle" opcional maxLength={255} {...campo('descripcion')} />
                  <Campo label="Fecha" type="date" {...campo('fecha')} />
                </>
              )}
              {error && <p role="alert" className="text-sm text-danger-600">{error}</p>}
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={onClose} className="btn-outline flex-1 py-2">Cancelar</button>
                <button type="submit" disabled={loading} className="btn-primary flex-1 py-2">{loading ? 'Guardando…' : 'Guardar'}</button>
              </div>
            </form>
          </Dialog.Panel>
        </div>
      </div>
    </Dialog>
  );
};

export default AhorroModal;

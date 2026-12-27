import React, { useState, useEffect } from 'react';
import { Dialog } from '@headlessui/react';
import { XMarkIcon } from '@heroicons/react/24/outline';
import axios from '../utils/axios';
import { formatCurrency, getTodayInputDate, toInputDate } from '../utils/formatters';
import { TIPOS_MOVIMIENTO } from '../utils/prestamos';
import toast from 'react-hot-toast';

// inicial: { tipo, persona?, pendiente?, movimiento? }. Con pendiente es un pago; con movimiento, una edición.
const MovimientoModal = ({ inicial, onClose, onSave, personas }) => {
  const [form, setForm] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!inicial) return;
    const { movimiento } = inicial;
    setForm({
      tipo: inicial.tipo,
      persona: inicial.persona || '',
      monto: movimiento?.monto || inicial.pendiente?.toFixed(2) || '',
      descripcion: movimiento?.descripcion || '',
      fecha: movimiento ? toInputDate(movimiento.fecha) : getTodayInputDate(),
    });
    setError('');
  }, [inicial]);

  if (!inicial) return null;

  const { movimiento, pendiente } = inicial;
  const esPago = pendiente !== undefined;
  const cambiar = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setError('');
  };
  const resto = esPago ? Math.round((pendiente - Number(form.monto || 0)) * 100) / 100 : 0;

  const guardar = async (e) => {
    e.preventDefault();
    if (!form.persona.trim()) return setError('Indica la persona');
    if (!(Number(form.monto) > 0)) return setError('Indica un monto mayor a 0');
    if (!form.fecha) return setError('Indica la fecha');
    if (esPago && resto < 0) return setError(`El pago supera lo pendiente (${formatCurrency(pendiente)})`);

    setLoading(true);
    try {
      const datos = { monto: Number(form.monto), descripcion: form.descripcion.trim(), fecha: form.fecha };
      if (movimiento) await axios.put(`/prestamos/movimientos/${movimiento.id}`, datos);
      else await axios.post('/prestamos/movimientos', { ...datos, tipo: form.tipo, persona: form.persona.trim() });
      toast.success(esPago && resto === 0 ? '¡Quedaron a mano!' : 'Guardado');
      onSave();
    } catch (err) {
      console.error('Error saving movimiento:', err);
      setError(err.response?.data?.error || 'No se pudo guardar');
    } finally {
      setLoading(false);
    }
  };

  const titulo = movimiento
    ? `Editar: ${TIPOS_MOVIMIENTO[movimiento.tipo].label}`
    : esPago ? `${TIPOS_MOVIMIENTO[form.tipo]?.label || ''} · ${inicial.persona}` : 'Nuevo préstamo';

  return (
    <Dialog as="div" className="relative z-50" open onClose={onClose}>
      <div className="fixed inset-0 bg-black bg-opacity-30" />
      <div className="fixed inset-0 overflow-y-auto">
        <div className="flex min-h-full items-center justify-center p-4">
          <Dialog.Panel className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <Dialog.Title as="h3" className="text-lg font-semibold text-neutral-900 flex items-center justify-between">
              {titulo}
              <button type="button" onClick={onClose} aria-label="Cerrar" className="p-1 rounded-lg hover:bg-neutral-100">
                <XMarkIcon className="w-5 h-5 text-neutral-500" />
              </button>
            </Dialog.Title>

            <form onSubmit={guardar} noValidate className="mt-6 space-y-4">
              {!movimiento && !esPago && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    {[['preste', 'Yo presté'], ['me_prestaron', 'Me prestaron']].map(([tipo, label]) => (
                      <button
                        key={tipo}
                        type="button"
                        aria-pressed={form.tipo === tipo}
                        onClick={() => setForm({ ...form, tipo })}
                        className={`rounded-lg border px-3 py-2 text-sm transition-colors ${
                          form.tipo === tipo
                            ? 'border-primary-500 bg-primary-50 text-primary-700 font-medium'
                            : 'border-neutral-300 text-neutral-600 hover:bg-neutral-50'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div>
                    <label htmlFor="persona" className="form-label">{form.tipo === 'preste' ? '¿A quién?' : '¿Quién?'}</label>
                    <input id="persona" name="persona" value={form.persona || ''} onChange={cambiar} maxLength={60} list="personas" autoComplete="off" placeholder="Ej: Rosa" className="form-input" />
                    <datalist id="personas">{personas.map((p) => <option key={p.id} value={p.nombre} />)}</datalist>
                  </div>
                </>
              )}
              <div>
                <label htmlFor="monto" className="form-label">Monto</label>
                <input id="monto" name="monto" type="number" step="0.01" min="0" inputMode="decimal" value={form.monto || ''} onChange={cambiar} placeholder="0.00" className="form-input" />
                {esPago && resto >= 0 && (
                  <p className="mt-1 text-sm text-neutral-500">
                    {resto === 0 ? 'Con esto quedan a mano.' : `Quedaría pendiente ${formatCurrency(resto)}.`}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="descripcion" className="form-label">Detalle <span className="font-normal text-neutral-400">(opcional)</span></label>
                <input id="descripcion" name="descripcion" value={form.descripcion || ''} onChange={cambiar} maxLength={255} placeholder={esPago ? 'Ej: por Plin' : 'Ej: entrada al cine'} className="form-input" />
              </div>
              <div>
                <label htmlFor="fecha" className="form-label">Fecha</label>
                <input id="fecha" name="fecha" type="date" value={form.fecha || ''} onChange={cambiar} className="form-input" />
              </div>
              {error && <p role="alert" className="text-sm text-danger-600">{error}</p>}
              <div className="flex space-x-3 pt-2">
                <button type="button" onClick={onClose} className="flex-1 btn-outline py-2">Cancelar</button>
                <button type="submit" disabled={loading} className="flex-1 btn-primary py-2">{loading ? 'Guardando…' : 'Guardar'}</button>
              </div>
            </form>
          </Dialog.Panel>
        </div>
      </div>
    </Dialog>
  );
};

export default MovimientoModal;

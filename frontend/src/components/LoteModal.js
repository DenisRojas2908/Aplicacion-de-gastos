import React, { useState, useEffect, Fragment } from 'react';
import { Dialog, Transition } from '@headlessui/react';
import { TrashIcon, XMarkIcon } from '@heroicons/react/24/outline';
import axios from '../utils/axios';
import { formatCurrency } from '../utils/formatters';
import { CON_QUIEN, getLabel, leerLote } from '../utils/registro';
import toast from 'react-hot-toast';

const MAXIMO = 50;

const LoteModal = ({ isOpen, onClose, onSave, categorias, metodosPago, sugerencias, metodoPagoHabitualId }) => {
  const [texto, setTexto] = useState('');
  const [gastos, setGastos] = useState(null); // null: escribiendo; lista: revisando
  const [errores, setErrores] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setTexto('');
      setGastos(null);
      setErrores([]);
    }
  }, [isOpen]);

  // Un clic fuera no debe borrar lo que ya se escribió.
  const cerrarSiVacio = () => {
    if (!texto.trim()) onClose();
  };

  const revisar = () => {
    const resultado = leerLote(texto, { sugerencias, metodoPagoId: metodoPagoHabitualId });
    setErrores(resultado.errores);
    if (resultado.gastos.length > MAXIMO) {
      toast.error(`Máximo ${MAXIMO} gastos por vez`);
    } else if (resultado.gastos.length > 0) {
      setGastos(resultado.gastos);
    }
  };

  const cambiar = (indice, cambios) =>
    setGastos((prev) => prev.map((g, i) => (i === indice ? { ...g, ...cambios } : g)));

  const incompletos = (gastos || []).filter(
    (g) => !g.categoriaId || !g.metodoPagoId || !g.descripcion.trim() || !(Number(g.monto) > 0) || !g.fecha
  ).length;
  const total = (gastos || []).reduce((suma, g) => suma + (Number(g.monto) || 0), 0);

  const guardar = async () => {
    setLoading(true);
    try {
      const { data } = await axios.post('/gastos/lote', {
        gastos: gastos.map((g) => ({
          ...g,
          descripcion: g.descripcion.trim(),
          monto: Number(g.monto),
          categoriaId: Number(g.categoriaId),
          metodoPagoId: Number(g.metodoPagoId),
          subcategoriaId: g.subcategoriaId ? Number(g.subcategoriaId) : null,
          conQuien: g.conQuien || null,
        })),
      });
      toast.success(`${data.creados} gastos guardados`);
      onSave();
    } catch (error) {
      console.error('Error saving lote:', error);
      toast.error(error.response?.data?.error || 'Error al guardar. No se registró ningún gasto.');
    } finally {
      setLoading(false);
    }
  };

  const avisoErrores = errores.length > 0 && (
    <div className="rounded-lg bg-danger-50 p-3 text-sm text-danger-700">
      No entendí {errores.length === 1 ? 'esta línea' : 'estas líneas'} (falta el monto al final):{' '}
      <span className="font-medium">{errores.join(' · ')}</span>
    </div>
  );

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={cerrarSiVacio}>
        <div className="fixed inset-0 bg-black bg-opacity-30" />
        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4">
            <Dialog.Panel className={`w-full ${gastos ? 'max-w-4xl' : 'max-w-lg'} rounded-2xl bg-white p-6 shadow-xl`}>
              <Dialog.Title as="h3" className="text-lg font-semibold text-neutral-900 flex items-center justify-between">
                {gastos ? `Revisa ${gastos.length} gastos` : 'Registrar varios gastos'}
                <button onClick={onClose} aria-label="Cerrar" className="p-1 rounded-lg hover:bg-neutral-100">
                  <XMarkIcon className="w-5 h-5 text-neutral-500" />
                </button>
              </Dialog.Title>

              {!gastos ? (
                <div className="mt-4 space-y-4">
                  <p className="text-sm text-neutral-600">
                    Un gasto por línea, con el monto al final. Para otro día, escribe la fecha sola en una línea.
                  </p>
                  <textarea
                    value={texto}
                    onChange={(e) => setTexto(e.target.value)}
                    rows={9}
                    aria-label="Gastos"
                    placeholder={'pasaje 1.50\nalmuerzo 12\nayer\nmoto 3\n25/12\nalfajor 2'}
                    className="form-input font-mono text-sm"
                  />
                  {avisoErrores}
                  <div className="flex space-x-3">
                    <button type="button" onClick={onClose} className="flex-1 btn-outline py-2">Cancelar</button>
                    <button type="button" onClick={revisar} disabled={!texto.trim()} className="flex-1 btn-primary py-2">
                      Revisar
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-4 space-y-4">
                  {avisoErrores}
                  <div className="max-h-[55vh] overflow-y-auto space-y-3 p-1">
                    {gastos.map((gasto, i) => {
                      const subcategoria = categorias
                        .find((c) => c.id === Number(gasto.categoriaId))
                        ?.subcategorias?.find((s) => s.id === Number(gasto.subcategoriaId));
                      const detalle = [subcategoria?.nombre, getLabel(CON_QUIEN, gasto.conQuien)].filter(Boolean).join(' • ');
                      return (
                        <div key={i} data-testid="fila-lote" className="border-b border-neutral-200 pb-3">
                          <div className="grid grid-cols-2 md:grid-cols-12 gap-2 items-center">
                            <input type="date" aria-label="Fecha" value={gasto.fecha} onChange={(e) => cambiar(i, { fecha: e.target.value })} className="form-input py-2 px-2 text-sm md:col-span-2" />
                            <input type="number" aria-label="Monto" step="0.01" min="0" value={gasto.monto} onChange={(e) => cambiar(i, { monto: e.target.value })} className="form-input py-2 px-2 text-sm md:col-span-2 md:order-3" />
                            <input type="text" aria-label="Descripción" value={gasto.descripcion} onChange={(e) => cambiar(i, { descripcion: e.target.value })} className="form-input py-2 px-2 text-sm col-span-2 md:col-span-3" />
                            <select
                              aria-label="Categoría"
                              value={gasto.categoriaId}
                              onChange={(e) => cambiar(i, { categoriaId: e.target.value, subcategoriaId: '' })}
                              className={`form-input py-2 px-2 text-sm md:col-span-2 md:order-4 ${gasto.categoriaId ? '' : 'border-danger-500'}`}
                            >
                              <option value="">Categoría…</option>
                              {categorias.map((c) => <option key={c.id} value={c.id}>{c.icono} {c.nombre}</option>)}
                            </select>
                            <div className="flex items-center gap-1 md:col-span-3 md:order-5">
                              <select
                                aria-label="Método de pago"
                                value={gasto.metodoPagoId}
                                onChange={(e) => cambiar(i, { metodoPagoId: e.target.value })}
                                className={`form-input py-2 px-2 text-sm ${gasto.metodoPagoId ? '' : 'border-danger-500'}`}
                              >
                                <option value="">Medio…</option>
                                {metodosPago.map((m) => <option key={m.id} value={m.id}>{m.icono} {m.nombre}</option>)}
                              </select>
                              <button type="button" aria-label="Quitar" onClick={() => setGastos((prev) => prev.filter((_, j) => j !== i))} className="p-2 text-neutral-400 hover:text-danger-600">
                                <TrashIcon className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                          {detalle && <p className="mt-1 text-xs text-neutral-500">{detalle}</p>}
                        </div>
                      );
                    })}
                  </div>
                  <p className="text-sm text-neutral-600">
                    Total: <span className="font-semibold text-danger-600">{formatCurrency(total)}</span>
                    {incompletos > 0 && <span className="ml-2 text-danger-600">Completa {incompletos} para guardar</span>}
                  </p>
                  <div className="flex space-x-3">
                    <button type="button" onClick={() => setGastos(null)} className="flex-1 btn-outline py-2">Volver al texto</button>
                    <button type="button" onClick={guardar} disabled={loading || incompletos > 0 || gastos.length === 0} className="flex-1 btn-primary py-2">
                      {loading ? 'Guardando…' : 'Guardar todos'}
                    </button>
                  </div>
                </div>
              )}
            </Dialog.Panel>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
};

export default LoteModal;

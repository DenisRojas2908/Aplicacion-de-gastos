import React, { useState, useEffect, useRef, Fragment } from 'react';
import { Dialog, Transition } from '@headlessui/react';
import { PlusIcon, TrashIcon, XMarkIcon } from '@heroicons/react/24/outline';
import axios from '../utils/axios';
import { formatCurrency, getTodayInputDate } from '../utils/formatters';
import { CON_QUIEN, buscarSugerenciaParecida, getLabel } from '../utils/registro';
import TipoRegistro from './TipoRegistro';
import toast from 'react-hot-toast';

const FILAS_INICIALES = 3;
const MAXIMO = 50;

let siguienteId = 0;
const nuevaFila = (anterior) => ({
  id: siguienteId++,
  fecha: anterior?.fecha || getTodayInputDate(),
  metodoPagoId: anterior?.metodoPagoId || '',
  descripcion: '',
  monto: '',
  categoriaId: '',
  subcategoriaId: '',
  conQuien: '',
  categoriaAMano: false,
});

const estaVacia = (fila) => !fila.descripcion.trim() && fila.monto === '';

const LoteModal = ({ isOpen, onClose, onSave, onCambiarTipo, categorias, metodosPago, sugerencias, metodoPagoHabitualId }) => {
  const [filas, setFilas] = useState([]);
  const [mostrarFaltantes, setMostrarFaltantes] = useState(false);
  const [loading, setLoading] = useState(false);
  const descripciones = useRef({});
  const enfocarFila = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setFilas(Array.from({ length: FILAS_INICIALES }, () => nuevaFila()));
      setMostrarFaltantes(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (enfocarFila.current !== null) {
      descripciones.current[enfocarFila.current]?.focus();
      enfocarFila.current = null;
    }
  }, [filas]);

  const medioDe = (fila) => fila.metodoPagoId || metodoPagoHabitualId || '';
  const faltantesDe = (fila) => ({
    fecha: !fila.fecha,
    descripcion: !fila.descripcion.trim(),
    monto: !(Number(fila.monto) > 0),
    categoriaId: !fila.categoriaId,
    metodoPagoId: !medioDe(fila),
  });

  const llenas = filas.filter((fila) => !estaVacia(fila));
  const incompletas = llenas.filter((fila) => Object.values(faltantesDe(fila)).some(Boolean)).length;
  const total = llenas.reduce((suma, fila) => suma + (Number(fila.monto) || 0), 0);

  const cambiar = (id, cambios) =>
    setFilas((prev) => prev.map((fila) => (fila.id === id ? { ...fila, ...cambios } : fila)));

  const cambiarDescripcion = (fila, descripcion) => {
    const cambios = { descripcion };
    if (!fila.categoriaAMano) {
      const sugerencia = buscarSugerenciaParecida(descripcion, sugerencias);
      cambios.categoriaId = sugerencia?.categoria_id || '';
      cambios.subcategoriaId = sugerencia?.subcategoria_id || '';
      cambios.conQuien = sugerencia?.con_quien || '';
    }
    cambiar(fila.id, cambios);
  };

  const agregarFila = () => {
    if (filas.length >= MAXIMO) {
      toast.error(`Máximo ${MAXIMO} gastos por vez`);
      return;
    }
    const fila = nuevaFila(filas[filas.length - 1]);
    enfocarFila.current = fila.id;
    setFilas([...filas, fila]);
  };

  // Enter pasa a la fila siguiente, o crea una si es la última.
  const alPresionarTecla = (e, indice) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const siguiente = filas[indice + 1];
    if (siguiente) descripciones.current[siguiente.id]?.focus();
    else agregarFila();
  };

  // Un clic fuera no debe borrar lo que ya se escribió.
  const cerrarSiVacio = () => {
    if (llenas.length === 0) onClose();
  };

  const guardar = async () => {
    if (incompletas > 0) {
      setMostrarFaltantes(true);
      return;
    }
    setLoading(true);
    try {
      const { data } = await axios.post('/gastos/lote', {
        gastos: llenas.map((fila) => ({
          fecha: fila.fecha,
          descripcion: fila.descripcion.trim(),
          monto: Number(fila.monto),
          categoriaId: Number(fila.categoriaId),
          subcategoriaId: fila.subcategoriaId ? Number(fila.subcategoriaId) : null,
          metodoPagoId: Number(medioDe(fila)),
          conQuien: fila.conQuien || null,
        })),
      });
      toast.success(data.creados === 1 ? '1 gasto guardado' : `${data.creados} gastos guardados`);
      onSave();
    } catch (error) {
      console.error('Error saving lote:', error);
      toast.error(error.response?.data?.error || 'Error al guardar. No se registró ningún gasto.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={cerrarSiVacio}>
        <div className="fixed inset-0 bg-black bg-opacity-30" />
        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-2 md:p-4">
            <Dialog.Panel className="w-full max-w-5xl rounded-2xl bg-white p-3 md:p-6 shadow-xl">
              <Dialog.Title as="h3" className="text-lg font-semibold text-neutral-900 flex items-center justify-between">
                Registrar varios gastos
                <button type="button" onClick={onClose} aria-label="Cerrar" className="p-1 rounded-lg hover:bg-neutral-100">
                  <XMarkIcon className="w-5 h-5 text-neutral-500" />
                </button>
              </Dialog.Title>
              <div className="max-w-md"><TipoRegistro actual="varios" onCambiar={onCambiarTipo} /></div>

              <datalist id="sugerencias-lote">
                {sugerencias.slice(0, 100).map((s) => <option key={s.descripcion} value={s.descripcion} />)}
              </datalist>

              <div className="mt-4 hidden md:grid grid-cols-12 gap-2 px-1 text-sm font-medium text-neutral-600">
                <span className="col-span-2">Fecha</span>
                <span className="col-span-3">Descripción</span>
                <span className="col-span-2">Monto</span>
                <span className="col-span-2">Categoría</span>
                <span className="col-span-3">Medio de pago</span>
              </div>

              <div className="mt-2 max-h-[50vh] overflow-y-auto space-y-3 p-1">
                {filas.map((fila, indice) => {
                  const faltantes = faltantesDe(fila);
                  const clase = (campo) =>
                    `form-input py-2 px-2 text-sm ${mostrarFaltantes && !estaVacia(fila) && faltantes[campo] ? '!border-danger-500 !bg-danger-50' : ''}`;
                  const subcategoria = categorias
                    .find((c) => c.id === Number(fila.categoriaId))
                    ?.subcategorias?.find((s) => s.id === Number(fila.subcategoriaId));
                  const detalle = [subcategoria?.nombre, getLabel(CON_QUIEN, fila.conQuien)].filter(Boolean).join(' • ');
                  return (
                    <div key={fila.id} data-testid="fila-lote" className="border-b border-neutral-200 pb-3 md:border-0 md:pb-0">
                      <div className="grid grid-cols-[7.75rem_1fr_4.5rem] md:grid-cols-12 gap-2 items-center">
                        <div className="md:col-span-2">
                          <input type="date" aria-label="Fecha" value={fila.fecha} onChange={(e) => cambiar(fila.id, { fecha: e.target.value })} className={clase('fecha')} />
                        </div>
                        <div className="md:col-span-3">
                          <input
                            type="text"
                            aria-label="Descripción"
                            placeholder="Descripción"
                            maxLength={255}
                            list="sugerencias-lote"
                            autoComplete="off"
                            ref={(el) => { descripciones.current[fila.id] = el; }}
                            value={fila.descripcion}
                            onChange={(e) => cambiarDescripcion(fila, e.target.value)}
                            className={clase('descripcion')}
                          />
                        </div>
                        <div className="md:col-span-2">
                          <input
                            type="number"
                            aria-label="Monto"
                            placeholder="0.00"
                            step="0.01"
                            min="0"
                            inputMode="decimal"
                            value={fila.monto}
                            onChange={(e) => cambiar(fila.id, { monto: e.target.value })}
                            onKeyDown={(e) => alPresionarTecla(e, indice)}
                            className={clase('monto')}
                          />
                        </div>
                        <div className="col-span-3 flex gap-2 md:contents">
                          <div className="flex-1 min-w-0 md:col-span-2">
                            <select
                              aria-label="Categoría"
                              value={fila.categoriaId}
                              onChange={(e) => cambiar(fila.id, { categoriaId: e.target.value, subcategoriaId: '', categoriaAMano: true })}
                              className={clase('categoriaId')}
                            >
                              <option value="">Categoría</option>
                              {categorias.map((c) => <option key={c.id} value={c.id}>{c.icono} {c.nombre}</option>)}
                            </select>
                          </div>
                          <div className="flex-1 min-w-0 md:col-span-3 flex items-center gap-1">
                            <select
                              aria-label="Medio de pago"
                              value={medioDe(fila)}
                              onChange={(e) => cambiar(fila.id, { metodoPagoId: e.target.value })}
                              className={clase('metodoPagoId')}
                            >
                              <option value="">Medio</option>
                              {metodosPago.map((m) => <option key={m.id} value={m.id}>{m.icono} {m.nombre}</option>)}
                            </select>
                            <button
                              type="button"
                              aria-label="Quitar fila"
                              disabled={filas.length === 1}
                              onClick={() => setFilas(filas.filter((f) => f.id !== fila.id))}
                              className="p-2 text-neutral-400 hover:text-danger-600 disabled:opacity-30"
                            >
                              <TrashIcon className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                      {detalle && <p className="mt-1 text-xs text-neutral-500">{detalle}</p>}
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={agregarFila}
                className="mt-3 w-full flex items-center justify-center gap-2 rounded-lg border-2 border-dashed border-neutral-300 py-2 text-sm font-medium text-neutral-600 hover:border-primary-500 hover:text-primary-600 transition-colors"
              >
                <PlusIcon className="w-4 h-4" /> Agregar otro
              </button>

              <p className="mt-4 text-sm text-neutral-600">
                Total: <span className="font-semibold text-danger-600">{formatCurrency(total)}</span>
                {mostrarFaltantes && incompletas > 0 && (
                  <span className="ml-2 text-danger-600">
                    Completa lo marcado en rojo ({incompletas} {incompletas === 1 ? 'gasto' : 'gastos'})
                  </span>
                )}
              </p>
              <div className="mt-3 flex space-x-3">
                <button type="button" onClick={onClose} className="flex-1 btn-outline py-2">Cancelar</button>
                <button type="button" onClick={guardar} disabled={loading || llenas.length === 0} className="flex-1 btn-primary py-2">
                  {loading ? 'Guardando…' : `Guardar${llenas.length ? ` (${llenas.length})` : ''}`}
                </button>
              </div>
            </Dialog.Panel>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
};

export default LoteModal;

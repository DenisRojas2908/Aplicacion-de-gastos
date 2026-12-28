import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Dialog, Transition } from '@headlessui/react';
import { Fragment } from 'react';
import { XMarkIcon } from '@heroicons/react/24/outline';
import axios from '../utils/axios';
import { getTodayInputDate, toInputDate } from '../utils/formatters';
import { buscarSugerencia } from '../utils/registro';
import ConQuienSelector from './ConQuienSelector';
import TipoRegistro from './TipoRegistro';
import toast from 'react-hot-toast';

const gastoVacio = (metodoPagoId, fecha) => ({
  categoriaId: '',
  subcategoriaId: '',
  metodoPagoId: metodoPagoId || '',
  monto: '',
  descripcion: '',
  conQuien: '',
  fecha: fecha || getTodayInputDate(),
});

const clasificacionDe = (sugerencia) => ({
  categoriaId: sugerencia.categoria_id,
  subcategoriaId: sugerencia.subcategoria_id || '',
  conQuien: sugerencia.con_quien || '',
});

const GastoModal = ({ isOpen, onClose, onSave, onCambiarTipo, gasto, categorias, metodosPago, sugerencias = [], metodoPagoHabitualId }) => {
  const [formData, setFormData] = useState(gastoVacio());
  // Si la clasificación se eligió a mano, las sugerencias ya no la cambian.
  const [clasificadoAMano, setClasificadoAMano] = useState(false);
  const descripcionRef = useRef(null);
  const montoRef = useRef(null);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (gasto) {
      setFormData({
        categoriaId: gasto.categoria_id,
        subcategoriaId: gasto.subcategoria_id || '',
        conQuien: gasto.con_quien || '',
        metodoPagoId: gasto.metodo_pago_id,
        monto: gasto.monto,
        descripcion: gasto.descripcion,
        fecha: toInputDate(gasto.fecha),
      });
    } else {
      setFormData(gastoVacio());
    }
    setClasificadoAMano(false);
    setErrors({});
  }, [gasto, isOpen]);

  // Las sugerencias pueden llegar después de abrir el formulario.
  useEffect(() => {
    if (isOpen && !gasto && metodoPagoHabitualId) {
      setFormData(prev => (prev.metodoPagoId ? prev : { ...prev, metodoPagoId: metodoPagoHabitualId }));
    }
  }, [isOpen, gasto, metodoPagoHabitualId]);

  const frecuentes = sugerencias.filter(s => s.usos_recientes >= 2).slice(0, 8);
  const subcategorias = categorias.find(c => c.id === Number(formData.categoriaId))?.subcategorias || [];
  const categoriaElegida = categorias.find(c => c.id === Number(formData.categoriaId))?.nombre;
  const esCategoriaPareja = categoriaElegida === 'Pareja';
  const esCategoriaPrestamo = ['Préstamos a terceros', 'Deudas'].includes(categoriaElegida);

  const usarFrecuente = (sugerencia) => {
    setFormData(prev => ({
      ...prev,
      ...clasificacionDe(sugerencia),
      descripcion: sugerencia.descripcion,
      monto: sugerencia.monto,
    }));
    setErrors({});
    montoRef.current?.focus();
    montoRef.current?.select();
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    const cambios = { [name]: value };
    if (name === 'categoriaId') {
      cambios.subcategoriaId = '';
      setClasificadoAMano(true);
    }
    if (name === 'descripcion' && !gasto && !clasificadoAMano) {
      const sugerencia = buscarSugerencia(value, sugerencias);
      if (sugerencia) Object.assign(cambios, clasificacionDe(sugerencia));
    }
    setFormData(prev => ({ ...prev, ...cambios }));
    // Clear error when user starts typing
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: '',
      }));
    }
  };

  const validateForm = () => {
    const newErrors = {};
    
    if (!formData.categoriaId) {
      newErrors.categoriaId = 'La categoría es requerida';
    }
    
    if (!formData.metodoPagoId) {
      newErrors.metodoPagoId = 'El método de pago es requerido';
    }
    
    if (!formData.monto) {
      newErrors.monto = 'El monto es requerido';
    } else if (parseFloat(formData.monto) <= 0) {
      newErrors.monto = 'El monto debe ser mayor a 0';
    }
    
    if (!formData.descripcion.trim()) {
      newErrors.descripcion = 'La descripción es requerida';
    }
    
    if (!formData.fecha) {
      newErrors.fecha = 'La fecha es requerida';
    }
    
    return newErrors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const agregarOtro = e.nativeEvent.submitter?.name === 'agregarOtro';
    
    const newErrors = validateForm();
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setLoading(true);

    const datos = {
      categoriaId: parseInt(formData.categoriaId),
      subcategoriaId: formData.subcategoriaId ? parseInt(formData.subcategoriaId) : null,
      metodoPagoId: parseInt(formData.metodoPagoId),
      monto: parseFloat(formData.monto),
      descripcion: formData.descripcion.trim(),
      conQuien: formData.conQuien || null,
      fecha: formData.fecha,
    };

    try {
      if (gasto) {
        // Update existing gasto
        await axios.put(`/gastos/${gasto.id}`, datos);
        toast.success('Gasto actualizado exitosamente');
      } else {
        // Create new gasto
        await axios.post('/gastos', datos);
        toast.success('Gasto creado exitosamente');
      }
      
      onSave({ mantenerAbierto: agregarOtro });
      if (agregarOtro) {
        // Se conservan fecha y medio de pago: al registrar varios suelen repetirse.
        setFormData(prev => gastoVacio(prev.metodoPagoId, prev.fecha));
        setClasificadoAMano(false);
        descripcionRef.current?.focus();
      }
    } catch (error) {
      console.error('Error saving gasto:', error);
      const message = error.response?.data?.error || 'Error al guardar el gasto';
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={onClose}>
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-200"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black bg-opacity-30" />
        </Transition.Child>

        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4 text-center">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0 scale-95"
              enterTo="opacity-100 scale-100"
              leave="ease-in duration-200"
              leaveFrom="opacity-100 scale-100"
              leaveTo="opacity-0 scale-95"
            >
              <Dialog.Panel className="w-full max-w-md transform overflow-hidden rounded-2xl bg-white p-6 text-left align-middle shadow-xl transition-all">
                <Dialog.Title
                  as="h3"
                  className="text-lg font-semibold leading-6 text-neutral-900 flex items-center justify-between"
                >
                  {gasto ? 'Editar Gasto' : 'Nuevo Gasto'}
                  <button
                    onClick={onClose}
                    className="p-1 rounded-lg hover:bg-neutral-100 transition-colors"
                  >
                    <XMarkIcon className="w-5 h-5 text-neutral-500" />
                  </button>
                </Dialog.Title>
                {!gasto && <TipoRegistro actual="gasto" onCambiar={onCambiarTipo} />}

                <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                  {!gasto && frecuentes.length > 0 && (
                    <div>
                      <p className="form-label">Frecuentes</p>
                      <div className="flex flex-wrap gap-2">
                        {frecuentes.map(s => (
                          <button
                            key={s.descripcion}
                            type="button"
                            onClick={() => usarFrecuente(s)}
                            className="px-3 py-1.5 rounded-full bg-neutral-100 text-sm text-neutral-700 hover:bg-primary-100 transition-colors"
                          >
                            {s.descripcion}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Descripción */}
                  <div>
                    <label className="form-label">Descripción</label>
                    <input
                      type="text"
                      name="descripcion"
                      value={formData.descripcion}
                      onChange={handleChange}
                      placeholder="Ej: Almuerzo en restaurante"
                      ref={descripcionRef}
                      list="sugerencias-gasto"
                      autoComplete="off"
                      className={`form-input ${errors.descripcion ? 'border-danger-500' : ''}`}
                    />
                    <datalist id="sugerencias-gasto">
                      {sugerencias.slice(0, 100).map(s => <option key={s.descripcion} value={s.descripcion} />)}
                    </datalist>
                    {errors.descripcion && (
                      <p className="mt-1 text-sm text-danger-600">{errors.descripcion}</p>
                    )}
                  </div>

                  {/* Monto */}
                  <div>
                    <label className="form-label">Monto</label>
                    <input
                      type="number"
                      name="monto"
                      value={formData.monto}
                      onChange={handleChange}
                      step="0.01"
                      min="0"
                      placeholder="0.00"
                      ref={montoRef}
                      className={`form-input ${errors.monto ? 'border-danger-500' : ''}`}
                    />
                    {errors.monto && (
                      <p className="mt-1 text-sm text-danger-600">{errors.monto}</p>
                    )}
                  </div>

                  {/* Categoría */}
                  <div>
                    <label className="form-label">Categoría</label>
                    <select
                      name="categoriaId"
                      value={formData.categoriaId}
                      onChange={handleChange}
                      className={`form-input ${errors.categoriaId ? 'border-danger-500' : ''}`}
                    >
                      <option value="">Seleccionar categoría</option>
                      {categorias.map(cat => (
                        <option key={cat.id} value={cat.id}>
                          {cat.icono} {cat.nombre}
                        </option>
                      ))}
                    </select>
                    {errors.categoriaId && (
                      <p className="mt-1 text-sm text-danger-600">{errors.categoriaId}</p>
                    )}
                  </div>

                  {esCategoriaPareja && (
                    <p className="rounded-lg bg-primary-50 p-3 text-sm text-primary-800">
                      Tip: elige qué compraste (Comida, Entretenimiento…) y marca «Pareja» abajo. Así verás ambos totales.
                    </p>
                  )}

                  {esCategoriaPrestamo && (
                    <p className="rounded-lg bg-primary-50 p-3 text-sm text-primary-800">
                      ¿Es dinero que prestaste o que debías? <Link to="/prestamos" onClick={onClose} className="font-medium underline">Anótalo en Préstamos</Link> para que no cuente como gasto.
                    </p>
                  )}

                  {/* Subcategoría */}
                  {subcategorias.length > 0 && (
                    <div>
                      <label className="form-label">Subcategoría <span className="font-normal text-neutral-400">(opcional)</span></label>
                      <select
                        name="subcategoriaId"
                        value={formData.subcategoriaId}
                        onChange={handleChange}
                        className="form-input"
                      >
                        <option value="">Sin subcategoría</option>
                        {subcategorias.map(s => (
                          <option key={s.id} value={s.id}>{s.nombre}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Con quién */}
                  <div>
                    <p className="form-label">Con quién <span className="font-normal text-neutral-400">(opcional)</span></p>
                    <ConQuienSelector
                      value={formData.conQuien}
                      onChange={(conQuien) => {
                        setClasificadoAMano(true);
                        setFormData(prev => ({ ...prev, conQuien }));
                      }}
                    />
                  </div>

                  {/* Método de pago */}
                  <div>
                    <label className="form-label">Método de pago</label>
                    <select
                      name="metodoPagoId"
                      value={formData.metodoPagoId}
                      onChange={handleChange}
                      className={`form-input ${errors.metodoPagoId ? 'border-danger-500' : ''}`}
                    >
                      <option value="">Seleccionar método</option>
                      {metodosPago.map(mp => (
                        <option key={mp.id} value={mp.id}>
                          {mp.icono} {mp.nombre}
                        </option>
                      ))}
                    </select>
                    {errors.metodoPagoId && (
                      <p className="mt-1 text-sm text-danger-600">{errors.metodoPagoId}</p>
                    )}
                  </div>

                  {/* Fecha */}
                  <div>
                    <label className="form-label">Fecha</label>
                    <input
                      type="date"
                      name="fecha"
                      value={formData.fecha}
                      onChange={handleChange}
                      className={`form-input ${errors.fecha ? 'border-danger-500' : ''}`}
                    />
                    {errors.fecha && (
                      <p className="mt-1 text-sm text-danger-600">{errors.fecha}</p>
                    )}
                  </div>

                  {/* Botones */}
                  <div className="flex space-x-3 pt-4">
                    <button
                      type="button"
                      onClick={onClose}
                      className="flex-1 btn-outline py-2"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={loading}
                      className="flex-1 btn-primary py-2"
                    >
                      {loading ? (
                        <div className="flex items-center justify-center">
                          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        </div>
                      ) : (
                        gasto ? 'Actualizar' : 'Guardar'
                      )}
                    </button>
                  </div>

                  {!gasto && (
                    <button
                      type="submit"
                      name="agregarOtro"
                      disabled={loading}
                      className="w-full btn-ghost py-2"
                    >
                      Guardar y agregar otro
                    </button>
                  )}
                </form>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
};

export default GastoModal;
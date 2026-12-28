-- Etapa 4: metas de ahorro y presupuesto por categoría.
-- Solo agrega: no modifica ni borra gastos o ingresos existentes. Se puede ejecutar más de una vez.
-- Debe aplicarse ANTES de desplegar el backend que la usa.

BEGIN;

-- Un límite rige desde su mes hasta que haya otro más reciente. Monto 0 = sin límite.
CREATE UNIQUE INDEX IF NOT EXISTS presupuestos_usuario_categoria_mes_key ON presupuestos (usuario_id, categoria_id, anio, mes);

CREATE TABLE IF NOT EXISTS metas_ahorro (
    id SERIAL PRIMARY KEY,
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    nombre VARCHAR(60) NOT NULL,
    lugar VARCHAR(60),
    objetivo DECIMAL(10,2) CHECK (objetivo > 0),
    fecha_objetivo DATE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS metas_ahorro_usuario_idx ON metas_ahorro (usuario_id);

CREATE TABLE IF NOT EXISTS ahorro_movimientos (
    id SERIAL PRIMARY KEY,
    meta_id INTEGER NOT NULL REFERENCES metas_ahorro(id) ON DELETE CASCADE,
    -- 'inicial' es lo que ya tenía al crear la meta: no cuenta como ahorro del mes.
    tipo VARCHAR(10) NOT NULL CHECK (tipo IN ('inicial', 'aporte', 'retiro')),
    monto DECIMAL(10,2) NOT NULL CHECK (monto > 0),
    descripcion VARCHAR(255),
    fecha DATE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS ahorro_movimientos_meta_idx ON ahorro_movimientos (meta_id, fecha);

ALTER TABLE metas_ahorro ENABLE ROW LEVEL SECURITY;
ALTER TABLE ahorro_movimientos ENABLE ROW LEVEL SECURITY;

COMMIT;

-- Etapa 2: préstamos por persona. No cuentan como gasto ni como ingreso.
-- Solo agrega: no modifica ni borra gastos o ingresos existentes. Se puede ejecutar más de una vez.
-- Debe aplicarse ANTES de desplegar el backend que la usa.

BEGIN;

CREATE TABLE IF NOT EXISTS personas (
    id SERIAL PRIMARY KEY,
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    nombre VARCHAR(60) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (id, usuario_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS personas_usuario_nombre_key ON personas (usuario_id, LOWER(nombre));

CREATE TABLE IF NOT EXISTS prestamo_movimientos (
    id SERIAL PRIMARY KEY,
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    persona_id INTEGER,
    tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('preste', 'me_pago', 'me_prestaron', 'pague', 'perdonado')),
    monto DECIMAL(10,2) NOT NULL CHECK (monto > 0),
    descripcion VARCHAR(255),
    fecha DATE NOT NULL,
    -- Registro antiguo que ya quedó a mano: se guarda, pero no afecta el saldo.
    saldado BOOLEAN NOT NULL DEFAULT FALSE,
    -- Gasto creado al dar un préstamo por perdido. Si se borra el gasto, la deuda reaparece.
    gasto_id INTEGER REFERENCES gastos(id) ON DELETE CASCADE,
    -- Copia del gasto o ingreso del que salió, para poder deshacer el cambio.
    origen_tabla VARCHAR(10) CHECK (origen_tabla IN ('gasto', 'ingreso')),
    origen JSONB,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    -- La persona debe ser del mismo usuario.
    FOREIGN KEY (persona_id, usuario_id) REFERENCES personas (id, usuario_id),
    CHECK (saldado OR persona_id IS NOT NULL),
    CHECK ((origen_tabla IS NULL) = (origen IS NULL))
);
CREATE INDEX IF NOT EXISTS prestamo_movimientos_usuario_idx ON prestamo_movimientos (usuario_id, persona_id);
CREATE INDEX IF NOT EXISTS prestamo_movimientos_gasto_idx ON prestamo_movimientos (gasto_id) WHERE gasto_id IS NOT NULL;

ALTER TABLE personas ENABLE ROW LEVEL SECURITY;
ALTER TABLE prestamo_movimientos ENABLE ROW LEVEL SECURITY;

-- Marca los registros que el usuario ya confirmó como gasto o ingreso real.
ALTER TABLE gastos ADD COLUMN IF NOT EXISTS prestamo_revisado BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE ingresos ADD COLUMN IF NOT EXISTS prestamo_revisado BOOLEAN NOT NULL DEFAULT FALSE;

COMMIT;

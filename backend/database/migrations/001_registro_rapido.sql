-- Etapa 1: subcategorías, "con quién", tipo de ingreso y medios de pago al día.
-- Solo agrega: no modifica ni borra gastos o ingresos existentes. Se puede ejecutar más de una vez.
-- Debe aplicarse ANTES de desplegar el backend que la usa.

BEGIN;

CREATE TABLE IF NOT EXISTS subcategorias (
    id SERIAL PRIMARY KEY,
    categoria_id INTEGER NOT NULL REFERENCES categorias(id),
    nombre VARCHAR(50) NOT NULL,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (categoria_id, nombre),
    UNIQUE (id, categoria_id) -- la necesita la clave foránea compuesta de gastos
);
ALTER TABLE subcategorias ENABLE ROW LEVEL SECURITY;

ALTER TABLE gastos ADD COLUMN IF NOT EXISTS subcategoria_id INTEGER;
ALTER TABLE gastos ADD COLUMN IF NOT EXISTS con_quien VARCHAR(20);
ALTER TABLE ingresos ADD COLUMN IF NOT EXISTS tipo VARCHAR(20);
ALTER TABLE metodos_pago ADD COLUMN IF NOT EXISTS orden INTEGER NOT NULL DEFAULT 100;

-- La clave compuesta garantiza que la subcategoría pertenezca a la categoría del gasto.
ALTER TABLE gastos DROP CONSTRAINT IF EXISTS gastos_subcategoria_fkey;
ALTER TABLE gastos ADD CONSTRAINT gastos_subcategoria_fkey
    FOREIGN KEY (subcategoria_id, categoria_id) REFERENCES subcategorias (id, categoria_id);
ALTER TABLE gastos DROP CONSTRAINT IF EXISTS gastos_con_quien_check;
ALTER TABLE gastos ADD CONSTRAINT gastos_con_quien_check
    CHECK (con_quien IN ('pareja', 'familia', 'amigos'));
ALTER TABLE ingresos DROP CONSTRAINT IF EXISTS ingresos_tipo_check;
ALTER TABLE ingresos ADD CONSTRAINT ingresos_tipo_check
    CHECK (tipo IN ('fijo', 'extra', 'regalo', 'devolucion'));

INSERT INTO subcategorias (categoria_id, nombre)
SELECT c.id, s.nombre
FROM (VALUES
    ('comida', 'Almuerzo'), ('comida', 'Cena'), ('comida', 'Snacks y postres'),
    ('comida', 'Restaurante y delivery'), ('comida', 'Mercado'),
    ('transporte', 'Metropolitano'), ('transporte', 'Pasaje'), ('transporte', 'Moto'), ('transporte', 'Taxi'),
    ('servicios', 'Internet y línea'), ('servicios', 'Gas'), ('servicios', 'Suscripciones'),
    ('servicios', 'Casa'), ('servicios', 'Mascotas'),
    ('compras', 'Ropa'), ('compras', 'Tecnología'), ('compras', 'Educación'),
    ('compras', 'Regalos'), ('compras', 'Hogar'),
    ('entretenimiento', 'Cine'), ('entretenimiento', 'Salidas'), ('entretenimiento', 'Juegos y apuestas'),
    ('cuidado personal', 'Higiene'), ('cuidado personal', 'Corte de cabello'),
    ('salud', 'Medicinas'), ('salud', 'Consultas'), ('salud', 'Seguro')
) AS s (categoria, nombre)
JOIN categorias c ON LOWER(c.nombre) = s.categoria AND c.tipo = 'gasto'
ON CONFLICT (categoria_id, nombre) DO NOTHING;

INSERT INTO metodos_pago (nombre, descripcion, icono)
VALUES
    ('SIP', 'Billetera digital SIP', '🟣'),
    ('Efectibank', 'Pagos desde la cuenta Efectibank', '🏦')
ON CONFLICT (nombre) DO NOTHING;

UPDATE metodos_pago SET orden = CASE nombre
    WHEN 'Plin' THEN 1
    WHEN 'Yape' THEN 2
    WHEN 'SIP' THEN 3
    WHEN 'Efectibank' THEN 4
    WHEN 'Tarjeta de Crédito' THEN 5
    WHEN 'Tarjeta de Débito' THEN 6
    WHEN 'Efectivo' THEN 7
    ELSE 100
END;

COMMIT;

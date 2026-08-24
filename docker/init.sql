CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS timescaledb;

CREATE TABLE IF NOT EXISTS feeders (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    substation_name VARCHAR(255) NOT NULL,
    voltage_rating VARCHAR(50) DEFAULT '11kV',
    geom geometry(LineString, 4326)
);

CREATE TABLE IF NOT EXISTS transformers (
    id SERIAL PRIMARY KEY,
    device_id INT UNIQUE NOT NULL,
    metadata JSONB,
    rating_kva INT CHECK (rating_kva BETWEEN 16 AND 250),
    qr_key VARCHAR(255) UNIQUE,
    geom geometry(Point, 4326)
);

CREATE TABLE IF NOT EXISTS telemetry (
    time TIMESTAMPTZ NOT NULL,
    device_id INT NOT NULL REFERENCES transformers(device_id),
    thi_score SMALLINT CHECK (thi_score >= 0 AND thi_score <= 100),
    fault_code SMALLINT,
    confidence SMALLINT CHECK (confidence >= 0 AND confidence <= 100),
    h3_ratio FLOAT,
    h5_ratio FLOAT,
    delta_t_celsius FLOAT
);
SELECT create_hypertable('telemetry', 'time', if_not_exists => TRUE);

CREATE TABLE IF NOT EXISTS dispatch_tickets (
    id UUID PRIMARY KEY,
    transformer_id INT NOT NULL REFERENCES transformers(id),
    status VARCHAR(50) CHECK (status IN ('PENDING', 'DISPATCHED', 'RESOLVED')),
    priority VARCHAR(50) CHECK (priority IN ('AMBER', 'RED', 'CRITICAL')),
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    resolved_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL CHECK (role IN ('DISCOM_ENGINEER', 'SUBSTATION_ADMIN', 'FIELD_LINEMAN')),
    phone VARCHAR(50),
    created_at TIMESTAMPTZ DEFAULT NOW()
);


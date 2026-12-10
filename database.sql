CREATE DATABASE IF NOT EXISTS anesthtrack
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;

USE anesthtrack;

CREATE TABLE usuarios (
    id_usuario INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    correo VARCHAR(120) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    rol ENUM('admin','biomedico') DEFAULT 'biomedico',
    activo BOOLEAN DEFAULT TRUE,
    fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE areas (
    id_area INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    ubicacion VARCHAR(150),
    descripcion TEXT
);

CREATE TABLE equipos (
    id_equipo INT AUTO_INCREMENT PRIMARY KEY,
    numero_inventario VARCHAR(50) NOT NULL UNIQUE,
    fabricante VARCHAR(80) NOT NULL,
    modelo VARCHAR(100) NOT NULL,
    numero_serie VARCHAR(100) NOT NULL UNIQUE,
    fecha_adquisicion DATE,
    estado ENUM('Disponible','Pendiente de evaluacion','Fuera de servicio','En mantenimiento') DEFAULT 'Disponible',
    id_area INT,
    observaciones TEXT,
    fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_area) REFERENCES areas(id_area)
);

CREATE TABLE protocolos (
    id_protocolo INT AUTO_INCREMENT PRIMARY KEY,
    fabricante VARCHAR(80) NOT NULL,
    modelo VARCHAR(100) NOT NULL,
    nombre VARCHAR(150) NOT NULL,
    version_manual VARCHAR(100),
    tipo ENUM('Diaria','Semanal','Previa al uso') NOT NULL,
    descripcion TEXT,
    activo BOOLEAN DEFAULT TRUE
);

CREATE TABLE puntos_protocolo (
    id_punto INT AUTO_INCREMENT PRIMARY KEY,
    id_protocolo INT NOT NULL,
    descripcion VARCHAR(255) NOT NULL,
    orden INT NOT NULL,
    obligatorio BOOLEAN DEFAULT TRUE,
    FOREIGN KEY (id_protocolo) REFERENCES protocolos(id_protocolo) ON DELETE CASCADE
);

CREATE TABLE verificaciones (
    id_verificacion INT AUTO_INCREMENT PRIMARY KEY,
    id_equipo INT NOT NULL,
    id_protocolo INT NOT NULL,
    id_usuario INT NOT NULL,
    fecha_hora TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    resultado ENUM('Aprobada','No aprobada','Pendiente') DEFAULT 'Pendiente',
    observaciones TEXT,
    FOREIGN KEY (id_equipo) REFERENCES equipos(id_equipo),
    FOREIGN KEY (id_protocolo) REFERENCES protocolos(id_protocolo),
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario)
);

CREATE TABLE detalle_verificaciones (
    id_detalle INT AUTO_INCREMENT PRIMARY KEY,
    id_verificacion INT NOT NULL,
    id_punto INT NOT NULL,
    resultado ENUM('Aprobado','No aprobado','No aplica') NOT NULL,
    observaciones TEXT,
    FOREIGN KEY (id_verificacion) REFERENCES verificaciones(id_verificacion) ON DELETE CASCADE,
    FOREIGN KEY (id_punto) REFERENCES puntos_protocolo(id_punto)
);

CREATE TABLE fallas (
    id_falla INT AUTO_INCREMENT PRIMARY KEY,
    id_equipo INT NOT NULL,
    id_usuario INT NOT NULL,
    fecha_reporte TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    descripcion TEXT NOT NULL,
    nivel ENUM('Bajo','Medio','Alto') NOT NULL,
    estado ENUM('Reportada','En revision','Resuelta') DEFAULT 'Reportada',
    FOREIGN KEY (id_equipo) REFERENCES equipos(id_equipo),
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario)
);

CREATE TABLE mantenimientos (
    id_mantenimiento INT AUTO_INCREMENT PRIMARY KEY,
    id_equipo INT NOT NULL,
    id_usuario INT NOT NULL,
    tipo ENUM('Preventivo','Correctivo') NOT NULL,
    fecha_mantenimiento DATE NOT NULL,
    descripcion TEXT NOT NULL,
    actividades_realizadas TEXT,
    resultado VARCHAR(150),
    costo DECIMAL(10,2),
    FOREIGN KEY (id_equipo) REFERENCES equipos(id_equipo),
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario)
);

CREATE TABLE calibraciones (
    id_calibracion INT AUTO_INCREMENT PRIMARY KEY,
    id_equipo INT NOT NULL,
    fecha_calibracion DATE NOT NULL,
    proxima_fecha DATE,
    resultado VARCHAR(150),
    certificado VARCHAR(255),
    observaciones TEXT,
    FOREIGN KEY (id_equipo) REFERENCES equipos(id_equipo)
);

CREATE TABLE documentos (
    id_documento INT AUTO_INCREMENT PRIMARY KEY,
    id_equipo INT NOT NULL,
    id_usuario INT NOT NULL,
    nombre_archivo VARCHAR(180) NOT NULL,
    tipo_archivo ENUM('PDF','Excel') NOT NULL,
    ruta_archivo VARCHAR(255) NOT NULL,
    fecha_carga TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_equipo) REFERENCES equipos(id_equipo),
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario)
);

INSERT INTO areas (nombre, ubicacion, descripcion) VALUES
('Quirófano','Área quirúrgica','Equipos utilizados en quirófano'),
('Ingeniería Biomédica','Área técnica','Gestión y mantenimiento de equipos');

INSERT INTO protocolos
(fabricante, modelo, nombre, version_manual, tipo, descripcion)
VALUES
('Dräger','Fabius GS premium','Verificación diaria','Software 3.n','Diaria','Referencia pendiente de cotejo con manual oficial'),
('GE HealthCare','Aisys CS2','Verificación previa al uso','Software Revision 11','Previa al uso','Referencia pendiente de cotejo con manual oficial'),
('Dräger','Fabius GS premium','Revisión semanal','Protocolo interno','Semanal','Seguimiento técnico interno'),
('GE HealthCare','Aisys CS2','Revisión semanal','Protocolo interno','Semanal','Seguimiento técnico interno');

CREATE VIEW vista_equipos AS
SELECT e.id_equipo, e.numero_inventario, e.fabricante, e.modelo,
       e.numero_serie, e.estado, a.nombre AS area
FROM equipos e
LEFT JOIN areas a ON e.id_area = a.id_area;

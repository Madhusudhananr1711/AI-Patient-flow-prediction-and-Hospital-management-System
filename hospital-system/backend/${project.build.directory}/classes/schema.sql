CREATE DATABASE IF NOT EXISTS hospital_db;
USE hospital_db;

CREATE TABLE IF NOT EXISTS users (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    username   VARCHAR(50)  NOT NULL UNIQUE,
    password   VARCHAR(255) NOT NULL,
    full_name  VARCHAR(100) NOT NULL,
    email      VARCHAR(100) NOT NULL UNIQUE,
    phone      VARCHAR(20),
    role       ENUM('ADMIN','DOCTOR','NURSE','AMBULANCE_DRIVER') NOT NULL,
    department VARCHAR(100),
    is_active  BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS beds (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    bed_number  VARCHAR(20) NOT NULL UNIQUE,
    ward        VARCHAR(100) NOT NULL,
    department  VARCHAR(100) NOT NULL,
    bed_type    ENUM('GENERAL','ICU','EMERGENCY','PRIVATE','SEMI_PRIVATE') DEFAULT 'GENERAL',
    status      ENUM('AVAILABLE','OCCUPIED','RESERVED','MAINTENANCE') DEFAULT 'AVAILABLE',
    floor       INT DEFAULT 1,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS patients (
    id                 BIGINT AUTO_INCREMENT PRIMARY KEY,
    patient_id         VARCHAR(20) NOT NULL UNIQUE,
    full_name          VARCHAR(100) NOT NULL,
    age                INT NOT NULL,
    gender             ENUM('MALE','FEMALE','OTHER') NOT NULL,
    phone              VARCHAR(20),
    address            TEXT,
    blood_group        VARCHAR(5),
    emergency_contact  VARCHAR(100),
    admission_time     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    discharge_time     TIMESTAMP NULL,
    department         VARCHAR(100) NOT NULL,
    status             ENUM('ADMITTED','DISCHARGED','IN_QUEUE','TRANSFERRED') DEFAULT 'IN_QUEUE',
    severity_level     ENUM('LOW','MEDIUM','HIGH','CRITICAL') DEFAULT 'MEDIUM',
    severity_score     DOUBLE DEFAULT 0.0,
    predicted_stay_days INT DEFAULT 1,
    heart_rate         INT,
    blood_pressure_sys INT,
    blood_pressure_dia INT,
    temperature        DOUBLE,
    oxygen_saturation  DOUBLE,
    respiratory_rate   INT,
    bed_id             BIGINT NULL,
    doctor_id          BIGINT NULL,
    booked_by_driver   BIGINT NULL,
    notes              TEXT,
    created_at         TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at         TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (bed_id)    REFERENCES beds(id) ON DELETE SET NULL,
    FOREIGN KEY (doctor_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS ambulance_bookings (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    driver_id       BIGINT NOT NULL,
    patient_name    VARCHAR(100) NOT NULL,
    patient_age     INT,
    gender          ENUM('MALE','FEMALE','OTHER'),
    pickup_location TEXT,
    department      VARCHAR(100),
    heart_rate      INT,
    blood_pressure  VARCHAR(20),
    temperature     DOUBLE,
    oxygen_sat      DOUBLE,
    symptoms        TEXT,
    severity_level  ENUM('LOW','MEDIUM','HIGH','CRITICAL') DEFAULT 'MEDIUM',
    severity_score  DOUBLE DEFAULT 0.0,
    bed_id          BIGINT NULL,
    status          ENUM('PENDING','BED_RESERVED','ARRIVED','COMPLETED','CANCELLED') DEFAULT 'PENDING',
    booked_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    arrived_at      TIMESTAMP NULL,
    FOREIGN KEY (driver_id) REFERENCES users(id),
    FOREIGN KEY (bed_id)    REFERENCES beds(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS patient_flow_predictions (
    id               BIGINT AUTO_INCREMENT PRIMARY KEY,
    prediction_date  DATE NOT NULL,
    department       VARCHAR(100) NOT NULL,
    predicted_inflow INT NOT NULL,
    confidence_score DOUBLE,
    created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uniq_date_dept (prediction_date, department)
);

-- Seed users (password for all: Admin@123)
INSERT IGNORE INTO users (username,password,full_name,email,phone,role,department) VALUES
('admin',    '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy','System Administrator','admin@hospital.com',   '9876543210','ADMIN',           'Administration'),
('dr_kumar', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy','Dr. Rajesh Kumar',    'dr.kumar@hospital.com', '9876543211','DOCTOR',          'Emergency'),
('dr_priya', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy','Dr. Priya Sharma',    'dr.priya@hospital.com', '9876543212','DOCTOR',          'Cardiology'),
('dr_arjun', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy','Dr. Arjun Mehta',     'dr.arjun@hospital.com', '9876543213','DOCTOR',          'Orthopedics'),
('nurse_sita','$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy','Nurse Sita Devi',    'sita@hospital.com',     '9876543214','NURSE',           'Emergency'),
('nurse_ram', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy','Nurse Ram Prasad',   'ram@hospital.com',      '9876543215','NURSE',           'General Ward'),
('amb_vijay', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy','Vijay Ambulance',    'vijay@hospital.com',    '9876543216','AMBULANCE_DRIVER',NULL);

-- Seed beds
INSERT IGNORE INTO beds (bed_number,ward,department,bed_type,status,floor) VALUES
('E-001','Emergency Ward','Emergency','EMERGENCY','AVAILABLE',1),
('E-002','Emergency Ward','Emergency','EMERGENCY','OCCUPIED', 1),
('E-003','Emergency Ward','Emergency','EMERGENCY','AVAILABLE',1),
('C-001','Cardiology Ward','Cardiology','ICU','AVAILABLE',2),
('C-002','Cardiology Ward','Cardiology','ICU','OCCUPIED', 2),
('C-003','Cardiology Ward','Cardiology','GENERAL','AVAILABLE',2),
('O-001','Orthopedics Ward','Orthopedics','GENERAL','AVAILABLE',3),
('O-002','Orthopedics Ward','Orthopedics','GENERAL','OCCUPIED', 3),
('G-001','General Ward','General','GENERAL','AVAILABLE',1),
('G-002','General Ward','General','GENERAL','AVAILABLE',1),
('G-003','General Ward','General','GENERAL','OCCUPIED', 1),
('G-004','General Ward','General','PRIVATE','AVAILABLE',1),
('I-001','ICU','ICU','ICU','AVAILABLE',4),
('I-002','ICU','ICU','ICU','OCCUPIED', 4),
('I-003','ICU','ICU','ICU','AVAILABLE',4),
('P-001','Pediatrics','Pediatrics','GENERAL','AVAILABLE',2),
('P-002','Pediatrics','Pediatrics','GENERAL','AVAILABLE',2),
('N-001','Neurology','Neurology','GENERAL','AVAILABLE',3),
('N-002','Neurology','Neurology','ICU','MAINTENANCE',3),
('S-001','Surgery','Surgery','SEMI_PRIVATE','AVAILABLE',4);

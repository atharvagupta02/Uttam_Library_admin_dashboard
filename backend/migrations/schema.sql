CREATE TABLE IF NOT EXISTS admins (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 username VARCHAR(80) NOT NULL UNIQUE,
 name VARCHAR(120) NOT NULL,
 password_hash VARCHAR(255) NOT NULL,
 is_active TINYINT(1) NOT NULL DEFAULT 1,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS students (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 name VARCHAR(150) NOT NULL,
 phone CHAR(10) NOT NULL UNIQUE,
 address VARCHAR(500) NULL,
 joined_on DATE NOT NULL,
 is_active TINYINT(1) NOT NULL DEFAULT 1,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS seats (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 seat_number VARCHAR(20) NOT NULL UNIQUE,
 lab_name VARCHAR(40) NOT NULL,
 area ENUM('inside','outside') NOT NULL DEFAULT 'inside',
 is_active TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS lockers (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 locker_number VARCHAR(20) NOT NULL UNIQUE,
 location VARCHAR(120) NULL,
 is_active TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS memberships (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 student_id BIGINT UNSIGNED NOT NULL,
 plan ENUM('Morning','Afternoon','Full Day') NOT NULL,
 seat_id BIGINT UNSIGNED NULL,
 start_date DATE NOT NULL,
 end_date DATE NOT NULL,
 fee DECIMAL(10,2) NOT NULL DEFAULT 0,
 status ENUM('active','expired','cancelled') NOT NULL DEFAULT 'active',
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_membership_student FOREIGN KEY(student_id) REFERENCES students(id),
 CONSTRAINT fk_membership_seat FOREIGN KEY(seat_id) REFERENCES seats(id),
 INDEX idx_membership_student(student_id,end_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS seat_bookings (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 student_id BIGINT UNSIGNED NOT NULL,
 seat_id BIGINT UNSIGNED NOT NULL,
 shift ENUM('Morning','Afternoon','Full Day') NOT NULL,
 start_date DATE NOT NULL,
 end_date DATE NOT NULL,
 amount DECIMAL(10,2) NOT NULL,
 status ENUM('pending_payment','payment_failed','confirmed','cancelled','expired','refund_required') NOT NULL DEFAULT 'pending_payment',
 gateway_order_id VARCHAR(100) NULL,
 confirmed_at DATETIME NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_seat_booking_student FOREIGN KEY(student_id) REFERENCES students(id),
 CONSTRAINT fk_seat_booking_seat FOREIGN KEY(seat_id) REFERENCES seats(id),
 INDEX idx_seat_booking_availability(seat_id,status,start_date,end_date),
 INDEX idx_seat_booking_order(gateway_order_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS locker_bookings (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 student_id BIGINT UNSIGNED NOT NULL,
 locker_id BIGINT UNSIGNED NOT NULL,
 start_date DATE NOT NULL,
 end_date DATE NOT NULL,
 amount DECIMAL(10,2) NOT NULL,
 status ENUM('pending_payment','payment_failed','confirmed','cancelled','expired','refund_required') NOT NULL DEFAULT 'pending_payment',
 gateway_order_id VARCHAR(100) NULL,
 confirmed_at DATETIME NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_locker_booking_student FOREIGN KEY(student_id) REFERENCES students(id),
 CONSTRAINT fk_locker_booking_locker FOREIGN KEY(locker_id) REFERENCES lockers(id),
 INDEX idx_locker_booking_availability(locker_id,status,start_date,end_date),
 INDEX idx_locker_booking_order(gateway_order_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payments (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 student_id BIGINT UNSIGNED NOT NULL,
 booking_type ENUM('seat','locker','membership','registration','other') NOT NULL,
 booking_id BIGINT UNSIGNED NULL,
 amount DECIMAL(10,2) NOT NULL,
 method ENUM('Razorpay','Cash','UPI','Other') NOT NULL,
 status ENUM('pending_verification','paid','failed','rejected','refunded','refund_required') NOT NULL,
 gateway_order_id VARCHAR(100) NULL,
 gateway_payment_id VARCHAR(100) NULL UNIQUE,
 note VARCHAR(500) NULL,
 paid_at DATETIME NULL,
 verified_by BIGINT UNSIGNED NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_payment_student FOREIGN KEY(student_id) REFERENCES students(id),
 CONSTRAINT fk_payment_admin FOREIGN KEY(verified_by) REFERENCES admins(id),
 INDEX idx_payment_student(student_id,created_at),
 INDEX idx_payment_status(status,created_at),
 INDEX idx_payment_order(gateway_order_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS attendance (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 student_id BIGINT UNSIGNED NOT NULL,
 attendance_date DATE NOT NULL,
 check_in DATETIME NOT NULL,
 check_out DATETIME NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_attendance_student FOREIGN KEY(student_id) REFERENCES students(id),
 INDEX idx_attendance_student_date(student_id,attendance_date),
 INDEX idx_attendance_date(attendance_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS app_settings (
 setting_key VARCHAR(100) PRIMARY KEY,
 setting_value TEXT NOT NULL,
 updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO seats(seat_number,lab_name,area) VALUES
('101','Lab 1','inside'),('102','Lab 1','inside'),('103','Lab 1','inside'),('104','Lab 1','inside'),('105','Lab 1','inside'),('106','Lab 1','inside'),('107','Lab 1','inside'),('108','Lab 1','inside'),('109','Lab 1','inside'),('110','Lab 1','inside'),('111','Lab 1','inside'),('112','Lab 1','inside'),('113','Lab 1','inside'),('114','Lab 1','inside'),('115','Lab 1','inside'),
('201','Lab 2','inside'),('202','Lab 2','inside'),('203','Lab 2','inside'),('204','Lab 2','inside'),('205','Lab 2','inside'),('206','Lab 2','inside'),('207','Lab 2','inside'),('208','Lab 2','inside'),('209','Lab 2','inside'),('210','Lab 2','inside'),('211','Lab 2','inside'),('212','Lab 2','inside'),('213','Lab 2','inside'),('214','Lab 2','inside'),('215','Lab 2','inside'),('216','Lab 2','outside'),('217','Lab 2','outside'),('218','Lab 2','outside'),('219','Lab 2','outside'),
('301','Lab 3','inside'),('302','Lab 3','inside'),('303','Lab 3','inside'),('304','Lab 3','inside'),('305','Lab 3','inside'),('306','Lab 3','inside'),('307','Lab 3','inside'),('308','Lab 3','inside'),('309','Lab 3','inside'),('310','Lab 3','inside'),('311','Lab 3','inside'),('312','Lab 3','inside'),('313','Lab 3','inside'),('314','Lab 3','inside'),('315','Lab 3','inside'),('316','Lab 3','outside'),('317','Lab 3','outside'),('318','Lab 3','outside'),('319','Lab 3','outside'),
('401','Lab 4','inside'),('402','Lab 4','inside'),('403','Lab 4','inside'),('404','Lab 4','inside'),('405','Lab 4','inside'),('406','Lab 4','inside'),('407','Lab 4','inside'),('408','Lab 4','inside'),('409','Lab 4','inside'),('410','Lab 4','inside'),('411','Lab 4','inside'),('412','Lab 4','inside'),('413','Lab 4','inside'),('414','Lab 4','inside'),('415','Lab 4','inside');

INSERT IGNORE INTO lockers(locker_number,location) VALUES
('L01','Library'),('L02','Library'),('L03','Library'),('L04','Library'),('L05','Library'),('L06','Library'),('L07','Library'),('L08','Library'),('L09','Library'),('L10','Library'),('L11','Library'),('L12','Library'),('L13','Library'),('L14','Library'),('L15','Library'),('L16','Library'),('L17','Library'),('L18','Library'),('L19','Library'),('L20','Library'),('L21','Library'),('L22','Library'),('L23','Library'),('L24','Library'),('L25','Library'),('L26','Library'),('L27','Library'),('L28','Library'),('L29','Library'),('L30','Library'),('L31','Library'),('L32','Library'),('L33','Library'),('L34','Library'),('L35','Library'),('L36','Library'),('L37','Library'),('L38','Library'),('L39','Library'),('L40','Library');

CREATE TABLE IF NOT EXISTS booking_resource_slots (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 resource_type ENUM('seat','locker') NOT NULL,
 resource_id BIGINT UNSIGNED NOT NULL,
 booking_id BIGINT UNSIGNED NOT NULL,
 slot_date DATE NOT NULL,
 slot_segment ENUM('morning','afternoon','all') NOT NULL,
 UNIQUE KEY uq_resource_slot(resource_type,resource_id,slot_date,slot_segment),
 INDEX idx_resource_slot_booking(resource_type,booking_id),
 INDEX idx_resource_slot_date(slot_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

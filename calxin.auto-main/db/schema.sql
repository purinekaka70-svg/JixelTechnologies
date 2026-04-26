CREATE DATABASE IF NOT EXISTS calxin_auto
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE calxin_auto;

CREATE TABLE IF NOT EXISTS products (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(180) NOT NULL,
  slug VARCHAR(180) NOT NULL,
  category VARCHAR(120) NOT NULL,
  price DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  stock_quantity INT NOT NULL DEFAULT 0,
  rating DECIMAL(3,2) NOT NULL DEFAULT 4.50,
  image_url VARCHAR(255) DEFAULT NULL,
  description TEXT,
  document_url VARCHAR(255) DEFAULT NULL,
  document_provider VARCHAR(60) DEFAULT NULL,
  is_published TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_products_slug (slug),
  KEY idx_products_category (category),
  KEY idx_products_published (is_published),
  KEY idx_products_updated_at (updated_at)
);

CREATE TABLE IF NOT EXISTS posts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  title VARCHAR(180) NOT NULL,
  slug VARCHAR(180) NOT NULL,
  excerpt TEXT,
  content LONGTEXT NOT NULL,
  image_url VARCHAR(255) DEFAULT NULL,
  document_url VARCHAR(255) DEFAULT NULL,
  document_provider VARCHAR(60) DEFAULT NULL,
  is_published TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_posts_slug (slug),
  KEY idx_posts_published (is_published),
  KEY idx_posts_updated_at (updated_at)
);

CREATE TABLE IF NOT EXISTS media_assets (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(180) NOT NULL,
  file_url VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) DEFAULT NULL,
  description TEXT,
  category VARCHAR(60) NOT NULL DEFAULT 'other',
  product_id BIGINT UNSIGNED DEFAULT NULL,
  post_id BIGINT UNSIGNED DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_media_category (category),
  KEY idx_media_product_id (product_id),
  KEY idx_media_post_id (post_id),
  CONSTRAINT fk_media_product
    FOREIGN KEY (product_id) REFERENCES products(id)
    ON DELETE SET NULL,
  CONSTRAINT fk_media_post
    FOREIGN KEY (post_id) REFERENCES posts(id)
    ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS customers (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(180) NOT NULL,
  email VARCHAR(190) NOT NULL,
  phone VARCHAR(60) NOT NULL,
  password_hash CHAR(64) NOT NULL,
  session_token VARCHAR(120) DEFAULT NULL,
  last_login_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_customers_email (email),
  UNIQUE KEY uq_customers_session_token (session_token),
  KEY idx_customers_name (name),
  KEY idx_customers_created_at (created_at)
);

CREATE TABLE IF NOT EXISTS orders (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  customer_id BIGINT UNSIGNED DEFAULT NULL,
  customer_name VARCHAR(255) DEFAULT NULL,
  customer_email VARCHAR(255) DEFAULT NULL,
  customer_phone VARCHAR(255) DEFAULT NULL,
  total_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  status VARCHAR(50) NOT NULL DEFAULT 'Pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_orders_customer_id (customer_id),
  KEY idx_orders_status (status),
  KEY idx_orders_created_at (created_at),
  CONSTRAINT fk_orders_customer
    FOREIGN KEY (customer_id) REFERENCES customers(id)
    ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS order_items (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id BIGINT UNSIGNED NOT NULL,
  product_name VARCHAR(255) NOT NULL,
  quantity INT NOT NULL DEFAULT 1,
  price DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  PRIMARY KEY (id),
  KEY idx_order_items_order_id (order_id),
  CONSTRAINT fk_order_items_order
    FOREIGN KEY (order_id) REFERENCES orders(id)
    ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS chat_threads (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  customer_id BIGINT UNSIGNED NOT NULL,
  order_id BIGINT UNSIGNED DEFAULT NULL,
  subject VARCHAR(255) NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'Open',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_chat_threads_customer_id (customer_id),
  KEY idx_chat_threads_order_id (order_id),
  KEY idx_chat_threads_status (status),
  KEY idx_chat_threads_updated_at (updated_at),
  CONSTRAINT fk_chat_threads_customer
    FOREIGN KEY (customer_id) REFERENCES customers(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_chat_threads_order
    FOREIGN KEY (order_id) REFERENCES orders(id)
    ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  thread_id BIGINT UNSIGNED NOT NULL,
  sender_role VARCHAR(30) NOT NULL,
  sender_name VARCHAR(180) NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_chat_messages_thread_id (thread_id),
  KEY idx_chat_messages_created_at (created_at),
  CONSTRAINT fk_chat_messages_thread
    FOREIGN KEY (thread_id) REFERENCES chat_threads(id)
    ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  admin_username VARCHAR(120) NOT NULL,
  action VARCHAR(120) NOT NULL,
  target_type VARCHAR(80) DEFAULT NULL,
  target_id VARCHAR(120) DEFAULT NULL,
  ip_address VARCHAR(120) DEFAULT NULL,
  user_agent VARCHAR(255) DEFAULT NULL,
  details JSON DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_admin_audit_logs_admin_username (admin_username),
  KEY idx_admin_audit_logs_action (action),
  KEY idx_admin_audit_logs_target_type (target_type),
  KEY idx_admin_audit_logs_created_at (created_at)
);

-- Enterprise / multi-branch staff + inventory + finance

CREATE TABLE IF NOT EXISTS branches (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(180) NOT NULL,
  slug VARCHAR(180) NOT NULL,
  county VARCHAR(120) DEFAULT NULL,
  description TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_branches_slug (slug),
  KEY idx_branches_name (name),
  KEY idx_branches_updated_at (updated_at)
);

CREATE TABLE IF NOT EXISTS staff_users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(180) NOT NULL,
  email VARCHAR(190) DEFAULT NULL,
  phone VARCHAR(60) DEFAULT NULL,
  password_hash CHAR(64) NOT NULL,
  role VARCHAR(60) NOT NULL DEFAULT 'staff',
  department VARCHAR(60) NOT NULL DEFAULT 'general',
  branch_id BIGINT UNSIGNED DEFAULT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  last_login_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_staff_users_email (email),
  UNIQUE KEY uq_staff_users_phone (phone),
  KEY idx_staff_users_branch_id (branch_id),
  KEY idx_staff_users_role (role),
  KEY idx_staff_users_department (department),
  CONSTRAINT fk_staff_users_branch
    FOREIGN KEY (branch_id) REFERENCES branches(id)
    ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS staff_sessions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  staff_user_id BIGINT UNSIGNED NOT NULL,
  token VARCHAR(120) NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_staff_sessions_token (token),
  KEY idx_staff_sessions_staff_user_id (staff_user_id),
  KEY idx_staff_sessions_expires_at (expires_at),
  CONSTRAINT fk_staff_sessions_user
    FOREIGN KEY (staff_user_id) REFERENCES staff_users(id)
    ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS phone_inventory (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  branch_id BIGINT UNSIGNED NOT NULL,
  sku VARCHAR(120) DEFAULT NULL,
  brand VARCHAR(120) NOT NULL,
  model VARCHAR(180) NOT NULL,
  storage VARCHAR(60) DEFAULT NULL,
  color VARCHAR(60) DEFAULT NULL,
  condition_note VARCHAR(255) DEFAULT NULL,
  price DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  stock_quantity INT NOT NULL DEFAULT 0,
  created_by BIGINT UNSIGNED DEFAULT NULL,
  updated_by BIGINT UNSIGNED DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_phone_inventory_branch_sku (branch_id, sku),
  KEY idx_phone_inventory_branch_id (branch_id),
  KEY idx_phone_inventory_updated_at (updated_at),
  KEY idx_phone_inventory_brand_model (brand, model),
  CONSTRAINT fk_phone_inventory_branch
    FOREIGN KEY (branch_id) REFERENCES branches(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_phone_inventory_created_by
    FOREIGN KEY (created_by) REFERENCES staff_users(id)
    ON DELETE SET NULL,
  CONSTRAINT fk_phone_inventory_updated_by
    FOREIGN KEY (updated_by) REFERENCES staff_users(id)
    ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS inventory_movements (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  branch_id BIGINT UNSIGNED NOT NULL,
  phone_id BIGINT UNSIGNED NOT NULL,
  staff_user_id BIGINT UNSIGNED DEFAULT NULL,
  delta INT NOT NULL,
  reason VARCHAR(255) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_inventory_movements_branch_id (branch_id),
  KEY idx_inventory_movements_phone_id (phone_id),
  KEY idx_inventory_movements_created_at (created_at),
  CONSTRAINT fk_inventory_movements_branch
    FOREIGN KEY (branch_id) REFERENCES branches(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_inventory_movements_phone
    FOREIGN KEY (phone_id) REFERENCES phone_inventory(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_inventory_movements_staff
    FOREIGN KEY (staff_user_id) REFERENCES staff_users(id)
    ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS finance_transactions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  branch_id BIGINT UNSIGNED NOT NULL,
  staff_user_id BIGINT UNSIGNED DEFAULT NULL,
  type VARCHAR(60) NOT NULL,
  amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  currency VARCHAR(10) NOT NULL DEFAULT 'KES',
  reference VARCHAR(180) DEFAULT NULL,
  note TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_finance_transactions_branch_id (branch_id),
  KEY idx_finance_transactions_type (type),
  KEY idx_finance_transactions_created_at (created_at),
  CONSTRAINT fk_finance_transactions_branch
    FOREIGN KEY (branch_id) REFERENCES branches(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_finance_transactions_staff
    FOREIGN KEY (staff_user_id) REFERENCES staff_users(id)
    ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS staff_audit_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  staff_user_id BIGINT UNSIGNED DEFAULT NULL,
  staff_name VARCHAR(180) DEFAULT NULL,
  role VARCHAR(60) DEFAULT NULL,
  department VARCHAR(60) DEFAULT NULL,
  branch_id BIGINT UNSIGNED DEFAULT NULL,
  action VARCHAR(120) NOT NULL,
  target_type VARCHAR(80) DEFAULT NULL,
  target_id VARCHAR(120) DEFAULT NULL,
  ip_address VARCHAR(120) DEFAULT NULL,
  user_agent VARCHAR(255) DEFAULT NULL,
  details JSON DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_staff_audit_logs_staff_user_id (staff_user_id),
  KEY idx_staff_audit_logs_action (action),
  KEY idx_staff_audit_logs_branch_id (branch_id),
  KEY idx_staff_audit_logs_created_at (created_at),
  CONSTRAINT fk_staff_audit_logs_staff
    FOREIGN KEY (staff_user_id) REFERENCES staff_users(id)
    ON DELETE SET NULL,
  CONSTRAINT fk_staff_audit_logs_branch
    FOREIGN KEY (branch_id) REFERENCES branches(id)
    ON DELETE SET NULL
);

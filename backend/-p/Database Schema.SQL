-- Core Tables
users (id, name, email, password, role, created_at)
expenses (id, user_id, title, amount, currency, category, date, description)
clients (id, user_id, name, email, phone, address)
invoices (id, user_id, client_id, invoice_number, items, total, status)
categories (id, user_id, name, color, icon)

-- System Tables
settings (id, user_id, currency, timezone, preferences)
email_logs (id, user_id, recipient, subject, status, sent_at)
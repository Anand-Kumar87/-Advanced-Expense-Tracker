const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

// Database path for production
const dbPath = process.env.NODE_ENV === 'production' 
    ? '/opt/render/project/src/data/expense_tracker.db'
    : path.join(__dirname, '../data/expense_tracker.db');

// Ensure data directory exists
const dataDir = path.dirname(dbPath);
if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
}

const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Database connection error:', err);
    } else {
        console.log('Connected to SQLite database');
    }
});

// Enable foreign keys
db.run('PRAGMA foreign_keys = ON');

const initializeDatabase = async () => {
    return new Promise((resolve, reject) => {
        db.serialize(() => {
            // Users table with correct schema
            db.run(`
                CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name VARCHAR(100) NOT NULL,
                    email VARCHAR(100) UNIQUE NOT NULL,
                    password VARCHAR(255) NOT NULL,
                    role VARCHAR(20) DEFAULT 'user',
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `, (err) => {
                if (err) console.error('Users table error:', err);
                else console.log('✓ Users table created');
            });

            // Settings table
            db.run(`
                CREATE TABLE IF NOT EXISTS settings (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER,
                    currency VARCHAR(3) DEFAULT 'USD',
                    timezone VARCHAR(50) DEFAULT 'UTC',
                    date_format VARCHAR(20) DEFAULT 'YYYY-MM-DD',
                    is_global BOOLEAN DEFAULT 0,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (user_id) REFERENCES users (id)
                )
            `, (err) => {
                if (err) console.error('Settings table error:', err);
                else console.log('✓ Settings table created');
            });

            // Drop and recreate categories table with correct schema
            db.run(`DROP TABLE IF EXISTS categories`, (err) => {
                if (err) console.error('Drop categories error:', err);
                
                db.run(`
                    CREATE TABLE categories (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        user_id INTEGER NOT NULL,
                        name VARCHAR(100) NOT NULL,
                        color VARCHAR(7) DEFAULT '#4CAF50',
                        icon VARCHAR(50) DEFAULT '📝',
                        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                        FOREIGN KEY (user_id) REFERENCES users (id)
                    )
                `, (err) => {
                    if (err) console.error('Categories table error:', err);
                    else console.log('✓ Categories table created');
                });
            });

            // Expenses table with enhanced schema
            db.run(`
                CREATE TABLE IF NOT EXISTS expenses (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL,
                    title VARCHAR(255) NOT NULL,
                    amount DECIMAL(10,2) NOT NULL,
                    currency VARCHAR(3) DEFAULT 'USD',
                    category VARCHAR(100),
                    description TEXT,
                    date DATE NOT NULL,
                    receipt_path VARCHAR(255),
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (user_id) REFERENCES users (id)
                )
            `, (err) => {
                if (err) console.error('Expenses table error:', err);
                else console.log('✓ Expenses table created');
            });

            // Add currency column to existing expenses table if not exists
            db.run(`
                ALTER TABLE expenses ADD COLUMN currency VARCHAR(3) DEFAULT 'USD'
            `, (err) => {
                // Ignore error if column already exists
                if (err && !err.message.includes('duplicate column')) {
                    console.error('Error adding currency column:', err);
                }
            });

            // Clients table
            db.run(`
                CREATE TABLE IF NOT EXISTS clients (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL,
                    name VARCHAR(255) NOT NULL,
                    email VARCHAR(100),
                    phone VARCHAR(20),
                    address TEXT,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (user_id) REFERENCES users (id)
                )
            `, (err) => {
                if (err) console.error('Clients table error:', err);
                else console.log('✓ Clients table created');
            });

            // Invoices table (enhanced)
            db.run(`
                CREATE TABLE IF NOT EXISTS invoices (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL,
                    client_id INTEGER,
                    invoice_number VARCHAR(50) UNIQUE NOT NULL,
                    items TEXT NOT NULL,
                    subtotal DECIMAL(10,2) NOT NULL,
                    tax_rate DECIMAL(5,2) DEFAULT 0,
                    tax_amount DECIMAL(10,2) DEFAULT 0,
                    discount DECIMAL(5,2) DEFAULT 0,
                    discount_amount DECIMAL(10,2) DEFAULT 0,
                    total DECIMAL(10,2) NOT NULL,
                    currency VARCHAR(3) DEFAULT 'USD',
                    status VARCHAR(20) DEFAULT 'draft',
                    notes TEXT,
                    due_date DATE,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (user_id) REFERENCES users (id),
                    FOREIGN KEY (client_id) REFERENCES clients (id)
                )
            `, (err) => {
                if (err) console.error('Invoices table error:', err);
                else console.log('✓ Invoices table created');
            });

            // Email logs table (for tracking sent emails)
            db.run(`
                CREATE TABLE IF NOT EXISTS email_logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL,
                    recipient_email VARCHAR(100) NOT NULL,
                    subject VARCHAR(255) NOT NULL,
                    type VARCHAR(50) NOT NULL,
                    status VARCHAR(20) DEFAULT 'sent',
                    message_id VARCHAR(255),
                    error_message TEXT,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (user_id) REFERENCES users (id)
                )
            `, (err) => {
                if (err) console.error('Email logs table error:', err);
                else console.log('✓ Email logs table created');
            });

            // Reports table (for saved reports)
            db.run(`
                CREATE TABLE IF NOT EXISTS reports (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL,
                    name VARCHAR(255) NOT NULL,
                    type VARCHAR(50) NOT NULL,
                    filters TEXT,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (user_id) REFERENCES users (id)
                )
            `, (err) => {
                if (err) console.error('Reports table error:', err);
                else console.log('✓ Reports table created');
            });

            // Create default admin user if not exists
            setTimeout(() => {
                db.get("SELECT id FROM users WHERE email = 'admin@example.com'", (err, row) => {
                    if (!row) {
                        const bcrypt = require('bcryptjs');
                        const hashedPassword = bcrypt.hashSync('admin123', 10);
                        
                        db.run(`
                            INSERT INTO users (name, email, password, role)
                            VALUES ('Admin User', 'admin@example.com', ?, 'admin')
                        `, [hashedPassword], function(err) {
                            if (err) {
                                console.error('Error creating admin user:', err);
                            } else {
                                console.log('✓ Default admin user created');
                                console.log('📧 Login: admin@example.com');
                                console.log('🔑 Password: admin123');
                                
                                const adminId = this.lastID;
                                
                                // Create default settings
                                db.run(`
                                    INSERT INTO settings (user_id, currency, is_global)
                                    VALUES (?, 'USD', 1)
                                `, [adminId], (err) => {
                                    if (err) console.error('Settings creation error:', err);
                                    else console.log('✓ Default settings created');
                                });

                                // Create default categories
                                const defaultCategories = [
                                    { name: 'Food & Dining', color: '#FF5722', icon: '🍽️' },
                                    { name: 'Transportation', color: '#2196F3', icon: '🚗' },
                                    { name: 'Shopping', color: '#9C27B0', icon: '🛍️' },
                                    { name: 'Entertainment', color: '#FF9800', icon: '🎬' },
                                    { name: 'Bills & Utilities', color: '#607D8B', icon: '💡' },
                                    { name: 'Healthcare', color: '#F44336', icon: '🏥' },
                                    { name: 'Travel', color: '#00BCD4', icon: '✈️' },
                                    { name: 'Education', color: '#795548', icon: '📚' },
                                    { name: 'Home & Garden', color: '#4CAF50', icon: '🏠' },
                                    { name: 'Business', color: '#3F51B5', icon: '💼' },
                                    { name: 'Personal Care', color: '#E91E63', icon: '💅' },
                                    { name: 'Gifts & Donations', color: '#673AB7', icon: '🎁' }
                                ];

                                defaultCategories.forEach(category => {
                                    db.run(`
                                        INSERT INTO categories (user_id, name, color, icon)
                                        VALUES (?, ?, ?, ?)
                                    `, [adminId, category.name, category.color, category.icon], (err) => {
                                        if (err) console.error('Error creating category:', category.name, err);
                                    });
                                });
                                
                                console.log('✓ Default categories created');

                                // Create sample data for demo
                                const sampleExpenses = [
                                    { title: 'Lunch at Restaurant', amount: 25.50, category: 'Food & Dining', description: 'Business lunch meeting', date: '2024-01-15' },
                                    { title: 'Gas Station', amount: 45.00, category: 'Transportation', description: 'Weekly fuel', date: '2024-01-14' },
                                    { title: 'Office Supplies', amount: 89.99, category: 'Business', description: 'Stationery and printer paper', date: '2024-01-13' },
                                    { title: 'Movie Tickets', amount: 32.00, category: 'Entertainment', description: 'Weekend movie with family', date: '2024-01-12' },
                                    { title: 'Electricity Bill', amount: 125.75, category: 'Bills & Utilities', description: 'Monthly electricity bill', date: '2024-01-11' }
                                ];

                                sampleExpenses.forEach(expense => {
                                    db.run(`
                                        INSERT INTO expenses (user_id, title, amount, currency, category, description, date)
                                        VALUES (?, ?, ?, 'USD', ?, ?, ?)
                                    `, [adminId, expense.title, expense.amount, expense.category, expense.description, expense.date], (err) => {
                                        if (err) console.error('Error creating sample expense:', expense.title, err);
                                    });
                                });

                                // Create sample clients
                                const sampleClients = [
                                    { name: 'John Smith', email: 'john.smith@example.com', phone: '+1-555-0123', address: '123 Main St, New York, NY 10001' },
                                    { name: 'Sarah Johnson', email: 'sarah.johnson@example.com', phone: '+1-555-0124', address: '456 Oak Ave, Los Angeles, CA 90210' },
                                    { name: 'Mike Wilson', email: 'mike.wilson@example.com', phone: '+1-555-0125', address: '789 Pine Rd, Chicago, IL 60601' },
                                    { name: 'Emily Davis', email: 'emily.davis@example.com', phone: '+1-555-0126', address: '321 Elm St, Houston, TX 77001' }
                                ];

                                sampleClients.forEach(client => {
                                    db.run(`
                                        INSERT INTO clients (user_id, name, email, phone, address)
                                        VALUES (?, ?, ?, ?, ?)
                                    `, [adminId, client.name, client.email, client.phone, client.address], (err) => {
                                        if (err) console.error('Error creating sample client:', client.name, err);
                                    });
                                });

                                console.log('✓ Sample data created');
                            }
                        });
                    } else {
                        console.log('✓ Admin user already exists');
                    }
                });

                resolve();
            }, 2000); // Wait for tables to be created
        });
    });
};

// Database utility functions
const dbUtils = {
    // Get user by email
    getUserByEmail: (email) => {
        return new Promise((resolve, reject) => {
            db.get('SELECT * FROM users WHERE email = ?', [email], (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });
    },

    // Get user settings
    getUserSettings: (userId) => {
        return new Promise((resolve, reject) => {
            db.get(`
                SELECT * FROM settings 
                WHERE user_id = ? OR is_global = 1 
                ORDER BY user_id DESC LIMIT 1
            `, [userId], (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });
    },

    // Get expenses with category info
    getExpensesWithCategories: (userId, startDate = null, endDate = null) => {
        return new Promise((resolve, reject) => {
            let query = `
                SELECT e.*, c.color as category_color, c.icon as category_icon
                FROM expenses e 
                LEFT JOIN categories c ON e.category = c.name AND c.user_id = e.user_id
                WHERE e.user_id = ?
            `;
            const params = [userId];
            
            if (startDate) {
                query += ' AND e.date >= ?';
                params.push(startDate);
            }
            
            if (endDate) {
                query += ' AND e.date <= ?';
                params.push(endDate);
            }
            
            query += ' ORDER BY e.date DESC';

            db.all(query, params, (err, rows) => {
                if (err) reject(err);
                else resolve(rows);
            });
        });
    },

    // Get analytics data
    getAnalytics: (userId) => {
        return new Promise((resolve, reject) => {
            const queries = [
                'SELECT COUNT(*) as total_expenses FROM expenses WHERE user_id = ?',
                'SELECT SUM(amount) as total_amount FROM expenses WHERE user_id = ?',
                               'SELECT COUNT(*) as total_clients FROM clients WHERE user_id = ?',
                'SELECT COUNT(*) as total_invoices FROM invoices WHERE user_id = ?',
                'SELECT COUNT(*) as total_categories FROM categories WHERE user_id = ?'
            ];

            Promise.all(queries.map(query => 
                new Promise((resolve, reject) => {
                    db.get(query, [userId], (err, result) => {
                        if (err) reject(err);
                        else resolve(result);
                    });
                })
            )).then(results => {
                resolve({
                    total_expenses: results[0].total_expenses || 0,
                    total_amount: results[1].total_amount || 0,
                    total_clients: results[2].total_clients || 0,
                    total_invoices: results[3].total_invoices || 0,
                    total_categories: results[4].total_categories || 0
                });
            }).catch(reject);
        });
    },

    // Get category breakdown
    getCategoryBreakdown: (userId, startDate = null, endDate = null) => {
        return new Promise((resolve, reject) => {
            let query = `
                SELECT 
                    COALESCE(e.category, 'Uncategorized') as category,
                    c.color as category_color,
                    c.icon as category_icon,
                    SUM(e.amount) as total_amount,
                    COUNT(e.id) as expense_count
                FROM expenses e 
                LEFT JOIN categories c ON e.category = c.name AND c.user_id = e.user_id
                WHERE e.user_id = ?
            `;
            const params = [userId];
            
            if (startDate) {
                query += ' AND e.date >= ?';
                params.push(startDate);
            }
            
            if (endDate) {
                query += ' AND e.date <= ?';
                params.push(endDate);
            }
            
            query += ' GROUP BY e.category, c.color, c.icon ORDER BY total_amount DESC';

            db.all(query, params, (err, rows) => {
                if (err) reject(err);
                else resolve(rows);
            });
        });
    },

    // Get monthly expense trends
    getMonthlyTrends: (userId, months = 12) => {
        return new Promise((resolve, reject) => {
            const query = `
                SELECT 
                    strftime('%Y-%m', date) as month,
                    SUM(amount) as total_amount,
                    COUNT(id) as expense_count
                FROM expenses 
                WHERE user_id = ? 
                AND date >= date('now', '-${months} months')
                GROUP BY strftime('%Y-%m', date)
                ORDER BY month ASC
            `;

            db.all(query, [userId], (err, rows) => {
                if (err) reject(err);
                else resolve(rows);
            });
        });
    },

    // Log email activity
    logEmail: (userId, recipientEmail, subject, type, status, messageId = null, errorMessage = null) => {
        return new Promise((resolve, reject) => {
            db.run(`
                INSERT INTO email_logs (user_id, recipient_email, subject, type, status, message_id, error_message)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            `, [userId, recipientEmail, subject, type, status, messageId, errorMessage], function(err) {
                if (err) reject(err);
                else resolve(this.lastID);
            });
        });
    },

    // Get recent email logs
    getEmailLogs: (userId, limit = 50) => {
        return new Promise((resolve, reject) => {
            db.all(`
                SELECT * FROM email_logs 
                WHERE user_id = ? 
                ORDER BY created_at DESC 
                LIMIT ?
            `, [userId, limit], (err, rows) => {
                if (err) reject(err);
                else resolve(rows);
            });
        });
    },

    // Save report configuration
    saveReport: (userId, name, type, filters) => {
        return new Promise((resolve, reject) => {
            db.run(`
                INSERT INTO reports (user_id, name, type, filters)
                VALUES (?, ?, ?, ?)
            `, [userId, name, type, JSON.stringify(filters)], function(err) {
                if (err) reject(err);
                else resolve(this.lastID);
            });
        });
    },

    // Get saved reports
    getSavedReports: (userId) => {
        return new Promise((resolve, reject) => {
            db.all(`
                SELECT * FROM reports 
                WHERE user_id = ? 
                ORDER BY created_at DESC
            `, [userId], (err, rows) => {
                if (err) reject(err);
                else resolve(rows.map(row => ({
                    ...row,
                    filters: JSON.parse(row.filters)
                })));
            });
        });
    },

    // Database maintenance functions
    vacuum: () => {
        return new Promise((resolve, reject) => {
            db.run('VACUUM', (err) => {
                if (err) reject(err);
                else resolve();
            });
        });
    },

    // Get database statistics
    getDbStats: () => {
        return new Promise((resolve, reject) => {
            const queries = [
                "SELECT COUNT(*) as count FROM users",
                "SELECT COUNT(*) as count FROM expenses",
                "SELECT COUNT(*) as count FROM clients",
                "SELECT COUNT(*) as count FROM invoices",
                "SELECT COUNT(*) as count FROM categories",
                "SELECT COUNT(*) as count FROM email_logs",
                "SELECT COUNT(*) as count FROM reports"
            ];

            Promise.all(queries.map(query => 
                new Promise((resolve, reject) => {
                    db.get(query, (err, result) => {
                        if (err) reject(err);
                        else resolve(result.count);
                    });
                })
            )).then(results => {
                resolve({
                    users: results[0],
                    expenses: results[1],
                    clients: results[2],
                    invoices: results[3],
                    categories: results[4],
                    email_logs: results[5],
                    reports: results[6]
                });
            }).catch(reject);
        });
    },

    // Backup database
    backup: () => {
        return new Promise((resolve, reject) => {
            const backupPath = path.join(__dirname, '../backups', `backup_${Date.now()}.db`);
            const backupDir = path.dirname(backupPath);
            
            if (!fs.existsSync(backupDir)) {
                fs.mkdirSync(backupDir, { recursive: true });
            }

            const source = fs.createReadStream(dbPath);
            const destination = fs.createWriteStream(backupPath);
            
            source.pipe(destination);
            
            destination.on('close', () => {
                console.log('✓ Database backup created:', backupPath);
                resolve(backupPath);
            });
            
            destination.on('error', reject);
        });
    },

    // Clean old data
    cleanOldData: (daysOld = 365) => {
        return new Promise((resolve, reject) => {
            const cutoffDate = new Date();
            cutoffDate.setDate(cutoffDate.getDate() - daysOld);
            const cutoffString = cutoffDate.toISOString().split('T')[0];

            const queries = [
                `DELETE FROM email_logs WHERE created_at < '${cutoffString}'`,
                `DELETE FROM reports WHERE created_at < '${cutoffString}' AND name LIKE 'Auto_%'`
            ];

            Promise.all(queries.map(query => 
                new Promise((resolve, reject) => {
                    db.run(query, function(err) {
                        if (err) reject(err);
                        else resolve(this.changes);
                    });
                })
            )).then(results => {
                console.log(`✓ Cleaned ${results[0]} old email logs and ${results[1]} old auto reports`);
                resolve(results);
            }).catch(reject);
        });
    }
};

// Database health check
const healthCheck = () => {
    return new Promise((resolve, reject) => {
        db.get("SELECT 1 as test", (err, row) => {
            if (err) {
                reject(new Error('Database health check failed: ' + err.message));
            } else {
                resolve({
                    status: 'healthy',
                    timestamp: new Date().toISOString(),
                    test_result: row.test
                });
            }
        });
    });
};

// Graceful shutdown
const closeDatabase = () => {
    return new Promise((resolve) => {
        db.close((err) => {
            if (err) {
                console.error('Error closing database:', err);
            } else {
                console.log('✓ Database connection closed');
            }
            resolve();
        });
    });
};

// Handle process termination
process.on('SIGINT', async () => {
    console.log('\n🔄 Gracefully shutting down database...');
    await closeDatabase();
    process.exit(0);
});

process.on('SIGTERM', async () => {
    console.log('\n🔄 Gracefully shutting down database...');
    await closeDatabase();
    process.exit(0);
});

// Auto-backup every 24 hours in production
if (process.env.NODE_ENV === 'production') {
    setInterval(async () => {
        try {
            await dbUtils.backup();
            await dbUtils.cleanOldData(90); // Clean data older than 90 days
        } catch (error) {
            console.error('Auto-backup failed:', error);
        }
    }, 24 * 60 * 60 * 1000); // 24 hours
}

// Export database connection and utilities
module.exports = { 
    db, 
    initializeDatabase, 
    dbUtils, 
    healthCheck, 
    closeDatabase 
};





















/*const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const dbPath = path.join(__dirname, '..', 'data', 'expense_tracker.db');

// Ensure data directory exists
const dataDir = path.dirname(dbPath);
if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
}

// Create database connection
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error opening database:', err.message);
    } else {
        console.log('Connected to SQLite database');
    }
});

// Enable foreign keys
db.run('PRAGMA foreign_keys = ON;');

// Promisify database operations
const dbAsync = {
    run: (sql, params = []) => {
        return new Promise((resolve, reject) => {
            db.run(sql, params, function(err) {
                if (err) reject(err);
                else resolve({ lastID: this.lastID, changes: this.changes });
            });
        });
    },
    
    get: (sql, params = []) => {
        return new Promise((resolve, reject) => {
            db.get(sql, params, (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });
    },
    
    all: (sql, params = []) => {
        return new Promise((resolve, reject) => {
            db.all(sql, params, (err, rows) => {
                if (err) reject(err);
                else resolve(rows);
            });
        });
    },
    
    execute: (sql, params = []) => {
        return new Promise((resolve, reject) => {
            db.all(sql, params, (err, rows) => {
                if (err) reject(err);
                else resolve([rows, { affectedRows: rows ? rows.length : 0 }]);
            });
        });
    }
};

// Test connection
async function testConnection() {
    try {
        await dbAsync.get('SELECT 1');
        console.log('Database connected successfully');
        return true;
    } catch (error) {
        console.error('Database connection failed:', error.message);
        return false;
    }
}

// Initialize database and create tables
async function initializeDatabase() {
    try {
        console.log('Initializing SQLite database...');
        
        // Test connection
        await testConnection();
        
        // Create tables
        await createTables();
        
        console.log('Database initialization completed');
    } catch (error) {
        console.error('Database initialization failed:', error);
        throw error;
    }
}

// Create all required tables
async function createTables() {
    try {
        // Users table
        await dbAsync.run(`
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT UNIQUE NOT NULL,
                password TEXT NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // Clients table
        await dbAsync.run(`
            CREATE TABLE IF NOT EXISTS clients (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                email TEXT,
                phone TEXT,
                company TEXT,
                address TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
        `);

        // Expenses table
        await dbAsync.run(`
            CREATE TABLE IF NOT EXISTS expenses (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                client_id INTEGER,
                amount REAL NOT NULL,
                description TEXT NOT NULL,
                category TEXT NOT NULL,
                date DATE NOT NULL,
                receipt_path TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE SET NULL
            )
        `);

        // Budgets table
        await dbAsync.run(`
            CREATE TABLE IF NOT EXISTS budgets (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                category TEXT NOT NULL,
                amount REAL NOT NULL,
                month TEXT NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                UNIQUE(user_id, category, month)
            )
        `);

        // Categories table
        await dbAsync.run(`
            CREATE TABLE IF NOT EXISTS categories (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT UNIQUE NOT NULL,
                description TEXT,
                color TEXT DEFAULT '#007bff',
                icon TEXT DEFAULT 'folder',
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // Insert default categories
        await insertDefaultCategories();

        console.log('All tables created successfully');
    } catch (error) {
        console.error('Error creating tables:', error);
        throw error;
    }
}

// Insert default categories
async function insertDefaultCategories() {
    const defaultCategories = [
        { name: 'food', description: 'Food and dining expenses', color: '#28a745', icon: 'utensils' },
        { name: 'transport', description: 'Transportation expenses', color: '#007bff', icon: 'car' },
        { name: 'utilities', description: 'Utility bills', color: '#ffc107', icon: 'bolt' },
        { name: 'shopping', description: 'Shopping and retail', color: '#e83e8c', icon: 'shopping-bag' },
        { name: 'healthcare', description: 'Medical and healthcare', color: '#dc3545', icon: 'heart' },
        { name: 'entertainment', description: 'Entertainment and leisure', color: '#6f42c1', icon: 'film' },
        { name: 'office', description: 'Office and work expenses', color: '#20c997', icon: 'briefcase' },
        { name: 'travel', description: 'Travel and vacation', color: '#fd7e14', icon: 'plane' },
        { name: 'education', description: 'Education and learning', color: '#6c757d', icon: 'book' },
        { name: 'miscellaneous', description: 'Other expenses', color: '#17a2b8', icon: 'question' }
    ];

    for (const category of defaultCategories) {
        try {
            await dbAsync.run(
                'INSERT OR IGNORE INTO categories (name, description, color, icon) VALUES (?, ?, ?, ?)',
                [category.name, category.description, category.color, category.icon]
            );
        } catch (error) {
            // Ignore duplicate entries
            console.log(`Category ${category.name} already exists`);
        }
    }
}

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('Closing database connection...');
    db.close((err) => {
        if (err) {
            console.error(err.message);
        }
        console.log('Database connection closed');
        process.exit(0);
    });
});

process.on('SIGTERM', () => {
    console.log('Closing database connection...');
    db.close((err) => {
        if (err) {
            console.error(err.message);
        }
        console.log('Database connection closed');
        process.exit(0);
    });
});

module.exports = {
    execute: dbAsync.execute,
    query: dbAsync.all,
    run: dbAsync.run,
    get: dbAsync.get,
    all: dbAsync.all,
    testConnection,
    initializeDatabase,
    createTables
};*/
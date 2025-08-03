const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const { initializeDatabase } = require('./config/database');

const app = express();
const PORT = process.env.PORT || 5000;

// Trust proxy for rate limiting
app.set('trust proxy', 1);

// Rate limiting - Development friendly
const createLimiter = (windowMs, max, message) => rateLimit({
    windowMs,
    max,
    message: {
        success: false,
        message
    },
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => {
        // Skip rate limiting for health checks and test endpoints
        return req.path === '/api/health' || req.path === '/api/test';
    }
});

// Middleware
app.use(helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            scriptSrc: ["'self'"],
            imgSrc: ["'self'", "data:", "https:"],
        },
    }
}));

// Enhanced CORS for frontend connectivity
app.use(cors({
    origin: [
        'http://localhost:3000',
        'http://127.0.0.1:3000',
        'http://localhost:8080',
        'http://127.0.0.1:8080',
        'http://127.0.0.1:5500',
        'http://localhost:5500',
        process.env.FRONTEND_URL || 'http://localhost:3000'
    ],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}));

// Add preflight handling
app.options('*', cors());

// Logging
if (process.env.NODE_ENV === 'production') {
    app.use(morgan('combined'));
} else {
    app.use(morgan('dev'));
}

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Different limits for different environments
if (process.env.NODE_ENV === 'production') {
    // Production: Stricter limits
    app.use('/api/', createLimiter(15 * 60 * 1000, 100, 'Too many requests from this IP, please try again later.'));
} else {
    // Development: Very lenient limits
    app.use('/api/', createLimiter(1 * 60 * 1000, 1000, 'Too many requests, please slow down.'));
}

// Serve uploaded files statically
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Serve frontend files (for production)
if (process.env.NODE_ENV === 'production') {
    app.use(express.static(path.join(__dirname, '../frontend/public')));
}

// Simple health check (no authentication required)
app.get('/api/health', (req, res) => {
    res.json({
        success: true,
        message: 'Advanced Expense Tracker API is running',
        timestamp: new Date().toISOString(),
        version: '2.0.0',
        environment: process.env.NODE_ENV || 'development',
        features: [
            'expense-management',
            'client-management', 
            'invoice-generation',
            'category-management',
            'currency-conversion',
            'email-notifications',
            'data-export',
            'analytics-reports'
        ]
    });
});

// Test endpoint
app.get('/api/test', (req, res) => {
    res.json({
        success: true,
        message: 'Test endpoint working perfectly',
        timestamp: new Date().toISOString(),
        server_status: 'operational'
    });
});

// Helper function to create fallback routes
function createFallbackRoute(featureName) {
    return (req, res) => {
        res.status(501).json({
            success: false,
            message: `${featureName} feature is not implemented yet`,
            feature: featureName.toLowerCase(),
            available_soon: true
        });
    };
}

// Routes - Load all route modules with better error handling
const routes = [
    { path: '/api/auth', file: './routes/auth', name: 'Auth' },
    { path: '/api/expenses', file: './routes/expenses', name: 'Expenses' },
    { path: '/api/clients', file: './routes/clients', name: 'Clients' },
    { path: '/api/analytics', file: './routes/analytics', name: 'Analytics' },
    { path: '/api/currency', file: './routes/currency', name: 'Currency' },
    { path: '/api/settings', file: './routes/settings', name: 'Settings' },
    { path: '/api/invoices', file: './routes/invoices', name: 'Invoices' },
    { path: '/api/categories', file: './routes/categories', name: 'Categories' },
    { path: '/api/export', file: './routes/export', name: 'Export' },
    { path: '/api/email', file: './routes/email', name: 'Email' },
    { path: '/api/ai', file: './routes/ai', name: 'AI' }
];

// Load all routes
routes.forEach(route => {
    try {
        const routeModule = require(route.file);
        app.use(route.path, routeModule);
        console.log(`✓ ${route.name} routes loaded`);
    } catch (error) {
        console.log(`✗ ${route.name} routes failed to load:`, error.message);
        console.log(`📝 Please create ${route.file} for ${route.name} functionality`);
    }
});

// Advanced Routes - Load with fallback
const advancedRoutes = [
    { path: '/api/invoices', file: './routes/invoices', name: 'Invoices' },
    { path: '/api/categories', file: './routes/categories', name: 'Categories' },
    { path: '/api/export', file: './routes/export', name: 'Export' },
    { path: '/api/email', file: './routes/email', name: 'Email' },
    { path: '/api/ai', file: './routes/ai', name: 'AI' }
];

advancedRoutes.forEach(route => {
    try {
        const routeModule = require(route.file);
        app.use(route.path, routeModule);
        console.log(`✓ ${route.name} routes loaded`);
    } catch (error) {
        console.log(`✗ ${route.name} routes failed to load:`, error.message);
        
        // Create specific fallback routes for advanced features
        if (route.name === 'Invoices') {
            app.get('/api/invoices', (req, res) => {
                res.json({ success: true, data: [] });
            });
            app.post('/api/invoices', (req, res) => {
                res.status(501).json({ success: false, message: 'Invoice creation not implemented yet' });
            });
        } else if (route.name === 'Categories') {
            app.get('/api/categories', (req, res) => {
                res.json({ 
                    success: true, 
                    data: [
                        { id: 1, name: 'Food & Dining', color: '#FF5722', icon: '🍽️' },
                        { id: 2, name: 'Transportation', color: '#2196F3', icon: '🚗' },
                        { id: 3, name: 'Shopping', color: '#9C27B0', icon: '🛍️' },
                        { id: 4, name: 'Entertainment', color: '#FF9800', icon: '🎬' },
                        { id: 5, name: 'Bills & Utilities', color: '#607D8B', icon: '💡' }
                    ]
                });
            });
            app.post('/api/categories', (req, res) => {
                res.status(501).json({ success: false, message: 'Category creation not implemented yet' });
            });
        } else if (route.name === 'Export') {
            app.get('/api/export/expenses/csv', (req, res) => {
                res.status(501).json({ success: false, message: 'CSV export not implemented yet' });
            });
            app.get('/api/export/clients/csv', (req, res) => {
                res.status(501).json({ success: false, message: 'CSV export not implemented yet' });
            });
            app.get('/api/export/report', (req, res) => {
                res.json({
                    success: true,
                    data: {
                        period: { start_date: 'N/A', end_date: 'N/A' },
                        summary: { total_expenses: 0, total_amount: 0, category_breakdown: {}, currency_breakdown: {} },
                        expenses: []
                    }
                });
            });
        } else if (route.name === 'Email') {
            app.post('/api/email/report', (req, res) => {
                res.status(501).json({ success: false, message: 'Email reports not implemented yet' });
            });
            app.post('/api/email/invoice/:id', (req, res) => {
                res.status(501).json({ success: false, message: 'Email invoices not implemented yet' });
            });
        } else if (route.name === 'AI') {
            app.post('/api/ai/analyze', (req, res) => {
                res.json({
                    success: true,
                    message: 'AI analysis feature coming soon',
                    data: { analysis: 'Basic expense analysis will be available soon' }
                });
            });
        } else {
            app.use(route.path, createFallbackRoute(route.name));
        }
        
        console.log(`📝 Created fallback routes for ${route.name}`);
    }
});

// API documentation endpoint
app.get('/api', (req, res) => {
    res.json({
        success: true,
        message: 'Advanced Expense Tracker API v2.0',
        version: '2.0.0',
        documentation: {
            endpoints: {
                auth: {
                    path: '/api/auth',
                    methods: ['POST /login', 'POST /register', 'POST /logout'],
                    description: 'User authentication and registration',
                    status: 'active'
                },
                expenses: {
                    path: '/api/expenses',
                    methods: ['GET /', 'POST /', 'PUT /:id', 'DELETE /:id'],
                    description: 'Expense management with categories',
                    status: 'active'
                },
                clients: {
                    path: '/api/clients',
                    methods: ['GET /', 'POST /', 'PUT /:id', 'DELETE /:id'],
                    description: 'Client relationship management',
                    status: 'active'
                },
                analytics: {
                    path: '/api/analytics',
                    methods: ['GET /'],
                    description: 'Financial analytics and insights',
                    status: 'active'
                },
                currency: {
                    path: '/api/currency',
                    methods: ['GET /rates/:currency', 'POST /convert', 'GET /supported'],
                    description: 'Real-time currency conversion',
                    status: 'active'
                },
                settings: {
                    path: '/api/settings',
                    methods: ['GET /', 'PUT /', 'GET /currency'],
                    description: 'User and system settings',
                    status: 'active'
                },
                invoices: {
                    path: '/api/invoices',
                    methods: ['GET /', 'POST /', 'PATCH /:id/status', 'DELETE /:id'],
                    description: 'Invoice generation and management',
                    status: 'beta'
                },
                categories: {
                    path: '/api/categories',
                    methods: ['GET /', 'POST /', 'PUT /:id', 'DELETE /:id'],
                    description: 'Expense category management',
                    status: 'beta'
                },
                export: {
                    path: '/api/export',
                    methods: ['GET /expenses/csv', 'GET /clients/csv', 'GET /report'],
                    description: 'Data export functionality',
                    status: 'beta'
                },
                email: {
                    path: '/api/email',
                    methods: ['POST /report', 'POST /invoice/:id'],
                    description: 'Email notifications and reports',
                    status: 'beta'
                },
                ai: {
                    path: '/api/ai',
                    methods: ['POST /analyze'],
                    description: 'AI-powered expense analysis',
                    status: 'coming-soon'
                }
            },
            features: [
                'Multi-currency support with real-time conversion',
                'Professional invoice generation with email delivery',
                'Advanced expense categorization and analytics',
                'CSV/PDF export functionality',
                'Client relationship management',
                'Email notifications and reports',
                'Admin settings and preferences',
                'Secure JWT authentication',
                'Rate limiting and security headers',
                'RESTful API design'
            ]
        },
        status: 'operational',
        uptime: process.uptime(),
        memory_usage: process.memoryUsage(),
        node_version: process.version,
        loaded_routes: {
            core: coreRoutes.map(r => r.name),
            advanced: advancedRoutes.map(r => r.name)
        }
    });
});

// Frontend routes (for production)
if (process.env.NODE_ENV === 'production') {
    app.get('*', (req, res) => {
        res.sendFile(path.join(__dirname, '../frontend/public/index.html'));
    });
}

// 404 handler for API routes
app.use('/api/*', (req, res) => {
    res.status(404).json({
        success: false,
        message: 'API endpoint not found',
        path: req.originalUrl,
        method: req.method,
        available_endpoints: '/api',
        documentation: 'Visit /api for complete API documentation'
    });
});

// Global error handler
app.use((error, req, res, next) => {
    console.error('Global error:', error);
    
    // Log error details for debugging
    console.error('Error stack:', error.stack);
    console.error('Request URL:', req.url);
    console.error('Request method:', req.method);
    
    res.status(error.status || 500).json({
        success: false,
        message: process.env.NODE_ENV === 'production' ? 'Internal server error' : error.message,
        error_code: error.code || 'INTERNAL_ERROR',
        timestamp: new Date().toISOString(),
        ...(process.env.NODE_ENV !== 'production' && { 
            stack: error.stack
        })
    });
});

// Graceful shutdown handling
process.on('SIGTERM', () => {
    console.log('🔄 SIGTERM received, shutting down gracefully...');
    process.exit(0);
});

process.on('SIGINT', () => {
    console.log('🔄 SIGINT received, shutting down gracefully...');
        process.exit(0);
});

// Unhandled promise rejection handler
process.on('unhandledRejection', (reason, promise) => {
    console.error('❌ Unhandled Rejection at:', promise, 'reason:', reason);
});

// Uncaught exception handler
process.on('uncaughtException', (error) => {
    console.error('❌ Uncaught Exception:', error);
    process.exit(1);
});

// Initialize database and start server
async function startServer() {
    try {
        console.log('🚀 Starting Advanced Expense Tracker Server...');
        console.log('📋 Environment:', process.env.NODE_ENV || 'development');
        
        // Create uploads directory if it doesn't exist
        const uploadsDir = path.join(__dirname, 'uploads');
        if (!fs.existsSync(uploadsDir)) {
            fs.mkdirSync(uploadsDir, { recursive: true });
            console.log('📁 Created uploads directory');
        }
        
        // Create data directory if it doesn't exist
        const dataDir = path.join(__dirname, 'data');
        if (!fs.existsSync(dataDir)) {
            fs.mkdirSync(dataDir, { recursive: true });
            console.log('📁 Created data directory');
        }
        
        // Initialize database
        console.log('🗄️  Initializing database...');
        await initializeDatabase();
        console.log('✅ Database initialized successfully');
        
        // Start server
        const server = app.listen(PORT, () => {
            console.log('='.repeat(60));
            console.log(`🚀 Advanced Expense Tracker Server v2.0`);
            console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
            console.log(`🌐 Server URL: http://localhost:${PORT}`);
            console.log(`📡 API Base URL: http://localhost:${PORT}/api`);
            console.log(`❤️  Health Check: http://localhost:${PORT}/api/health`);
            console.log(`📖 Documentation: http://localhost:${PORT}/api`);
            console.log(`🧪 Test Endpoint: http://localhost:${PORT}/api/test`);
            console.log('='.repeat(60));
            console.log('🎯 Available Features:');
            console.log('   💸 Expense Management (Active)');
            console.log('   👥 Client Management (Active)');
            console.log('   📊 Analytics & Reports (Active)');
            console.log('   💱 Currency Conversion (Active)');
            console.log('   ⚙️  Admin Settings (Active)');
            console.log('   🔐 User Authentication (Active)');
            console.log('='.repeat(60));
            console.log('🔧 Beta Features:');
            console.log('   📄 Invoice Generation (Beta)');
            console.log('   🏷️  Category Management (Beta)');
            console.log('   📤 Data Export (Beta)');
            console.log('   📧 Email Notifications (Beta)');
            console.log('='.repeat(60));
            console.log('🚧 Coming Soon:');
            console.log('   🤖 AI-Powered Analysis');
            console.log('   📱 Mobile App');
            console.log('   🔗 Third-party Integrations');
            console.log('='.repeat(60));
            console.log('✅ Server is ready to accept connections!');
            console.log('🌟 Login with: admin31@gmail.com / admin@321rn');
        });

        // Handle server errors
        server.on('error', (error) => {
            if (error.code === 'EADDRINUSE') {
                console.error(`❌ Port ${PORT} is already in use`);
                console.log('💡 Try using a different port or stop the existing server');
                process.exit(1);
            } else {
                console.error('❌ Server error:', error);
                process.exit(1);
            }
        });

        // Handle server close
        server.on('close', () => {
            console.log('🔄 Server closed');
        });
        
    } catch (error) {
        console.error('❌ Failed to start server:', error);
        console.error('Stack trace:', error.stack);
        
        // Provide helpful error messages
        if (error.message.includes('ENOENT')) {
            console.log('💡 Make sure all required files and directories exist');
        } else if (error.message.includes('EACCES')) {
            console.log('💡 Permission denied - check file permissions');
        } else if (error.message.includes('database')) {
            console.log('💡 Database initialization failed - check database configuration');
        }
        
        process.exit(1);
    }
}

// Startup banner
console.log('='.repeat(60));
console.log('🚀 ADVANCED EXPENSE TRACKER SERVER');
console.log('='.repeat(60));
console.log('📅 Version: 2.0.0');
console.log('🏗️  Built with: Node.js + Express + SQLite');
console.log('👨‍💻 Features: Full-stack expense management');
console.log('='.repeat(60));

// Start the server
startServer();

module.exports = app;

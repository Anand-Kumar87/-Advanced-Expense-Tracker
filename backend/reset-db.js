const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, 'data', 'expense_tracker.db');

if (fs.existsSync(dbPath)) {
    fs.unlinkSync(dbPath);
    console.log('✅ Database deleted successfully');
} else {
    console.log('ℹ️  Database file not found');
}

console.log('🔄 Please restart the server to recreate the database');
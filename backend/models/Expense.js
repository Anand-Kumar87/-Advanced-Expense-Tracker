const mongoose = require('mongoose');

const ExpenseSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    date: {
        type: Date,
        required: true
    },
    amount: {
        type: Number,
        required: true,
        min: 0
    },
    currency: {
        type: String,
        default: 'USD'
    },
    originalCurrency: {
        type: String,
        default: 'USD'
    },
    exchangeRate: {
        type: Number,
        default: 1
    },
    category: {
        type: String,
        required: true,
        enum: [
            'Office Supplies',
            'Marketing',
            'Software',
            'Travel',
            'Utilities',
            'Equipment',
            'Professional Services',
            'Insurance',
            'Rent',
            'Meals & Entertainment',
            'Other'
        ]
    },
    subcategory: String,
    description: {
        type: String,
        required: true
    },
    vendor: {
        type: String,
        required: true
    },
    paymentMethod: {
        type: String,
        enum: ['Cash', 'Credit Card', 'Bank Transfer', 'Check', 'Digital Wallet'],
        default: 'Credit Card'
    },
    reference: String,
    receipt: {
        filename: String,
        url: String,
        uploadDate: Date
    },
    tags: [String],
    billable: {
        type: Boolean,
        default: false
    },
    clientBillable: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Client'
    },
    taxInfo: {
        gstNumber: String,
        gstAmount: Number,
        cgstAmount: Number,
        sgstAmount: Number,
        igstAmount: Number,
        isGstApplicable: {
            type: Boolean,
            default: false
        }
    },
    aiAnalysis: {
        categoryConfidence: {
            type: Number,
            min: 0,
            max: 100,
            default: 0
        },
        suggestedCategory: String,
        extractedData: {
            vendor: String,
            amount: Number,
            date: Date,
            description: String
        },
        anomalyScore: {
            type: Number,
            min: 0,
            max: 100,
            default: 0
        },
        duplicateCheck: {
            isDuplicate: Boolean,
            similarExpenses: [mongoose.Schema.Types.ObjectId]
        }
    },
    approved: {
        type: Boolean,
        default: false
    },
    approvedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    approvalDate: Date,
    notes: String
}, {
    timestamps: true
});

// AI categorization based on description and vendor
ExpenseSchema.methods.aiCategorize = function() {
    const description = this.description.toLowerCase();
    const vendor = this.vendor.toLowerCase();
    
    // Simple AI categorization logic
    const categoryMap = {
        'office': 'Office Supplies',
        'amazon': 'Office Supplies',
        'staples': 'Office Supplies',
        'google': 'Software',
        'microsoft': 'Software',
        'adobe': 'Software',
        'uber': 'Travel',
        'lyft': 'Travel',
        'airline': 'Travel',
        'hotel': 'Travel',
        'electricity': 'Utilities',
        'internet': 'Utilities',
        'phone': 'Utilities'
    };
    
    for (const [keyword, category] of Object.entries(categoryMap)) {
        if (description.includes(keyword) || vendor.includes(keyword)) {
            this.aiAnalysis.suggestedCategory = category;
            this.aiAnalysis.categoryConfidence = 85;
            return category;
        }
    }
    
    this.aiAnalysis.categoryConfidence = 30;
    return 'Other';
};

ExpenseSchema.index({ user: 1, date: -1 });
ExpenseSchema.index({ category: 1 });
ExpenseSchema.index({ vendor: 1 });

module.exports = mongoose.model('Expense', ExpenseSchema);
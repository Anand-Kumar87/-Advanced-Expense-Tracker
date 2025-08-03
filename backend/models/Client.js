const mongoose = require('mongoose');

const ClientSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    firstName: {
        type: String,
        required: true,
        trim: true
    },
    lastName: {
        type: String,
        required: true,
        trim: true
    },
    email: {
        type: String,
        required: true,
        lowercase: true
    },
    phone: String,
    company: String,
    address: {
        street: String,
        city: String,
        state: String,
        country: String,
        zipCode: String
    },
    taxInfo: {
        gstNumber: String,
        panNumber: String,
        taxId: String
    },
    paymentTerms: {
        type: String,
        default: 'Net 30'
    },
    preferredCurrency: {
        type: String,
        default: 'USD'
    },
    contactPreferences: {
        email: { type: Boolean, default: true },
        phone: { type: Boolean, default: false },
        whatsapp: { type: Boolean, default: false }
    },
    status: {
        type: String,
        enum: ['active', 'inactive', 'blacklisted'],
        default: 'active'
    },
    tags: [String],
    notes: String,
    aiMetrics: {
        paymentScore: {
            type: Number,
            min: 0,
            max: 100,
            default: 75
        },
        riskCategory: {
            type: String,
            enum: ['low', 'medium', 'high'],
            default: 'medium'
        },
        averagePaymentDays: {
            type: Number,
            default: 30
        },
        totalInvoiced: {
            type: Number,
            default: 0
        },
        totalPaid: {
            type: Number,
            default: 0
        },
        outstandingAmount: {
            type: Number,
            default: 0
        },
        invoiceCount: {
            type: Number,
            default: 0
        },
        overdueCount: {
            type: Number,
            default: 0
        },
        paymentHistory: {
            onTime: { type: Number, default: 0 },
            late: { type: Number, default: 0 },
            veryLate: { type: Number, default: 0 }
        },
        lastPaymentDate: Date,
        lastInvoiceDate: Date,
        customerSince: {
            type: Date,
            default: Date.now
        }
    },
    communication: [{
        type: {
            type: String,
            enum: ['email', 'phone', 'meeting', 'note']
        },
        subject: String,
        content: String,
        date: {
            type: Date,
            default: Date.now
        },
        attachments: [String]
    }]
}, {
    timestamps: true
});

// Virtual for full name
ClientSchema.virtual('fullName').get(function() {
    return `${this.firstName} ${this.lastName}`;
});

// Calculate payment score based on history
ClientSchema.methods.calculatePaymentScore = function() {
    const { paymentHistory, overdueCount, invoiceCount } = this.aiMetrics;
    
    if (invoiceCount === 0) return 75; // Default for new clients
    
    const onTimePercentage = (paymentHistory.onTime / invoiceCount) * 100;
    const overduePercentage = (overdueCount / invoiceCount) * 100;
    
    let score = onTimePercentage;
    score -= (overduePercentage * 2); // Heavy penalty for overdue
    score -= (paymentHistory.veryLate * 10); // Extra penalty for very late
    
    this.aiMetrics.paymentScore = Math.max(0, Math.min(100, score));
    
    // Update risk category
    if (this.aiMetrics.paymentScore >= 80) {
        this.aiMetrics.riskCategory = 'low';
    } else if (this.aiMetrics.paymentScore >= 60) {
        this.aiMetrics.riskCategory = 'medium';
    } else {
        this.aiMetrics.riskCategory = 'high';
    }
    
    return this.aiMetrics.paymentScore;
};

ClientSchema.index({ user: 1 });
ClientSchema.index({ email: 1 });
ClientSchema.index({ 'aiMetrics.paymentScore': -1 });

module.exports = mongoose.model('Client', ClientSchema);
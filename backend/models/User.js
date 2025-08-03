const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const UserSchema = new mongoose.Schema({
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
        unique: true,
        lowercase: true
    },
    password: {
        type: String,
        required: true,
        minlength: 6
    },
    role: {
        type: String,
        enum: ['admin', 'accountant'],
        default: 'accountant'
    },
    avatar: {
        type: String,
        default: ''
    },
    company: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Company'
    },
    settings: {
        currency: {
            type: String,
            default: 'USD'
        },
        dateFormat: {
            type: String,
            default: 'MM/DD/YYYY'
        },
        timezone: {
            type: String,
            default: 'UTC'
        },
        theme: {
            type: String,
            enum: ['light', 'dark'],
            default: 'light'
        },
        aiEnabled: {
            type: Boolean,
            default: true
        },
        notifications: {
            email: { type: Boolean, default: true },
            push: { type: Boolean, default: true },
            ai: { type: Boolean, default: true }
        }
    },
    lastLogin: {
        type: Date,
        default: Date.now
    },
    isActive: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true
});

// Password hashing middleware
UserSchema.pre('save', async function(next) {
    if (!this.isModified('password')) return next();
    
    try {
        const salt = await bcrypt.genSalt(10);
        this.password = await bcrypt.hash(this.password, salt);
        next();
    } catch (error) {
        next(error);
    }
});

// Password comparison method
UserSchema.methods.comparePassword = async function(candidatePassword) {
    return await bcrypt.compare(candidatePassword, this.password);
};

// Generate avatar initials
UserSchema.methods.generateAvatar = function() {
    this.avatar = (this.firstName.charAt(0) + this.lastName.charAt(0)).toUpperCase();
};

module.exports = mongoose.model('User', UserSchema);
const mongoose = require('mongoose');

// The pipeline a job application moves through.
const STATUSES = ['Wishlist', 'Applied', 'Interview', 'Offer', 'Rejected'];

// Fields a client is allowed to set. Anything else in a request body
// (_id, createdAt, random keys) is ignored by the controller.
const EDITABLE_FIELDS = ['company', 'role', 'status', 'location', 'jobUrl', 'appliedDate', 'followUpDate', 'notes'];

const URL_PATTERN = /^https?:\/\/\S+$/i;

const applicationSchema = new mongoose.Schema(
  {
    company: {
      type: String,
      required: [true, 'Company is required'],
      trim: true,
      maxlength: [100, 'Company must be at most 100 characters'],
    },
    role: {
      type: String,
      required: [true, 'Role is required'],
      trim: true,
      maxlength: [100, 'Role must be at most 100 characters'],
    },
    status: {
      type: String,
      required: [true, 'Status is required'],
      enum: {
        values: STATUSES,
        message: `Status must be one of: ${STATUSES.join(', ')}`,
      },
      default: 'Applied',
    },
    location: {
      type: String,
      trim: true,
      maxlength: [100, 'Location must be at most 100 characters'],
      default: '',
    },
    jobUrl: {
      type: String,
      trim: true,
      default: '',
      validate: {
        // Empty is allowed (the field is optional); otherwise it must be an http(s) URL.
        validator: (value) => value === '' || URL_PATTERN.test(value),
        message: 'Job URL must start with http:// or https://',
      },
    },
    appliedDate: {
      type: Date,
      default: null,
    },
    followUpDate: {
      type: Date,
      default: null,
      validate: {
        // Only check when both dates are set: followUpDate must not be before
        // appliedDate. A regular function (not an arrow) so `this` is the document.
        validator: function (value) {
          return !(this.appliedDate && value && value < this.appliedDate);
        },
        message: 'Follow-up date can\'t be before the applied date',
      },
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [1000, 'Notes must be at most 1000 characters'],
      default: '',
    },
  },
  {
    timestamps: true, // adds createdAt and updatedAt automatically
  }
);

// Speeds up the most common query: "list by status, newest first".
applicationSchema.index({ status: 1, createdAt: -1 });

const Application = mongoose.model('Application', applicationSchema);

module.exports = { Application, STATUSES, EDITABLE_FIELDS };
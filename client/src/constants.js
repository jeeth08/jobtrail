// Must match STATUSES in server/src/models/Application.js
export const STATUSES = ['Wishlist', 'Applied', 'Interview', 'Offer', 'Rejected'];

// Values must match SORT_OPTIONS in server/src/controllers/applicationController.js
export const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'company', label: 'Company A-Z' },
];

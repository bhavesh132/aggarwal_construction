import { format, isValid, parseISO } from 'date-fns';

export function formatDate(val, fmt = 'dd MMM yyyy') {
  if (!val) return '—';
  const d = typeof val === 'string' ? parseISO(val) : new Date(val);
  return isValid(d) ? format(d, fmt) : '—';
}

export function formatCurrency(val) {
  if (val === null || val === undefined) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2
  }).format(Number(val));
}

export function formatNumber(val) {
  if (val === null || val === undefined) return '—';
  return new Intl.NumberFormat('en-IN').format(Number(val));
}

const STATUS_LABELS = {
  pending: 'Pending',
  approved: 'Approved',
  paid: 'Paid',
  disputed: 'Disputed',
  cancelled: 'Cancelled',
  draft: 'Draft',
  submitted: 'Submitted',
  partially_paid: 'Partly Paid',
  overdue: 'Overdue',
  won: 'Won',
  lost: 'Lost',
  bidding: 'Bidding',
  active: 'Active',
  completed: 'Completed',
};

export function formatStatus(val) {
  return STATUS_LABELS[val] || (val ? val.replace(/_/g, ' ') : '—');
}

export function statusVariant(val) {
  const map = {
    pending: 'warning',
    approved: 'success',
    paid: 'success',
    completed: 'success',
    won: 'success',
    active: 'info',
    submitted: 'info',
    bidding: 'info',
    partially_paid: 'info',
    disputed: 'error',
    overdue: 'error',
    cancelled: 'neutral',
    draft: 'neutral',
    lost: 'neutral',
  };
  return map[val] || 'neutral';
}

export function formatVendorType(val) {
  const map = {
    supplier: 'Supplier',
    subcontractor: 'Subcontractor',
    labour_contractor: 'Labour Contractor',
    equipment_provider: 'Equipment Provider',
    consultant: 'Consultant',
    service_provider: 'Service Provider',
    transporter: 'Transporter',
    other: 'Other',
  };
  return map[val] || val || '—';
}

export function formatBillCategory(val) {
  const map = {
    material: 'Material',
    labour: 'Labour',
    equipment: 'Equipment',
    overhead: 'Overhead',
    professional_fee: 'Professional Fee',
    utility: 'Utility',
    other: 'Other',
  };
  return map[val] || val || '—';
}

export function formatTenderType(val) {
  const map = {
    open: 'Open',
    limited: 'Limited',
    single_source: 'Single Source',
    rate_contract: 'Rate Contract',
    turnkey: 'Turnkey',
    epc: 'EPC',
    ppp: 'PPP',
  };
  return map[val] || val || '—';
}

export function formatTenderCategory(val) {
  const map = {
    civil: 'Civil', electrical: 'Electrical', mechanical: 'Mechanical',
    plumbing: 'Plumbing', hvac: 'HVAC', interior: 'Interior',
    roads: 'Roads', bridges: 'Bridges', flyover: 'Flyover',
    water_supply: 'Water Supply', sewerage: 'Sewerage', drainage: 'Drainage',
    railway: 'Railway', irrigation: 'Irrigation', building: 'Building', others: 'Others',
  };
  return map[val] || val || '—';
}

export function formatAuthorityType(val) {
  const map = {
    central_govt: 'Central Govt',
    state_govt: 'State Govt',
    municipal_corporation: 'Municipal Corp',
    psu: 'PSU',
    semi_govt: 'Semi-Govt',
    private: 'Private',
  };
  return map[val] || val || '—';
}

export function formatWoPriority(val) {
  const map = { low: 'Low', medium: 'Medium', high: 'High', critical: 'Critical' };
  return map[val] || val || '—';
}

export function woPriorityVariant(val) {
  const map = { low: 'neutral', medium: 'info', high: 'warning', critical: 'error' };
  return map[val] || 'neutral';
}

export function tenderStatusVariant(val) {
  const map = {
    draft: 'neutral', enquiry: 'neutral', pre_bid: 'info',
    bidding: 'info', under_evaluation: 'warning',
    won: 'success', lost: 'neutral', withdrawn: 'neutral', cancelled: 'neutral',
  };
  return map[val] || 'neutral';
}

export function formatTenderStatus(val) {
  const map = {
    draft: 'Draft', enquiry: 'Enquiry', pre_bid: 'Pre-Bid',
    bidding: 'Bidding', under_evaluation: 'Under Evaluation',
    won: 'Won', lost: 'Lost', withdrawn: 'Withdrawn', cancelled: 'Cancelled',
  };
  return map[val] || (val ? val.replace(/_/g, ' ') : '—');
}

export function formatWoStatus(val) {
  const map = {
    draft: 'Draft', in_progress: 'In Progress',
    on_hold: 'On Hold', completed: 'Completed', cancelled: 'Cancelled',
  };
  return map[val] || (val ? val.replace(/_/g, ' ') : '—');
}

export function woStatusVariant(val) {
  const map = {
    draft: 'neutral', in_progress: 'info',
    on_hold: 'warning', completed: 'success', cancelled: 'neutral',
  };
  return map[val] || 'neutral';
}

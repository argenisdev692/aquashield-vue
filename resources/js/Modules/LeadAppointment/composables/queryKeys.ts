/**
 * Every client-owned LeadAppointment read lives under one prefix, so a single
 * invalidation after a write cannot miss the panel, the calendar or the drawer.
 */
export const LEAD_APPOINTMENT_KEY = 'lead-appointment';

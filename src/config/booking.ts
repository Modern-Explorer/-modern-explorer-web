// Single switch for the paused-booking state. While true, the BookingDrawer shows
// "Bookings aren't open yet" + a waitlist link and makes NO booking-API calls (the
// booking API is intentionally offline; api.* returns 503). Flip to false when booking
// returns — see docs/HANDOFF.md ("Booking paused").
export const BOOKING_PAUSED = true;

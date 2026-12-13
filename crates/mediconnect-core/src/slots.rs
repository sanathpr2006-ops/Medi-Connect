//! Appointment slot engine.
//!
//! Generates the bookable time slots for a doctor's working day, marks
//! slots that conflict with existing active appointments, and validates a
//! booking request with the same rules the JavaScript fallback applies:
//! no past dates, the slot must be one of the configured slot times, and
//! no duplicate active booking for the same doctor, date and time.

use serde::{Deserialize, Serialize};

/// One generated slot in a doctor's day.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Slot {
    /// "HH:MM" (24-hour).
    pub time: String,
    /// Whether a patient may book this slot.
    pub available: bool,
    /// Why the slot is unavailable: "booked", "break" or "past".
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reason: Option<String>,
}

/// Input for [`generate_slots`].
#[derive(Debug, Clone, Deserialize)]
pub struct SlotRequest {
    /// First slot of the day, "HH:MM".
    pub start: String,
    /// End of the working day, "HH:MM" (exclusive).
    pub end: String,
    /// Length of one appointment in minutes.
    #[serde(rename = "slotMinutes")]
    pub slot_minutes: u32,
    /// Optional lunch/break start, "HH:MM".
    #[serde(rename = "breakStart", default)]
    pub break_start: Option<String>,
    /// Optional lunch/break end, "HH:MM".
    #[serde(rename = "breakEnd", default)]
    pub break_end: Option<String>,
    /// Times already taken by active appointments, "HH:MM".
    #[serde(default)]
    pub booked: Vec<String>,
    /// The date being viewed, "YYYY-MM-DD".
    pub date: String,
    /// Today's date, "YYYY-MM-DD", supplied by the caller (the engine
    /// never reads a clock, which keeps it deterministic and testable).
    pub today: String,
    /// Current time "HH:MM" when `date` is today; earlier slots are past.
    #[serde(rename = "nowTime", default)]
    pub now_time: Option<String>,
}

/// Output of [`generate_slots`].
#[derive(Debug, Clone, Serialize)]
pub struct SlotResponse {
    pub slots: Vec<Slot>,
    #[serde(rename = "availableCount")]
    pub available_count: usize,
}

/// Parse "HH:MM" into minutes since midnight. Returns `None` when invalid.
pub fn parse_time(value: &str) -> Option<u32> {
    let (hours, minutes) = value.split_once(':')?;
    let hours: u32 = hours.parse().ok()?;
    let minutes: u32 = minutes.parse().ok()?;
    if hours > 23 || minutes > 59 {
        return None;
    }
    Some(hours * 60 + minutes)
}

/// Format minutes since midnight back to "HH:MM".
pub fn format_time(minutes: u32) -> String {
    format!("{:02}:{:02}", minutes / 60, minutes % 60)
}

/// Generate every slot in the working day and mark conflicts.
///
/// A slot is unavailable when it overlaps the break, is already booked, or
/// (for today's date) has already passed. Invalid input yields an empty
/// list rather than an error, so the UI can simply show "no slots".
pub fn generate_slots(request: &SlotRequest) -> SlotResponse {
    let (Some(start), Some(end)) = (parse_time(&request.start), parse_time(&request.end)) else {
        return SlotResponse {
            slots: Vec::new(),
            available_count: 0,
        };
    };
    if request.slot_minutes == 0 || end <= start {
        return SlotResponse {
            slots: Vec::new(),
            available_count: 0,
        };
    }
    let break_start = request.break_start.as_deref().and_then(parse_time);
    let break_end = request.break_end.as_deref().and_then(parse_time);
    let now_minutes = if request.date == request.today {
        request.now_time.as_deref().and_then(parse_time)
    } else {
        None
    };
    let is_past_date = request.date < request.today;

    let mut slots = Vec::new();
    let mut cursor = start;
    while cursor + request.slot_minutes <= end {
        let time = format_time(cursor);
        let slot_end = cursor + request.slot_minutes;
        let in_break = match (break_start, break_end) {
            (Some(bs), Some(be)) => cursor < be && slot_end > bs,
            _ => false,
        };
        let reason = if is_past_date || now_minutes.map_or(false, |now| cursor <= now) {
            Some("past".to_string())
        } else if in_break {
            Some("break".to_string())
        } else if request.booked.iter().any(|b| b == &time) {
            Some("booked".to_string())
        } else {
            None
        };
        slots.push(Slot {
            available: reason.is_none(),
            time,
            reason,
        });
        cursor += request.slot_minutes;
    }
    let available_count = slots.iter().filter(|s| s.available).count();
    SlotResponse {
        slots,
        available_count,
    }
}

/// An existing appointment, as far as conflict checking cares.
#[derive(Debug, Clone, Deserialize)]
pub struct ExistingAppointment {
    #[serde(rename = "doctorId")]
    pub doctor_id: String,
    pub date: String,
    pub time: String,
    pub status: String,
}

/// Input for [`validate_booking`].
#[derive(Debug, Clone, Deserialize)]
pub struct BookingRequest {
    #[serde(rename = "doctorId")]
    pub doctor_id: String,
    pub date: String,
    pub time: String,
    pub reason: String,
    /// Configured slot times from system settings; empty means "any time".
    #[serde(rename = "slotTimes", default)]
    pub slot_times: Vec<String>,
    #[serde(default)]
    pub existing: Vec<ExistingAppointment>,
    pub today: String,
}

/// Result of [`validate_booking`]: structured so the UI can show the
/// message and branch on the code.
#[derive(Debug, Clone, Serialize)]
pub struct BookingValidation {
    pub ok: bool,
    #[serde(rename = "errorCode", skip_serializing_if = "Option::is_none")]
    pub error_code: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub message: Option<String>,
}

fn booking_error(code: &str, message: &str) -> BookingValidation {
    BookingValidation {
        ok: false,
        error_code: Some(code.to_string()),
        message: Some(message.to_string()),
    }
}

/// Statuses that hold a slot. Cancelled/rejected/completed appointments
/// free their slot for rebooking.
pub fn is_active_status(status: &str) -> bool {
    matches!(status, "PENDING" | "CONFIRMED")
}

/// Validate a booking request. Mirrors the JavaScript fallback exactly,
/// including message wording, so behaviour is identical with or without
/// WebAssembly.
pub fn validate_booking(request: &BookingRequest) -> BookingValidation {
    if request.doctor_id.trim().is_empty() {
        return booking_error("NO_DOCTOR", "Please select a doctor.");
    }
    if request.date.trim().is_empty() {
        return booking_error("NO_DATE", "Please select an appointment date.");
    }
    if request.date < request.today {
        return booking_error("PAST_DATE", "Appointment date cannot be in the past.");
    }
    if request.time.trim().is_empty() {
        return booking_error("NO_TIME", "Please select a time slot.");
    }
    if !request.slot_times.is_empty() && !request.slot_times.iter().any(|t| t == &request.time) {
        return booking_error(
            "INVALID_SLOT",
            "Please select one of the available time slots.",
        );
    }
    if request.reason.trim().is_empty() {
        return booking_error(
            "NO_REASON",
            "Please enter the reason for the appointment.",
        );
    }
    let clash = request.existing.iter().any(|a| {
        a.doctor_id == request.doctor_id
            && a.date == request.date
            && a.time == request.time
            && is_active_status(&a.status)
    });
    if clash {
        return booking_error(
            "SLOT_TAKEN",
            "That time slot is already booked for this doctor. Please choose another slot.",
        );
    }
    BookingValidation {
        ok: true,
        error_code: None,
        message: None,
    }
}

/// The next available slot at or after `from_time`, if any. Used by the
/// booking page to suggest an alternative when a chosen slot is taken.
pub fn next_available_slot(slots: &[Slot], from_time: &str) -> Option<String> {
    let from = parse_time(from_time)?;
    slots
        .iter()
        .filter(|s| s.available)
        .filter(|s| parse_time(&s.time).map_or(false, |t| t >= from))
        .map(|s| s.time.clone())
        .next()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn request() -> SlotRequest {
        SlotRequest {
            start: "09:00".into(),
            end: "12:00".into(),
            slot_minutes: 30,
            break_start: None,
            break_end: None,
            booked: vec![],
            date: "2026-12-14".into(),
            today: "2026-12-13".into(),
            now_time: None,
        }
    }

    #[test]
    fn generates_half_hour_slots() {
        let response = generate_slots(&request());
        assert_eq!(response.slots.len(), 6);
        assert_eq!(response.slots[0].time, "09:00");
        assert_eq!(response.slots[5].time, "11:30");
        assert_eq!(response.available_count, 6);
    }

    #[test]
    fn marks_booked_slots_unavailable() {
        let mut req = request();
        req.booked = vec!["10:00".into()];
        let response = generate_slots(&req);
        let slot = response.slots.iter().find(|s| s.time == "10:00").unwrap();
        assert!(!slot.available);
        assert_eq!(slot.reason.as_deref(), Some("booked"));
        assert_eq!(response.available_count, 5);
    }

    #[test]
    fn marks_break_slots_unavailable() {
        let mut req = request();
        req.break_start = Some("10:00".into());
        req.break_end = Some("11:00".into());
        let response = generate_slots(&req);
        let unavailable: Vec<&str> = response
            .slots
            .iter()
            .filter(|s| !s.available)
            .map(|s| s.time.as_str())
            .collect();
        assert_eq!(unavailable, vec!["10:00", "10:30"]);
    }

    #[test]
    fn past_date_has_no_available_slots() {
        let mut req = request();
        req.date = "2026-12-12".into();
        let response = generate_slots(&req);
        assert_eq!(response.available_count, 0);
        assert!(response.slots.iter().all(|s| s.reason.as_deref() == Some("past")));
    }

    #[test]
    fn todays_passed_slots_are_unavailable() {
        let mut req = request();
        req.date = req.today.clone();
        req.now_time = Some("10:15".into());
        let response = generate_slots(&req);
        let available: Vec<&str> = response
            .slots
            .iter()
            .filter(|s| s.available)
            .map(|s| s.time.as_str())
            .collect();
        assert_eq!(available, vec!["10:30", "11:00", "11:30"]);
    }

    #[test]
    fn invalid_input_yields_no_slots() {
        let mut req = request();
        req.start = "25:00".into();
        assert!(generate_slots(&req).slots.is_empty());
        let mut req = request();
        req.slot_minutes = 0;
        assert!(generate_slots(&req).slots.is_empty());
    }

    fn booking() -> BookingRequest {
        BookingRequest {
            doctor_id: "d1".into(),
            date: "2026-12-14".into(),
            time: "10:00".into(),
            reason: "Fever".into(),
            slot_times: vec!["09:00".into(), "10:00".into()],
            existing: vec![],
            today: "2026-12-13".into(),
        }
    }

    #[test]
    fn valid_booking_passes() {
        assert!(validate_booking(&booking()).ok);
    }

    #[test]
    fn past_date_is_rejected() {
        let mut req = booking();
        req.date = "2026-12-12".into();
        let result = validate_booking(&req);
        assert!(!result.ok);
        assert_eq!(result.error_code.as_deref(), Some("PAST_DATE"));
    }

    #[test]
    fn duplicate_active_slot_is_rejected() {
        let mut req = booking();
        req.existing = vec![ExistingAppointment {
            doctor_id: "d1".into(),
            date: "2026-12-14".into(),
            time: "10:00".into(),
            status: "CONFIRMED".into(),
        }];
        let result = validate_booking(&req);
        assert_eq!(result.error_code.as_deref(), Some("SLOT_TAKEN"));
    }

    #[test]
    fn cancelled_slot_can_be_rebooked() {
        let mut req = booking();
        req.existing = vec![ExistingAppointment {
            doctor_id: "d1".into(),
            date: "2026-12-14".into(),
            time: "10:00".into(),
            status: "CANCELLED".into(),
        }];
        assert!(validate_booking(&req).ok);
    }

    #[test]
    fn same_slot_other_doctor_is_fine() {
        let mut req = booking();
        req.existing = vec![ExistingAppointment {
            doctor_id: "d2".into(),
            date: "2026-12-14".into(),
            time: "10:00".into(),
            status: "PENDING".into(),
        }];
        assert!(validate_booking(&req).ok);
    }

    #[test]
    fn missing_fields_are_rejected_with_codes() {
        let mut req = booking();
        req.reason = "  ".into();
        assert_eq!(validate_booking(&req).error_code.as_deref(), Some("NO_REASON"));
        let mut req = booking();
        req.time = "23:59".into();
        assert_eq!(validate_booking(&req).error_code.as_deref(), Some("INVALID_SLOT"));
    }

    #[test]
    fn next_available_slot_skips_booked() {
        let mut req = request();
        req.booked = vec!["09:00".into(), "09:30".into()];
        let response = generate_slots(&req);
        assert_eq!(next_available_slot(&response.slots, "09:00").as_deref(), Some("10:00"));
        assert_eq!(next_available_slot(&response.slots, "11:45"), None);
    }

    #[test]
    fn time_parsing_round_trips() {
        assert_eq!(parse_time("09:30"), Some(570));
        assert_eq!(format_time(570), "09:30");
        assert_eq!(parse_time("24:00"), None);
        assert_eq!(parse_time("nope"), None);
    }
}

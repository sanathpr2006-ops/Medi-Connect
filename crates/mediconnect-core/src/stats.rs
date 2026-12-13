//! Revenue and statistics aggregation for the admin dashboard.
//!
//! Only verified PAID payments count as collected revenue. Pending,
//! failed and refunded amounts are reported separately and never added
//! into the collected total.

use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

/// A payment record, reduced to what aggregation needs.
#[derive(Debug, Clone, Deserialize)]
pub struct PaymentRecord {
    pub status: String,
    pub amount: f64,
    #[serde(rename = "doctorName", default)]
    pub doctor_name: String,
    /// "YYYY-MM-DD" the payment was marked paid, when known.
    #[serde(rename = "paidAt", default)]
    pub paid_at: Option<String>,
    #[serde(rename = "createdAt", default)]
    pub created_at: String,
}

/// An appointment record, reduced to what aggregation needs.
#[derive(Debug, Clone, Deserialize)]
pub struct AppointmentRecord {
    pub status: String,
    pub date: String,
}

/// Input for [`aggregate_stats`].
#[derive(Debug, Clone, Deserialize)]
pub struct StatsRequest {
    #[serde(default)]
    pub payments: Vec<PaymentRecord>,
    #[serde(default)]
    pub appointments: Vec<AppointmentRecord>,
    pub today: String,
}

/// Revenue buckets. `collected` is PAID only.
#[derive(Debug, Clone, Serialize, Default)]
pub struct Revenue {
    pub collected: f64,
    pub pending: f64,
    pub failed: f64,
    pub refunded: f64,
    #[serde(rename = "paidCount")]
    pub paid_count: usize,
}

/// Appointment counts by status plus today/upcoming.
#[derive(Debug, Clone, Serialize, Default)]
pub struct AppointmentCounts {
    pub total: usize,
    pub pending: usize,
    pub confirmed: usize,
    pub completed: usize,
    pub cancelled: usize,
    pub rejected: usize,
    pub today: usize,
    pub upcoming: usize,
}

/// Collected revenue grouped for the reports page.
#[derive(Debug, Clone, Serialize)]
pub struct GroupedRevenue {
    pub key: String,
    pub collected: f64,
    #[serde(rename = "paidCount")]
    pub paid_count: usize,
    pub pending: f64,
}

/// Output of [`aggregate_stats`].
#[derive(Debug, Clone, Serialize)]
pub struct StatsResponse {
    pub revenue: Revenue,
    pub appointments: AppointmentCounts,
    #[serde(rename = "revenueByDoctor")]
    pub revenue_by_doctor: Vec<GroupedRevenue>,
    #[serde(rename = "revenueByMonth")]
    pub revenue_by_month: Vec<GroupedRevenue>,
}

/// Round to paise so floating-point dust never reaches the UI.
fn money(value: f64) -> f64 {
    (value * 100.0).round() / 100.0
}

/// Aggregate raw payment and appointment records into dashboard numbers.
pub fn aggregate_stats(request: &StatsRequest) -> StatsResponse {
    let mut revenue = Revenue::default();
    let mut by_doctor: BTreeMap<String, GroupedRevenue> = BTreeMap::new();
    let mut by_month: BTreeMap<String, GroupedRevenue> = BTreeMap::new();

    for payment in &request.payments {
        match payment.status.as_str() {
            "PAID" => {
                revenue.collected += payment.amount;
                revenue.paid_count += 1;
            }
            "PENDING" => revenue.pending += payment.amount,
            "FAILED" => revenue.failed += payment.amount,
            "REFUNDED" => revenue.refunded += payment.amount,
            _ => {}
        }
        if !payment.doctor_name.is_empty() {
            let entry = by_doctor
                .entry(payment.doctor_name.clone())
                .or_insert_with(|| GroupedRevenue {
                    key: payment.doctor_name.clone(),
                    collected: 0.0,
                    paid_count: 0,
                    pending: 0.0,
                });
            if payment.status == "PAID" {
                entry.collected += payment.amount;
                entry.paid_count += 1;
            } else if payment.status == "PENDING" {
                entry.pending += payment.amount;
            }
        }
        if payment.status == "PAID" {
            let when = payment
                .paid_at
                .as_deref()
                .filter(|s| s.len() >= 7)
                .unwrap_or(&payment.created_at);
            if when.len() >= 7 {
                let month = when[..7].to_string();
                let entry = by_month.entry(month.clone()).or_insert_with(|| GroupedRevenue {
                    key: month,
                    collected: 0.0,
                    paid_count: 0,
                    pending: 0.0,
                });
                entry.collected += payment.amount;
                entry.paid_count += 1;
            }
        }
    }
    revenue.collected = money(revenue.collected);
    revenue.pending = money(revenue.pending);
    revenue.failed = money(revenue.failed);
    revenue.refunded = money(revenue.refunded);

    let mut counts = AppointmentCounts {
        total: request.appointments.len(),
        ..Default::default()
    };
    for appointment in &request.appointments {
        match appointment.status.as_str() {
            "PENDING" => counts.pending += 1,
            "CONFIRMED" => counts.confirmed += 1,
            "COMPLETED" => counts.completed += 1,
            "CANCELLED" => counts.cancelled += 1,
            "REJECTED" => counts.rejected += 1,
            _ => {}
        }
        let active = matches!(appointment.status.as_str(), "PENDING" | "CONFIRMED");
        if appointment.date == request.today && active {
            counts.today += 1;
        }
        if appointment.date >= request.today && active {
            counts.upcoming += 1;
        }
    }

    let mut revenue_by_doctor: Vec<GroupedRevenue> = by_doctor
        .into_values()
        .map(|mut g| {
            g.collected = money(g.collected);
            g.pending = money(g.pending);
            g
        })
        .collect();
    revenue_by_doctor.sort_by(|a, b| {
        b.collected
            .partial_cmp(&a.collected)
            .unwrap_or(std::cmp::Ordering::Equal)
            .then_with(|| a.key.cmp(&b.key))
    });
    let revenue_by_month: Vec<GroupedRevenue> = by_month
        .into_values()
        .map(|mut g| {
            g.collected = money(g.collected);
            g
        })
        .collect();

    StatsResponse {
        revenue,
        appointments: counts,
        revenue_by_doctor,
        revenue_by_month,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn payment(status: &str, amount: f64) -> PaymentRecord {
        PaymentRecord {
            status: status.into(),
            amount,
            doctor_name: String::new(),
            paid_at: None,
            created_at: String::new(),
        }
    }

    #[test]
    fn only_paid_counts_as_collected() {
        let request = StatsRequest {
            payments: vec![
                payment("PAID", 800.0),
                payment("PAID", 600.0),
                payment("PENDING", 500.0),
                payment("FAILED", 450.0),
                payment("REFUNDED", 800.0),
            ],
            appointments: vec![],
            today: "2026-12-13".into(),
        };
        let stats = aggregate_stats(&request);
        assert_eq!(stats.revenue.collected, 1400.0);
        assert_eq!(stats.revenue.pending, 500.0);
        assert_eq!(stats.revenue.failed, 450.0);
        assert_eq!(stats.revenue.refunded, 800.0);
        assert_eq!(stats.revenue.paid_count, 2);
    }

    #[test]
    fn appointment_counts_by_status_today_and_upcoming() {
        let appt = |status: &str, date: &str| AppointmentRecord {
            status: status.into(),
            date: date.into(),
        };
        let request = StatsRequest {
            payments: vec![],
            appointments: vec![
                appt("CONFIRMED", "2026-12-13"),
                appt("PENDING", "2026-12-15"),
                appt("COMPLETED", "2026-12-01"),
                appt("CANCELLED", "2026-12-20"),
                appt("REJECTED", "2026-12-13"),
            ],
            today: "2026-12-13".into(),
        };
        let counts = aggregate_stats(&request).appointments;
        assert_eq!(counts.total, 5);
        assert_eq!(counts.pending, 1);
        assert_eq!(counts.confirmed, 1);
        assert_eq!(counts.completed, 1);
        assert_eq!(counts.today, 1);
        assert_eq!(counts.upcoming, 2);
    }

    #[test]
    fn revenue_grouped_by_doctor_and_month() {
        let mut p1 = payment("PAID", 800.0);
        p1.doctor_name = "Dr. Rao".into();
        p1.paid_at = Some("2026-11-20".into());
        let mut p2 = payment("PAID", 600.0);
        p2.doctor_name = "Dr. Shetty".into();
        p2.paid_at = Some("2026-12-02".into());
        let mut p3 = payment("PENDING", 500.0);
        p3.doctor_name = "Dr. Rao".into();
        let request = StatsRequest {
            payments: vec![p1, p2, p3],
            appointments: vec![],
            today: "2026-12-13".into(),
        };
        let stats = aggregate_stats(&request);
        assert_eq!(stats.revenue_by_doctor[0].key, "Dr. Rao");
        assert_eq!(stats.revenue_by_doctor[0].collected, 800.0);
        assert_eq!(stats.revenue_by_doctor[0].pending, 500.0);
        assert_eq!(stats.revenue_by_month.len(), 2);
        assert_eq!(stats.revenue_by_month[0].key, "2026-11");
        assert_eq!(stats.revenue_by_month[1].collected, 600.0);
    }

    #[test]
    fn empty_input_is_all_zeroes() {
        let request = StatsRequest {
            payments: vec![],
            appointments: vec![],
            today: "2026-12-13".into(),
        };
        let stats = aggregate_stats(&request);
        assert_eq!(stats.revenue.collected, 0.0);
        assert_eq!(stats.appointments.total, 0);
        assert!(stats.revenue_by_doctor.is_empty());
    }
}

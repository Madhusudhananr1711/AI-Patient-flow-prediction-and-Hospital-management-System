package com.hospital.entity;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "ambulance_bookings")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AmbulanceBooking {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "driver_id", nullable = false)
    @JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
    private User driver;

    @Column(name = "patient_name", nullable = false)
    private String patientName;

    @Column(name = "patient_age")
    private Integer patientAge;

    @Enumerated(EnumType.STRING)
    private Patient.Gender gender;

    @Column(name = "pickup_location", columnDefinition = "TEXT")
    private String pickupLocation;

    private String department;

    @Column(name = "heart_rate")
    private Integer heartRate;

    @Column(name = "blood_pressure")
    private String bloodPressure;

    private Double temperature;

    @Column(name = "oxygen_sat")
    private Double oxygenSat;

    @Column(columnDefinition = "TEXT")
    private String symptoms;

    @Enumerated(EnumType.STRING)
    @Column(name = "severity_level")
    private Patient.SeverityLevel severityLevel;

    @Column(name = "severity_score")
    private Double severityScore;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "bed_id")
    @JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
    private Bed bed;

    @Enumerated(EnumType.STRING)
    @Builder.Default
    private BookingStatus status = BookingStatus.PENDING;

    @Column(name = "booked_at")
    private LocalDateTime bookedAt;

    @Column(name = "arrived_at")
    private LocalDateTime arrivedAt;

    @PrePersist
    protected void onCreate() {
        bookedAt = LocalDateTime.now();
    }

    public enum BookingStatus { PENDING, BED_RESERVED, ARRIVED, COMPLETED, CANCELLED }
}

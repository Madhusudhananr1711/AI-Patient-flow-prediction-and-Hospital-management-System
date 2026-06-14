package com.hospital.entity;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "patients")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Patient {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "patient_id", unique = true, nullable = false)
    private String patientId;

    @Column(name = "full_name", nullable = false)
    private String fullName;

    @Column(nullable = false)
    private Integer age;

    @Enumerated(EnumType.STRING)
    private Gender gender;

    private String phone;
    private String address;

    @Column(name = "blood_group")
    private String bloodGroup;

    @Column(name = "emergency_contact")
    private String emergencyContact;

    @Column(name = "admission_time")
    private LocalDateTime admissionTime;

    @Column(name = "discharge_time")
    private LocalDateTime dischargeTime;

    @Column(nullable = false)
    private String department;

    @Enumerated(EnumType.STRING)
    @Builder.Default
    private PatientStatus status = PatientStatus.IN_QUEUE;

    @Enumerated(EnumType.STRING)
    @Column(name = "severity_level")
    @Builder.Default
    private SeverityLevel severityLevel = SeverityLevel.MEDIUM;

    @Column(name = "severity_score")
    @Builder.Default
    private Double severityScore = 0.0;

    @Column(name = "predicted_stay_days")
    @Builder.Default
    private Integer predictedStayDays = 1;

    @Column(name = "heart_rate")
    private Integer heartRate;

    @Column(name = "blood_pressure_sys")
    private Integer bloodPressureSys;

    @Column(name = "blood_pressure_dia")
    private Integer bloodPressureDia;

    private Double temperature;

    @Column(name = "oxygen_saturation")
    private Double oxygenSaturation;

    @Column(name = "respiratory_rate")
    private Integer respiratoryRate;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "bed_id")
    @JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
    private Bed bed;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "doctor_id")
    @JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
    private User doctor;

    @Column(name = "booked_by_driver")
    private Long bookedByDriver;

    @Column(columnDefinition = "TEXT")
    private String notes;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
        updatedAt = LocalDateTime.now();
        if (admissionTime == null) admissionTime = LocalDateTime.now();
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }

    public enum Gender       { MALE, FEMALE, OTHER }
    public enum PatientStatus { ADMITTED, DISCHARGED, IN_QUEUE, TRANSFERRED }
    public enum SeverityLevel { LOW, MEDIUM, HIGH, CRITICAL }
}

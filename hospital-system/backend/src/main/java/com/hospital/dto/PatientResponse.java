package com.hospital.dto;

import com.hospital.entity.Patient;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PatientResponse {
    private Long          id;
    private String        patientId;
    private String        fullName;
    private Integer       age;
    private String        gender;
    private String        phone;
    private String        bloodGroup;
    private String        address;
    private String        emergencyContact;
    private String        department;
    private String        status;
    private String        severityLevel;
    private Double        severityScore;
    private Integer       predictedStayDays;
    private Integer       heartRate;
    private Integer       bloodPressureSys;
    private Integer       bloodPressureDia;
    private Double        temperature;
    private Double        oxygenSaturation;
    private Integer       respiratoryRate;
    private String        bedNumber;
    private String        doctorName;
    private LocalDateTime admissionTime;
    private LocalDateTime dischargeTime;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private String        notes;

    public static PatientResponse from(Patient p) {
        return PatientResponse.builder()
                .id(p.getId())
                .patientId(p.getPatientId())
                .fullName(p.getFullName())
                .age(p.getAge())
                .gender(p.getGender() != null ? p.getGender().name() : null)
                .phone(p.getPhone())
                .bloodGroup(p.getBloodGroup())
                .address(p.getAddress())
                .emergencyContact(p.getEmergencyContact())
                .department(p.getDepartment())
                .status(p.getStatus() != null ? p.getStatus().name() : null)
                .severityLevel(p.getSeverityLevel() != null ? p.getSeverityLevel().name() : null)
                .severityScore(p.getSeverityScore())
                .predictedStayDays(p.getPredictedStayDays())
                .heartRate(p.getHeartRate())
                .bloodPressureSys(p.getBloodPressureSys())
                .bloodPressureDia(p.getBloodPressureDia())
                .temperature(p.getTemperature())
                .oxygenSaturation(p.getOxygenSaturation())
                .respiratoryRate(p.getRespiratoryRate())
                .bedNumber(p.getBed() != null && org.hibernate.Hibernate.isInitialized(p.getBed()) ? p.getBed().getBedNumber() : null)
                .doctorName(p.getDoctor() != null && org.hibernate.Hibernate.isInitialized(p.getDoctor()) ? p.getDoctor().getFullName() : null)
                .admissionTime(p.getAdmissionTime())
                .dischargeTime(p.getDischargeTime())
                .createdAt(p.getCreatedAt())
                .updatedAt(p.getUpdatedAt())
                .notes(p.getNotes())
                .build();
    }
}
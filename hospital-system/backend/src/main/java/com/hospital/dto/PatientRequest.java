package com.hospital.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PatientRequest {
    private String  fullName;
    private Integer age;
    private String  gender;
    private String  phone;
    private String  address;
    private String  bloodGroup;
    private String  emergencyContact;
    private String  department;
    private Integer heartRate;
    private Integer bloodPressureSys;
    private Integer bloodPressureDia;
    private Double  temperature;
    private Double  oxygenSaturation;
    private Integer respiratoryRate;
    private String  notes;
}

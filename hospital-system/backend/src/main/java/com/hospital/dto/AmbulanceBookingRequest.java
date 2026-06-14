package com.hospital.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AmbulanceBookingRequest {
    private String  patientName;
    private Integer patientAge;
    private String  gender;
    private String  pickupLocation;
    private String  department;
    private Integer heartRate;
    private String  bloodPressure;
    private Double  temperature;
    private Double  oxygenSat;
    private String  symptoms;
}

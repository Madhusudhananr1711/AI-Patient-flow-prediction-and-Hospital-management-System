package com.hospital.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AmbulanceBookingResponse {
    private Long   id;
    private String patientName;
    private String severityLevel;
    private Double severityScore;
    private String reservedBed;
    private String status;
    private String department;
    private String estimatedWait;
}

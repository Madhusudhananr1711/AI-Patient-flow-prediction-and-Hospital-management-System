package com.hospital.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.util.List;
import java.util.Map;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DashboardResponse {
    private long                  totalBeds;
    private long                  availableBeds;
    private long                  occupiedBeds;
    private long                  maintenanceBeds;
    private long                  totalAdmitted;
    private long                  inQueue;
    private long                  criticalPatients;
    private long                  highSeverityPatients;
    private long                  totalDischarged;
    private Map<String, Integer>  tomorrowInflow;
    private Map<String, Long>     bedsByDepartment;
    private List<PatientResponse> recentAdmissions;
    private List<PatientResponse> priorityQueue;
    private List<PatientResponse> recentDischarged;
}

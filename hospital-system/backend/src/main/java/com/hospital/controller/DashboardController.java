package com.hospital.controller;

import com.hospital.dto.ApiResponse;
import com.hospital.dto.DashboardResponse;
import com.hospital.dto.PatientResponse;
import com.hospital.entity.Bed;
import com.hospital.entity.Patient;
import com.hospital.repository.BedRepository;
import com.hospital.repository.PatientRepository;
import com.hospital.service.AIService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@RestController
@RequestMapping("/dashboard")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class DashboardController {

    private final BedRepository     bedRepo;
    private final PatientRepository patientRepo;
    private final AIService         aiService;

    @GetMapping
    public ResponseEntity<ApiResponse<DashboardResponse>> getDashboard() {
        try {
            // ── Bed stats ────────────────────────────────────────────────────
            long available   = bedRepo.countAvailable();
            long occupied    = bedRepo.countOccupied();
            long total       = bedRepo.count();
            long maintenance = bedRepo.findByStatus(Bed.BedStatus.MAINTENANCE).size()
                             + bedRepo.findByStatus(Bed.BedStatus.RESERVED).size();

            // ── All patients ─────────────────────────────────────────────────
            List<Patient> allPatients = patientRepo.findAll();

            List<Patient> admitted = allPatients.stream()
                .filter(p -> p.getStatus() == Patient.PatientStatus.ADMITTED)
                .collect(Collectors.toList());

            List<Patient> queue = allPatients.stream()
                .filter(p -> p.getStatus() == Patient.PatientStatus.IN_QUEUE)
                .sorted(Comparator.comparingDouble(p ->
                    p.getSeverityScore() != null ? -p.getSeverityScore() : 0))
                .collect(Collectors.toList());

            List<Patient> discharged = allPatients.stream()
                .filter(p -> p.getStatus() == Patient.PatientStatus.DISCHARGED)
                .sorted(Comparator.comparing(Patient::getDischargeTime,
                    Comparator.nullsLast(Comparator.reverseOrder())))
                .collect(Collectors.toList());

            // ── Severity counts ──────────────────────────────────────────────
            long critical = admitted.stream()
                .filter(p -> p.getSeverityLevel() == Patient.SeverityLevel.CRITICAL).count();
            long high = admitted.stream()
                .filter(p -> p.getSeverityLevel() == Patient.SeverityLevel.HIGH).count();

            // ── Bed stats by department ──────────────────────────────────────
            Map<String, Long> bedsByDept = bedRepo.findAll().stream()
                .collect(Collectors.groupingBy(Bed::getDepartment, Collectors.counting()));

            // ── Recent activity — last 10 patients sorted by updatedAt ────────
            List<PatientResponse> recent = allPatients.stream()
                .sorted(Comparator.comparing(
                    p -> p.getUpdatedAt() != null ? p.getUpdatedAt() : p.getCreatedAt(),
                    Comparator.nullsLast(Comparator.reverseOrder())))
                .limit(10)
                .map(PatientResponse::from)
                .collect(Collectors.toList());

            // ── Priority queue top 10 ────────────────────────────────────────
            List<PatientResponse> pQueue = queue.stream()
                .limit(10)
                .map(PatientResponse::from)
                .collect(Collectors.toList());

            // ── Recently discharged — last 5 ─────────────────────────────────
            List<PatientResponse> recentDischarged = discharged.stream()
                .limit(5)
                .map(PatientResponse::from)
                .collect(Collectors.toList());

            // ── Flow prediction ──────────────────────────────────────────────
            Map<String, Integer> inflow;
            try { inflow = aiService.predictTomorrowInflow(); }
            catch (Exception e) {
                log.warn("Flow prediction failed: {}", e.getMessage());
                inflow = new LinkedHashMap<>();
            }

            DashboardResponse dash = DashboardResponse.builder()
                .totalBeds(total)
                .availableBeds(available)
                .occupiedBeds(occupied)
                .maintenanceBeds(maintenance)
                .totalAdmitted(admitted.size())
                .inQueue(queue.size())
                .criticalPatients(critical)
                .highSeverityPatients(high)
                .totalDischarged((long) discharged.size())
                .tomorrowInflow(inflow)
                .bedsByDepartment(bedsByDept)
                .recentAdmissions(recent)
                .priorityQueue(pQueue)
                .recentDischarged(recentDischarged)
                .build();

            return ResponseEntity.ok(ApiResponse.ok(dash));

        } catch (Exception e) {
            log.error("Dashboard error: {}", e.getMessage(), e);
            return ResponseEntity.internalServerError()
                .body(ApiResponse.error("Dashboard failed: " + e.getMessage()));
        }
    }
}

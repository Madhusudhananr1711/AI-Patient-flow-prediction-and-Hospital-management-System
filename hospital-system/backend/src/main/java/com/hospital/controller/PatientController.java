package com.hospital.controller;

import com.hospital.dto.ApiResponse;
import com.hospital.dto.PatientRequest;
import com.hospital.dto.PatientResponse;
import com.hospital.service.PatientService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Slf4j
@RestController
@RequestMapping("/patients")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class PatientController {

    private final PatientService patientService;

    // ── ADD PATIENT — full try/catch so JSON is always returned ───────────────
    @PostMapping
    public ResponseEntity<ApiResponse<PatientResponse>> addPatient(
            @RequestBody PatientRequest req) {
        try {
            // Clamp extreme vitals before passing to AI
            req = clampVitals(req);
            PatientResponse resp = PatientResponse.from(patientService.addPatient(req));
            return ResponseEntity.ok(ApiResponse.ok("Patient added — AI analysis complete", resp));
        } catch (Exception e) {
            log.error("Failed to add patient: {}", e.getMessage(), e);
            return ResponseEntity.internalServerError()
                .body(ApiResponse.error("Failed to add patient: " + e.getMessage()));
        }
    }

    // ── ALL patients (admitted + discharged + queue) ──────────────────────────
    @GetMapping
    public ResponseEntity<ApiResponse<List<PatientResponse>>> getAll() {
        try {
            List<PatientResponse> all = patientService.getAllPatients().stream()
                .sorted(Comparator.comparing(
                    p -> p.getUpdatedAt() != null ? p.getUpdatedAt() : p.getCreatedAt(),
                    Comparator.nullsLast(Comparator.reverseOrder())))
                .map(PatientResponse::from)
                .collect(Collectors.toList());
            return ResponseEntity.ok(ApiResponse.ok(all));
        } catch (Exception e) {
            log.error("getAll error: {}", e.getMessage(), e);
            return ResponseEntity.internalServerError().body(ApiResponse.error(e.getMessage()));
        }
    }

    @GetMapping("/admitted")
    public ResponseEntity<ApiResponse<List<PatientResponse>>> getAdmitted() {
        try {
            return ResponseEntity.ok(ApiResponse.ok(
                patientService.getAdmittedPatients().stream()
                    .map(PatientResponse::from).collect(Collectors.toList())));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(ApiResponse.error(e.getMessage()));
        }
    }

    @GetMapping("/discharged")
    public ResponseEntity<ApiResponse<List<PatientResponse>>> getDischarged() {
        try {
            return ResponseEntity.ok(ApiResponse.ok(
                patientService.getAllPatients().stream()
                    .filter(p -> p.getStatus() ==
                        com.hospital.entity.Patient.PatientStatus.DISCHARGED)
                    .sorted(Comparator.comparing(
                        p -> p.getDischargeTime(),
                        Comparator.nullsLast(Comparator.reverseOrder())))
                    .map(PatientResponse::from)
                    .collect(Collectors.toList())));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(ApiResponse.error(e.getMessage()));
        }
    }

    @GetMapping("/queue")
    public ResponseEntity<ApiResponse<List<PatientResponse>>> getQueue() {
        try {
            return ResponseEntity.ok(ApiResponse.ok(
                patientService.getQueue().stream()
                    .map(PatientResponse::from).collect(Collectors.toList())));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(ApiResponse.error(e.getMessage()));
        }
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<PatientResponse>> getById(@PathVariable Long id) {
        return patientService.getById(id)
            .map(p -> ResponseEntity.ok(ApiResponse.ok(PatientResponse.from(p))))
            .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/search/{patientId}")
    public ResponseEntity<ApiResponse<PatientResponse>> getByPatientId(
            @PathVariable String patientId) {
        return patientService.getByPatientId(patientId)
            .map(p -> ResponseEntity.ok(ApiResponse.ok(PatientResponse.from(p))))
            .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/department/{dept}")
    public ResponseEntity<ApiResponse<List<PatientResponse>>> getByDept(
            @PathVariable String dept) {
        try {
            return ResponseEntity.ok(ApiResponse.ok(
                patientService.getByDepartment(dept).stream()
                    .map(PatientResponse::from).collect(Collectors.toList())));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(ApiResponse.error(e.getMessage()));
        }
    }

    @GetMapping("/doctor/{doctorId}")
    public ResponseEntity<ApiResponse<List<PatientResponse>>> getByDoctor(
            @PathVariable Long doctorId) {
        try {
            return ResponseEntity.ok(ApiResponse.ok(
                patientService.getByDoctor(doctorId).stream()
                    .map(PatientResponse::from).collect(Collectors.toList())));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(ApiResponse.error(e.getMessage()));
        }
    }

    // ── DISCHARGE ─────────────────────────────────────────────────────────────
    @PutMapping("/{id}/discharge")
    public ResponseEntity<ApiResponse<PatientResponse>> discharge(@PathVariable Long id) {
        try {
            return ResponseEntity.ok(ApiResponse.ok(
                "Patient discharged successfully",
                PatientResponse.from(patientService.dischargePatient(id))));
        } catch (Exception e) {
            log.error("Discharge error for patient {}: {}", id, e.getMessage(), e);
            return ResponseEntity.internalServerError()
                .body(ApiResponse.error("Discharge failed: " + e.getMessage()));
        }
    }

    // ── ADMIT FROM QUEUE (manual bed assignment) ──────────────────────────────
    @PutMapping("/{id}/admit")
    public ResponseEntity<ApiResponse<PatientResponse>> admitFromQueue(
            @PathVariable Long id,
            @RequestBody Map<String, Long> body) {
        Long bedId = body.get("bedId");
        if (bedId == null)
            return ResponseEntity.badRequest().body(ApiResponse.error("bedId is required"));
        try {
            return ResponseEntity.ok(ApiResponse.ok(
                "Patient admitted from queue",
                PatientResponse.from(patientService.admitFromQueue(id, bedId))));
        } catch (Exception e) {
            log.error("Admit from queue error: {}", e.getMessage(), e);
            return ResponseEntity.badRequest().body(ApiResponse.error(e.getMessage()));
        }
    }

    // ── CLAMP VITALS to safe ranges before AI processing ──────────────────────
    private PatientRequest clampVitals(PatientRequest req) {
        if (req.getHeartRate() != null)
            req.setHeartRate(Math.min(Math.max(req.getHeartRate(), 20), 250));
        if (req.getBloodPressureSys() != null)
            req.setBloodPressureSys(Math.min(Math.max(req.getBloodPressureSys(), 50), 250));
        if (req.getBloodPressureDia() != null)
            req.setBloodPressureDia(Math.min(Math.max(req.getBloodPressureDia(), 20), 150));
        if (req.getTemperature() != null)
            req.setTemperature(Math.min(Math.max(req.getTemperature(), 30.0), 45.0));
        if (req.getOxygenSaturation() != null)
            req.setOxygenSaturation(Math.min(Math.max(req.getOxygenSaturation(), 50.0), 100.0));
        if (req.getRespiratoryRate() != null)
            req.setRespiratoryRate(Math.min(Math.max(req.getRespiratoryRate(), 4), 60));
        return req;
    }
}

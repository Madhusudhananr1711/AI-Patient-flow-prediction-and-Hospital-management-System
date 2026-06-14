package com.hospital.controller;

import com.hospital.dto.ApiResponse;
import com.hospital.entity.Patient;
import com.hospital.service.AIService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/ai")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class AIPredictionController {

    private final AIService aiService;

    @GetMapping("/predict-flow")
    public ResponseEntity<ApiResponse<Map<String, Integer>>> predictFlow() {
        return ResponseEntity.ok(ApiResponse.ok(aiService.predictTomorrowInflow()));
    }

    @PostMapping("/severity")
    public ResponseEntity<ApiResponse<Map<String, Object>>> assessSeverity(
            @RequestBody Map<String, Number> vitals) {
        try {
            AIService.SeverityResult result = aiService.classifySeverity(
                vitals.getOrDefault("heartRate",       80).intValue(),
                vitals.getOrDefault("sysBP",          120).intValue(),
                vitals.getOrDefault("diaBP",           80).intValue(),
                vitals.getOrDefault("temperature",   37.0).doubleValue(),
                vitals.getOrDefault("spo2",          98.0).doubleValue(),
                vitals.getOrDefault("respiratoryRate", 16).intValue()
            );
            Map<String, Object> resp = new HashMap<>();
            resp.put("severityLevel",  result.level().name());
            resp.put("severityScore",  result.score());
            resp.put("recommendation", recommendation(result.level()));
            return ResponseEntity.ok(ApiResponse.ok(resp));
        } catch (Exception e) {
            return ResponseEntity.internalServerError()
                .body(ApiResponse.error("Severity assessment failed: " + e.getMessage()));
        }
    }

    @PostMapping("/predict-stay")
    public ResponseEntity<ApiResponse<Map<String, Object>>> predictStay(
            @RequestBody Map<String, Object> body) {
        try {
            int    age  = ((Number) body.getOrDefault("age",  40)).intValue();
            String dept = (String)  body.getOrDefault("department", "General");
            double spo2 = ((Number) body.getOrDefault("spo2", 98.0)).doubleValue();
            Patient.SeverityLevel sev;
            try {
                sev = Patient.SeverityLevel.valueOf(
                    body.getOrDefault("severityLevel", "MEDIUM").toString());
            } catch (Exception e) {
                sev = Patient.SeverityLevel.MEDIUM;
            }
            int days = aiService.predictStayDuration(age, sev, dept, spo2);
            Map<String, Object> resp = new HashMap<>();
            resp.put("predictedDays", days);
            return ResponseEntity.ok(ApiResponse.ok(resp));
        } catch (Exception e) {
            return ResponseEntity.internalServerError()
                .body(ApiResponse.error("Stay prediction failed: " + e.getMessage()));
        }
    }

    private String recommendation(Patient.SeverityLevel level) {
        if (level == Patient.SeverityLevel.LOW)      return "Outpatient consultation recommended";
        if (level == Patient.SeverityLevel.MEDIUM)   return "Standard admission — monitor vitals every 4 hours";
        if (level == Patient.SeverityLevel.HIGH)     return "Priority admission — monitor every 1 hour";
        return "ICU admission required — immediate intervention";
    }
}

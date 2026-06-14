package com.hospital.controller;

import com.hospital.dto.ApiResponse;
import com.hospital.dto.BedResponse;
import com.hospital.entity.Bed;
import com.hospital.repository.BedRepository;
import com.hospital.service.PatientService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/beds")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class BedController {

    private final BedRepository  bedRepo;
    private final PatientService patientService;

    @GetMapping
    public ResponseEntity<ApiResponse<List<BedResponse>>> getAll() {
        return ResponseEntity.ok(ApiResponse.ok(
            bedRepo.findAll().stream()
                .sorted(Comparator.comparing(Bed::getBedNumber))
                .map(BedResponse::from).collect(Collectors.toList())));
    }

    @GetMapping("/available")
    public ResponseEntity<ApiResponse<List<BedResponse>>> getAvailable() {
        return ResponseEntity.ok(ApiResponse.ok(
            bedRepo.findByStatus(Bed.BedStatus.AVAILABLE).stream()
                .map(BedResponse::from).collect(Collectors.toList())));
    }

    @GetMapping("/available-all")
    public ResponseEntity<ApiResponse<List<BedResponse>>> getAvailableAndReserved() {
        return ResponseEntity.ok(ApiResponse.ok(
            patientService.getAvailableAndReservedBeds().stream()
                .map(BedResponse::from).collect(Collectors.toList())));
    }

    @GetMapping("/department/{dept}")
    public ResponseEntity<ApiResponse<List<BedResponse>>> getByDept(
            @PathVariable String dept) {
        return ResponseEntity.ok(ApiResponse.ok(
            bedRepo.findByDepartmentAndStatus(dept, Bed.BedStatus.AVAILABLE)
                .stream().map(BedResponse::from).collect(Collectors.toList())));
    }

    @GetMapping("/stats")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> getStats() {
        List<Bed> all = bedRepo.findAll();
        Map<String, List<Bed>> byDept = all.stream()
            .collect(Collectors.groupingBy(Bed::getDepartment));

        List<Map<String, Object>> stats = byDept.entrySet().stream()
            .sorted(Map.Entry.comparingByKey())
            .map(e -> {
                List<Bed> beds = e.getValue();
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("department",  e.getKey());
                m.put("total",       beds.size());
                m.put("available",   beds.stream().filter(b -> b.getStatus() == Bed.BedStatus.AVAILABLE).count());
                m.put("occupied",    beds.stream().filter(b -> b.getStatus() == Bed.BedStatus.OCCUPIED).count());
                m.put("reserved",    beds.stream().filter(b -> b.getStatus() == Bed.BedStatus.RESERVED).count());
                m.put("maintenance", beds.stream().filter(b -> b.getStatus() == Bed.BedStatus.MAINTENANCE).count());
                return m;
            }).collect(Collectors.toList());

        return ResponseEntity.ok(ApiResponse.ok(stats));
    }

    @PutMapping("/{id}/reserve")
    public ResponseEntity<ApiResponse<BedResponse>> reserveBed(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, String> body) {
        try {
            String reason = body != null
                ? body.getOrDefault("reason", "Emergency reservation")
                : "Emergency reservation";
            return ResponseEntity.ok(ApiResponse.ok("Bed reserved",
                BedResponse.from(patientService.reserveBed(id, reason))));
        } catch (Exception e) {
            return ResponseEntity.badRequest()
                .body(ApiResponse.error(e.getMessage()));
        }
    }

    @PutMapping("/{id}/release")
    public ResponseEntity<ApiResponse<BedResponse>> releaseBed(@PathVariable Long id) {
        try {
            return ResponseEntity.ok(ApiResponse.ok("Bed released",
                BedResponse.from(patientService.releaseBed(id))));
        } catch (Exception e) {
            return ResponseEntity.badRequest()
                .body(ApiResponse.error(e.getMessage()));
        }
    }
}

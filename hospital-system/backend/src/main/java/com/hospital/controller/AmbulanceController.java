package com.hospital.controller;

import com.hospital.dto.AmbulanceBookingRequest;
import com.hospital.dto.AmbulanceBookingResponse;
import com.hospital.dto.ApiResponse;
import com.hospital.entity.AmbulanceBooking;
import com.hospital.entity.Bed;
import com.hospital.entity.Patient;
import com.hospital.entity.User;
import com.hospital.repository.AmbulanceBookingRepository;
import com.hospital.repository.BedRepository;
import com.hospital.repository.UserRepository;
import com.hospital.service.AIService;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/ambulance")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class AmbulanceController {

    private final AmbulanceBookingRepository bookingRepo;
    private final BedRepository              bedRepo;
    private final UserRepository             userRepo;
    private final AIService                  aiService;

    // ── Safe DTO to avoid lazy-loading JSON errors ────────────────────────────
    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class BookingDto {
        private Long    id;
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
        private String  severityLevel;
        private Double  severityScore;
        private String  bedNumber;
        private String  status;
        private String  driverName;
        private String  driverUsername;
        private LocalDateTime bookedAt;
        private LocalDateTime arrivedAt;

        public static BookingDto from(AmbulanceBooking b) {
            return BookingDto.builder()
                .id(b.getId())
                .patientName(b.getPatientName())
                .patientAge(b.getPatientAge())
                .gender(b.getGender() != null ? b.getGender().name() : null)
                .pickupLocation(b.getPickupLocation())
                .department(b.getDepartment())
                .heartRate(b.getHeartRate())
                .bloodPressure(b.getBloodPressure())
                .temperature(b.getTemperature())
                .oxygenSat(b.getOxygenSat())
                .symptoms(b.getSymptoms())
                .severityLevel(b.getSeverityLevel() != null
                    ? b.getSeverityLevel().name() : null)
                .severityScore(b.getSeverityScore())
                .bedNumber(b.getBed() != null ? b.getBed().getBedNumber() : null)
                .status(b.getStatus() != null ? b.getStatus().name() : null)
                .driverName(b.getDriver() != null ? b.getDriver().getFullName() : null)
                .driverUsername(b.getDriver() != null ? b.getDriver().getUsername() : null)
                .bookedAt(b.getBookedAt())
                .arrivedAt(b.getArrivedAt())
                .build();
        }
    }

    // ── BED AVAILABILITY ──────────────────────────────────────────────────────
    @GetMapping("/beds")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getBedAvailability() {
        long available = bedRepo.countAvailable();
        long occupied  = bedRepo.countOccupied();
        long total     = bedRepo.count();

        List<Map<String, Object>> deptStats = bedRepo.getBedStatsByDepartment()
            .stream().map(row -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("dept",      row[0]);
                m.put("total",     row[1]);
                m.put("available", row[2]);
                return m;
            }).collect(Collectors.toList());

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("availableBeds", available);
        data.put("occupiedBeds",  occupied);
        data.put("totalBeds",     total);
        data.put("departments",   deptStats);
        return ResponseEntity.ok(ApiResponse.ok(data));
    }

    // ── BOOK BED ──────────────────────────────────────────────────────────────
    @PostMapping("/book")
    public ResponseEntity<ApiResponse<AmbulanceBookingResponse>> book(
            @RequestBody AmbulanceBookingRequest req,
            @AuthenticationPrincipal UserDetails userDetails) {

        User driver = userRepo.findByUsername(userDetails.getUsername()).orElseThrow();

        // Parse BP
        String bpStr = (req.getBloodPressure() != null
            && !req.getBloodPressure().isBlank()) ? req.getBloodPressure() : "120/80";
        int sys = 120, dia = 80;
        try {
            String[] parts = bpStr.split("/");
            sys = Integer.parseInt(parts[0].trim());
            dia = parts.length > 1 ? Integer.parseInt(parts[1].trim()) : 80;
        } catch (Exception ignored) {}

        AIService.SeverityResult sev = aiService.classifySeverity(
            req.getHeartRate()   != null ? req.getHeartRate()   : 80,
            sys, dia,
            req.getTemperature() != null ? req.getTemperature() : 37.0,
            req.getOxygenSat()   != null ? req.getOxygenSat()   : 98.0,
            18
        );

        String dept = (req.getDepartment() != null
            && !req.getDepartment().isBlank()) ? req.getDepartment() : "Emergency";

        // Find best bed to reserve
        Bed reservedBed = null;
        if (sev.level() == Patient.SeverityLevel.CRITICAL) {
            List<Bed> icu = bedRepo.findByBedTypeAndStatus(
                Bed.BedType.ICU, Bed.BedStatus.AVAILABLE);
            if (!icu.isEmpty()) reservedBed = icu.get(0);
        }
        if (reservedBed == null) {
            List<Bed> deptBeds = bedRepo.findByDepartmentAndStatus(
                dept, Bed.BedStatus.AVAILABLE);
            if (!deptBeds.isEmpty()) reservedBed = deptBeds.get(0);
        }
        if (reservedBed == null) {
            List<Bed> any = bedRepo.findByStatus(Bed.BedStatus.AVAILABLE);
            if (!any.isEmpty()) reservedBed = any.get(0);
        }
        if (reservedBed != null) {
            reservedBed.setStatus(Bed.BedStatus.RESERVED);
            bedRepo.save(reservedBed);
        }

        // Parse gender safely
        Patient.Gender gender = Patient.Gender.MALE;
        if (req.getGender() != null && !req.getGender().isBlank()) {
            try { gender = Patient.Gender.valueOf(req.getGender().toUpperCase()); }
            catch (Exception ignored) {}
        }

        AmbulanceBooking booking = AmbulanceBooking.builder()
            .driver(driver)
            .patientName(req.getPatientName() != null ? req.getPatientName() : "Unknown")
            .patientAge(req.getPatientAge())
            .gender(gender)
            .pickupLocation(req.getPickupLocation())
            .department(dept)
            .heartRate(req.getHeartRate())
            .bloodPressure(req.getBloodPressure())
            .temperature(req.getTemperature())
            .oxygenSat(req.getOxygenSat())
            .symptoms(req.getSymptoms())
            .severityLevel(sev.level())
            .severityScore(sev.score())
            .bed(reservedBed)
            .status(reservedBed != null
                ? AmbulanceBooking.BookingStatus.BED_RESERVED
                : AmbulanceBooking.BookingStatus.PENDING)
            .build();

        booking = bookingRepo.save(booking);

        return ResponseEntity.ok(ApiResponse.ok("Booking confirmed",
            AmbulanceBookingResponse.builder()
                .id(booking.getId())
                .patientName(booking.getPatientName())
                .severityLevel(sev.level().name())
                .severityScore(sev.score())
                .reservedBed(reservedBed != null
                    ? reservedBed.getBedNumber() : "None — will assign on arrival")
                .status(booking.getStatus().name())
                .department(dept)
                .estimatedWait(reservedBed != null
                    ? "Bed ready on arrival" : "~15 minutes")
                .build()));
    }

    // ── MY BOOKINGS (driver) — returns safe DTO ───────────────────────────────
    @GetMapping("/bookings")
    public ResponseEntity<ApiResponse<List<BookingDto>>> myBookings(
            @AuthenticationPrincipal UserDetails userDetails) {
        User driver = userRepo.findByUsername(userDetails.getUsername()).orElseThrow();
        List<BookingDto> result = bookingRepo.findByDriverId(driver.getId())
            .stream()
            .map(BookingDto::from)
            .collect(Collectors.toList());
        return ResponseEntity.ok(ApiResponse.ok(result));
    }

    // ── PENDING BOOKINGS (for Add Patient pre-fill) — returns safe DTO ────────
    @GetMapping("/pending")
    public ResponseEntity<ApiResponse<List<BookingDto>>> getPending() {
        List<BookingDto> pending = bookingRepo.findAll().stream()
            .filter(b -> b.getStatus() == AmbulanceBooking.BookingStatus.PENDING
                      || b.getStatus() == AmbulanceBooking.BookingStatus.BED_RESERVED)
            .sorted(Comparator.comparing(AmbulanceBooking::getBookedAt,
                Comparator.nullsLast(Comparator.reverseOrder())))
            .map(BookingDto::from)
            .collect(Collectors.toList());
        return ResponseEntity.ok(ApiResponse.ok(pending));
    }

    // ── MARK ARRIVED ─────────────────────────────────────────────────────────
    @PutMapping("/bookings/{id}/arrived")
    public ResponseEntity<ApiResponse<String>> markArrived(@PathVariable Long id) {
        return bookingRepo.findById(id).map(b -> {
            b.setStatus(AmbulanceBooking.BookingStatus.ARRIVED);
            b.setArrivedAt(LocalDateTime.now());
            bookingRepo.save(b);
            return ResponseEntity.ok(ApiResponse.ok("Booking marked as arrived"));
        }).orElse(ResponseEntity.notFound().build());
    }
}

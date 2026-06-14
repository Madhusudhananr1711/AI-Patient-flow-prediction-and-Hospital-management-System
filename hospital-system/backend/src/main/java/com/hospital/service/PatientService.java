package com.hospital.service;

import com.hospital.dto.PatientRequest;
import com.hospital.entity.Bed;
import com.hospital.entity.Patient;
import com.hospital.entity.User;
import com.hospital.repository.BedRepository;
import com.hospital.repository.PatientRepository;
import com.hospital.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import jakarta.annotation.PostConstruct;
import java.time.LocalDateTime;
import java.util.*;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
@Transactional
public class PatientService {

    private final PatientRepository patientRepo;
    private final BedRepository     bedRepo;
    private final UserRepository    userRepo;
    private final AIService         aiService;

    private final AtomicInteger SEQ = new AtomicInteger(1000);

    // ── GENERATE UNIQUE PATIENT ID (retry if collision) ──────────────────────
    private String generateUniquePatientId() {
        while (true) {
            String pid = "PID-" + SEQ.getAndIncrement();
            if (!patientRepo.findByPatientId(pid).isPresent()) {
                return pid;
            }
            log.warn("PatientId {} already exists, skipping to next", pid);
        }
    }

    // ── INITIALIZE SEQ from DB on startup ────────────────────────────────────
    @PostConstruct
    public void initSequence() {
        try {
            // Fetch all existing PID values and compute max numerically
            List<String> allIds = patientRepo.findAllPatientIds();
            int maxNum = allIds.stream()
                    .filter(id -> id != null && id.startsWith("PID-"))
                    .mapToInt(id -> {
                        try { return Integer.parseInt(id.replace("PID-", "").trim()); }
                        catch (NumberFormatException e) { return 0; }
                    })
                    .max()
                    .orElse(999); // default — will become 1000 on +1
            SEQ.set(maxNum + 1);
            log.info("Patient SEQ initialized to {} (max existing PID was PID-{})",
                    maxNum + 1, maxNum == 999 ? "none" : maxNum);
        } catch (Exception e) {
            log.warn("SEQ init fallback to 1000: {}", e.getMessage());
            SEQ.set(1000);
        }
    }

    // ── ADD PATIENT (full AI pipeline) ───────────────────────────────────────
    public Patient addPatient(PatientRequest req) {

        AIService.SeverityResult sev = aiService.classifySeverity(
                safe(req.getHeartRate(),        80),
                safe(req.getBloodPressureSys(), 120),
                safe(req.getBloodPressureDia(),  80),
                safeD(req.getTemperature(),    37.0),
                safeD(req.getOxygenSaturation(), 98.0),
                safe(req.getRespiratoryRate(),   16)
        );

        int stayDays = aiService.predictStayDuration(
                safe(req.getAge(), 30),
                sev.level(),
                req.getDepartment() != null ? req.getDepartment() : "General",
                safeD(req.getOxygenSaturation(), 98.0)
        );

        Patient patient = Patient.builder()
                .patientId(generateUniquePatientId())
                .fullName(req.getFullName())
                .age(req.getAge())
                .gender(parseGender(req.getGender()))
                .phone(req.getPhone())
                .address(req.getAddress())
                .bloodGroup(req.getBloodGroup())
                .emergencyContact(req.getEmergencyContact())
                .department(req.getDepartment())
                .status(Patient.PatientStatus.IN_QUEUE)
                .severityLevel(sev.level())
                .severityScore(sev.score())
                .predictedStayDays(stayDays)
                .heartRate(req.getHeartRate())
                .bloodPressureSys(req.getBloodPressureSys())
                .bloodPressureDia(req.getBloodPressureDia())
                .temperature(req.getTemperature())
                .oxygenSaturation(req.getOxygenSaturation())
                .respiratoryRate(req.getRespiratoryRate())
                .notes(req.getNotes())
                .build();

        patient = patientRepo.save(patient);
        log.info("Patient {} saved — severity {} score {}",
                patient.getPatientId(), sev.level(),
                String.format("%.1f", sev.score()));

        tryAllocateBed(patient);
        assignDoctor(patient);
        return patientRepo.save(patient);
    }

    // ── BED ALLOCATION (Genetic Algorithm) ───────────────────────────────────
    public void tryAllocateBed(Patient patient) {
        String dept = patient.getDepartment();

        // Priority 1: RESERVED beds in same department (held for incoming patient)
        List<Bed> reservedInDept = bedRepo.findByDepartmentAndStatus(
                dept, Bed.BedStatus.RESERVED);
        if (!reservedInDept.isEmpty()) {
            assignBedToPatient(patient, reservedInDept.get(0));
            log.info("Patient {} assigned to RESERVED bed {} in {}",
                    patient.getPatientId(),
                    reservedInDept.get(0).getBedNumber(), dept);
            return;
        }

        // Priority 2: Available beds in same department
        List<Bed> candidates = new ArrayList<>(
                bedRepo.findByDepartmentAndStatus(dept, Bed.BedStatus.AVAILABLE));

        // Priority 3: CRITICAL → try ICU reserved/available
        if (candidates.isEmpty()
                && patient.getSeverityLevel() == Patient.SeverityLevel.CRITICAL) {
            List<Bed> icuReserved = bedRepo.findByBedTypeAndStatus(
                    Bed.BedType.ICU, Bed.BedStatus.RESERVED);
            if (!icuReserved.isEmpty()) {
                assignBedToPatient(patient, icuReserved.get(0));
                return;
            }
            candidates.addAll(bedRepo.findByBedTypeAndStatus(
                    Bed.BedType.ICU, Bed.BedStatus.AVAILABLE));
        }

        if (candidates.isEmpty()) return;

        // Use GA to pick optimal bed
        Map<Long, Long> alloc = aiService.allocateBeds(
                List.of(patient), candidates);
        alloc.forEach((pid, bedId) ->
                bedRepo.findById(bedId).ifPresent(bed ->
                        assignBedToPatient(patient, bed)));
    }

    private void assignBedToPatient(Patient patient, Bed bed) {
        patient.setBed(bed);
        patient.setStatus(Patient.PatientStatus.ADMITTED);
        bed.setStatus(Bed.BedStatus.OCCUPIED);
        bedRepo.save(bed);
        log.info("Bed {} assigned to patient {}",
                bed.getBedNumber(), patient.getPatientId());
    }

    // ── DOCTOR ASSIGNMENT ─────────────────────────────────────────────────────
    public void assignDoctor(Patient patient) {
        List<User> doctors = userRepo.findAvailableDoctors().stream()
                .filter(d -> d.getDepartment() != null
                        && d.getDepartment().equalsIgnoreCase(patient.getDepartment()))
                .collect(Collectors.toList());

        if (doctors.isEmpty()) doctors = userRepo.findAvailableDoctors();
        if (doctors.isEmpty()) return;

        User doctor = doctors.get(new Random().nextInt(doctors.size()));
        patient.setDoctor(doctor);
        log.info("Patient {} assigned to {}",
                patient.getPatientId(), doctor.getFullName());
    }

    // ── QUEUE PROCESSOR (runs every 5 minutes) ────────────────────────────────
    @Scheduled(fixedDelay = 300_000)
    public void processQueue() {
        List<Patient> queue = patientRepo.findQueuedPatientsByPriority();
        if (queue.isEmpty()) return;
        List<Patient> prioritised = aiService.prioritizeQueue(queue);
        prioritised.forEach(p -> {
            tryAllocateBed(p);
            if (p.getDoctor() == null) assignDoctor(p);
        });
        log.info("Queue processed — {} patients re-evaluated", prioritised.size());
    }

    // ── DISCHARGE ─────────────────────────────────────────────────────────────
    public Patient dischargePatient(Long id) {
        Patient p = patientRepo.findById(id).orElseThrow();
        p.setStatus(Patient.PatientStatus.DISCHARGED);
        p.setDischargeTime(LocalDateTime.now());
        if (p.getBed() != null) {
            p.getBed().setStatus(Bed.BedStatus.AVAILABLE);
            bedRepo.save(p.getBed());
            p.setBed(null);
        }
        return patientRepo.save(p);
    }

    // ── ADMIT FROM QUEUE (manual bed assignment) ──────────────────────────────
    public Patient admitFromQueue(Long patientId, Long bedId) {
        Patient patient = patientRepo.findById(patientId).orElseThrow();
        Bed bed = bedRepo.findById(bedId).orElseThrow();

        if (bed.getStatus() == Bed.BedStatus.OCCUPIED)
            throw new RuntimeException(
                    "Bed " + bed.getBedNumber() + " is already occupied");

        // Release previous bed if reserved
        if (patient.getBed() != null) {
            patient.getBed().setStatus(Bed.BedStatus.AVAILABLE);
            bedRepo.save(patient.getBed());
        }

        assignBedToPatient(patient, bed);
        if (patient.getDoctor() == null) assignDoctor(patient);
        return patientRepo.save(patient);
    }

    // ── RESERVE BED for incoming emergency ───────────────────────────────────
    public Bed reserveBed(Long bedId, String reason) {
        Bed bed = bedRepo.findById(bedId).orElseThrow();
        if (bed.getStatus() == Bed.BedStatus.OCCUPIED)
            throw new RuntimeException(
                    "Bed " + bed.getBedNumber() + " is already occupied");
        bed.setStatus(Bed.BedStatus.RESERVED);
        log.info("Bed {} reserved — reason: {}", bed.getBedNumber(), reason);
        return bedRepo.save(bed);
    }

    // ── RELEASE RESERVED BED ──────────────────────────────────────────────────
    public Bed releaseBed(Long bedId) {
        Bed bed = bedRepo.findById(bedId).orElseThrow();
        bed.setStatus(Bed.BedStatus.AVAILABLE);
        log.info("Bed {} released back to available", bed.getBedNumber());
        return bedRepo.save(bed);
    }

    // ── GET AVAILABLE + RESERVED BEDS (for queue assignment dropdown) ─────────
    public List<Bed> getAvailableAndReservedBeds() {
        List<Bed> beds = new ArrayList<>(
                bedRepo.findByStatus(Bed.BedStatus.AVAILABLE));
        beds.addAll(bedRepo.findByStatus(Bed.BedStatus.RESERVED));
        beds.sort(Comparator.comparing(Bed::getBedNumber));
        return beds;
    }

    // ── QUERIES ───────────────────────────────────────────────────────────────
    public List<Patient> getAllPatients()        { return patientRepo.findAll(); }
    public List<Patient> getAdmittedPatients()  { return patientRepo.findAllAdmitted(); }
    public List<Patient> getQueue()             { return patientRepo.findQueuedPatientsByPriority(); }
    public List<Patient> getByDepartment(String d) { return patientRepo.findByDepartment(d); }
    public List<Patient> getByDoctor(Long id)   { return patientRepo.findByDoctorId(id); }
    public Optional<Patient> getById(Long id)   { return patientRepo.findById(id); }
    public Optional<Patient> getByPatientId(String pid) { return patientRepo.findByPatientId(pid); }

    // ── HELPERS ───────────────────────────────────────────────────────────────
    private int    safe(Integer v, int def)    { return v != null ? v : def; }
    private double safeD(Double v, double def) { return v != null ? v : def; }

    private Patient.Gender parseGender(String g) {
        if (g == null) return Patient.Gender.MALE;
        try { return Patient.Gender.valueOf(g.toUpperCase()); }
        catch (Exception e) { return Patient.Gender.MALE; }
    }
}
package com.hospital.repository;

import com.hospital.entity.Patient;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.Optional;

@Repository
public interface PatientRepository extends JpaRepository<Patient, Long> {

    @EntityGraph(attributePaths = {"bed", "doctor"})
    Optional<Patient> findByPatientId(String patientId);

    @EntityGraph(attributePaths = {"bed", "doctor"})
    List<Patient> findByDepartment(String department);

    @EntityGraph(attributePaths = {"bed", "doctor"})
    List<Patient> findByDoctorId(Long doctorId);

    @EntityGraph(attributePaths = {"bed", "doctor"})
    List<Patient> findByStatus(Patient.PatientStatus status);

    @Query("SELECT p FROM Patient p LEFT JOIN FETCH p.bed LEFT JOIN FETCH p.doctor WHERE p.status = 'IN_QUEUE' ORDER BY p.severityScore DESC")
    List<Patient> findQueuedPatientsByPriority();

    @Query("SELECT p FROM Patient p LEFT JOIN FETCH p.bed LEFT JOIN FETCH p.doctor WHERE p.status = 'ADMITTED'")
    List<Patient> findAllAdmitted();

    @Query("SELECT p FROM Patient p LEFT JOIN FETCH p.bed LEFT JOIN FETCH p.doctor ORDER BY p.updatedAt DESC")
    List<Patient> findAllByOrderByUpdatedAtDesc();

    @EntityGraph(attributePaths = {"bed", "doctor"})
    List<Patient> findAll();

    /**
     * Returns all patientId values so we can find the max sequence number.
     */
    @Query("SELECT p.patientId FROM Patient p WHERE p.patientId LIKE 'PID-%'")
    List<String> findAllPatientIds();
}
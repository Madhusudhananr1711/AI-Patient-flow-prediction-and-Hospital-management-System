package com.hospital.repository;

import com.hospital.entity.PatientFlowPrediction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.time.LocalDate;
import java.util.List;

@Repository
public interface PatientFlowPredictionRepository extends JpaRepository<PatientFlowPrediction, Long> {
    List<PatientFlowPrediction> findByPredictionDate(LocalDate date);
}

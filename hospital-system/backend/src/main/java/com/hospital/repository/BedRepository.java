package com.hospital.repository;

import com.hospital.entity.Bed;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface BedRepository extends JpaRepository<Bed, Long> {

    List<Bed> findByStatus(Bed.BedStatus status);

    List<Bed> findByDepartmentAndStatus(String department, Bed.BedStatus status);

    List<Bed> findByBedTypeAndStatus(Bed.BedType type, Bed.BedStatus status);

    @Query("SELECT COUNT(b) FROM Bed b WHERE b.status = 'AVAILABLE'")
    Long countAvailable();

    @Query("SELECT COUNT(b) FROM Bed b WHERE b.status = 'OCCUPIED'")
    Long countOccupied();

    @Query("SELECT b.department, COUNT(b), " +
           "SUM(CASE WHEN b.status = 'AVAILABLE' THEN 1 ELSE 0 END) " +
           "FROM Bed b GROUP BY b.department")
    List<Object[]> getBedStatsByDepartment();
}

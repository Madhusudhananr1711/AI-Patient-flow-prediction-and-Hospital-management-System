package com.hospital.repository;

import com.hospital.entity.AmbulanceBooking;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface AmbulanceBookingRepository extends JpaRepository<AmbulanceBooking, Long> {

    @EntityGraph(attributePaths = {"driver", "bed"})
    List<AmbulanceBooking> findByDriverId(Long driverId);

    @EntityGraph(attributePaths = {"driver", "bed"})
    List<AmbulanceBooking> findAll();
}
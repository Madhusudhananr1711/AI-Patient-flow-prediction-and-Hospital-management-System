package com.hospital.repository;

import com.hospital.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.Optional;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByUsername(String username);

    List<User> findByRole(User.Role role);

    @Query("SELECT u FROM User u WHERE u.role = 'DOCTOR' AND u.isActive = true " +
           "AND u.id NOT IN (" +
           "  SELECT DISTINCT p.doctor.id FROM Patient p " +
           "  WHERE p.status = 'ADMITTED' AND p.doctor IS NOT NULL " +
           "  GROUP BY p.doctor.id HAVING COUNT(p) >= 5" +
           ")")
    List<User> findAvailableDoctors();
}

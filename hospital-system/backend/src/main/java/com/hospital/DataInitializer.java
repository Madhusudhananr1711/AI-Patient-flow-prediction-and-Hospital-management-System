package com.hospital;

import com.hospital.entity.Bed;
import com.hospital.entity.User;
import com.hospital.repository.BedRepository;
import com.hospital.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.Optional;

@Component
@RequiredArgsConstructor
@Slf4j
public class DataInitializer implements CommandLineRunner {

    private final UserRepository  userRepo;
    private final BedRepository   bedRepo;
    private final PasswordEncoder encoder;

    private static final String PASSWORD = "Admin@123";

    @Override
    public void run(String... args) {
        seedOrUpdateUsers();
        seedBeds();
    }

    // Always ensures users exist with correct password — safe to run on every startup
    private void seedOrUpdateUsers() {
        String pwd = encoder.encode(PASSWORD);

        upsert("admin",      pwd, "System Administrator", "admin@hospital.com",    "9876543210", User.Role.ADMIN,           "Administration");
        upsert("dr_kumar",   pwd, "Dr. Rajesh Kumar",     "dr.kumar@hospital.com", "9876543211", User.Role.DOCTOR,          "Emergency");
        upsert("dr_priya",   pwd, "Dr. Priya Sharma",     "dr.priya@hospital.com", "9876543212", User.Role.DOCTOR,          "Cardiology");
        upsert("dr_arjun",   pwd, "Dr. Arjun Mehta",      "dr.arjun@hospital.com", "9876543213", User.Role.DOCTOR,          "Orthopedics");
        upsert("nurse_sita", pwd, "Nurse Sita Devi",       "sita@hospital.com",     "9876543214", User.Role.NURSE,           "Emergency");
        upsert("nurse_ram",  pwd, "Nurse Ram Prasad",      "ram@hospital.com",      "9876543215", User.Role.NURSE,           "General Ward");
        upsert("amb_vijay",  pwd, "Vijay Ambulance",       "vijay@hospital.com",    "9876543216", User.Role.AMBULANCE_DRIVER, null);

        log.info("✅ Users ready — login with password: {}", PASSWORD);
    }

    private void upsert(String username, String pwd, String fullName,
                        String email, String phone, User.Role role, String dept) {
        Optional<User> existing = userRepo.findByUsername(username);
        if (existing.isPresent()) {
            // Always update password to ensure it matches Admin@123
            User u = existing.get();
            u.setPassword(pwd);
            userRepo.save(u);
        } else {
            userRepo.save(User.builder()
                .username(username).password(pwd).fullName(fullName)
                .email(email).phone(phone).role(role)
                .department(dept).isActive(true).build());
        }
    }

    private void seedBeds() {
        if (bedRepo.count() > 0) return;

        Object[][] beds = {
            {"E-001","Emergency Ward","Emergency",   Bed.BedType.EMERGENCY,   Bed.BedStatus.AVAILABLE,  1},
            {"E-002","Emergency Ward","Emergency",   Bed.BedType.EMERGENCY,   Bed.BedStatus.OCCUPIED,   1},
            {"E-003","Emergency Ward","Emergency",   Bed.BedType.EMERGENCY,   Bed.BedStatus.AVAILABLE,  1},
            {"C-001","Cardiology Ward","Cardiology", Bed.BedType.ICU,         Bed.BedStatus.AVAILABLE,  2},
            {"C-002","Cardiology Ward","Cardiology", Bed.BedType.ICU,         Bed.BedStatus.OCCUPIED,   2},
            {"C-003","Cardiology Ward","Cardiology", Bed.BedType.GENERAL,     Bed.BedStatus.AVAILABLE,  2},
            {"O-001","Orthopedics Ward","Orthopedics",Bed.BedType.GENERAL,    Bed.BedStatus.AVAILABLE,  3},
            {"O-002","Orthopedics Ward","Orthopedics",Bed.BedType.GENERAL,    Bed.BedStatus.OCCUPIED,   3},
            {"G-001","General Ward","General",       Bed.BedType.GENERAL,     Bed.BedStatus.AVAILABLE,  1},
            {"G-002","General Ward","General",       Bed.BedType.GENERAL,     Bed.BedStatus.AVAILABLE,  1},
            {"G-003","General Ward","General",       Bed.BedType.GENERAL,     Bed.BedStatus.OCCUPIED,   1},
            {"G-004","General Ward","General",       Bed.BedType.PRIVATE,     Bed.BedStatus.AVAILABLE,  1},
            {"I-001","ICU","ICU",                    Bed.BedType.ICU,         Bed.BedStatus.AVAILABLE,  4},
            {"I-002","ICU","ICU",                    Bed.BedType.ICU,         Bed.BedStatus.OCCUPIED,   4},
            {"I-003","ICU","ICU",                    Bed.BedType.ICU,         Bed.BedStatus.AVAILABLE,  4},
            {"P-001","Pediatrics","Pediatrics",      Bed.BedType.GENERAL,     Bed.BedStatus.AVAILABLE,  2},
            {"P-002","Pediatrics","Pediatrics",      Bed.BedType.GENERAL,     Bed.BedStatus.AVAILABLE,  2},
            {"N-001","Neurology","Neurology",         Bed.BedType.GENERAL,     Bed.BedStatus.AVAILABLE,  3},
            {"N-002","Neurology","Neurology",         Bed.BedType.ICU,         Bed.BedStatus.MAINTENANCE,3},
            {"S-001","Surgery","Surgery",            Bed.BedType.SEMI_PRIVATE, Bed.BedStatus.AVAILABLE, 4},
        };

        for (Object[] b : beds) {
            bedRepo.save(Bed.builder()
                .bedNumber((String) b[0]).ward((String) b[1])
                .department((String) b[2]).bedType((Bed.BedType) b[3])
                .status((Bed.BedStatus) b[4]).floor((Integer) b[5])
                .build());
        }
        log.info("✅ Seeded 20 beds");
    }
}

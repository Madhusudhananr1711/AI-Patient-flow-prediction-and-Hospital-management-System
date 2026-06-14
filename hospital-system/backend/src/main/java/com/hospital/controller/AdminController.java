package com.hospital.controller;

import com.hospital.dto.ApiResponse;
import com.hospital.entity.Bed;
import com.hospital.entity.User;
import com.hospital.repository.BedRepository;
import com.hospital.repository.UserRepository;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/admin")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class AdminController {

    private final UserRepository userRepo;
    private final BedRepository  bedRepo;
    private final PasswordEncoder encoder;

    // ── USER MANAGEMENT ───────────────────────────────────────────────────────

    @GetMapping("/users")
    public ResponseEntity<ApiResponse<List<UserDto>>> getAllUsers() {
        return ResponseEntity.ok(ApiResponse.ok(
            userRepo.findAll().stream().map(UserDto::from).collect(Collectors.toList())));
    }

    @GetMapping("/users/role/{role}")
    public ResponseEntity<ApiResponse<List<UserDto>>> getUsersByRole(@PathVariable String role) {
        try {
            User.Role r = User.Role.valueOf(role.toUpperCase());
            return ResponseEntity.ok(ApiResponse.ok(
                userRepo.findByRole(r).stream().map(UserDto::from).collect(Collectors.toList())));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(ApiResponse.error("Invalid role: " + role));
        }
    }

    @PostMapping("/users")
    public ResponseEntity<ApiResponse<UserDto>> createUser(@RequestBody UserRequest req) {
        if (userRepo.findByUsername(req.getUsername()).isPresent())
            return ResponseEntity.badRequest().body(ApiResponse.error("Username already exists"));

        User.Role role;
        try { role = User.Role.valueOf(req.getRole().toUpperCase()); }
        catch (Exception e) { return ResponseEntity.badRequest().body(ApiResponse.error("Invalid role")); }

        User user = User.builder()
            .username(req.getUsername())
            .password(encoder.encode(req.getPassword()))
            .fullName(req.getFullName())
            .email(req.getEmail())
            .phone(req.getPhone())
            .role(role)
            .department(req.getDepartment())
            .isActive(true)
            .build();

        return ResponseEntity.ok(ApiResponse.ok("User created", UserDto.from(userRepo.save(user))));
    }

    @PutMapping("/users/{id}")
    public ResponseEntity<ApiResponse<UserDto>> updateUser(
            @PathVariable Long id, @RequestBody UserRequest req) {
        User user = userRepo.findById(id).orElse(null);
        if (user == null) return ResponseEntity.notFound().build();

        if (req.getFullName()   != null) user.setFullName(req.getFullName());
        if (req.getEmail()      != null) user.setEmail(req.getEmail());
        if (req.getPhone()      != null) user.setPhone(req.getPhone());
        if (req.getDepartment() != null) user.setDepartment(req.getDepartment());
        if (req.getPassword()   != null && !req.getPassword().isBlank())
            user.setPassword(encoder.encode(req.getPassword()));
        if (req.getRole() != null) {
            try { user.setRole(User.Role.valueOf(req.getRole().toUpperCase())); }
            catch (Exception ignored) {}
        }
        if (req.getIsActive() != null) user.setIsActive(req.getIsActive());

        return ResponseEntity.ok(ApiResponse.ok("User updated", UserDto.from(userRepo.save(user))));
    }

    @DeleteMapping("/users/{id}")
    public ResponseEntity<ApiResponse<String>> deleteUser(@PathVariable Long id) {
        if (!userRepo.existsById(id))
            return ResponseEntity.notFound().build();
        userRepo.deleteById(id);
        return ResponseEntity.ok(ApiResponse.ok("User deleted"));
    }

    @PutMapping("/users/{id}/toggle")
    public ResponseEntity<ApiResponse<UserDto>> toggleActive(@PathVariable Long id) {
        User user = userRepo.findById(id).orElse(null);
        if (user == null) return ResponseEntity.notFound().build();
        user.setIsActive(!Boolean.TRUE.equals(user.getIsActive()));
        return ResponseEntity.ok(ApiResponse.ok(
            user.getIsActive() ? "User activated" : "User deactivated",
            UserDto.from(userRepo.save(user))));
    }

    // ── BED MANAGEMENT ────────────────────────────────────────────────────────

    @GetMapping("/beds")
    public ResponseEntity<ApiResponse<List<Bed>>> getAllBeds() {
        return ResponseEntity.ok(ApiResponse.ok(bedRepo.findAll()));
    }

    @PostMapping("/beds")
    public ResponseEntity<ApiResponse<Bed>> createBed(@RequestBody BedRequest req) {
        if (bedRepo.findAll().stream()
                .anyMatch(b -> b.getBedNumber().equalsIgnoreCase(req.getBedNumber())))
            return ResponseEntity.badRequest().body(ApiResponse.error("Bed number already exists"));

        Bed.BedType bedType;
        try { bedType = Bed.BedType.valueOf(req.getBedType().toUpperCase()); }
        catch (Exception e) { bedType = Bed.BedType.GENERAL; }

        Bed bed = Bed.builder()
            .bedNumber(req.getBedNumber())
            .ward(req.getWard())
            .department(req.getDepartment())
            .bedType(bedType)
            .status(Bed.BedStatus.AVAILABLE)
            .floor(req.getFloor() != null ? req.getFloor() : 1)
            .build();

        return ResponseEntity.ok(ApiResponse.ok("Bed created", bedRepo.save(bed)));
    }

    @PutMapping("/beds/{id}")
    public ResponseEntity<ApiResponse<Bed>> updateBed(
            @PathVariable Long id, @RequestBody BedRequest req) {
        Bed bed = bedRepo.findById(id).orElse(null);
        if (bed == null) return ResponseEntity.notFound().build();

        if (req.getBedNumber()  != null) bed.setBedNumber(req.getBedNumber());
        if (req.getWard()       != null) bed.setWard(req.getWard());
        if (req.getDepartment() != null) bed.setDepartment(req.getDepartment());
        if (req.getFloor()      != null) bed.setFloor(req.getFloor());
        if (req.getBedType()    != null) {
            try { bed.setBedType(Bed.BedType.valueOf(req.getBedType().toUpperCase())); }
            catch (Exception ignored) {}
        }
        if (req.getStatus() != null) {
            try { bed.setStatus(Bed.BedStatus.valueOf(req.getStatus().toUpperCase())); }
            catch (Exception ignored) {}
        }

        return ResponseEntity.ok(ApiResponse.ok("Bed updated", bedRepo.save(bed)));
    }

    @DeleteMapping("/beds/{id}")
    public ResponseEntity<ApiResponse<String>> deleteBed(@PathVariable Long id) {
        if (!bedRepo.existsById(id)) return ResponseEntity.notFound().build();
        bedRepo.deleteById(id);
        return ResponseEntity.ok(ApiResponse.ok("Bed deleted"));
    }

    // ── REQUEST / RESPONSE DTOs ───────────────────────────────────────────────

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class UserRequest {
        private String  username;
        private String  password;
        private String  fullName;
        private String  email;
        private String  phone;
        private String  role;
        private String  department;
        private Boolean isActive;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class BedRequest {
        private String  bedNumber;
        private String  ward;
        private String  department;
        private String  bedType;
        private String  status;
        private Integer floor;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class UserDto {
        private Long    id;
        private String  username;
        private String  fullName;
        private String  email;
        private String  phone;
        private String  role;
        private String  department;
        private Boolean isActive;

        public static UserDto from(User u) {
            return new UserDto(u.getId(), u.getUsername(), u.getFullName(),
                u.getEmail(), u.getPhone(),
                u.getRole() != null ? u.getRole().name() : null,
                u.getDepartment(), u.getIsActive());
        }
    }
}

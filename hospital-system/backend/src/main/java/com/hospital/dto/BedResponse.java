package com.hospital.dto;

import com.hospital.entity.Bed;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class BedResponse {
    private Long    id;
    private String  bedNumber;
    private String  ward;
    private String  department;
    private String  bedType;
    private String  status;
    private Integer floor;

    public static BedResponse from(Bed b) {
        return BedResponse.builder()
            .id(b.getId())
            .bedNumber(b.getBedNumber())
            .ward(b.getWard())
            .department(b.getDepartment())
            .bedType(b.getBedType() != null ? b.getBedType().name() : null)
            .status(b.getStatus() != null ? b.getStatus().name() : null)
            .floor(b.getFloor())
            .build();
    }
}

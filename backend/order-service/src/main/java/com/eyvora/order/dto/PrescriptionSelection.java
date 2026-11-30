package com.eyvora.order.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

/**
 * What the shopper chose for lens power at checkout:
 *   none  -> no prescription
 *   saved -> reuse a prescription id stored on their account
 *   new   -> the values entered in this order
 */
public record PrescriptionSelection(
        @Pattern(regexp = "none|saved|new", message = "Prescription mode must be none, saved or new")
        String mode,

        Integer prescriptionId,

        @DecimalMin(value = "-20.0", message = "Right sphere is out of range")
        @DecimalMax(value = "20.0", message = "Right sphere is out of range")
        BigDecimal rightSph,

        @DecimalMin(value = "-10.0", message = "Right cylinder is out of range")
        @DecimalMax(value = "10.0", message = "Right cylinder is out of range")
        BigDecimal rightCyl,

        @Min(value = 0, message = "Right axis must be between 0 and 180")
        @Max(value = 180, message = "Right axis must be between 0 and 180")
        Integer rightAxis,

        @DecimalMin(value = "0.0", message = "Right addition is out of range")
        @DecimalMax(value = "5.0", message = "Right addition is out of range")
        BigDecimal rightAdd,

        @DecimalMin(value = "-20.0", message = "Left sphere is out of range")
        @DecimalMax(value = "20.0", message = "Left sphere is out of range")
        BigDecimal leftSph,

        @DecimalMin(value = "-10.0", message = "Left cylinder is out of range")
        @DecimalMax(value = "10.0", message = "Left cylinder is out of range")
        BigDecimal leftCyl,

        @Min(value = 0, message = "Left axis must be between 0 and 180")
        @Max(value = 180, message = "Left axis must be between 0 and 180")
        Integer leftAxis,

        @DecimalMin(value = "0.0", message = "Left addition is out of range")
        @DecimalMax(value = "5.0", message = "Left addition is out of range")
        BigDecimal leftAdd,

        @DecimalMin(value = "40.0", message = "Pupillary distance must be between 40 and 90 mm")
        @DecimalMax(value = "90.0", message = "Pupillary distance must be between 40 and 90 mm")
        BigDecimal pd,

        @Size(max = 255, message = "Prescription notes are too long")
        String notes
) {
}

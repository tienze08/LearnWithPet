package com.vocabpet.backend.dto.AuthRe;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.Builder;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@Builder
public class ErrorResponse {

    private int status;
    private String message;
    private LocalDateTime timestamp;
    /** For Gemini 429: RATE_LIMIT, QUOTA or UNKNOWN, and the wait Gemini asked for, when it did. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    private String kind;
    @JsonInclude(JsonInclude.Include.NON_NULL)
    private Integer retryAfterSeconds;
}
package com.vocabpet.backend.exception;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

import com.vocabpet.backend.exception.GeminiQuotaExceededException.Kind;

class GeminiQuotaExceededExceptionTest {

    @Test
    void perMinuteWithRetryDelayIsARateLimit() {
        var e = GeminiQuotaExceededException.fromResponse("""
                {"error":{"message":"Quota exceeded. Please retry in 12.3s.","details":[
                {"violations":[{"quotaId":"GenerateRequestsPerMinutePerProjectPerModel-FreeTier"}]},
                {"retryDelay":"13s"}]}}""");
        assertEquals(Kind.RATE_LIMIT, e.getKind());
        assertEquals(13, e.getRetryAfterSeconds());
        assertTrue(e.getMessage().contains("13 giây"));
    }

    @Test
    void dailyQuotaWinsAndPromisesNothing() {
        var e = GeminiQuotaExceededException.fromResponse("""
                {"error":{"details":[{"violations":[
                {"quotaId":"GenerateRequestsPerMinutePerProjectPerModel"},
                {"quotaId":"GenerateRequestsPerDayPerProjectPerModel-FreeTier"}]}]}}""");
        assertEquals(Kind.QUOTA, e.getKind());
        assertNull(e.getRetryAfterSeconds());
        assertFalse(e.getMessage().contains("thử lại sau"));
    }

    @Test
    void unknownBodyIsUnknownAndTextRetryIsUsed() {
        assertEquals(Kind.UNKNOWN, GeminiQuotaExceededException.fromResponse("oops").getKind());
        assertEquals(30, GeminiQuotaExceededException.fromResponse("please retry in 29.2s").getRetryAfterSeconds());
        assertEquals(Kind.UNKNOWN, GeminiQuotaExceededException.fromResponse(null).getKind());
    }
}

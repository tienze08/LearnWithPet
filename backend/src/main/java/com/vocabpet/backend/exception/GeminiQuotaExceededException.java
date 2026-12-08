package com.vocabpet.backend.exception;

import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Gemini answered 429. A rate limit (too many requests in a short while) clears by itself; a quota (per day or month)
 * does not, so waiting a few seconds would not help. The two are told apart by the quota ids in the answer.
 */
public class GeminiQuotaExceededException extends RuntimeException {

    private static final long serialVersionUID = 1L;
    private static final Pattern RETRY_DELAY = Pattern.compile("\"retryDelay\"\s*:\s*\"([0-9.]+)s\"");
    private static final Pattern RETRY_IN = Pattern.compile("retry in\s+([0-9.]+)", Pattern.CASE_INSENSITIVE);
    private static final Pattern QUOTA_ID = Pattern.compile("\"quotaId\"\s*:\s*\"([^\"]+)\"");

    public enum Kind { RATE_LIMIT, QUOTA, UNKNOWN }

    private final Kind kind;
    /** What Gemini said, in whole seconds; null when it said nothing. */
    private final Integer retryAfterSeconds;

    public GeminiQuotaExceededException(int retryAfterSeconds) {
        this(Kind.RATE_LIMIT, retryAfterSeconds);
    }

    public GeminiQuotaExceededException(Kind kind, Integer retryAfterSeconds) {
        super(describe(kind, retryAfterSeconds));
        this.kind = kind;
        this.retryAfterSeconds = retryAfterSeconds;
    }

    public static GeminiQuotaExceededException fromResponse(String body) {
        String text = body == null ? "" : body;
        Integer retry = null;
        Matcher found = RETRY_DELAY.matcher(text);
        if (!found.find()) {
            found = RETRY_IN.matcher(text);
            if (!found.find()) found = null;
        }
        if (found != null) retry = Math.max(1, (int) Math.ceil(Double.parseDouble(found.group(1))));
        Kind kind = Kind.UNKNOWN;
        Matcher ids = QUOTA_ID.matcher(text);
        while (ids.find()) {
            String id = ids.group(1).toLowerCase(Locale.ROOT);
            if (id.contains("perday") || id.contains("daily") || id.contains("permonth") || id.contains("monthly")) {
                kind = Kind.QUOTA; // a long window decides, even next to a per-minute one
                break;
            }
            if (id.contains("perminute") || id.contains("persecond")) kind = Kind.RATE_LIMIT;
        }
        return new GeminiQuotaExceededException(kind, retry);
    }

    static String describe(Kind kind, Integer retry) {
        return switch (kind) {
            case RATE_LIMIT -> "Gemini đang giới hạn tốc độ (quá nhiều yêu cầu trong thời gian ngắn). "
                    + (retry == null ? "Hãy thử lại sau ít phút."
                    : "Bạn có thể thử lại sau khoảng " + retry + " giây.");
            case QUOTA -> "Đã hết hạn mức Gemini (theo ngày hoặc theo tháng). Chờ vài giây sẽ không khôi phục được: "
                    + "hạn mức chỉ làm mới theo chu kỳ của Google, hoặc cần đổi API key / nâng gói.";
            case UNKNOWN -> "Gemini từ chối vì vượt giới hạn nhưng không cho biết là giới hạn tốc độ hay hạn mức. "
                    + "Có thể thử lại sau; nếu vẫn lỗi thì nhiều khả năng hạn mức đã hết.";
        };
    }

    public Kind getKind() {
        return kind;
    }

    public Integer getRetryAfterSeconds() {
        return retryAfterSeconds;
    }
}

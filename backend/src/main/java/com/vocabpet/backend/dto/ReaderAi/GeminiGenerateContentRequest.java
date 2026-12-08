package com.vocabpet.backend.dto.ReaderAi;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.List;

/** Minimal DTO matching Gemini generateContent request JSON. */
public record GeminiGenerateContentRequest(
        List<Content> contents,
        GenerationConfig generationConfig) {

    public record Content(List<Part> parts) {
    }

    /** A text part, or an inline image ({@code inlineData}); the unused field is left out of the JSON. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Part(String text, InlineData inlineData) {
        public Part(String text) {
            this(text, null);
        }
    }

    public record InlineData(String mimeType, String data) {
    }

    public record GenerationConfig(
            String responseMimeType,
            Integer temperature) {
    }
}
